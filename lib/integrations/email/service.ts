import { EmailService, EmailProvider, EmailData, EmailResult, EmailTemplate, EmailAnalytics, EmailPreferences } from './types';
import { getTemplate, renderTemplate } from './templates';
import { ResendProvider } from './providers/resend';
import { SendGridProvider } from './providers/sendgrid';
import { MockEmailProvider } from './providers/mock';
import { getEmailErrorHandler } from './error-handling';
import { withCircuitBreaker, EmailProviderCircuitBreaker } from './circuit-breaker';
import { getConfig } from '../../config';

export class EmailServiceImpl implements EmailService {
  private provider: EmailProvider;
  private config: ReturnType<typeof getConfig>['email'];
  private errorHandler = getEmailErrorHandler();

  constructor() {
    this.config = getConfig().email;
    this.provider = this.createProvider();
  }

  private createProvider(): EmailProvider {
    let baseProvider: EmailProvider;

    switch (this.config.provider) {
      case 'resend':
        if (!this.config.apiKey) {
          console.warn('Resend API key not configured, falling back to mock provider');
          baseProvider = new MockEmailProvider();
        } else {
          baseProvider = new ResendProvider(this.config.apiKey);
        }
        break;
      
      case 'sendgrid':
        if (!this.config.apiKey) {
          console.warn('SendGrid API key not configured, falling back to mock provider');
          baseProvider = new MockEmailProvider();
        } else {
          baseProvider = new SendGridProvider(this.config.apiKey);
        }
        break;
      
      case 'mock':
      default:
        baseProvider = new MockEmailProvider();
        break;
    }

    // Wrap provider with circuit breaker for production
    if (getConfig().app.environment === 'production') {
      return withCircuitBreaker(baseProvider, {
        failureThreshold: 5,
        recoveryTimeout: 60000, // 1 minute
        monitoringWindow: 300000, // 5 minutes
        halfOpenMaxCalls: 3,
      });
    }

    return baseProvider;
  }

  async sendEmail(templateId: string, data: EmailData, variables: Record<string, any> = {}): Promise<EmailResult> {
    return await this.errorHandler.withRetry(async () => {
      const template = await this.getTemplate(templateId);
      if (!template) {
        throw new Error(`Template not found: ${templateId}`);
      }

      const rendered = await this.renderTemplate(template, variables);
      
      const emailData: EmailData = {
        ...data,
        subject: data.subject || rendered.subject,
        html: data.html || rendered.html,
        text: data.text || rendered.text,
        from: data.from || this.config.from,
        replyTo: data.replyTo || this.config.replyTo,
        tags: [...(data.tags || []), templateId],
        metadata: {
          ...data.metadata,
          templateId,
          sentAt: new Date().toISOString(),
        },
      };

      const result = await this.provider.send(emailData);
      
      if (!result.success) {
        throw new Error(result.error || 'Email sending failed');
      }
      
      return result;
    }, {
      provider: this.provider.name,
      recipient: Array.isArray(data.to) ? data.to.join(', ') : data.to,
      templateId,
    });
  }

  async sendRawEmail(data: EmailData): Promise<EmailResult> {
    return await this.errorHandler.withRetry(async () => {
      const emailData: EmailData = {
        ...data,
        from: data.from || this.config.from,
        replyTo: data.replyTo || this.config.replyTo,
        metadata: {
          ...data.metadata,
          sentAt: new Date().toISOString(),
        },
      };

      const result = await this.provider.send(emailData);
      
      if (!result.success) {
        throw new Error(result.error || 'Email sending failed');
      }
      
      return result;
    }, {
      provider: this.provider.name,
      recipient: Array.isArray(data.to) ? data.to.join(', ') : data.to,
    });
  }

  async getTemplate(id: string): Promise<EmailTemplate | null> {
    return getTemplate(id);
  }

  async renderTemplate(template: EmailTemplate, variables: Record<string, any>): Promise<{ html: string; text: string; subject: string }> {
    return renderTemplate(template, variables);
  }

  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  async getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics> {
    if (this.provider.getAnalytics) {
      return await this.provider.getAnalytics(templateId, dateRange);
    }
    
    // Return empty analytics if provider doesn't support it
    return {
      sent: 0,
      delivered: 0,
      opened: 0,
      clicked: 0,
      bounced: 0,
      complained: 0,
      unsubscribed: 0,
    };
  }

  async updatePreferences(userId: string, preferences: Partial<EmailPreferences>): Promise<void> {
    // This would typically update preferences in the database
    // For now, we'll just log the update
    console.log('Email preferences updated for user:', userId, preferences);
    
    // In a real implementation, you would:
    // 1. Update the user's email preferences in the database
    // 2. Sync with email provider's suppression lists if needed
    // 3. Update any marketing automation tags
  }

  async unsubscribe(token: string): Promise<void> {
    // This would typically handle unsubscribe requests
    // For now, we'll just log the unsubscribe
    console.log('User unsubscribed with token:', token);
    
    // In a real implementation, you would:
    // 1. Decode the unsubscribe token to get user info
    // 2. Update the user's email preferences in the database
    // 3. Add email to provider's suppression list
    // 4. Log the unsubscribe event for analytics
  }

  // Convenience methods for common email types
  async sendWelcomeEmail(email: string, name: string, dashboardUrl: string): Promise<EmailResult> {
    return this.sendEmail('welcome', { to: email }, {
      name,
      dashboardUrl,
      supportEmail: 'support@clonegpt.com',
    });
  }

  async sendAnalysisCompleteEmail(
    email: string, 
    name: string, 
    appName: string, 
    score: number, 
    category: string, 
    timeToMarket: string,
    analysisUrl: string,
    generateUrl: string
  ): Promise<EmailResult> {
    return this.sendEmail('analysisComplete', { to: email }, {
      name,
      appName,
      score,
      category,
      timeToMarket,
      analysisUrl,
      generateUrl,
    });
  }

