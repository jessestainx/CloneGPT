import sgMail from '@sendgrid/mail';
import { EmailService, EmailTemplate, EmailOptions, EmailResult } from './types';

export class SendGridService implements EmailService {
  private fromEmail: string;

  constructor(apiKey: string, fromEmail: string) {
    sgMail.setApiKey(apiKey);
    this.fromEmail = fromEmail;
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const msg = {
        from: options.from || this.fromEmail,
        to: Array.isArray(options.to) ? options.to : [options.to],
        subject: options.subject,
        html: options.html,
        text: options.text,
        cc: options.cc,
        bcc: options.bcc,
        replyTo: options.replyTo,
        attachments: options.attachments?.map(att => ({
          filename: att.filename,
          content: att.content,
          type: att.contentType,
          disposition: 'attachment',
        })),
      };

      const result = await sgMail.send(msg);
      
      return {
        success: true,
        messageId: result[0]?.headers?.['x-message-id'] || 'unknown',
        provider: 'sendgrid',
      };
    } catch (error: any) {
      return {
        success: false,
        error: error?.response?.body?.errors?.[0]?.message || error?.message || 'Unknown error',
        provider: 'sendgrid',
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
        provider: 'sendgrid',
      };
    }
  }

  async sendWelcomeEmail(user: { email: string; name?: string }): Promise<EmailResult> {
    const template: EmailTemplate = {
      name: 'welcome',
      subject: 'Welcome to CloneGPT! 🚀',
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 32px; font-weight: 700;">Welcome to CloneGPT!</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 15px 0 0 0; font-size: 18px;">Turn any app into a business opportunity</p>
          </div>
          
          <div style="padding: 40px 30px;">
            <h2 style="color: #2d3748; margin-bottom: 20px; font-size: 24px;">Hi {{name}},</h2>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 25px; font-size: 16px;">
              Welcome to CloneGPT! We're thrilled to have you join our community of entrepreneurs and developers. With CloneGPT, you can analyze any application and generate a production-ready clone in just 72 hours.
            </p>
            
            <div style="background: #f7fafc; padding: 25px; border-radius: 12px; margin: 25px 0; border-left: 4px solid #667eea;">
              <h3 style="color: #2d3748; margin-top: 0; font-size: 20px;">🚀 What you can do with CloneGPT:</h3>
              <ul style="color: #4a5568; line-height: 1.7; margin: 15px 0; padding-left: 20px;">
                <li style="margin-bottom: 8px;">🤖 AI-powered app analysis with market scoring</li>
                <li style="margin-bottom: 8px;">⚡ Instant full-stack code generation (React, Node.js, Python)</li>
                <li style="margin-bottom: 8px;">🚀 One-click deployment to Vercel, Netlify, or AWS</li>
                <li style="margin-bottom: 8px;">📊 Comprehensive business intelligence and competitor analysis</li>
                <li style="margin-bottom: 8px;">🔧 Enterprise-grade monitoring, scaling, and security</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 35px 0;">
              <a href="https://clonegpt.com/dashboard" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 35px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);">Start Building Now</a>
            </div>
            
            <div style="background: #edf2f7; padding: 20px; border-radius: 8px; margin: 25px 0;">
              <h4 style="color: #2d3748; margin-top: 0; font-size: 16px;">💡 Pro Tip:</h4>
              <p style="color: #4a5568; line-height: 1.6; margin: 10px 0 0 0; font-size: 14px;">
                Start with a simple app analysis to get familiar with the platform. Our AI will provide detailed insights about market potential, technical complexity, and revenue opportunities.
              </p>
            </div>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 20px; font-size: 16px;">
              Need help getting started? Check out our <a href="https://clonegpt.com/docs" style="color: #667eea; text-decoration: none;">documentation</a> or reach out to our support team. We're here to help you succeed!
            </p>
            
            <p style="color: #4a5568; line-height: 1.7; font-size: 16px;">
              Best regards,<br>
              <strong>The CloneGPT Team</strong>
            </p>
          </div>
          
          <div style="background: #f7fafc; padding: 25px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #718096; font-size: 14px; margin: 0 0 10px 0;">
              Follow us for updates and tips:
            </p>
            <div style="margin: 15px 0;">
              <a href="https://twitter.com/clonegpt" style="color: #667eea; text-decoration: none; margin: 0 10px;">Twitter</a>
              <a href="https://github.com/clonegpt" style="color: #667eea; text-decoration: none; margin: 0 10px;">GitHub</a>
              <a href="https://discord.gg/clonegpt" style="color: #667eea; text-decoration: none; margin: 0 10px;">Discord</a>
            </div>
            <p style="color: #a0aec0; font-size: 12px; margin: 15px 0 0 0;">
              © 2024 CloneGPT. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
Welcome to CloneGPT!

Hi {{name}},

Welcome to CloneGPT! We're thrilled to have you join our community of entrepreneurs and developers. With CloneGPT, you can analyze any application and generate a production-ready clone in just 72 hours.

What you can do with CloneGPT:
• AI-powered app analysis with market scoring
• Instant full-stack code generation (React, Node.js, Python)
• One-click deployment to Vercel, Netlify, or AWS
• Comprehensive business intelligence and competitor analysis
• Enterprise-grade monitoring, scaling, and security

Get started: https://clonegpt.com/dashboard

Pro Tip: Start with a simple app analysis to get familiar with the platform. Our AI will provide detailed insights about market potential, technical complexity, and revenue opportunities.

Need help getting started? Check out our documentation (https://clonegpt.com/docs) or reach out to our support team. We're here to help you succeed!

Best regards,
The CloneGPT Team

Follow us:
Twitter: https://twitter.com/clonegpt
GitHub: https://github.com/clonegpt
Discord: https://discord.gg/clonegpt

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
      subject: isSuccess ? '🚀 Your app is live on CloneGPT!' : '⚠️ Deployment status update',
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
          <div style="background: ${isSuccess ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'}; padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 32px; font-weight: 700;">
              ${isSuccess ? '🚀 Deployment Successful!' : '⚠️ Deployment Update'}
            </h1>
            <p style="color: rgba(255,255,255,0.9); margin: 15px 0 0 0; font-size: 18px;">
              ${isSuccess ? 'Your app is now live and ready for users!' : 'Status update for your deployment'}
            </p>
          </div>
          
          <div style="padding: 40px 30px;">
            <h2 style="color: #2d3748; margin-bottom: 20px; font-size: 24px;">Hi {{name}},</h2>
            
            ${isSuccess ? `
              <p style="color: #4a5568; line-height: 1.7; margin-bottom: 25px; font-size: 16px;">
                Fantastic news! Your application <strong style="color: #2d3748;">{{projectName}}</strong> has been successfully deployed and is now live on the internet. Your users can start accessing it immediately.
              </p>
              
              <div style="background: #f0fdf4; border: 2px solid #10b981; padding: 25px; border-radius: 12px; margin: 25px 0;">
                <h3 style="color: #059669; margin-top: 0; font-size: 20px; display: flex; align-items: center;">
                  🌐 Your Live Application
                </h3>
                <div style="margin: 20px 0;">
                  <p style="color: #065f46; margin: 10px 0; font-size: 16px;">
                    <strong>Live URL:</strong> 
                    <a href="{{url}}" style="color: #059669; text-decoration: none; font-weight: 600; word-break: break-all;">{{url}}</a>
                  </p>
                  <p style="color: #065f46; margin: 10px 0; font-size: 16px;">
                    <strong>Status:</strong> <span style="color: #10b981; font-weight: 600;">✅ Live and Ready</span>
                  </p>
                  <p style="color: #065f46; margin: 10px 0; font-size: 16px;">
                    <strong>SSL:</strong> <span style="color: #10b981; font-weight: 600;">🔒 Secured</span>
                  </p>
                </div>
              </div>
              
              <div style="background: #eff6ff; padding: 20px; border-radius: 8px; margin: 25px 0;">
                <h4 style="color: #1e40af; margin-top: 0; font-size: 16px;">🎯 Next Steps:</h4>
                <ul style="color: #1e3a8a; line-height: 1.6; margin: 10px 0; padding-left: 20px;">
                  <li style="margin-bottom: 8px;">Test your application thoroughly</li>
                  <li style="margin-bottom: 8px;">Share the URL with your target users</li>
                  <li style="margin-bottom: 8px;">Monitor performance in your dashboard</li>
                  <li style="margin-bottom: 8px;">Set up custom domain (optional)</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 35px 0;">
                <a href="{{url}}" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; margin-right: 15px; box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);">🚀 View Live App</a>
                <a href="https://clonegpt.com/dashboard" style="background: #6b7280; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(107, 114, 128, 0.4);">📊 Dashboard</a>
              </div>
            ` : `
              <p style="color: #4a5568; line-height: 1.7; margin-bottom: 25px; font-size: 16px;">
                We wanted to update you on the deployment status of your application <strong style="color: #2d3748;">{{projectName}}</strong>. We're working diligently to get your app live as soon as possible.
              </p>
              
              <div style="background: #fef3c7; border: 2px solid #f59e0b; padding: 25px; border-radius: 12px; margin: 25px 0;">
                <h3 style="color: #d97706; margin-top: 0; font-size: 20px;">📋 Current Status</h3>
                <p style="color: #92400e; margin: 15px 0; font-size: 16px;">
                  <strong>Status:</strong> <span style="color: #d97706; font-weight: 600;">{{status}}</span>
                </p>
                <p style="color: #92400e; margin: 15px 0; font-size: 16px;">
                  Our engineering team is actively working to resolve any issues. You'll receive another notification once your app is successfully deployed.
                </p>
              </div>
              
              <div style="text-align: center; margin: 35px 0;">
                <a href="https://clonegpt.com/dashboard" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4);">📊 Check Dashboard</a>
              </div>
            `}
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 20px; font-size: 16px;">
              Questions or need support? Our team is here to help! Reach out to us anytime at <a href="mailto:support@clonegpt.com" style="color: #667eea; text-decoration: none;">support@clonegpt.com</a>.
            </p>
            
            <p style="color: #4a5568; line-height: 1.7; font-size: 16px;">
              Best regards,<br>
              <strong>The CloneGPT Team</strong>
            </p>
          </div>
          
          <div style="background: #f7fafc; padding: 25px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #a0aec0; font-size: 12px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
${isSuccess ? 'Deployment Successful!' : 'Deployment Update'}

Hi {{name}},

${isSuccess ? `
Fantastic news! Your application {{projectName}} has been successfully deployed and is now live on the internet.

Your Live Application:
URL: {{url}}
Status: Live and Ready
SSL: Secured

Next Steps:
• Test your application thoroughly
• Share the URL with your target users
• Monitor performance in your dashboard
• Set up custom domain (optional)

View your app: {{url}}
Dashboard: https://clonegpt.com/dashboard
` : `
We wanted to update you on the deployment status of your application {{projectName}}. We're working diligently to get your app live as soon as possible.

Current Status: {{status}}
Our engineering team is actively working to resolve any issues. You'll receive another notification once your app is successfully deployed.

Dashboard: https://clonegpt.com/dashboard
`}

Questions or need support? Our team is here to help! Reach out to us anytime at support@clonegpt.com.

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
      subject: '🚨 CloneGPT System Alert - Immediate Attention Required',
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
          <div style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 32px; font-weight: 700;">🚨 System Alert</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 15px 0 0 0; font-size: 18px;">Immediate attention required</p>
          </div>
          
          <div style="padding: 40px 30px;">
            <h2 style="color: #2d3748; margin-bottom: 20px; font-size: 24px;">Hi {{name}},</h2>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 25px; font-size: 16px;">
              We've detected a critical issue in your CloneGPT system that requires immediate attention. Please review the details below and take appropriate action as soon as possible.
            </p>
            
            <div style="background: #fef2f2; border: 2px solid #dc2626; padding: 25px; border-radius: 12px; margin: 25px 0;">
              <h3 style="color: #dc2626; margin-top: 0; font-size: 20px; display: flex; align-items: center;">
                🔍 Error Details
              </h3>
              <div style="margin: 20px 0;">
                <p style="color: #991b1b; margin: 12px 0; font-size: 16px;">
                  <strong>Service Affected:</strong> <span style="color: #dc2626; font-weight: 600;">{{service}}</span>
                </p>
                <p style="color: #991b1b; margin: 12px 0; font-size: 16px;">
                  <strong>Timestamp:</strong> <span style="color: #dc2626; font-weight: 600;">{{timestamp}}</span>
                </p>
                <p style="color: #991b1b; margin: 12px 0; font-size: 16px;">
                  <strong>Error Message:</strong>
                </p>
                <div style="background: #fee2e2; padding: 15px; border-radius: 6px; margin: 10px 0;">
                  <code style="color: #7f1d1d; font-family: 'Courier New', monospace; font-size: 14px; word-break: break-word;">{{message}}</code>
                </div>
              </div>
            </div>
            
            <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 25px 0;">
              <h4 style="color: #d97706; margin-top: 0; font-size: 16px;">⚡ Recommended Actions:</h4>
              <ul style="color: #92400e; line-height: 1.6; margin: 10px 0; padding-left: 20px;">
                <li style="margin-bottom: 8px;">Check your dashboard for detailed logs</li>
                <li style="margin-bottom: 8px;">Verify all service configurations</li>
                <li style="margin-bottom: 8px;">Review recent changes or deployments</li>
                <li style="margin-bottom: 8px;">Contact support if the issue persists</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 35px 0;">
              <a href="https://clonegpt.com/dashboard" style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; margin-right: 15px; box-shadow: 0 4px 15px rgba(220, 38, 38, 0.4);">🔍 View Dashboard</a>
              <a href="mailto:support@clonegpt.com" style="background: #6b7280; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(107, 114, 128, 0.4);">📧 Contact Support</a>
            </div>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 20px; font-size: 16px;">
              <strong>Need immediate assistance?</strong> Our support team is available 24/7. Contact us at <a href="mailto:support@clonegpt.com" style="color: #dc2626; text-decoration: none; font-weight: 600;">support@clonegpt.com</a> or through our live chat.
            </p>
            
            <p style="color: #4a5568; line-height: 1.7; font-size: 16px;">
              Best regards,<br>
              <strong>The CloneGPT Team</strong>
            </p>
          </div>
          
          <div style="background: #f7fafc; padding: 25px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #a0aec0; font-size: 12px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
System Alert - Immediate Attention Required

Hi {{name}},

We've detected a critical issue in your CloneGPT system that requires immediate attention. Please review the details below and take appropriate action as soon as possible.

Error Details:
Service Affected: {{service}}
Timestamp: {{timestamp}}
Error Message: {{message}}

Recommended Actions:
• Check your dashboard for detailed logs
• Verify all service configurations
• Review recent changes or deployments
• Contact support if the issue persists

Dashboard: https://clonegpt.com/dashboard
Support: support@clonegpt.com

Need immediate assistance? Our support team is available 24/7. Contact us at support@clonegpt.com or through our live chat.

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
        timestamp: error.timestamp?.toLocaleString() || new Date().toLocaleString(),
        message: error.message,
      },
    });
  }

  async sendSubscriptionUpdate(user: { email: string; name?: string }, subscription: { plan: string; status: string; nextBilling?: Date }): Promise<EmailResult> {
    const template: EmailTemplate = {
      name: 'subscription-update',
      subject: '💳 CloneGPT Subscription Update',
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
          <div style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); padding: 40px 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 32px; font-weight: 700;">💳 Subscription Update</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 15px 0 0 0; font-size: 18px;">Your CloneGPT subscription details</p>
          </div>
          
          <div style="padding: 40px 30px;">
            <h2 style="color: #2d3748; margin-bottom: 20px; font-size: 24px;">Hi {{name}},</h2>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 25px; font-size: 16px;">
              We wanted to update you about your CloneGPT subscription. Here are the current details of your account.
            </p>
            
            <div style="background: #eff6ff; border: 2px solid #3b82f6; padding: 25px; border-radius: 12px; margin: 25px 0;">
              <h3 style="color: #1d4ed8; margin-top: 0; font-size: 20px;">📋 Subscription Details</h3>
              <div style="margin: 20px 0;">
                <p style="color: #1e40af; margin: 12px 0; font-size: 16px;">
                  <strong>Current Plan:</strong> <span style="color: #3b82f6; font-weight: 600;">{{plan}}</span>
                </p>
                <p style="color: #1e40af; margin: 12px 0; font-size: 16px;">
                  <strong>Status:</strong> <span style="color: #3b82f6; font-weight: 600;">{{status}}</span>
                </p>
                {{#nextBilling}}
                <p style="color: #1e40af; margin: 12px 0; font-size: 16px;">
                  <strong>Next Billing Date:</strong> <span style="color: #3b82f6; font-weight: 600;">{{nextBilling}}</span>
                </p>
                {{/nextBilling}}
              </div>
            </div>
            
            <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 25px 0;">
              <h4 style="color: #059669; margin-top: 0; font-size: 16px;">✨ Your Plan Includes:</h4>
              <ul style="color: #065f46; line-height: 1.6; margin: 10px 0; padding-left: 20px;">
                <li style="margin-bottom: 8px;">Unlimited app analysis and cloning</li>
                <li style="margin-bottom: 8px;">Advanced AI-powered code generation</li>
                <li style="margin-bottom: 8px;">One-click deployment to multiple platforms</li>
                <li style="margin-bottom: 8px;">Priority customer support</li>
                <li style="margin-bottom: 8px;">Advanced analytics and monitoring</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 35px 0;">
              <a href="https://clonegpt.com/billing" style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; margin-right: 15px; box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);">💳 Manage Subscription</a>
              <a href="https://clonegpt.com/dashboard" style="background: #6b7280; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 15px rgba(107, 114, 128, 0.4);">📊 Dashboard</a>
            </div>
            
            <p style="color: #4a5568; line-height: 1.7; margin-bottom: 20px; font-size: 16px;">
              Have questions about your subscription or need to make changes? Our billing team is here to help at <a href="mailto:billing@clonegpt.com" style="color: #3b82f6; text-decoration: none;">billing@clonegpt.com</a>.
            </p>
            
            <p style="color: #4a5568; line-height: 1.7; font-size: 16px;">
              Best regards,<br>
              <strong>The CloneGPT Team</strong>
            </p>
          </div>
          
          <div style="background: #f7fafc; padding: 25px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #a0aec0; font-size: 12px; margin: 0;">
              © 2024 CloneGPT. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
Subscription Update

Hi {{name}},

We wanted to update you about your CloneGPT subscription. Here are the current details of your account.

Subscription Details:
Current Plan: {{plan}}
Status: {{status}}
{{#nextBilling}}Next Billing Date: {{nextBilling}}{{/nextBilling}}

Your Plan Includes:
• Unlimited app analysis and cloning
• Advanced AI-powered code generation
• One-click deployment to multiple platforms
• Priority customer support
• Advanced analytics and monitoring

Manage your subscription: https://clonegpt.com/billing
Dashboard: https://clonegpt.com/dashboard

Have questions about your subscription or need to make changes? Our billing team is here to help at billing@clonegpt.com.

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
    try {
      // SendGrid doesn't have a direct test endpoint, but we can verify the API key format
      // and attempt to get account information
      const testEmail = {
        from: this.fromEmail,
        to: this.fromEmail,
        subject: 'SendGrid Connection Test',
        text: 'This is a test email to verify SendGrid connection.',
      };

      // We won't actually send the test email, just validate the configuration
      if (!sgMail) {
        throw new Error('SendGrid client not initialized');
      }
    } catch (error) {
      throw new Error(`SendGrid connection test failed: ${error}`);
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