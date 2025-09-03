export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  html: string;
  text: string;
  variables: string[];
  category: 'transactional' | 'marketing' | 'system';
}

export interface EmailData {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
  subject?: string;
  html?: string;
  text?: string;
  attachments?: EmailAttachment[];
  headers?: Record<string, string>;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
  cid?: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  provider?: string;
  timestamp: Date;
}

export interface EmailAnalytics {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
}

export interface EmailPreferences {
  userId: string;
  email: string;
  subscriptions: {
    marketing: boolean;
    transactional: boolean;
    system: boolean;
  };
  frequency: 'immediate' | 'daily' | 'weekly' | 'never';
  unsubscribeToken: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailService {
  sendEmail(templateId: string, data: EmailData, variables?: Record<string, any>): Promise<EmailResult>;
  sendRawEmail(data: EmailData): Promise<EmailResult>;
  getTemplate(id: string): Promise<EmailTemplate | null>;
  renderTemplate(template: EmailTemplate, variables: Record<string, any>): Promise<{ html: string; text: string; subject: string }>;
  validateEmail(email: string): boolean;
  getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics>;
  updatePreferences(userId: string, preferences: Partial<EmailPreferences>): Promise<void>;
  unsubscribe(token: string): Promise<void>;
}

export interface EmailProvider {
  name: string;
  send(data: EmailData): Promise<EmailResult>;
  validateConfig(): Promise<boolean>;
  getAnalytics?(templateId?: string, dateRange?: { from: Date; to: Date }): Promise<EmailAnalytics>;
}

export type EmailEventType = 
  | 'sent'
  | 'delivered' 
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'unsubscribed'
  | 'failed';

export interface EmailEvent {
  id: string;
  type: EmailEventType;
  messageId: string;
  email: string;
  templateId?: string;
  timestamp: Date;
  data?: Record<string, any>;
}

export interface EmailQueue {
  id: string;
  templateId: string;
  data: EmailData;
  variables: Record<string, any>;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  scheduledAt?: Date;
  attempts: number;
  maxAttempts: number;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}