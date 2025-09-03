import { EmailProvider, EmailData, EmailResult, EmailAnalytics } from '../types';
import { writeFileSync, existsSync, mkdirSync, appendFileSync } from 'fs';
import { join } from 'path';

interface MockEmailLog {
  id: string;
  timestamp: Date;
  to: string | string[];
  from?: string;
  subject: string;
  html?: string;
  text?: string;
  attachments?: any[];
  status: 'sent' | 'failed' | 'queued' | 'delivered' | 'opened' | 'clicked' | 'bounced';
  error?: string;
  metadata?: Record<string, any>;
  tags?: string[];
  templateId?: string;
  deliveredAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;
  bouncedAt?: Date;
}

interface MockEmailStats {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
}

export class MockEmailProvider implements EmailProvider {
  name = 'mock';
  private emailLogs: MockEmailLog[] = [];
  private logDirectory: string;
  private enableConsoleLogging: boolean;
  private enableFileLogging: boolean;
  private enablePreview: boolean;
  private fromEmail: string;
  private failureRate: number;
  private deliveryDelay: number;
  private openRate: number;
  private clickRate: number;
  private bounceRate: number;

  private readonly MAX_LOGS = 10000;

  constructor(options: {
    logDirectory?: string;
    enableConsoleLogging?: boolean;
    enableFileLogging?: boolean;
    enablePreview?: boolean;
    fromEmail?: string;
    failureRate?: number;
    deliveryDelay?: number;
    openRate?: number;
    clickRate?: number;
    bounceRate?: number;
  } = {}) {
    this.logDirectory = options.logDirectory || join(process.cwd(), 'logs', 'emails');
    this.enableConsoleLogging = options.enableConsoleLogging !== false;
    this.enableFileLogging = options.enableFileLogging !== false;
    this.enablePreview = options.enablePreview !== false;
    this.fromEmail = options.fromEmail || 'noreply@clonegpt.com';
    this.failureRate = options.failureRate || 0.02; // 2% failure rate
    this.deliveryDelay = options.deliveryDelay || 1000; // 1 second delay
    this.openRate = options.openRate || 0.25; // 25% open rate
    this.clickRate = options.clickRate || 0.05; // 5% click rate
    this.bounceRate = options.bounceRate || 0.01; // 1% bounce rate

    this.ensureLogDirectory();
    this.generateMockHistory();
  }