  async sendCodeGeneratedEmail(
    email: string,
    name: string,
    appName: string,
    framework: string,
    repoUrl?: string,
    deployUrl?: string,
    downloadUrl?: string
  ): Promise<EmailResult> {
    return this.sendEmail('codeGenerated', { to: email }, {
      name,
      appName,
      framework,
      repoUrl,
      deployUrl,
      downloadUrl,
    });
  }

  async sendDeploymentSuccessEmail(
    email: string,
    name: string,
    appName: string,
    deployUrl: string,
    repoUrl: string,
    domain?: string,
    buildTime?: string
  ): Promise<EmailResult> {
    return this.sendEmail('deploymentSuccess', { to: email }, {
      name,
      appName,
      deployUrl,
      repoUrl,
      domain,
      buildTime: buildTime || '2m 34s',
    });
  }

  async sendDeploymentFailedEmail(
    email: string,
    name: string,
    appName: string,
    error: string,
    supportUrl: string,
    repoUrl: string,
    retryUrl: string
  ): Promise<EmailResult> {
    return this.sendEmail('deploymentFailed', { to: email }, {
      name,
      appName,
      error,
      supportUrl,
      repoUrl,
      retryUrl,
    });
  }

  async sendSubscriptionWelcomeEmail(
    email: string,
    name: string,
    planName: string,
    features: string[],
    billingAmount: number,
    nextBillingDate: string,
    dashboardUrl: string
  ): Promise<EmailResult> {
    return this.sendEmail('subscriptionWelcome', { to: email }, {
      name,
      planName,
      features,
      billingAmount,
      nextBillingDate,
      dashboardUrl,
    });
  }

  async sendPasswordResetEmail(
    email: string,
    name: string,
    resetUrl: string,
    expiresIn: string = '1 hour'
  ): Promise<EmailResult> {
    return this.sendEmail('passwordReset', { to: email }, {
      name,
      resetUrl,
      expiresIn,
    });
  }

  // Provider management
  getProviderName(): string {
    return this.provider.name;
  }

  async validateProviderConfig(): Promise<boolean> {
    return await this.provider.validateConfig();
  }

  // Development helpers
  async previewEmail(templateId: string, variables: Record<string, any>): Promise<{ html: string; text: string; subject: string } | null> {
    const template = await this.getTemplate(templateId);
    if (!template) {
      return null;
    }
    
    return await this.renderTemplate(template, variables);
  }

  // Error handling and health monitoring
  getErrorStatistics(timeRange?: { from: Date; to: Date }) {
    return this.errorHandler.getErrorStatistics(timeRange);
  }

  getRecentErrors(limit?: number) {
    return this.errorHandler.getRecentErrors(limit);
  }

  getHealthStatus() {
    return this.errorHandler.getHealthStatus();
  }

  isHealthy(): boolean {
    return this.errorHandler.isHealthy();
  }

  // Configuration management
  updateRetryConfig(config: Parameters<typeof this.errorHandler.updateRetryConfig>[0]) {
    this.errorHandler.updateRetryConfig(config);
  }

  updateFallbackNotifications(notifications: Parameters<typeof this.errorHandler.updateFallbackNotifications>[0]) {
    this.errorHandler.updateFallbackNotifications(notifications);
  }

  // Circuit breaker monitoring
  getCircuitBreakerStats() {
    if (this.provider instanceof EmailProviderCircuitBreaker) {
      return this.provider.getStats();
    }
    return null;
  }

  resetCircuitBreaker() {
    if (this.provider instanceof EmailProviderCircuitBreaker) {
      this.provider.reset();
    }
  }

  // Bulk email operations with error handling
  async sendBulkEmails(emails: Array<{
    templateId: string;
    data: EmailData;
    variables: Record<string, any>;
  }>): Promise<Array<{ success: boolean; result?: EmailResult; error?: string; index: number }>> {
    const results = [];
    
    for (let i = 0; i < emails.length; i++) {
      const email = emails[i];
      try {
        const result = await this.sendEmail(email.templateId, email.data, email.variables);
        results.push({ success: true, result, index: i });
      } catch (error) {
        results.push({ 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error',
          index: i 
        });
      }
      
      // Add small delay between bulk emails to avoid rate limiting
      if (i < emails.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return results;
  }

  // Email validation with enhanced checks
  validateEmailAdvanced(email: string): { valid: boolean; reason?: string } {
    // Basic regex validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { valid: false, reason: 'Invalid email format' };
    }

    // Check for common typos
    const commonDomainTypos = {
      'gmial.com': 'gmail.com',
      'gmai.com': 'gmail.com',
      'yahooo.com': 'yahoo.com',
      'hotmial.com': 'hotmail.com',
    };

    const domain = email.split('@')[1];
    if (commonDomainTypos[domain]) {
      return { valid: false, reason: `Did you mean ${email.replace(domain, commonDomainTypos[domain])}?` };
    }

    // Check for disposable email domains (basic list)
    const disposableDomains = [
      '10minutemail.com',
      'tempmail.org',
      'guerrillamail.com',
      'mailinator.com',
    ];

    if (disposableDomains.includes(domain)) {
      return { valid: false, reason: 'Disposable email addresses are not allowed' };
    }

    return { valid: true };
  }
}

// Singleton instance
let emailServiceInstance: EmailServiceImpl | null = null;

export function getEmailService(): EmailServiceImpl {
  if (!emailServiceInstance) {
    emailServiceInstance = new EmailServiceImpl();
  }
  return emailServiceInstance;
}

// Export for convenience
export const emailService = getEmailService();