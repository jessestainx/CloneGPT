import { EmailService, EmailData, EmailResult, EmailTemplate, EmailAnalytics, EmailPreferences } from './types';

/**
 * Mock Email Service
 * Simulates email sending for development and testing
 */
export class EmailMockService implements EmailService {
  private templates: Map<string, EmailTemplate> = new Map();
  private sentEmails: Array<{ templateId?: string; data: EmailData; variables?: Record<string, any>; timestamp: Date }> = [];
  private analytics: EmailAnalytics = {
    sent: 0,
    delivered: 0,
    opened: 0,
    clicked: 0,
    bounced: 0,
    complained: 0,
    unsubscribed: 0
  };

  constructor() {
    // Initialize with some default templates
    this.initializeDefaultTemplates();
  }

  async sendEmail(templateId: string, data: EmailData, variables?: Record<string, any>): Promise<EmailResult> {
    const template = await this.getTemplate(templateId);
    if (!template) {
      return {
        success: false,
        error: `Template not found: ${templateId}`,
        timestamp: new Date()
      };
    }

    // Simulate email sending
    const messageId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    this.sentEmails.push({
      templateId,
      data,
      variables,
      timestamp: new Date()
    });

    this.analytics.sent++;
    this.analytics.delivered++; // Mock always delivers

    console.log(`[EMAIL MOCK] Sent email using template "${template.name}" to:`, data.to);
    console.log(`[EMAIL MOCK] Subject: ${template.subject}`);
    if (variables) {
      console.log(`[EMAIL MOCK] Variables:`, variables);
    }

    return {
      success: true,
      messageId,
      provider: 'mock',
      timestamp: new Date()
    };
  }

  async sendRawEmail(data: EmailData): Promise<EmailResult> {
    const messageId = `mock_raw_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    this.sentEmails.push({
      data,
      timestamp: new Date()
    });

    this.analytics.sent++;
    this.analytics.delivered++;

    console.log(`[EMAIL MOCK] Sent raw email to:`, data.to);
    console.log(`[EMAIL MOCK] Subject: ${data.subject}`);

    return {
      success: true,
      messageId,
      provider: 'mock',
      timestamp: new Date()
    };
  }

  async getTemplate(id: string): Promise<EmailTemplate | null> {
    return this.templates.get(id) || null;
  }

  async renderTemplate(template: EmailTemplate, variables: Record<string, any>): Promise<{ html: string; text: string; subject: string }> {
    let html = template.html;
    let text = template.text;
    let subject = template.subject;

    // Simple variable replacement
    Object.entries(variables).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      html = html.replace(new RegExp(placeholder, 'g'), String(value));
      text = text.replace(new RegExp(placeholder, 'g'), String(value));
      subject = subject.replace(new RegExp(placeholder, 'g'), String(value));
    });

    return { html, text, subject };
  }

  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  async getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics> {
    // In a real implementation, this would filter by templateId and dateRange
    return { ...this.analytics };
  }

  async updatePreferences(userId: string, preferences: Partial<EmailPreferences>): Promise<void> {
    console.log(`[EMAIL MOCK] Updated preferences for user ${userId}:`, preferences);
  }

  async unsubscribe(token: string): Promise<void> {
    console.log(`[EMAIL MOCK] Unsubscribed user with token: ${token}`);
    this.analytics.unsubscribed++;
  }

  // Mock-specific methods
  getSentEmails() {
    return [...this.sentEmails];
  }

  clearSentEmails() {
    this.sentEmails = [];
    this.analytics = {
      sent: 0,
      delivered: 0,
      opened: 0,
      clicked: 0,
      bounced: 0,
      complained: 0,
      unsubscribed: 0
    };
  }

  addTemplate(template: EmailTemplate) {
    this.templates.set(template.id, template);
  }

  private initializeDefaultTemplates() {
    const welcomeTemplate: EmailTemplate = {
      id: 'welcome',
      name: 'Welcome Email',
      subject: 'Welcome to {{appName}}!',
      html: `
        <h1>Welcome {{userName}}!</h1>
        <p>Thank you for joining {{appName}}. We're excited to have you on board!</p>
        <p>Get started by exploring our features.</p>
      `,
      text: `Welcome {{userName}}!\n\nThank you for joining {{appName}}. We're excited to have you on board!\n\nGet started by exploring our features.`,
      variables: ['userName', 'appName'],
      category: 'transactional'
    };

    const resetPasswordTemplate: EmailTemplate = {
      id: 'reset-password',
      name: 'Reset Password',
      subject: 'Reset your password',
      html: `
        <h1>Reset Your Password</h1>
        <p>Hi {{userName}},</p>
        <p>You requested to reset your password. Click the link below to reset it:</p>
        <a href="{{resetLink}}">Reset Password</a>
        <p>If you didn't request this, please ignore this email.</p>
      `,
      text: `Reset Your Password\n\nHi {{userName}},\n\nYou requested to reset your password. Click the link below to reset it:\n{{resetLink}}\n\nIf you didn't request this, please ignore this email.`,
      variables: ['userName', 'resetLink'],
      category: 'transactional'
    };

    this.templates.set(welcomeTemplate.id, welcomeTemplate);
    this.templates.set(resetPasswordTemplate.id, resetPasswordTemplate);
  }
}