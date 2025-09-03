import { EmailService, EmailTemplate, EmailOptions, EmailResult } from './types';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

interface MockEmailLog {
  id: string;
  timestamp: Date;
  to: string | string[];
  from?: string;
  subject: string;
  html?: string;
  text?: string;
  template?: string;
  data?: Record<string, any>;
  attachments?: any[];
  status: 'sent' | 'failed' | 'queued';
  error?: string;
}

export class EmailMockService implements EmailService {
  private emailLogs: MockEmailLog[] = [];
  private logDirectory: string;
  private enableConsoleLogging: boolean;
  private enableFileLogging: boolean;
  private enablePreview: boolean;
  private fromEmail: string;

  constructor(options: {
    logDirectory?: string;
    enableConsoleLogging?: boolean;
    enableFileLogging?: boolean;
    enablePreview?: boolean;
    fromEmail?: string;
  } = {}) {
    this.logDirectory = options.logDirectory || join(process.cwd(), 'logs', 'emails');
    this.enableConsoleLogging = options.enableConsoleLogging !== false;
    this.enableFileLogging = options.enableFileLogging !== false;
    this.enablePreview = options.enablePreview !== false;
    this.fromEmail = options.fromEmail || 'noreply@clonegpt.com';

    this.ensureLogDirectory();
  }

  private ensureLogDirectory(): void {
    if (this.enableFileLogging && !existsSync(this.logDirectory)) {
      mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const emailId = this.generateEmailId();
      const timestamp = new Date();

      const logEntry: MockEmailLog = {
        id: emailId,
        timestamp,
        to: options.to,
        from: options.from || this.fromEmail,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
        status: 'sent',
      };

      // Simulate occasional failures for testing
      if (Math.random() < 0.05) { // 5% failure rate
        logEntry.status = 'failed';
        logEntry.error = 'Mock email delivery failure for testing';
      }

      this.emailLogs.push(logEntry);

      // Console logging
      if (this.enableConsoleLogging) {
        this.logToConsole(logEntry);
      }

      // File logging
      if (this.enableFileLogging) {
        await this.logToFile(logEntry);
      }

      // Generate preview
      if (this.enablePreview) {
        await this.generatePreview(logEntry);
      }

      if (logEntry.status === 'failed') {
        return {
          success: false,
          error: logEntry.error,
          provider: 'mock',
        };
      }

      return {
        success: true,
        messageId: emailId,
        provider: 'mock',
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: 'mock',
      };
    }
  }

  async sendTemplate(template: EmailTemplate, options: EmailOptions): Promise<EmailResult> {
    try {
      // Render template with data
      const renderedHtml = this.renderTemplate(template.html, options.data || {});
      const renderedText = template.text ? this.renderTemplate(template.text, options.data || {}) : undefined;
      const renderedSubject = this.renderTemplate(template.subject, options.data || {});

      const emailId = this.generateEmailId();
      const timestamp = new Date();

      const logEntry: MockEmailLog = {
        id: emailId,
        timestamp,
        to: options.to,
        from: options.from || this.fromEmail,
        subject: renderedSubject,
        html: renderedHtml,
        text: renderedText,
        template: template.name,
        data: options.data,
        attachments: options.attachments,
        status: 'sent',
      };

      // Simulate occasional failures for testing
      if (Math.random() < 0.05) { // 5% failure rate
        logEntry.status = 'failed';
        logEntry.error = 'Mock template email delivery failure for testing';
      }

      this.emailLogs.push(logEntry);

      // Console logging
      if (this.enableConsoleLogging) {
        this.logToConsole(logEntry);
      }

      // File logging
      if (this.enableFileLogging) {
        await this.logToFile(logEntry);
      }

      // Generate preview
      if (this.enablePreview) {
        await this.generatePreview(logEntry);
      }

      if (logEntry.status === 'failed') {
        return {
          success: false,
          error: logEntry.error,
          provider: 'mock',
        };
      }

      return {
        success: true,
        messageId: emailId,
        provider: 'mock',
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Template rendering failed',
        provider: 'mock',
      };
    }
  }

