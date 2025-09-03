import { EmailTemplate } from './types';

export const EMAIL_TEMPLATES: Record<string, EmailTemplate> = {
  welcome: {
    id: 'welcome',
    name: 'Welcome Email',
    category: 'transactional',
    variables: ['name', 'dashboardUrl', 'supportEmail'],
    subject: 'Welcome to CloneGPT! 🚀',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to CloneGPT</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .features { background-color: #f7fafc; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .features h3 { color: #2d3748; margin-top: 0; margin-bottom: 16px; }
          .features ul { margin: 0; padding-left: 20px; }
          .features li { color: #4a5568; margin-bottom: 8px; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
          .footer a { color: #667eea; text-decoration: none; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to CloneGPT!</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>Welcome to CloneGPT! We're excited to have you on board. You're now ready to analyze and clone any app with the power of AI.</p>
            
            <div class="features">
              <h3>What you can do now:</h3>
              <ul>
                <li>🔍 <strong>Analyze any website or app</strong> - Get detailed insights and market opportunities</li>
                <li>🤖 <strong>AI-powered code generation</strong> - Generate production-ready full-stack applications</li>
                <li>💻 <strong>Multiple framework support</strong> - React, Vue, Angular, and more</li>
                <li>🚀 <strong>One-click deployment</strong> - Deploy automatically to Vercel, Netlify, or AWS</li>
                <li>📊 <strong>Business intelligence</strong> - Get market analysis and financial projections</li>
              </ul>
            </div>
            
            <p>Ready to get started? Click the button below to access your dashboard and begin your first analysis.</p>
            
            <div class="cta">
              <a href="{{dashboardUrl}}">Go to Dashboard</a>
            </div>
            
            <p>If you have any questions or need help getting started, don't hesitate to reach out to our support team at <a href="mailto:{{supportEmail}}">{{supportEmail}}</a>.</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The CloneGPT Team</p>
            <p><a href="{{dashboardUrl}}/settings/preferences">Email Preferences</a> | <a href="{{dashboardUrl}}/support">Support</a></p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Welcome to CloneGPT!

Hi {{name}},

Welcome to CloneGPT! We're excited to have you on board. You're now ready to analyze and clone any app with the power of AI.

What you can do now:
• Analyze any website or app - Get detailed insights and market opportunities
• AI-powered code generation - Generate production-ready full-stack applications  
• Multiple framework support - React, Vue, Angular, and more
• One-click deployment - Deploy automatically to Vercel, Netlify, or AWS
• Business intelligence - Get market analysis and financial projections

Ready to get started? Visit your dashboard: {{dashboardUrl}}

If you have any questions or need help getting started, don't hesitate to reach out to our support team at {{supportEmail}}.

Best regards,
The CloneGPT Team

Email Preferences: {{dashboardUrl}}/settings/preferences
Support: {{dashboardUrl}}/support
    `
  },

  analysisComplete: {
    id: 'analysisComplete',
    name: 'Analysis Complete',
    category: 'transactional',
    variables: ['name', 'appName', 'score', 'category', 'timeToMarket', 'analysisUrl', 'generateUrl'],
    subject: 'Your {{appName}} analysis is ready! 📊',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Analysis Complete</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .results { background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .results h3 { color: #166534; margin-top: 0; margin-bottom: 16px; }
          .score { font-size: 48px; font-weight: 700; color: #059669; text-align: center; margin: 16px 0; }
          .metric { display: flex; justify-content: space-between; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #dcfce7; }
          .metric:last-child { border-bottom: none; margin-bottom: 0; }
          .metric-label { color: #374151; font-weight: 500; }
          .metric-value { color: #059669; font-weight: 600; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 8px 8px 0; }
          .cta a.secondary { background: #ffffff; color: #059669; border: 2px solid #10b981; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Analysis Complete! 🎉</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>Great news! Your analysis of <strong>{{appName}}</strong> is now complete. Our AI has thoroughly analyzed the application and identified some exciting opportunities.</p>
            
            <div class="results">
              <h3>📊 Analysis Results</h3>
              <div class="score">{{score}}/10</div>
              <div class="metric">
                <span class="metric-label">Opportunity Score</span>
                <span class="metric-value">{{score}}/10</span>
              </div>
              <div class="metric">
                <span class="metric-label">Category</span>
                <span class="metric-value">{{category}}</span>
              </div>
              <div class="metric">
                <span class="metric-label">Time to Market</span>
                <span class="metric-value">{{timeToMarket}}</span>
              </div>
            </div>
            
            <p>Based on our analysis, this application shows strong potential for cloning and improvement. You can now view the detailed analysis or proceed directly to code generation.</p>
            
            <div class="cta">
              <a href="{{analysisUrl}}">View Full Analysis</a>
              <a href="{{generateUrl}}" class="secondary">Generate Code</a>
            </div>
          </div>
          <div class="footer">
            <p>Ready to turn this into your next business opportunity?</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Analysis Complete! 🎉

Hi {{name}},

Great news! Your analysis of {{appName}} is now complete. Our AI has thoroughly analyzed the application and identified some exciting opportunities.

📊 Analysis Results:
• Opportunity Score: {{score}}/10
• Category: {{category}}
• Time to Market: {{timeToMarket}}

Based on our analysis, this application shows strong potential for cloning and improvement. You can now view the detailed analysis or proceed directly to code generation.

View Full Analysis: {{analysisUrl}}
Generate Code: {{generateUrl}}

Ready to turn this into your next business opportunity?
    `
  },

  codeGenerated: {
    id: 'codeGenerated',
    name: 'Code Generated',
    category: 'transactional',
    variables: ['name', 'appName', 'framework', 'repoUrl', 'deployUrl', 'downloadUrl'],
    subject: 'Your {{appName}} code is ready! 💻',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Code Generated</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .code-info { background-color: #faf5ff; border: 1px solid #d8b4fe; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .code-info h3 { color: #7c2d12; margin-top: 0; margin-bottom: 16px; }
          .tech-stack { background-color: #f1f5f9; padding: 16px; border-radius: 6px; margin: 16px 0; }
          .tech-stack strong { color: #334155; }
          .links { margin: 24px 0; }
          .links a { display: block; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 12px 16px; margin-bottom: 8px; border-radius: 6px; text-decoration: none; color: #374151; }
          .links a:hover { background-color: #f1f5f9; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Code Generated! 💻</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>Excellent! Your <strong>{{appName}}</strong> clone has been successfully generated. Our AI has created a production-ready application with modern best practices.</p>
            
            <div class="code-info">
              <h3>🛠️ Generated Application</h3>
              <div class="tech-stack">
                <strong>Framework:</strong> {{framework}}<br>
                <strong>Features:</strong> Responsive design, modern UI, optimized performance<br>
                <strong>Status:</strong> Ready for deployment
              </div>
            </div>
            
            <div class="links">
              <h3>📁 Your Resources:</h3>
              {{#if repoUrl}}<a href="{{repoUrl}}">🔗 GitHub Repository</a>{{/if}}
              {{#if deployUrl}}<a href="{{deployUrl}}">🚀 Live Application</a>{{/if}}
              {{#if downloadUrl}}<a href="{{downloadUrl}}">📦 Download Code</a>{{/if}}
            </div>
            
            <p>Your application is now ready to customize and deploy. You can access the source code, make modifications, and start building your business around it.</p>
            
            <div class="cta">
              <a href="{{repoUrl || downloadUrl}}">Access Your Code</a>
            </div>
          </div>
          <div class="footer">
            <p>Ready to launch your next big idea? 🚀</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Code Generated! 💻

Hi {{name}},

Excellent! Your {{appName}} clone has been successfully generated. Our AI has created a production-ready application with modern best practices.

🛠️ Generated Application:
• Framework: {{framework}}
• Features: Responsive design, modern UI, optimized performance
• Status: Ready for deployment

📁 Your Resources:
{{#if repoUrl}}• GitHub Repository: {{repoUrl}}{{/if}}
{{#if deployUrl}}• Live Application: {{deployUrl}}{{/if}}
{{#if downloadUrl}}• Download Code: {{downloadUrl}}{{/if}}

Your application is now ready to customize and deploy. You can access the source code, make modifications, and start building your business around it.

Ready to launch your next big idea? 🚀
    `
  },

  deploymentSuccess: {
    id: 'deploymentSuccess',
    name: 'Deployment Success',
    category: 'transactional',
    variables: ['name', 'appName', 'deployUrl', 'repoUrl', 'domain', 'buildTime'],
    subject: 'Your {{appName}} is live! 🎉',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Deployment Success</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .deployment-info { background-color: #fffbeb; border: 1px solid #fed7aa; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .deployment-info h3 { color: #92400e; margin-top: 0; margin-bottom: 16px; }
          .url-box { background-color: #f3f4f6; border: 1px solid #d1d5db; padding: 16px; border-radius: 6px; margin: 16px 0; text-align: center; }
          .url-box a { color: #1d4ed8; font-weight: 600; font-size: 18px; text-decoration: none; }
          .stats { display: flex; justify-content: space-between; margin: 16px 0; }
          .stat { text-align: center; }
          .stat-value { font-size: 24px; font-weight: 700; color: #d97706; }
          .stat-label { color: #6b7280; font-size: 14px; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 8px 8px 0; }
          .cta a.secondary { background: #ffffff; color: #d97706; border: 2px solid #f59e0b; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Deployment Successful! 🎉</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>Fantastic news! Your <strong>{{appName}}</strong> application has been successfully deployed and is now live on the internet.</p>
            
            <div class="deployment-info">
              <h3>🚀 Your Live Application</h3>
              <div class="url-box">
                <a href="{{deployUrl}}" target="_blank">{{domain || deployUrl}}</a>
              </div>
              <div class="stats">
                <div class="stat">
                  <div class="stat-value">✅</div>
                  <div class="stat-label">Deployed</div>
                </div>
                <div class="stat">
                  <div class="stat-value">{{buildTime}}</div>
                  <div class="stat-label">Build Time</div>
                </div>
                <div class="stat">
                  <div class="stat-value">🌍</div>
                  <div class="stat-label">Global CDN</div>
                </div>
              </div>
            </div>
            
            <p>Your application is now accessible to users worldwide with automatic HTTPS, global CDN, and optimized performance. You can start sharing it with your audience or continue developing new features.</p>
            
            <div class="cta">
              <a href="{{deployUrl}}" target="_blank">Visit Your App</a>
              <a href="{{repoUrl}}" class="secondary">View Source Code</a>
            </div>
            
            <p><strong>Next Steps:</strong></p>
            <ul>
              <li>Share your app with friends and potential users</li>
              <li>Set up analytics to track user engagement</li>
              <li>Consider adding custom domain and branding</li>
              <li>Plan your monetization strategy</li>
            </ul>
          </div>
          <div class="footer">
            <p>Congratulations on launching your application! 🚀</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Deployment Successful! 🎉

Hi {{name}},

Fantastic news! Your {{appName}} application has been successfully deployed and is now live on the internet.

🚀 Your Live Application: {{deployUrl}}

Your application is now accessible to users worldwide with automatic HTTPS, global CDN, and optimized performance. You can start sharing it with your audience or continue developing new features.

Next Steps:
• Share your app with friends and potential users
• Set up analytics to track user engagement  
• Consider adding custom domain and branding
• Plan your monetization strategy

Visit Your App: {{deployUrl}}
View Source Code: {{repoUrl}}

Congratulations on launching your application! 🚀
    `
  },

  deploymentFailed: {
    id: 'deploymentFailed',
    name: 'Deployment Failed',
    category: 'transactional',
    variables: ['name', 'appName', 'error', 'supportUrl', 'repoUrl', 'retryUrl'],
    subject: 'Deployment issue with {{appName}} - We\'re here to help',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Deployment Issue</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .error-info { background-color: #fef2f2; border: 1px solid #fecaca; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .error-info h3 { color: #991b1b; margin-top: 0; margin-bottom: 16px; }
          .error-message { background-color: #f3f4f6; padding: 16px; border-radius: 6px; font-family: monospace; font-size: 14px; color: #374151; }
          .solutions { background-color: #f0f9ff; border: 1px solid #bae6fd; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .solutions h3 { color: #0c4a6e; margin-top: 0; margin-bottom: 16px; }
          .solutions ul { margin: 0; padding-left: 20px; }
          .solutions li { color: #374151; margin-bottom: 8px; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 8px 8px 0; }
          .cta a.secondary { background: #ffffff; color: #2563eb; border: 2px solid #3b82f6; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Deployment Issue</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>We encountered an issue while deploying your <strong>{{appName}}</strong> application. Don't worry - this happens sometimes, and we're here to help you resolve it quickly.</p>
            
            <div class="error-info">
              <h3>🔍 What Happened</h3>
              <div class="error-message">{{error}}</div>
            </div>
            
            <div class="solutions">
              <h3>💡 How to Fix This</h3>
              <ul>
                <li><strong>Try Again:</strong> Many deployment issues are temporary and resolve on retry</li>
                <li><strong>Check Dependencies:</strong> Ensure all required packages are properly configured</li>
                <li><strong>Review Build Settings:</strong> Verify your build configuration matches your framework</li>
                <li><strong>Contact Support:</strong> Our team can help diagnose and fix complex issues</li>
              </ul>
            </div>
            
            <p>Your source code is safely stored in your GitHub repository, so no work has been lost. You can retry the deployment or reach out to our support team for assistance.</p>
            
            <div class="cta">
              <a href="{{retryUrl}}">Retry Deployment</a>
              <a href="{{supportUrl}}" class="secondary">Get Support</a>
            </div>
          </div>
          <div class="footer">
            <p>We're committed to getting your application deployed successfully!</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Deployment Issue

Hi {{name}},

We encountered an issue while deploying your {{appName}} application. Don't worry - this happens sometimes, and we're here to help you resolve it quickly.

🔍 What Happened:
{{error}}

💡 How to Fix This:
• Try Again: Many deployment issues are temporary and resolve on retry
• Check Dependencies: Ensure all required packages are properly configured
• Review Build Settings: Verify your build configuration matches your framework  
• Contact Support: Our team can help diagnose and fix complex issues

Your source code is safely stored in your GitHub repository, so no work has been lost. You can retry the deployment or reach out to our support team for assistance.

Retry Deployment: {{retryUrl}}
Get Support: {{supportUrl}}

We're committed to getting your application deployed successfully!
    `
  },

  subscriptionWelcome: {
    id: 'subscriptionWelcome',
    name: 'Subscription Welcome',
    category: 'transactional',
    variables: ['name', 'planName', 'features', 'billingAmount', 'nextBillingDate', 'dashboardUrl'],
    subject: 'Welcome to CloneGPT {{planName}}! 🎉',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Subscription Welcome</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .plan-info { background-color: #f0f9ff; border: 1px solid #bae6fd; padding: 24px; border-radius: 8px; margin: 24px 0; }
          .plan-info h3 { color: #0c4a6e; margin-top: 0; margin-bottom: 16px; }
          .plan-name { font-size: 24px; font-weight: 700; color: #0891b2; text-align: center; margin-bottom: 16px; }
          .billing-info { background-color: #f8fafc; padding: 16px; border-radius: 6px; margin: 16px 0; }
          .billing-info strong { color: #374151; }
          .features-list { margin: 16px 0; }
          .features-list ul { margin: 0; padding-left: 20px; }
          .features-list li { color: #374151; margin-bottom: 8px; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to {{planName}}! 🎉</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>Thank you for upgrading to CloneGPT {{planName}}! You now have access to our most powerful features and can take your app cloning to the next level.</p>
            
            <div class="plan-info">
              <div class="plan-name">{{planName}} Plan</div>
              <div class="billing-info">
                <strong>Billing:</strong> ${{billingAmount}} per month<br>
                <strong>Next Billing Date:</strong> {{nextBillingDate}}
              </div>
              <div class="features-list">
                <h4>Your New Features:</h4>
                <ul>
                  {{#each features}}
                  <li>{{this}}</li>
                  {{/each}}
                </ul>
              </div>
            </div>
            
            <p>You can now access all these premium features from your dashboard. Start exploring the advanced capabilities and create even more sophisticated applications.</p>
            
            <div class="cta">
              <a href="{{dashboardUrl}}">Explore Your Dashboard</a>
            </div>
            
            <p>If you have any questions about your new plan or need help getting started with the premium features, our support team is here to help.</p>
          </div>
          <div class="footer">
            <p>Thank you for choosing CloneGPT {{planName}}!</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Welcome to {{planName}}! 🎉

Hi {{name}},

Thank you for upgrading to CloneGPT {{planName}}! You now have access to our most powerful features and can take your app cloning to the next level.

{{planName}} Plan
Billing: ${{billingAmount}} per month
Next Billing Date: {{nextBillingDate}}

Your New Features:
{{#each features}}
• {{this}}
{{/each}}

You can now access all these premium features from your dashboard. Start exploring the advanced capabilities and create even more sophisticated applications.

Explore Your Dashboard: {{dashboardUrl}}

If you have any questions about your new plan or need help getting started with the premium features, our support team is here to help.

Thank you for choosing CloneGPT {{planName}}!
    `
  },

  passwordReset: {
    id: 'passwordReset',
    name: 'Password Reset',
    category: 'transactional',
    variables: ['name', 'resetUrl', 'expiresIn'],
    subject: 'Reset your CloneGPT password',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); padding: 40px 20px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 600; }
          .content { padding: 40px 20px; }
          .content h2 { color: #1a202c; font-size: 24px; margin-bottom: 16px; }
          .content p { color: #4a5568; line-height: 1.6; margin-bottom: 16px; }
          .security-notice { background-color: #fef3c7; border: 1px solid #fcd34d; padding: 16px; border-radius: 6px; margin: 24px 0; }
          .security-notice p { color: #92400e; margin: 0; font-size: 14px; }
          .cta { text-align: center; margin: 32px 0; }
          .cta a { background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block; }
          .footer { background-color: #f7fafc; padding: 24px 20px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset</h1>
          </div>
          <div class="content">
            <h2>Hi {{name}},</h2>
            <p>We received a request to reset your CloneGPT password. If you made this request, click the button below to create a new password.</p>
            
            <div class="cta">
              <a href="{{resetUrl}}">Reset Password</a>
            </div>
            
            <div class="security-notice">
              <p><strong>Security Notice:</strong> This link will expire in {{expiresIn}}. If you didn't request this password reset, you can safely ignore this email.</p>
            </div>
            
            <p>For security reasons, this link can only be used once and will expire automatically. If you need to reset your password again, please request a new reset link.</p>
          </div>
          <div class="footer">
            <p>If you have any questions, contact our support team.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Password Reset

Hi {{name}},

We received a request to reset your CloneGPT password. If you made this request, click the link below to create a new password.

Reset Password: {{resetUrl}}

Security Notice: This link will expire in {{expiresIn}}. If you didn't request this password reset, you can safely ignore this email.

For security reasons, this link can only be used once and will expire automatically. If you need to reset your password again, please request a new reset link.

If you have any questions, contact our support team.
    `
  }
};

export function getTemplate(id: string): EmailTemplate | null {
  return EMAIL_TEMPLATES[id] || null;
}

export function getAllTemplates(): EmailTemplate[] {
  return Object.values(EMAIL_TEMPLATES);
}

export function getTemplatesByCategory(category: EmailTemplate['category']): EmailTemplate[] {
  return Object.values(EMAIL_TEMPLATES).filter(template => template.category === category);
}

export function validateTemplateVariables(template: EmailTemplate, variables: Record<string, any>): string[] {
  const missingVariables: string[] = [];
  
  for (const variable of template.variables) {
    if (!(variable in variables) || variables[variable] === undefined || variables[variable] === null) {
      missingVariables.push(variable);
    }
  }
  
  return missingVariables;
}

export function renderTemplate(template: EmailTemplate, variables: Record<string, any>): { html: string; text: string; subject: string } {
  const missingVars = validateTemplateVariables(template, variables);
  if (missingVars.length > 0) {
    throw new Error(`Missing template variables: ${missingVars.join(', ')}`);
  }

  const replaceVariables = (content: string): string => {
    return content.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return variables[key] !== undefined ? String(variables[key]) : match;
    });
  };

  // Handle Handlebars-style conditionals (basic implementation)
  const handleConditionals = (content: string): string => {
    return content.replace(/\{\{#if (\w+)\}\}(.*?)\{\{\/if\}\}/gs, (match, condition, innerContent) => {
      return variables[condition] ? innerContent : '';
    });
  };

  // Handle Handlebars-style each loops (basic implementation)
  const handleEach = (content: string): string => {
    return content.replace(/\{\{#each (\w+)\}\}(.*?)\{\{\/each\}\}/gs, (match, arrayName, innerContent) => {
      const array = variables[arrayName];
      if (Array.isArray(array)) {
        return array.map(item => innerContent.replace(/\{\{this\}\}/g, String(item))).join('');
      }
      return '';
    });
  };

  let html = template.html;
  let text = template.text;
  let subject = template.subject;

  // Process conditionals and loops first
  html = handleConditionals(html);
  html = handleEach(html);
  text = handleConditionals(text);
  text = handleEach(text);

  // Then replace variables
  html = replaceVariables(html);
  text = replaceVariables(text);
  subject = replaceVariables(subject);

  return { html, text, subject };
}