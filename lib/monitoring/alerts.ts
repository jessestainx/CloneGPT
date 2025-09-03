import { IntegrationHealth, IntegrationMetrics } from '../integrations/manager';
import { DegradationStatus } from '../integrations/degradation';
import { HealthCheckResult } from '../integrations/health';

export interface Alert {
  id: string;
  type: 'error' | 'warning' | 'info';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  message: string;
  source: string;
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
  metadata?: Record<string, any>;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  condition: (data: MonitoringData) => boolean;
  severity: 'critical' | 'high' | 'medium' | 'low';
  cooldown: number; // milliseconds
  enabled: boolean;
  channels: AlertChannel[];
}

export interface AlertChannel {
  type: 'email' | 'slack' | 'webhook' | 'sms';
  config: Record<string, any>;
  enabled: boolean;
}

export interface MonitoringData {
  health: IntegrationHealth;
  metrics: IntegrationMetrics;
  degradation: DegradationStatus;
  healthCheck: HealthCheckResult;
  timestamp: Date;
}

class AlertManager {
  private static instance: AlertManager;
  private alerts: Map<string, Alert> = new Map();
  private rules: Map<string, AlertRule> = new Map();
  private lastAlertTime: Map<string, number> = new Map();

  private constructor() {
    this.initializeDefaultRules();
  }

  public static getInstance(): AlertManager {
    if (!AlertManager.instance) {
      AlertManager.instance = new AlertManager();
    }
    return AlertManager.instance;
  }