  async sendWelcomeEmail(user: { email: string; name?: string }): Promise<EmailResult> {
    const template: EmailTemplate = {
      name: 'welcome',
      subject: 'Welcome to CloneGPT! 🚀',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">Welcome to CloneGPT!</h1>
            <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Turn any app into a business opportunity</p>
          </div>
          
          <div style="padding: 40px 20px;">
            <h2 style="color: #333; margin-bottom: 20px;">Hi {{name}},</h2>
            
            <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
              Welcome to CloneGPT! We're excited to have you on board. With CloneGPT, you can analyze any application and generate a full-stack clone in just 72 hours.
            </p>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #333; margin-top: 0;">What you can do with CloneGPT:</h3>
              <ul style="color: #666; line-height: 1.6;">
                <li>🤖 AI-powered app analysis and scoring</li>
                <li>⚡ Instant full-stack code generation</li>
                <li>🚀 One-click deployment to production</li>
                <li>📊 Business intelligence and market analysis</li>
                <li>🔧 Enterprise-grade monitoring and scaling</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://clonegpt.com/dashboard" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Get Started</a>
            </div>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
        </div>
      `,
      text: `
Welcome to CloneGPT!

Hi {{name}},

Welcome to CloneGPT! We're excited to have you on board. With CloneGPT, you can analyze any application and generate a full-stack clone in just 72 hours.

What you can do with CloneGPT:
• AI-powered app analysis and scoring
• Instant full-stack code generation
• One-click deployment to production
• Business intelligence and market analysis
• Enterprise-grade monitoring and scaling

Get started: https://clonegpt.com/dashboard

Best regards,
The CloneGPT Team
      `,
    };

    return await this.sendTemplate(template, {
      to: user.email,
      data: {
        name: user.name || 'there',
      },
    });
  }

  async sendDeploymentNotification(user: { email: string; name?: string }, deployment: { url?: string; status: string; projectName?: string }): Promise<EmailResult> {
    const isSuccess = deployment.status === 'success' || deployment.status === 'ready';
    
    const template: EmailTemplate = {
      name: 'deployment',
      subject: isSuccess ? '🚀 Your app is live!' : '⚠️ Deployment update',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: ${isSuccess ? '#10b981' : '#f59e0b'}; padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">
              ${isSuccess ? '🚀 Deployment Successful!' : '⚠️ Deployment Update'}
            </h1>
          </div>
          
          <div style="padding: 40px 20px;">
            <h2 style="color: #333; margin-bottom: 20px;">Hi {{name}},</h2>
            
            ${isSuccess ? `
              <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
                Great news! Your application <strong>{{projectName}}</strong> has been successfully deployed and is now live.
              </p>
              
              <div style="background: #f0fdf4; border: 1px solid #10b981; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #059669; margin-top: 0;">🌐 Your Live Application</h3>
                <p style="color: #065f46; margin: 10px 0;">
                  <strong>URL:</strong> <a href="{{url}}" style="color: #059669;">{{url}}</a>
                </p>
                <p style="color: #065f46; margin: 10px 0;">
                  <strong>Status:</strong> Live and ready for users
                </p>
              </div>
            ` : `
              <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
                We wanted to update you on the deployment status of your application <strong>{{projectName}}</strong>.
              </p>
              
              <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #d97706; margin-top: 0;">📋 Deployment Status</h3>
                <p style="color: #92400e; margin: 10px 0;">
                  <strong>Status:</strong> {{status}}
                </p>
              </div>
            `}
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
        </div>
      `,
      text: `
${isSuccess ? 'Deployment Successful!' : 'Deployment Update'}

Hi {{name}},

${isSuccess ? `
Great news! Your application {{projectName}} has been successfully deployed and is now live.

Your Live Application:
URL: {{url}}
Status: Live and ready for users
` : `
We wanted to update you on the deployment status of your application {{projectName}}.

Deployment Status: {{status}}
`}

Best regards,
The CloneGPT Team
      `,
    };

    return await this.sendTemplate(template, {
      to: user.email,
      data: {
        name: user.name || 'there',
        projectName: deployment.projectName || 'Your Project',
        url: deployment.url || '#',
        status: deployment.status,
      },
    });
  }

