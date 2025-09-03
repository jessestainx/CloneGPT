import { EmailAnalytics, EmailEvent, EmailEventType } from './types';
import { getEmailService } from './service';

export interface EmailAnalyticsReport {
  period: {
    from: Date;
    to: Date;
  };
  overview: EmailAnalytics;
  byTemplate: Record<string, EmailAnalytics>;
  byProvider: Record<string, EmailAnalytics>;
  events: EmailEvent[];
  trends: {
    daily: Array<{ date: string; sent: number; delivered: number; opened: number; clicked: number }>;
    weekly: Array<{ week: string; sent: number; delivered: number; opened: number; clicked: number }>;
  };
  topPerformingTemplates: Array<{
    templateId: string;
    sent: number;
    openRate: number;
    clickRate: number;
    deliveryRate: number;
  }>;
}

export interface EmailDeliveryTracking {
  messageId: string;
  templateId?: string;
  recipient: string;
  status: 'sent' | 'delivered' | 'bounced' | 'failed';
  events: EmailEvent[];
  sentAt: Date;
  deliveredAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;
  bouncedAt?: Date;
  metadata?: Record<string, any>;
}

export class EmailAnalyticsService {
  private events: EmailEvent[] = [];
  private deliveryTracking: Map<string, EmailDeliveryTracking> = new Map();
  private emailService = getEmailService();

