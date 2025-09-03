import { EmailData, EmailTemplate } from './types';
import { getTemplate, renderTemplate } from './templates';
import { MockEmailProvider } from './providers/mock';
import { getEmailService } from './service';

export interface EmailPreview {
  id: string;
  templateId: string;
  variables: Record<string, any>;
  rendered: {
    subject: string;
    html: string;
    text: string;
  };
  recipient: string;
  createdAt: Date;
}

export interface EmailTestScenario {
  name: string;
  description: string;
  templateId: string;
  variables: Record<string, any>;
  recipient: string;
  expectedOutcome: 'success' | 'failure';
}

export class EmailDevTools {
  private mockProvider: MockEmailProvider;
  private previews: Map<string, EmailPreview> = new Map();
  private testScenarios: EmailTestScenario[] = [];

  constructor() {
    this.mockProvider = new MockEmailProvider();
    this.setupTestScenarios();
  }

  private setupTestScenarios(): void {
    this.testScenarios = [
      {
        name: 'Welcome Email - New User',
        description: 'Test welcome email for a new user registration',
        templateId: 'welcome',
        variables: {
          name: 'John Doe',
          dashboardUrl: 'http://localhost:3000/dashboard',
          supportEmail: 'support@clonegpt.com',
        },
        recipient: 'john.doe@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Analysis Complete - High Score',
        description: 'Test analysis complete email with high opportunity score',
        templateId: 'analysisComplete',
        variables: {
          name: 'Jane Smith',
          appName: 'Instagram Clone',
          score: 9,
          category: 'Social Media',
          timeToMarket: '2-3 weeks',
          analysisUrl: 'http://localhost:3000/analysis/123',
          generateUrl: 'http://localhost:3000/generate/123',
        },
        recipient: 'jane.smith@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Code Generated - React App',
        description: 'Test code generation notification for React application',
        templateId: 'codeGenerated',
        variables: {
          name: 'Bob Wilson',
          appName: 'E-commerce Platform',
          framework: 'React + Next.js',
          repoUrl: 'https://github.com/user/ecommerce-clone',
          deployUrl: 'https://ecommerce-clone.vercel.app',
          downloadUrl: 'http://localhost:3000/download/456',
        },
        recipient: 'bob.wilson@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Deployment Success - Full Stack App',
        description: 'Test successful deployment notification',
        templateId: 'deploymentSuccess',
        variables: {
          name: 'Alice Johnson',
          appName: 'Task Management App',
          deployUrl: 'https://taskmanager-clone.vercel.app',
          repoUrl: 'https://github.com/user/taskmanager-clone',
          domain: 'taskmanager-clone.vercel.app',
          buildTime: '1m 45s',
        },
        recipient: 'alice.johnson@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Deployment Failed - Build Error',
        description: 'Test deployment failure notification',
        templateId: 'deploymentFailed',
        variables: {
          name: 'Charlie Brown',
          appName: 'Blog Platform',
          error: 'Build failed: Module not found: Error: Can\'t resolve \'./missing-component\'',
          supportUrl: 'http://localhost:3000/support',
          repoUrl: 'https://github.com/user/blog-clone',
          retryUrl: 'http://localhost:3000/deploy/789',
        },
        recipient: 'charlie.brown@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Subscription Welcome - Pro Plan',
        description: 'Test subscription welcome email for Pro plan',
        templateId: 'subscriptionWelcome',
        variables: {
          name: 'Diana Prince',
          planName: 'Pro',
          features: [
            'Unlimited app analysis',
            'Advanced code generation',
            'Priority deployment',
            'Custom domains',
            'Email support',
          ],
          billingAmount: 29,
          nextBillingDate: 'March 15, 2024',
          dashboardUrl: 'http://localhost:3000/dashboard',
        },
        recipient: 'diana.prince@example.com',
        expectedOutcome: 'success',
      },
      {
        name: 'Password Reset - Security',
        description: 'Test password reset email',
        templateId: 'passwordReset',
        variables: {
          name: 'Eve Adams',
          resetUrl: 'http://localhost:3000/reset-password?token=abc123',
          expiresIn: '1 hour',
        },
        recipient: 'eve.adams@example.com',
        expectedOutcome: 'success',
      },
    ];
  }