  async sendErrorAlert(user: { email: string; name?: string }, error: { message: string; service?: string; timestamp?: Date }): Promise<EmailResult> {
    const template: EmailTemplate = {
      name: 'error-alert',
      subject: '🚨 System Alert - Action Required',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #dc2626; padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">🚨 System Alert</h1>
          </div>
          
          <div style="padding: 40px 20px;">
            <h2 style="color: #333; margin-bottom: 20px;">Hi {{name}},</h2>
            
            <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
              We've detected an issue that requires your attention.
            </p>
            
            <div style="background: #fef2f2; border: 1px solid #dc2626; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #dc2626; margin-top: 0;">🔍 Error Details</h3>
              <p style="color: #991b1b; margin: 10px 0;">
                <strong>Service:</strong> {{service}}
              </p>
              <p style="color: #991b1b; margin: 10px 0;">
                <strong>Time:</strong> {{timestamp}}
              </p>
              <p style="color: #991b1b; margin: 10px 0;">
                <strong>Message:</strong> {{message}}
              </p>
            </div>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
        </div>
      `,
      text: `
System Alert - Action Required

Hi {{name}},

We've detected an issue that requires your attention.

Error Details:
Service: {{service}}
Time: {{timestamp}}
Message: {{message}}

Best regards,
The CloneGPT Team
      `,
    };

    return await this.sendTemplate(template, {
      to: user.email,
      data: {
        name: user.name || 'there',
        service: error.service || 'System',
        timestamp: error.timestamp?.toISOString() || new Date().toISOString(),
        message: error.message,
      },
    });
  }

  async sendSubscriptionUpdate(user: { email: string; name?: string }, subscription: { plan: string; status: string; nextBilling?: Date }): Promise<EmailResult> {
    const template: EmailTemplate = {
      name: 'subscription-update',
      subject: '💳 Subscription Update',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #3b82f6; padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">💳 Subscription Update</h1>
          </div>
          
          <div style="padding: 40px 20px;">
            <h2 style="color: #333; margin-bottom: 20px;">Hi {{name}},</h2>
            
            <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
              We wanted to update you about your CloneGPT subscription.
            </p>
            
            <div style="background: #eff6ff; border: 1px solid #3b82f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #1d4ed8; margin-top: 0;">📋 Subscription Details</h3>
              <p style="color: #1e40af; margin: 10px 0;">
                <strong>Plan:</strong> {{plan}}
              </p>
              <p style="color: #1e40af; margin: 10px 0;">
                <strong>Status:</strong> {{status}}
              </p>
              {{#nextBilling}}
              <p style="color: #1e40af; margin: 10px 0;">
                <strong>Next Billing:</strong> {{nextBilling}}
              </p>
              {{/nextBilling}}
            </div>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
        </div>
      `,
      text: `
Subscription Update

Hi {{name}},

We wanted to update you about your CloneGPT subscription.

Subscription Details:
Plan: {{plan}}
Status: {{status}}
{{#nextBilling}}Next Billing: {{nextBilling}}{{/nextBilling}}

Best regards,
The CloneGPT Team
      `,
    };

    return await this.sendTemplate(template, {
      to: user.email,
      data: {
        name: user.name || 'there',
        plan: subscription.plan,
        status: subscription.status,
        nextBilling: subscription.nextBilling?.toLocaleDateString(),
      },
    });
  }