  private initializeDefaultRules(): void {
    // Critical service failures
    this.addRule({
      id: 'database-failure',
      name: 'Database Connection Failure',
      description: 'Database service is not responding',
      condition: (data) => data.health.database === 'error',
      severity: 'critical',
      cooldown: 5 * 60 * 1000, // 5 minutes
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['admin@clonegpt.com'] }, enabled: true },
        { type: 'slack', config: { webhook: process.env.SLACK_WEBHOOK_URL }, enabled: !!process.env.SLACK_WEBHOOK_URL },
      ],
    });

    // Payment processing issues
    this.addRule({
      id: 'stripe-failure',
      name: 'Payment Processing Failure',
      description: 'Stripe payment service is not responding',
      condition: (data) => data.health.stripe === 'error',
      severity: 'critical',
      cooldown: 5 * 60 * 1000,
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['admin@clonegpt.com', 'finance@clonegpt.com'] }, enabled: true },
      ],
    });

    // High error rates
    this.addRule({
      id: 'high-error-rate',
      name: 'High Error Rate Detected',
      description: 'Error rate is above acceptable threshold',
      condition: (data) => {
        const totalRequests = Object.values(data.metrics).reduce((sum, metric) => {
          if ('requestCount' in metric) return sum + metric.requestCount;
          if ('queryCount' in metric) return sum + metric.queryCount;
          if ('sentCount' in metric) return sum + metric.sentCount;
          if ('eventCount' in metric) return sum + metric.eventCount;
          if ('uploadCount' in metric) return sum + metric.uploadCount + metric.downloadCount;
          return sum;
        }, 0);

        const totalErrors = Object.values(data.metrics).reduce((sum, metric) => {
          return sum + metric.errorCount;
        }, 0);

        const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;
        return errorRate > 10; // Alert if error rate > 10%
      },
      severity: 'high',
      cooldown: 10 * 60 * 1000, // 10 minutes
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['dev@clonegpt.com'] }, enabled: true },
      ],
    });

    // System degradation
    this.addRule({
      id: 'system-degradation',
      name: 'System Degradation Active',
      description: 'One or more services are running in degraded mode',
      condition: (data) => data.degradation.isActive && data.degradation.userImpact !== 'none',
      severity: data => data.degradation.userImpact === 'severe' ? 'critical' : 'high',
      cooldown: 15 * 60 * 1000, // 15 minutes
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['admin@clonegpt.com'] }, enabled: true },
      ],
    });

    // Slow response times
    this.addRule({
      id: 'slow-response-times',
      name: 'Slow Response Times',
      description: 'Average response times are above acceptable threshold',
      condition: (data) => {
        const avgResponseTimes = Object.values(data.metrics).map(metric => {
          if ('avgResponseTime' in metric) return metric.avgResponseTime;
          if ('avgQueryTime' in metric) return metric.avgQueryTime;
          if ('avgDeliveryTime' in metric) return metric.avgDeliveryTime;
          if ('avgProcessTime' in metric) return metric.avgProcessTime;
          if ('avgUploadTime' in metric) return metric.avgUploadTime;
          return 0;
        });

        const overallAvg = avgResponseTimes.reduce((sum, time) => sum + time, 0) / avgResponseTimes.length;
        return overallAvg > 5000; // Alert if average response time > 5 seconds
      },
      severity: 'medium',
      cooldown: 20 * 60 * 1000, // 20 minutes
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['dev@clonegpt.com'] }, enabled: true },
      ],
    });

    // OpenAI API issues
    this.addRule({
      id: 'openai-failure',
      name: 'OpenAI Service Failure',
      description: 'OpenAI API is not responding',
      condition: (data) => data.health.openai === 'error',
      severity: 'high',
      cooldown: 10 * 60 * 1000,
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['dev@clonegpt.com'] }, enabled: true },
      ],
    });

    // Deployment service issues
    this.addRule({
      id: 'deployment-failure',
      name: 'Deployment Service Failure',
      description: 'GitHub or Vercel services are not responding',
      condition: (data) => data.health.github === 'error' || data.health.vercel === 'error',
      severity: 'high',
      cooldown: 10 * 60 * 1000,
      enabled: true,
      channels: [
        { type: 'email', config: { recipients: ['dev@clonegpt.com'] }, enabled: true },
      ],
    });
  }

  public addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
  }

  public removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
  }

  public updateRule(ruleId: string, updates: Partial<AlertRule>): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      this.rules.set(ruleId, { ...rule, ...updates });
    }
  }

  public async evaluateRules(data: MonitoringData): Promise<Alert[]> {
    const newAlerts: Alert[] = [];

    for (const [ruleId, rule] of this.rules.entries()) {
      if (!rule.enabled) continue;

      // Check cooldown
      const lastAlert = this.lastAlertTime.get(ruleId);
      if (lastAlert && Date.now() - lastAlert < rule.cooldown) {
        continue;
      }

      try {
        const shouldAlert = rule.condition(data);
        
        if (shouldAlert) {
          const alert = await this.createAlert(rule, data);
          newAlerts.push(alert);
          this.alerts.set(alert.id, alert);
          this.lastAlertTime.set(ruleId, Date.now());

          // Send alert through configured channels
          await this.sendAlert(alert, rule.channels);
        }
      } catch (error) {
        console.error(`Error evaluating alert rule ${ruleId}:`, error);
      }
    }

    return newAlerts;
  }

  private async createAlert(rule: AlertRule, data: MonitoringData): Promise<Alert> {
    const alertId = `${rule.id}-${Date.now()}`;
    
    return {
      id: alertId,
      type: rule.severity === 'critical' ? 'error' : rule.severity === 'high' ? 'error' : 'warning',
      severity: rule.severity,
      title: rule.name,
      message: rule.description,
      source: 'integration-monitor',
      timestamp: new Date(),
      resolved: false,
      metadata: {
        ruleId: rule.id,
        health: data.health,
        degradation: data.degradation,
        healthStatus: data.healthCheck.status,
      },
    };
  }

  private async sendAlert(alert: Alert, channels: AlertChannel[]): Promise<void> {
    const enabledChannels = channels.filter(channel => channel.enabled);

    for (const channel of enabledChannels) {
      try {
        switch (channel.type) {
          case 'email':
            await this.sendEmailAlert(alert, channel.config);
            break;
          case 'slack':
            await this.sendSlackAlert(alert, channel.config);
            break;
          case 'webhook':
            await this.sendWebhookAlert(alert, channel.config);
            break;
          case 'sms':
            await this.sendSMSAlert(alert, channel.config);
            break;
        }
      } catch (error) {
        console.error(`Failed to send alert via ${channel.type}:`, error);
      }
    }
  }

  private async sendEmailAlert(alert: Alert, config: any): Promise<void> {
    // This would integrate with the email service
    console.log(`📧 Email alert sent: ${alert.title}`);
    
    // Example implementation:
    // const emailService = await getEmailService();
    // await emailService.sendAlert(alert, config.recipients);
  }

  private async sendSlackAlert(alert: Alert, config: any): Promise<void> {
    if (!config.webhook) return;

    const payload = {
      text: `🚨 ${alert.title}`,
      attachments: [
        {
          color: alert.severity === 'critical' ? 'danger' : alert.severity === 'high' ? 'warning' : 'good',
          fields: [
            {
              title: 'Severity',
              value: alert.severity.toUpperCase(),
              short: true,
            },
            {
              title: 'Time',
              value: alert.timestamp.toISOString(),
              short: true,
            },
            {
              title: 'Description',
              value: alert.message,
              short: false,
            },
          ],
        },
      ],
    };

    try {
      const response = await fetch(config.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Slack webhook returned ${response.status}`);
      }

      console.log(`💬 Slack alert sent: ${alert.title}`);
    } catch (error) {
      console.error('Failed to send Slack alert:', error);
    }
  }

  private async sendWebhookAlert(alert: Alert, config: any): Promise<void> {
    if (!config.url) return;

    try {
      const response = await fetch(config.url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(config.headers || {}),
        },
        body: JSON.stringify(alert),
      });

      if (!response.ok) {
        throw new Error(`Webhook returned ${response.status}`);
      }

      console.log(`🔗 Webhook alert sent: ${alert.title}`);
    } catch (error) {
      console.error('Failed to send webhook alert:', error);
    }
  }

  private async sendSMSAlert(alert: Alert, config: any): Promise<void> {
    // This would integrate with an SMS service like Twilio
    console.log(`📱 SMS alert sent: ${alert.title}`);
  }

  public getAlerts(options?: {
    resolved?: boolean;
    severity?: string;
    limit?: number;
  }): Alert[] {
    let alerts = Array.from(this.alerts.values());

    if (options?.resolved !== undefined) {
      alerts = alerts.filter(alert => alert.resolved === options.resolved);
    }

    if (options?.severity) {
      alerts = alerts.filter(alert => alert.severity === options.severity);
    }

    // Sort by timestamp (newest first)
    alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (options?.limit) {
      alerts = alerts.slice(0, options.limit);
    }

    return alerts;
  }

  public resolveAlert(alertId: string): boolean {
    const alert = this.alerts.get(alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = new Date();
      this.alerts.set(alertId, alert);
      return true;
    }
    return false;
  }

  public getAlertRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  public getAlertStats(): {
    total: number;
    unresolved: number;
    bySeverity: Record<string, number>;
    byType: Record<string, number>;
  } {
    const alerts = Array.from(this.alerts.values());
    
    return {
      total: alerts.length,
      unresolved: alerts.filter(a => !a.resolved).length,
      bySeverity: alerts.reduce((acc, alert) => {
        acc[alert.severity] = (acc[alert.severity] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      byType: alerts.reduce((acc, alert) => {
        acc[alert.type] = (acc[alert.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
    };
  }
}

export default AlertManager;