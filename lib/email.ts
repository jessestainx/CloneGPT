import nodemailer from 'nodemailer'
import { logger } from './logger'

interface EmailTemplate {
  subject: string
  html: string
  text: string
}

class EmailService {
  private transporter: nodemailer.Transporter | null = null

  constructor() {
    this.initTransporter()
  }

  private initTransporter() {
    if (process.env.SMTP_HOST === 'smtp.gmail.com' && process.env.SMTP_USER === 'demo@gmail.com') {
      // Demo mode
      this.transporter = null
      return
    }

    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    })
  }

  async sendEmail(to: string, template: EmailTemplate, data: Record<string, any> = {}) {
    if (!this.transporter) {
      logger.info('Demo mode: Email would be sent', { to, subject: template.subject })
      return { success: true, messageId: 'demo-' + Date.now() }
    }

    try {
      const html = this.replaceTemplateVars(template.html, data)
      const text = this.replaceTemplateVars(template.text, data)
      const subject = this.replaceTemplateVars(template.subject, data)

      const result = await this.transporter.sendMail({
        from: process.env.SMTP_USER,
        to,
        subject,
        html,
        text
      })

      logger.info('Email sent successfully', { to, subject, messageId: result.messageId })
      return { success: true, messageId: result.messageId }
    } catch (error) {
      logger.error('Email sending failed', { to, error: error instanceof Error ? error.message : error })
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  private replaceTemplateVars(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key] || match
    })
  }

  // Email templates
  getWelcomeTemplate(): EmailTemplate {
    return {
      subject: 'Welcome to CloneGPT! 🚀',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #2563eb;">Welcome to CloneGPT!</h1>
          <p>Hi {{name}},</p>
          <p>Thanks for joining CloneGPT! You're now ready to analyze and clone any app with the power of AI.</p>
          <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>What you can do now:</h3>
            <ul>
              <li>🔍 Analyze any website or app</li>
              <li>🤖 Get AI-powered insights and opportunities</li>
              <li>💻 Generate production-ready code</li>
              <li>🚀 Deploy automatically to Vercel</li>
            </ul>
          </div>
          <a href="{{dashboardUrl}}" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Go to Dashboard
          </a>
          <p style="margin-top: 30px; color: #6b7280;">
            Best regards,<br>
            The CloneGPT Team
          </p>
        </div>
      `,
      text: `
        Welcome to CloneGPT!
        
        Hi {{name}},
        
        Thanks for joining CloneGPT! You're now ready to analyze and clone any app with the power of AI.
        
        What you can do now:
        - Analyze any website or app
        - Get AI-powered insights and opportunities  
        - Generate production-ready code
        - Deploy automatically to Vercel
        
        Go to your dashboard: {{dashboardUrl}}
        
        Best regards,
        The CloneGPT Team
      `
    }
  }

  getAnalysisCompleteTemplate(): EmailTemplate {
    return {
      subject: 'Your analysis is ready! 📊',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #2563eb;">Analysis Complete!</h1>
          <p>Hi {{name}},</p>
          <p>Your analysis of <strong>{{appName}}</strong> is now ready!</p>
          <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Results Summary:</h3>
            <p><strong>Opportunity Score:</strong> {{score}}/10</p>
            <p><strong>Category:</strong> {{category}}</p>
            <p><strong>Time to Market:</strong> {{timeToMarket}}</p>
          </div>
          <a href="{{analysisUrl}}" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            View Full Analysis
          </a>
        </div>
      `,
      text: `
        Analysis Complete!
        
        Hi {{name}},
        
        Your analysis of {{appName}} is now ready!
        
        Results Summary:
        - Opportunity Score: {{score}}/10
        - Category: {{category}}
        - Time to Market: {{timeToMarket}}
        
        View full analysis: {{analysisUrl}}
      `
    }
  }

  getDeploymentSuccessTemplate(): EmailTemplate {
    return {
      subject: 'Your app is live! 🎉',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #10b981;">Deployment Successful! 🎉</h1>
          <p>Hi {{name}},</p>
          <p>Great news! Your app <strong>{{appName}}</strong> has been successfully deployed.</p>
          <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Your App Links:</h3>
            <p><strong>Live App:</strong> <a href="{{deployUrl}}">{{deployUrl}}</a></p>
            <p><strong>GitHub Repo:</strong> <a href="{{repoUrl}}">{{repoUrl}}</a></p>
          </div>
          <p>Your app is now live and ready for users!</p>
        </div>
      `,
      text: `
        Deployment Successful!
        
        Hi {{name}},
        
        Great news! Your app {{appName}} has been successfully deployed.
        
        Your App Links:
        - Live App: {{deployUrl}}
        - GitHub Repo: {{repoUrl}}
        
        Your app is now live and ready for users!
      `
    }
  }
}

export const emailService = new EmailService()