  async testConnection(): Promise<void> {
    console.log('📧 [MOCK] Testing email service connection');
    
    // Simulate connection test
    await new Promise(resolve => setTimeout(resolve, 500));
    
    console.log('✅ [MOCK] Email service connection test successful');
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // Mock-specific methods
  private logToConsole(logEntry: MockEmailLog): void {
    const recipients = Array.isArray(logEntry.to) ? logEntry.to.join(', ') : logEntry.to;
    const statusEmoji = logEntry.status === 'sent' ? '✅' : logEntry.status === 'failed' ? '❌' : '⏳';
    
    console.log(`${statusEmoji} [MOCK EMAIL] ${logEntry.timestamp.toISOString()}`);
    console.log(`   ID: ${logEntry.id}`);
    console.log(`   To: ${recipients}`);
    console.log(`   From: ${logEntry.from}`);
    console.log(`   Subject: ${logEntry.subject}`);
    
    if (logEntry.template) {
      console.log(`   Template: ${logEntry.template}`);
    }
    
    if (logEntry.data) {
      console.log(`   Data: ${JSON.stringify(logEntry.data, null, 2)}`);
    }
    
    if (logEntry.attachments && logEntry.attachments.length > 0) {
      console.log(`   Attachments: ${logEntry.attachments.length} files`);
    }
    
    if (logEntry.error) {
      console.log(`   Error: ${logEntry.error}`);
    }
    
    console.log('');
  }

  private async logToFile(logEntry: MockEmailLog): Promise<void> {
    try {
      const logFile = join(this.logDirectory, `emails-${this.getDateString()}.json`);
      const logData = {
        ...logEntry,
        timestamp: logEntry.timestamp.toISOString(),
      };
      
      // Append to log file
      const logLine = JSON.stringify(logData) + '\n';
      require('fs').appendFileSync(logFile, logLine);
    } catch (error) {
      console.error('Failed to log email to file:', error);
    }
  }

  private async generatePreview(logEntry: MockEmailLog): Promise<void> {
    try {
      if (!logEntry.html) return;

      const previewDir = join(this.logDirectory, 'previews');
      if (!existsSync(previewDir)) {
        mkdirSync(previewDir, { recursive: true });
      }

      const previewFile = join(previewDir, `${logEntry.id}.html`);
      const previewHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Email Preview: ${logEntry.subject}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .email-info { background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .email-content { background: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); overflow: hidden; }
        .info-row { margin: 10px 0; }
        .label { font-weight: bold; color: #666; }
        .status-sent { color: #10b981; }
        .status-failed { color: #dc2626; }
    </style>
</head>
<body>
    <div class="email-info">
        <h2>Email Preview</h2>
        <div class="info-row"><span class="label">ID:</span> ${logEntry.id}</div>
        <div class="info-row"><span class="label">To:</span> ${Array.isArray(logEntry.to) ? logEntry.to.join(', ') : logEntry.to}</div>
        <div class="info-row"><span class="label">From:</span> ${logEntry.from}</div>
        <div class="info-row"><span class="label">Subject:</span> ${logEntry.subject}</div>
        <div class="info-row"><span class="label">Status:</span> <span class="status-${logEntry.status}">${logEntry.status.toUpperCase()}</span></div>
        <div class="info-row"><span class="label">Timestamp:</span> ${logEntry.timestamp.toISOString()}</div>
        ${logEntry.template ? `<div class="info-row"><span class="label">Template:</span> ${logEntry.template}</div>` : ''}
        ${logEntry.error ? `<div class="info-row"><span class="label">Error:</span> <span style="color: #dc2626;">${logEntry.error}</span></div>` : ''}
    </div>
    <div class="email-content">
        ${logEntry.html}
    </div>
</body>
</html>
      `;

      writeFileSync(previewFile, previewHtml);
      console.log(`📧 [MOCK] Email preview saved: ${previewFile}`);
    } catch (error) {
      console.error('Failed to generate email preview:', error);
    }
  }

  private renderTemplate(template: string, data: Record<string, any>): string {
    let rendered = template;
    
    // Simple template rendering - replace {{key}} with values
    Object.entries(data).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      rendered = rendered.replace(regex, String(value || ''));
    });
    
    // Handle conditional blocks {{#key}}...{{/key}}
    Object.entries(data).forEach(([key, value]) => {
      const startRegex = new RegExp(`{{#${key}}}`, 'g');
      const endRegex = new RegExp(`{{/${key}}}`, 'g');
      
      if (value) {
        rendered = rendered.replace(startRegex, '').replace(endRegex, '');
      } else {
        // Remove the entire conditional block
        const blockRegex = new RegExp(`{{#${key}}}[\\s\\S]*?{{/${key}}}`, 'g');
        rendered = rendered.replace(blockRegex, '');
      }
    });
    
    return rendered;
  }

  private generateEmailId(): string {
    return `mock_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  // Public methods for testing and debugging
  public getEmailLogs(): MockEmailLog[] {
    return [...this.emailLogs];
  }

  public getEmailById(id: string): MockEmailLog | undefined {
    return this.emailLogs.find(log => log.id === id);
  }

  public clearLogs(): void {
    this.emailLogs = [];
  }

  public getStats(): {
    total: number;
    sent: number;
    failed: number;
    queued: number;
  } {
    return {
      total: this.emailLogs.length,
      sent: this.emailLogs.filter(log => log.status === 'sent').length,
      failed: this.emailLogs.filter(log => log.status === 'failed').length,
      queued: this.emailLogs.filter(log => log.status === 'queued').length,
    };
  }

  public simulateFailure(rate: number = 0.1): void {
    // This would be used to simulate different failure rates for testing
    console.log(`📧 [MOCK] Simulating ${rate * 100}% failure rate for future emails`);
  }
}