  private ensureLogDirectory(): void {
    if (this.enableFileLogging && !existsSync(this.logDirectory)) {
      mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  private generateMockHistory(): void {
    // Generate some historical email data for analytics
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    for (let i = 0; i < 100; i++) {
      const timestamp = new Date(thirtyDaysAgo.getTime() + Math.random() * (now.getTime() - thirtyDaysAgo.getTime()));
      const emailId = this.generateEmailId();
      
      const logEntry: MockEmailLog = {
        id: emailId,
        timestamp,
        to: `user${i + 1}@example.com`,
        from: this.fromEmail,
        subject: `Mock Email ${i + 1}`,
        html: `<p>Mock email content ${i + 1}</p>`,
        text: `Mock email content ${i + 1}`,
        status: 'sent',
        templateId: ['welcome', 'analysisComplete', 'codeGenerated', 'deploymentSuccess'][Math.floor(Math.random() * 4)],
        metadata: {
          historical: true,
          mockIndex: i,
        },
        tags: ['mock', 'historical'],
      };

      // Simulate delivery
      if (Math.random() > this.bounceRate) {
        logEntry.status = 'delivered';
        logEntry.deliveredAt = new Date(timestamp.getTime() + Math.random() * 60000); // Delivered within 1 minute

        // Simulate opens
        if (Math.random() < this.openRate) {
          logEntry.status = 'opened';
          logEntry.openedAt = new Date(logEntry.deliveredAt.getTime() + Math.random() * 24 * 60 * 60 * 1000); // Opened within 24 hours

          // Simulate clicks
          if (Math.random() < this.clickRate / this.openRate) { // Click rate relative to opens
            logEntry.status = 'clicked';
            logEntry.clickedAt = new Date(logEntry.openedAt.getTime() + Math.random() * 60 * 60 * 1000); // Clicked within 1 hour of opening
          }
        }
      } else {
        logEntry.status = 'bounced';
        logEntry.bouncedAt = new Date(timestamp.getTime() + Math.random() * 60000);
        logEntry.error = 'Email address does not exist';
      }

      this.emailLogs.push(logEntry);
    }

    console.log(`📧 Mock Email Provider initialized with ${this.emailLogs.length} historical emails`);
  }

  async send(data: EmailData): Promise<EmailResult> {
    try {
      const emailId = this.generateEmailId();
      const timestamp = new Date();

      // Simulate random failures
      const shouldFail = Math.random() < this.failureRate;
      
      const logEntry: MockEmailLog = {
        id: emailId,
        timestamp,
        to: data.to,
        from: data.from || this.fromEmail,
        subject: data.subject || 'No Subject',
        html: data.html,
        text: data.text,
        attachments: data.attachments,
        status: shouldFail ? 'failed' : 'sent',
        metadata: data.metadata,
        tags: data.tags,
        templateId: data.metadata?.templateId,
      };

      if (shouldFail) {
        const errors = [
          'SMTP connection failed',
          'Invalid recipient address',
          'Message rejected by recipient server',
          'Rate limit exceeded',
          'Authentication failed',
        ];
        logEntry.error = errors[Math.floor(Math.random() * errors.length)];
      }

      this.emailLogs.push(logEntry);
      this.trimLogs();

      // Console logging
      if (this.enableConsoleLogging) {
        this.logToConsole(logEntry);
      }

      // File logging
      if (this.enableFileLogging) {
        await this.logToFile(logEntry);
      }

      // Generate preview
      if (this.enablePreview && logEntry.html) {
        await this.generatePreview(logEntry);
      }

      // Simulate delivery process for successful emails
      if (!shouldFail) {
        this.simulateDeliveryProcess(logEntry);
      }

      return {
        success: !shouldFail,
        messageId: emailId,
        error: logEntry.error,
        provider: this.name,
        timestamp,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: this.name,
        timestamp: new Date(),
      };
    }
  }

  async validateConfig(): Promise<boolean> {
    console.log('📧 [MOCK] Validating email provider configuration');
    
    // Simulate validation delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock validation always passes
    console.log('✅ [MOCK] Email provider configuration is valid');
    return true;
  }

  async getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics> {
    const from = dateRange?.from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = dateRange?.to || new Date();

    let filteredLogs = this.emailLogs.filter(log => 
      log.timestamp >= from && log.timestamp <= to
    );

    if (templateId) {
      filteredLogs = filteredLogs.filter(log => log.templateId === templateId);
    }

    const stats: EmailAnalytics = {
      sent: filteredLogs.filter(log => ['sent', 'delivered', 'opened', 'clicked'].includes(log.status)).length,
      delivered: filteredLogs.filter(log => ['delivered', 'opened', 'clicked'].includes(log.status)).length,
      opened: filteredLogs.filter(log => ['opened', 'clicked'].includes(log.status)).length,
      clicked: filteredLogs.filter(log => log.status === 'clicked').length,
      bounced: filteredLogs.filter(log => log.status === 'bounced').length,
      complained: Math.floor(filteredLogs.length * 0.001), // 0.1% complaint rate
      unsubscribed: Math.floor(filteredLogs.length * 0.002), // 0.2% unsubscribe rate
    };

    return stats;
  }

  // Mock-specific methods
  private simulateDeliveryProcess(logEntry: MockEmailLog): void {
    // Simulate delivery
    setTimeout(() => {
      if (Math.random() > this.bounceRate) {
        logEntry.status = 'delivered';
        logEntry.deliveredAt = new Date();

        // Simulate opens
        setTimeout(() => {
          if (Math.random() < this.openRate) {
            logEntry.status = 'opened';
            logEntry.openedAt = new Date();

            // Simulate clicks
            setTimeout(() => {
              if (Math.random() < this.clickRate / this.openRate) {
                logEntry.status = 'clicked';
                logEntry.clickedAt = new Date();
              }
            }, Math.random() * 60 * 60 * 1000); // Click within 1 hour
          }
        }, Math.random() * 24 * 60 * 60 * 1000); // Open within 24 hours
      } else {
        logEntry.status = 'bounced';
        logEntry.bouncedAt = new Date();
        logEntry.error = 'Email address does not exist';
      }
    }, this.deliveryDelay + Math.random() * 5000); // Delivery delay + random variance
  }

  private logToConsole(logEntry: MockEmailLog): void {
    const recipients = Array.isArray(logEntry.to) ? logEntry.to.join(', ') : logEntry.to;
    const statusEmoji = this.getStatusEmoji(logEntry.status);
    
    console.log(`${statusEmoji} [MOCK EMAIL] ${logEntry.timestamp.toISOString()}`);
    console.log(`   ID: ${logEntry.id}`);
    console.log(`   To: ${recipients}`);
    console.log(`   From: ${logEntry.from}`);
    console.log(`   Subject: ${logEntry.subject}`);
    
    if (logEntry.templateId) {
      console.log(`   Template: ${logEntry.templateId}`);
    }
    
    if (logEntry.tags && logEntry.tags.length > 0) {
      console.log(`   Tags: ${logEntry.tags.join(', ')}`);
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
      const logFile = join(this.logDirectory, `emails-${this.getDateString()}.jsonl`);
      const logData = {
        ...logEntry,
        timestamp: logEntry.timestamp.toISOString(),
        deliveredAt: logEntry.deliveredAt?.toISOString(),
        openedAt: logEntry.openedAt?.toISOString(),
        clickedAt: logEntry.clickedAt?.toISOString(),
        bouncedAt: logEntry.bouncedAt?.toISOString(),
      };
      
      const logLine = JSON.stringify(logData) + '\n';
      appendFileSync(logFile, logLine);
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
        .status-delivered { color: #3b82f6; }
        .status-opened { color: #8b5cf6; }
        .status-clicked { color: #f59e0b; }
        .status-failed { color: #dc2626; }
        .status-bounced { color: #ef4444; }
        .tags { display: inline-flex; gap: 5px; }
        .tag { background: #e5e7eb; padding: 2px 8px; border-radius: 12px; font-size: 12px; }
    </style>
</head>
<body>
    <div class="email-info">
        <h2>📧 Email Preview</h2>
        <div class="info-row"><span class="label">ID:</span> ${logEntry.id}</div>
        <div class="info-row"><span class="label">To:</span> ${Array.isArray(logEntry.to) ? logEntry.to.join(', ') : logEntry.to}</div>
        <div class="info-row"><span class="label">From:</span> ${logEntry.from}</div>
        <div class="info-row"><span class="label">Subject:</span> ${logEntry.subject}</div>
        <div class="info-row"><span class="label">Status:</span> <span class="status-${logEntry.status}">${logEntry.status.toUpperCase()}</span></div>
        <div class="info-row"><span class="label">Timestamp:</span> ${logEntry.timestamp.toISOString()}</div>
        ${logEntry.templateId ? `<div class="info-row"><span class="label">Template:</span> ${logEntry.templateId}</div>` : ''}
        ${logEntry.tags && logEntry.tags.length > 0 ? `
          <div class="info-row">
            <span class="label">Tags:</span> 
            <div class="tags">
              ${logEntry.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
            </div>
          </div>
        ` : ''}
        ${logEntry.deliveredAt ? `<div class="info-row"><span class="label">Delivered:</span> ${logEntry.deliveredAt.toISOString()}</div>` : ''}
        ${logEntry.openedAt ? `<div class="info-row"><span class="label">Opened:</span> ${logEntry.openedAt.toISOString()}</div>` : ''}
        ${logEntry.clickedAt ? `<div class="info-row"><span class="label">Clicked:</span> ${logEntry.clickedAt.toISOString()}</div>` : ''}
        ${logEntry.error ? `<div class="info-row"><span class="label">Error:</span> <span style="color: #dc2626;">${logEntry.error}</span></div>` : ''}
        ${logEntry.attachments && logEntry.attachments.length > 0 ? `<div class="info-row"><span class="label">Attachments:</span> ${logEntry.attachments.length} files</div>` : ''}
    </div>
    <div class="email-content">
        ${logEntry.html}
    </div>
    ${logEntry.text ? `
      <div style="background: white; margin-top: 20px; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h3>Text Version:</h3>
        <pre style="white-space: pre-wrap; font-family: monospace; background: #f8f9fa; padding: 15px; border-radius: 4px;">${logEntry.text}</pre>
      </div>
    ` : ''}
</body>
</html>
      `;

      writeFileSync(previewFile, previewHtml);
      console.log(`📧 [MOCK] Email preview saved: ${previewFile}`);
    } catch (error) {
      console.error('Failed to generate email preview:', error);
    }
  }

  private getStatusEmoji(status: string): string {
    const emojis = {
      sent: '📤',
      delivered: '✅',
      opened: '👀',
      clicked: '🖱️',
      failed: '❌',
      bounced: '⚠️',
      queued: '⏳',
    };
    return emojis[status] || '📧';
  }

  private generateEmailId(): string {
    return `mock_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  private trimLogs(): void {
    if (this.emailLogs.length > this.MAX_LOGS) {
      this.emailLogs = this.emailLogs.slice(-this.MAX_LOGS);
    }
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

  public getStats(): MockEmailStats {
    return {
      sent: this.emailLogs.filter(log => ['sent', 'delivered', 'opened', 'clicked'].includes(log.status)).length,
      delivered: this.emailLogs.filter(log => ['delivered', 'opened', 'clicked'].includes(log.status)).length,
      opened: this.emailLogs.filter(log => ['opened', 'clicked'].includes(log.status)).length,
      clicked: this.emailLogs.filter(log => log.status === 'clicked').length,
      bounced: this.emailLogs.filter(log => log.status === 'bounced').length,
      complained: Math.floor(this.emailLogs.length * 0.001),
      unsubscribed: Math.floor(this.emailLogs.length * 0.002),
    };
  }

  public simulateFailure(rate: number = 0.1): void {
    this.failureRate = Math.max(0, Math.min(1, rate));
    console.log(`📧 [MOCK] Simulating ${rate * 100}% failure rate for future emails`);
  }

  public simulateDeliveryDelay(delay: number = 1000): void {
    this.deliveryDelay = Math.max(0, delay);
    console.log(`📧 [MOCK] Simulating ${delay}ms delivery delay for future emails`);
  }

  public simulateEngagementRates(openRate: number = 0.25, clickRate: number = 0.05): void {
    this.openRate = Math.max(0, Math.min(1, openRate));
    this.clickRate = Math.max(0, Math.min(1, clickRate));
    console.log(`📧 [MOCK] Simulating ${openRate * 100}% open rate and ${clickRate * 100}% click rate`);
  }

  public getRecentActivity(limit: number = 10): MockEmailLog[] {
    return this.emailLogs
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  public getTemplateStats(templateId: string): {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
    openRate: number;
    clickRate: number;
    bounceRate: number;
  } {
    const templateLogs = this.emailLogs.filter(log => log.templateId === templateId);
    const sent = templateLogs.filter(log => ['sent', 'delivered', 'opened', 'clicked'].includes(log.status)).length;
    const delivered = templateLogs.filter(log => ['delivered', 'opened', 'clicked'].includes(log.status)).length;
    const opened = templateLogs.filter(log => ['opened', 'clicked'].includes(log.status)).length;
    const clicked = templateLogs.filter(log => log.status === 'clicked').length;
    const bounced = templateLogs.filter(log => log.status === 'bounced').length;

    return {
      sent,
      delivered,
      opened,
      clicked,
      bounced,
      openRate: delivered > 0 ? opened / delivered : 0,
      clickRate: opened > 0 ? clicked / opened : 0,
      bounceRate: sent > 0 ? bounced / sent : 0,
    };
  }

  public simulateWebhookEvent(emailId: string, event: 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'unsubscribed'): void {
    const logEntry = this.emailLogs.find(log => log.id === emailId);
    if (!logEntry) {
      console.warn(`📧 [MOCK] Email not found for webhook simulation: ${emailId}`);
      return;
    }

    const now = new Date();
    
    switch (event) {
      case 'delivered':
        logEntry.status = 'delivered';
        logEntry.deliveredAt = now;
        break;
      case 'opened':
        logEntry.status = 'opened';
        logEntry.openedAt = now;
        break;
      case 'clicked':
        logEntry.status = 'clicked';
        logEntry.clickedAt = now;
        break;
      case 'bounced':
        logEntry.status = 'bounced';
        logEntry.bouncedAt = now;
        logEntry.error = 'Simulated bounce event';
        break;
    }

    console.log(`📧 [MOCK] Webhook event simulated: ${event} for ${emailId}`);
  }
}