  // Email preview functionality
  async createPreview(
    templateId: string,
    variables: Record<string, any>,
    recipient: string = 'preview@example.com'
  ): Promise<EmailPreview | null> {
    try {
      const template = await getTemplate(templateId);
      if (!template) {
        throw new Error(`Template not found: ${templateId}`);
      }

      const rendered = await renderTemplate(template, variables);
      const previewId = `preview-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      const preview: EmailPreview = {
        id: previewId,
        templateId,
        variables,
        rendered,
        recipient,
        createdAt: new Date(),
      };

      this.previews.set(previewId, preview);
      return preview;
    } catch (error) {
      console.error('Error creating email preview:', error);
      return null;
    }
  }

  getPreview(previewId: string): EmailPreview | null {
    return this.previews.get(previewId) || null;
  }

  getAllPreviews(): EmailPreview[] {
    return Array.from(this.previews.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  deletePreview(previewId: string): boolean {
    return this.previews.delete(previewId);
  }

  clearPreviews(): void {
    this.previews.clear();
  }

  // Test scenario functionality
  getTestScenarios(): EmailTestScenario[] {
    return [...this.testScenarios];
  }

  async runTestScenario(scenarioName: string): Promise<{
    success: boolean;
    scenario: EmailTestScenario;
    result?: any;
    error?: string;
  }> {
    const scenario = this.testScenarios.find(s => s.name === scenarioName);
    if (!scenario) {
      return {
        success: false,
        scenario: {} as EmailTestScenario,
        error: `Test scenario not found: ${scenarioName}`,
      };
    }

    try {
      const emailService = getEmailService();
      const result = await emailService.sendEmail(
        scenario.templateId,
        { to: scenario.recipient },
        scenario.variables
      );

      const success = scenario.expectedOutcome === 'success' ? result.success : !result.success;

      return {
        success,
        scenario,
        result,
      };
    } catch (error) {
      return {
        success: false,
        scenario,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async runAllTestScenarios(): Promise<Array<{
    success: boolean;
    scenario: EmailTestScenario;
    result?: any;
    error?: string;
  }>> {
    const results = [];
    
    for (const scenario of this.testScenarios) {
      const result = await this.runTestScenario(scenario.name);
      results.push(result);
      
      // Add small delay between tests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return results;
  }

  // Email template testing
  async testTemplate(templateId: string, variables: Record<string, any>): Promise<{
    valid: boolean;
    rendered?: { subject: string; html: string; text: string };
    errors: string[];
  }> {
    const errors: string[] = [];

    try {
      const template = await getTemplate(templateId);
      if (!template) {
        errors.push(`Template not found: ${templateId}`);
        return { valid: false, errors };
      }

      // Check for missing variables
      const missingVars = template.variables.filter(
        variable => !(variable in variables) || variables[variable] === undefined || variables[variable] === null
      );

      if (missingVars.length > 0) {
        errors.push(`Missing variables: ${missingVars.join(', ')}`);
      }

      // Try to render template
      const rendered = await renderTemplate(template, variables);

      // Basic validation
      if (!rendered.subject.trim()) {
        errors.push('Subject is empty');
      }

      if (!rendered.html.trim()) {
        errors.push('HTML content is empty');
      }

      if (!rendered.text.trim()) {
        errors.push('Text content is empty');
      }

      return {
        valid: errors.length === 0,
        rendered: errors.length === 0 ? rendered : undefined,
        errors,
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Unknown error');
      return { valid: false, errors };
    }
  }

  // Mock provider utilities
  getMockProvider(): MockEmailProvider {
    return this.mockProvider;
  }

  getSentEmails(): Array<{ data: EmailData; messageId: string; timestamp: Date }> {
    return this.mockProvider.getSentEmails();
  }

  getLastSentEmail(): { data: EmailData; messageId: string; timestamp: Date } | null {
    return this.mockProvider.getLastSentEmail();
  }

  clearSentEmails(): void {
    this.mockProvider.clearSentEmails();
  }

  // Development utilities
  generateHtmlPreview(preview: EmailPreview): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Email Preview: ${preview.templateId}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
    .preview-container { max-width: 800px; margin: 0 auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .preview-header { background: #2563eb; color: white; padding: 20px; }
    .preview-header h1 { margin: 0; font-size: 24px; }
    .preview-meta { background: #f8fafc; padding: 15px; border-bottom: 1px solid #e2e8f0; }
    .preview-meta div { margin-bottom: 5px; }
    .preview-content { padding: 0; }
    .preview-tabs { display: flex; background: #f1f5f9; }
    .preview-tab { padding: 10px 20px; cursor: pointer; border: none; background: none; }
    .preview-tab.active { background: white; border-bottom: 2px solid #2563eb; }
    .preview-pane { padding: 20px; display: none; }
    .preview-pane.active { display: block; }
    .text-content { white-space: pre-wrap; font-family: monospace; background: #f8fafc; padding: 15px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="preview-container">
    <div class="preview-header">
      <h1>📧 Email Preview</h1>
    </div>
    <div class="preview-meta">
      <div><strong>Template:</strong> ${preview.templateId}</div>
      <div><strong>Subject:</strong> ${preview.rendered.subject}</div>
      <div><strong>To:</strong> ${preview.recipient}</div>
      <div><strong>Created:</strong> ${preview.createdAt.toLocaleString()}</div>
    </div>
    <div class="preview-tabs">
      <button class="preview-tab active" onclick="showTab('html')">HTML</button>
      <button class="preview-tab" onclick="showTab('text')">Text</button>
      <button class="preview-tab" onclick="showTab('variables')">Variables</button>
    </div>
    <div id="html-pane" class="preview-pane active">
      ${preview.rendered.html}
    </div>
    <div id="text-pane" class="preview-pane">
      <div class="text-content">${preview.rendered.text}</div>
    </div>
    <div id="variables-pane" class="preview-pane">
      <pre>${JSON.stringify(preview.variables, null, 2)}</pre>
    </div>
  </div>
  
  <script>
    function showTab(tabName) {
      // Hide all panes
      document.querySelectorAll('.preview-pane').forEach(pane => {
        pane.classList.remove('active');
      });
      
      // Remove active class from all tabs
      document.querySelectorAll('.preview-tab').forEach(tab => {
        tab.classList.remove('active');
      });
      
      // Show selected pane and activate tab
      document.getElementById(tabName + '-pane').classList.add('active');
      event.target.classList.add('active');
    }
  </script>
</body>
</html>
    `;
  }

  // Console logging utilities for development
  logEmailPreview(preview: EmailPreview): void {
    console.log('\n' + '='.repeat(80));
    console.log(`📧 EMAIL PREVIEW: ${preview.templateId}`);
    console.log('='.repeat(80));
    console.log(`Subject: ${preview.rendered.subject}`);
    console.log(`To: ${preview.recipient}`);
    console.log(`Created: ${preview.createdAt.toLocaleString()}`);
    console.log('\n--- VARIABLES ---');
    console.log(JSON.stringify(preview.variables, null, 2));
    console.log('\n--- TEXT CONTENT ---');
    console.log(preview.rendered.text);
    console.log('\n--- HTML CONTENT ---');
    console.log(preview.rendered.html.substring(0, 500) + '...[truncated]');
    console.log('='.repeat(80) + '\n');
  }

  // Statistics and reporting
  getDevStats(): {
    totalPreviews: number;
    totalTestScenarios: number;
    sentEmails: number;
    recentActivity: Array<{
      type: 'preview' | 'test' | 'email';
      timestamp: Date;
      details: string;
    }>;
  } {
    const sentEmails = this.getSentEmails();
    const recentActivity = [
      ...Array.from(this.previews.values()).map(p => ({
        type: 'preview' as const,
        timestamp: p.createdAt,
        details: `Preview created for ${p.templateId}`,
      })),
      ...sentEmails.map(e => ({
        type: 'email' as const,
        timestamp: e.timestamp,
        details: `Email sent to ${e.data.to}`,
      })),
    ].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 10);

    return {
      totalPreviews: this.previews.size,
      totalTestScenarios: this.testScenarios.length,
      sentEmails: sentEmails.length,
      recentActivity,
    };
  }
}

// Singleton instance
let emailDevToolsInstance: EmailDevTools | null = null;

export function getEmailDevTools(): EmailDevTools {
  if (!emailDevToolsInstance) {
    emailDevToolsInstance = new EmailDevTools();
  }
  return emailDevToolsInstance;
}

// Export for convenience
export const emailDevTools = getEmailDevTools();