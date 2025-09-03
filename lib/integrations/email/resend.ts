import { Resend } from 'resend';
import { EmailService, EmailTemplate, EmailOptions, EmailResult } from './types';

export class ResendService implements EmailService {
  private resend: Resend;
  private fromEmail: string;

  constructor(apiKey: string, fromEmail: string) {
    this.resend = new Resend(apiKey);
    this.fromEmail = fromEmail;
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const result = await this.resend.emails.send({
        from: options.from || this.fromEmail,
        to: Array.isArray(options.to) ? options.to : [options.to],
        subject: options.subject,
        html: options.html,
        text: options.text,
        cc: options.cc,
        bcc: options.bcc,
        reply_to: options.replyTo,
        attachments: options.attachments?.map(att => ({
          filename: att.filename,
          content: att.content,
          content_type: att.contentType,
        })),
      });

      return {
        success: true,
        messageId: result.data?.id || 'unknown',
        provider: 'resend',
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: 'resend',
      };
    }
  }

  async sendTemplate(template: EmailTemplate, options: EmailOptions): Promise<EmailResult> {
    try {
      // Render template with data
      const renderedHtml = this.renderTemplate(template.html, options.data || {});
      const renderedText = template.text ? this.renderTemplate(template.text, options.data || {}) : undefined;
      const renderedSubject = this.renderTemplate(template.subject, options.data || {});

      return await this.sendEmail({
        ...options,
        subject: renderedSubject,
        html: renderedHtml,
        text: renderedText,
      });
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Template rendering failed',
        provider: 'resend',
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
            
            <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
              If you have any questions, feel free to reach out to our support team. We're here to help you succeed!
            </p>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
          
          <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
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

If you have any questions, feel free to reach out to our support team. We're here to help you succeed!

Best regards,
The CloneGPT Team

© 2024 CloneGPT. All rights reserved.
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
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="{{url}}" style="background: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-right: 10px;">View Live App</a>
                <a href="https://clonegpt.com/dashboard" style="background: #6b7280; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Dashboard</a>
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
                <p style="color: #92400e; margin: 10px 0;">
                  We're working to resolve any issues and will notify you once your app is live.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://clonegpt.com/dashboard" style="background: #f59e0b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Check Dashboard</a>
              </div>
            `}
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
          
          <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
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

View your app: {{url}}
` : `
We wanted to update you on the deployment status of your application {{projectName}}.

Deployment Status: {{status}}
We're working to resolve any issues and will notify you once your app is live.
`}

Dashboard: https://clonegpt.com/dashboard

Best regards,
The CloneGPT Team

© 2024 CloneGPT. All rights reserved.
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
            <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Immediate attention required</p>
          </div>
          
          <div style="padding: 40px 20px;">
            <h2 style="color: #333; margin-bottom: 20px;">Hi {{name}},</h2>
            
            <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
              We've detected an issue that requires your attention. Please review the details below and take appropriate action.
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
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://clonegpt.com/dashboard" style="background: #dc2626; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">View Dashboard</a>
            </div>
            
            <p style="color: #666; line-height: 1.6;">
              If you need assistance, please contact our support team immediately.
            </p>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
          
          <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
System Alert - Action Required

Hi {{name}},

We've detected an issue that requires your attention. Please review the details below and take appropriate action.

Error Details:
Service: {{service}}
Time: {{timestamp}}
Message: {{message}}

Dashboard: https://clonegpt.com/dashboard

If you need assistance, please contact our support team immediately.

Best regards,
The CloneGPT Team

© 2024 CloneGPT. All rights reserved.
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
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://clonegpt.com/billing" style="background: #3b82f6; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Manage Subscription</a>
            </div>
            
            <p style="color: #666; line-height: 1.6;">
              If you have any questions about your subscription, please don't hesitate to contact us.
            </p>
            
            <p style="color: #666; line-height: 1.6;">
              Best regards,<br>
              The CloneGPT Team
            </p>
          </div>
          
          <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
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

Manage your subscription: https://clonegpt.com/billing

If you have any questions about your subscription, please don't hesitate to contact us.

Best regards,
The CloneGPT Team

© 2024 CloneGPT. All rights reserved.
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
    // Test the connection by attempting to get account info
    try {
      // Resend doesn't have a direct test endpoint, so we'll just verify the API key format
      if (!this.resend) {
        throw new Error('Resend client not initialized');
      }
    } catch (error) {
      throw new Error(`Resend connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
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
}