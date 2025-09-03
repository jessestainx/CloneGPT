import { EmailProvider, EmailData, EmailResult, EmailAnalytics } from '../types';

export class ResendProvider implements EmailProvider {
  name = 'resend';
  private apiKey: string;
  private baseUrl = 'https://api.resend.com';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async send(data: EmailData): Promise<EmailResult> {
    try {
      const payload = {
        from: data.from || 'CloneGPT <noreply@clonegpt.com>',
        to: Array.isArray(data.to) ? data.to : [data.to],
        cc: data.cc ? (Array.isArray(data.cc) ? data.cc : [data.cc]) : undefined,
        bcc: data.bcc ? (Array.isArray(data.bcc) ? data.bcc : [data.bcc]) : undefined,
        reply_to: data.replyTo,
        subject: data.subject,
        html: data.html,
        text: data.text,
        attachments: data.attachments?.map(att => ({
          filename: att.filename,
          content: att.content,
          content_type: att.contentType,
          cid: att.cid,
        })),
        headers: data.headers,
        tags: data.tags?.map(tag => ({ name: 'category', value: tag })),
      };

      const response = await fetch(`${this.baseUrl}/emails`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || `Resend API error: ${response.status}`);
      }

      return {
        success: true,
        messageId: result.id,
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
      const response = await fetch(`${this.baseUrl}/domains`, {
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
    // Resend doesn't provide detailed analytics via API yet
    // This would need to be implemented when they add analytics endpoints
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