  // Event tracking methods
  trackEmailSent(
    messageId: string,
    recipient: string,
    templateId?: string,
    metadata?: Record<string, any>
  ): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'sent',
      messageId,
      email: recipient,
      templateId,
      timestamp: new Date(),
      data: metadata,
    };

    this.events.push(event);

    // Initialize delivery tracking
    this.deliveryTracking.set(messageId, {
      messageId,
      templateId,
      recipient,
      status: 'sent',
      events: [event],
      sentAt: new Date(),
      metadata,
    });

    console.log(`📧 Email sent tracked: ${messageId} to ${recipient}`);
  }

  trackEmailDelivered(messageId: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'delivered',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: metadata,
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.status = 'delivered';
      tracking.deliveredAt = new Date();
      tracking.events.push(event);
    }

    console.log(`📧 Email delivery tracked: ${messageId}`);
  }

  trackEmailOpened(messageId: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'opened',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: metadata,
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.openedAt = new Date();
      tracking.events.push(event);
    }

    console.log(`📧 Email open tracked: ${messageId}`);
  }

  trackEmailClicked(messageId: string, url: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'clicked',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: { url, ...metadata },
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.clickedAt = new Date();
      tracking.events.push(event);
    }

    console.log(`📧 Email click tracked: ${messageId} - ${url}`);
  }

  trackEmailBounced(messageId: string, reason: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'bounced',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: { reason, ...metadata },
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.status = 'bounced';
      tracking.bouncedAt = new Date();
      tracking.events.push(event);
    }

    console.log(`📧 Email bounce tracked: ${messageId} - ${reason}`);
  }

  trackEmailComplaint(messageId: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'complained',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: metadata,
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.events.push(event);
    }

    console.log(`📧 Email complaint tracked: ${messageId}`);
  }

  trackEmailUnsubscribed(messageId: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'unsubscribed',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: metadata,
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.events.push(event);
    }

    console.log(`📧 Email unsubscribe tracked: ${messageId}`);
  }

  trackEmailFailed(messageId: string, error: string, metadata?: Record<string, any>): void {
    const event: EmailEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'failed',
      messageId,
      email: this.getRecipientFromMessageId(messageId),
      timestamp: new Date(),
      data: { error, ...metadata },
    };

    this.events.push(event);

    // Update delivery tracking
    const tracking = this.deliveryTracking.get(messageId);
    if (tracking) {
      tracking.status = 'failed';
      tracking.events.push(event);
    }

    console.log(`📧 Email failure tracked: ${messageId} - ${error}`);
  }

  // Analytics generation methods
  async generateReport(
    dateRange: { from: Date; to: Date },
    templateId?: string
  ): Promise<EmailAnalyticsReport> {
    const filteredEvents = this.filterEventsByDateRange(this.events, dateRange);
    const filteredByTemplate = templateId 
      ? filteredEvents.filter(e => e.templateId === templateId)
      : filteredEvents;

    const overview = this.calculateAnalytics(filteredByTemplate);
    const byTemplate = this.calculateAnalyticsByTemplate(filteredByTemplate);
    const byProvider = await this.calculateAnalyticsByProvider(dateRange, templateId);
    const trends = this.calculateTrends(filteredByTemplate, dateRange);
    const topPerformingTemplates = this.calculateTopPerformingTemplates(filteredByTemplate);

    return {
      period: dateRange,
      overview,
      byTemplate,
      byProvider,
      events: filteredByTemplate,
      trends,
      topPerformingTemplates,
    };
  }

  private calculateAnalytics(events: EmailEvent[]): EmailAnalytics {
    const eventCounts = events.reduce((acc, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    }, {} as Record<EmailEventType, number>);

    return {
      sent: eventCounts.sent || 0,
      delivered: eventCounts.delivered || 0,
      opened: eventCounts.opened || 0,
      clicked: eventCounts.clicked || 0,
      bounced: eventCounts.bounced || 0,
      complained: eventCounts.complained || 0,
      unsubscribed: eventCounts.unsubscribed || 0,
    };
  }

  private calculateAnalyticsByTemplate(events: EmailEvent[]): Record<string, EmailAnalytics> {
    const byTemplate: Record<string, EmailAnalytics> = {};

    // Group events by template
    const eventsByTemplate = events.reduce((acc, event) => {
      const templateId = event.templateId || 'unknown';
      if (!acc[templateId]) acc[templateId] = [];
      acc[templateId].push(event);
      return acc;
    }, {} as Record<string, EmailEvent[]>);

    // Calculate analytics for each template
    Object.entries(eventsByTemplate).forEach(([templateId, templateEvents]) => {
      byTemplate[templateId] = this.calculateAnalytics(templateEvents);
    });

    return byTemplate;
  }

  private async calculateAnalyticsByProvider(
    dateRange: { from: Date; to: Date },
    templateId?: string
  ): Promise<Record<string, EmailAnalytics>> {
    // Get analytics from email service provider
    const providerAnalytics = await this.emailService.getAnalytics(templateId, dateRange);
    const providerName = this.emailService.getProviderName();

    return {
      [providerName]: providerAnalytics,
    };
  }

  private calculateTrends(
    events: EmailEvent[],
    dateRange: { from: Date; to: Date }
  ): EmailAnalyticsReport['trends'] {
    const daily = this.calculateDailyTrends(events, dateRange);
    const weekly = this.calculateWeeklyTrends(events, dateRange);

    return { daily, weekly };
  }

  private calculateDailyTrends(
    events: EmailEvent[],
    dateRange: { from: Date; to: Date }
  ): Array<{ date: string; sent: number; delivered: number; opened: number; clicked: number }> {
    const dailyData: Record<string, { sent: number; delivered: number; opened: number; clicked: number }> = {};

    // Initialize all days in range
    const currentDate = new Date(dateRange.from);
    while (currentDate <= dateRange.to) {
      const dateStr = currentDate.toISOString().split('T')[0];
      dailyData[dateStr] = { sent: 0, delivered: 0, opened: 0, clicked: 0 };
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Aggregate events by day
    events.forEach(event => {
      const dateStr = event.timestamp.toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        if (event.type === 'sent') dailyData[dateStr].sent++;
        if (event.type === 'delivered') dailyData[dateStr].delivered++;
        if (event.type === 'opened') dailyData[dateStr].opened++;
        if (event.type === 'clicked') dailyData[dateStr].clicked++;
      }
    });

    return Object.entries(dailyData).map(([date, data]) => ({ date, ...data }));
  }

  private calculateWeeklyTrends(
    events: EmailEvent[],
    dateRange: { from: Date; to: Date }
  ): Array<{ week: string; sent: number; delivered: number; opened: number; clicked: number }> {
    const weeklyData: Record<string, { sent: number; delivered: number; opened: number; clicked: number }> = {};

    events.forEach(event => {
      const weekStart = this.getWeekStart(event.timestamp);
      const weekStr = weekStart.toISOString().split('T')[0];
      
      if (!weeklyData[weekStr]) {
        weeklyData[weekStr] = { sent: 0, delivered: 0, opened: 0, clicked: 0 };
      }

      if (event.type === 'sent') weeklyData[weekStr].sent++;
      if (event.type === 'delivered') weeklyData[weekStr].delivered++;
      if (event.type === 'opened') weeklyData[weekStr].opened++;
      if (event.type === 'clicked') weeklyData[weekStr].clicked++;
    });

    return Object.entries(weeklyData).map(([week, data]) => ({ week, ...data }));
  }

  private calculateTopPerformingTemplates(events: EmailEvent[]): Array<{
    templateId: string;
    sent: number;
    openRate: number;
    clickRate: number;
    deliveryRate: number;
  }> {
    const templateStats: Record<string, {
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
    }> = {};

    events.forEach(event => {
      const templateId = event.templateId || 'unknown';
      if (!templateStats[templateId]) {
        templateStats[templateId] = { sent: 0, delivered: 0, opened: 0, clicked: 0 };
      }

      if (event.type === 'sent') templateStats[templateId].sent++;
      if (event.type === 'delivered') templateStats[templateId].delivered++;
      if (event.type === 'opened') templateStats[templateId].opened++;
      if (event.type === 'clicked') templateStats[templateId].clicked++;
    });

    return Object.entries(templateStats)
      .map(([templateId, stats]) => ({
        templateId,
        sent: stats.sent,
        openRate: stats.sent > 0 ? (stats.opened / stats.sent) * 100 : 0,
        clickRate: stats.sent > 0 ? (stats.clicked / stats.sent) * 100 : 0,
        deliveryRate: stats.sent > 0 ? (stats.delivered / stats.sent) * 100 : 0,
      }))
      .sort((a, b) => b.openRate - a.openRate)
      .slice(0, 10); // Top 10 templates
  }

  // Utility methods
  private filterEventsByDateRange(events: EmailEvent[], dateRange: { from: Date; to: Date }): EmailEvent[] {
    return events.filter(event => 
      event.timestamp >= dateRange.from && event.timestamp <= dateRange.to
    );
  }

  private getRecipientFromMessageId(messageId: string): string {
    const tracking = this.deliveryTracking.get(messageId);
    return tracking?.recipient || 'unknown';
  }

  private getWeekStart(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day;
    return new Date(d.setDate(diff));
  }

  // Data management methods
  getDeliveryTracking(messageId: string): EmailDeliveryTracking | null {
    return this.deliveryTracking.get(messageId) || null;
  }

  getAllEvents(limit?: number): EmailEvent[] {
    const events = [...this.events].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    return limit ? events.slice(0, limit) : events;
  }

  getEventsByTemplate(templateId: string, limit?: number): EmailEvent[] {
    const events = this.events
      .filter(e => e.templateId === templateId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    return limit ? events.slice(0, limit) : events;
  }

  // Cleanup methods
  cleanupOldEvents(daysOld: number = 90): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const initialCount = this.events.length;
    this.events = this.events.filter(event => event.timestamp >= cutoffDate);
    const cleaned = initialCount - this.events.length;

    // Also cleanup delivery tracking
    for (const [messageId, tracking] of this.deliveryTracking.entries()) {
      if (tracking.sentAt < cutoffDate) {
        this.deliveryTracking.delete(messageId);
      }
    }

    console.log(`Cleaned up ${cleaned} old email events`);
    return cleaned;
  }

  // Export/Import for database integration
  exportEvents(): EmailEvent[] {
    return [...this.events];
  }

  importEvents(events: EmailEvent[]): void {
    this.events = [...events];
  }

  exportDeliveryTracking(): EmailDeliveryTracking[] {
    return Array.from(this.deliveryTracking.values());
  }

  importDeliveryTracking(tracking: EmailDeliveryTracking[]): void {
    this.deliveryTracking.clear();
    tracking.forEach(t => {
      this.deliveryTracking.set(t.messageId, t);
    });
  }
}

// Singleton instance
let analyticsServiceInstance: EmailAnalyticsService | null = null;

export function getEmailAnalyticsService(): EmailAnalyticsService {
  if (!analyticsServiceInstance) {
    analyticsServiceInstance = new EmailAnalyticsService();
  }
  return analyticsServiceInstance;
}

// Export for convenience
export const emailAnalyticsService = getEmailAnalyticsService();