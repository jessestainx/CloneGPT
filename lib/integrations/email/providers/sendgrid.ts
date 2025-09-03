import { EmailProvider, EmailData, EmailResult, EmailAnalytics } from '../types';

export class SendGridProvider implements EmailProvider {
  name = 'sendgrid';
  private apiKey: string;
  private baseUrl = 'https://api.sendgrid.com/v3';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async send(data: EmailData): Promise<EmailResult> {
    try {
      const personalizations = [{
        to: Array.isArray(data.to) 
          ? data.to.map(email => ({ email }))
          : [{ email: data.to }],
        cc: data.cc ? (Array.isArray(data.cc) 
          ? data.cc.map(email => ({ email }))
          : [{ email: data.cc }]) : undefined,
        bcc: data.bcc ? (Array.isArray(data.bcc) 
          ? data.bcc.map(email => ({ email }))
          : [{ email: data.bcc }]) : undefined,
        subject: data.subject,
      }];

      const payload = {
        personalizations,
        from: { 
          email: data.from || 'noreply@clonegpt.com',
          name: 'CloneGPT'
        },
        reply_to: data.replyTo ? { email: data.replyTo } : undefined,
        content: [
          ...(data.text ? [{ type: 'text/plain', value: data.text }] : []),
          ...(data.html ? [{ type: 'text/html', value: data.html }] : []),
        ],
        attachments: data.attachments?.map(att => ({
          filename: att.filename,
          content: Buffer.isBuffer(att.content) 
            ? att.content.toString('base64')
            : Buffer.from(att.content).toString('base64'),
          type: att.contentType,
          content_id: att.cid,
          disposition: 'attachment',
        })),
        headers: data.headers,
        categories: data.tags,
        custom_args: data.metadata,
      };

      const response = await fetch(`${this.baseUrl}/mail/send`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`SendGrid API error: ${response.status} - ${errorText}`);
      }

      // SendGrid returns 202 with no body on success
      const messageId = response.headers.get('x-message-id') || `sg-${Date.now()}`;

      return {
        success: true,
        messageId,
        provider: this.name,
        timestamp: new Date(),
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
    try {
      const response = await fetch(`${this.baseUrl}/user/profile`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  async getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics> {
    try {
      const params = new URLSearchParams();
      
      if (dateRange) {
        params.append('start_date', dateRange.from.toISOString().split('T')[0]);
        params.append('end_date', dateRange.to.toISOString().split('T')[0]);
      }
      
      if (templateId) {
        params.append('categories', templateId);
      }

      const response = await fetch(`${this.baseUrl}/stats?${params}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error(`SendGrid stats API error: ${response.status}`);
      }

      const stats = await response.json();
      
      // Aggregate stats from the response
      const aggregated = stats.reduce((acc: any, stat: any) => {
        acc.sent += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.requests || 0), 0);
        acc.delivered += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.delivered || 0), 0);
        acc.opened += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.unique_opens || 0), 0);
        acc.clicked += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.unique_clicks || 0), 0);
        acc.bounced += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.bounces || 0), 0);
        acc.complained += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.spam_reports || 0), 0);
        acc.unsubscribed += stat.stats.reduce((sum: number, s: any) => sum + (s.metrics?.unsubscribes || 0), 0);
        return acc;
      }, {
        sent: 0,
        delivered: 0,
        opened: 0,
        clicked: 0,
        bounced: 0,
        complained: 0,
        unsubscribed: 0,
      });

      return aggregated;
    } catch (error) {
      // Return empty analytics if API call fails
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
  }
}