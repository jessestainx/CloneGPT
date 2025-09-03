import { EventEmitter } from 'events';
import type {
  AlertRule,
  Alert,
  AlertCondition,
  AlertAction,
  IntegrationProvider
} from './types';
import { integrationLogger } from './IntegrationLogger';
import { metricsCollector } from './MetricsCollector';

/**
 * Alert Manager for monitoring integrations
 * Handles alert rules, conditions, and notifications
 */
export class AlertManager extends EventEmitter {
  private rules = new Map<string, AlertRule>();
  private activeAlerts = new Map<string, Alert>();
  private alertHistory: Alert[] = [];
  private evaluationInterval: NodeJS.Timeout | null = null;
  private readonly EVALUATION_INTERVAL_MS = 60000; // 1 minute
  private readonly MAX_ALERT_HISTORY = 1000;

  constructor() {
    super();
  }

  async initialize(): Promise<void> {
    // Start alert evaluation loop
    this.startAlertEvaluation();
    
    // Setup default alert rules
    await this.setupDefaultAlertRules();
    
    integrationLogger.info('monitoring', 'Alert manager initialized');
  }

  async shutdown(): Promise<void> {
    if (this.evaluationInterval) {
      clearInterval(this.evaluationInterval);
      this.evaluationInterval = null;
    }
    
    this.removeAllListeners();
    integrationLogger.info('monitoring', 'Alert manager shutdown');
  }

  /**
   * Create a new alert rule
   */
  async createRule(rule: Omit<AlertRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const ruleId = this.generateId();
    
    const alertRule: AlertRule = {
      id: ruleId,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...rule
    };

    this.rules.set(ruleId, alertRule);
    
    integrationLogger.info('monitoring', `Alert rule created: ${rule.name}`, { ruleId });
    this.emit('rule-created', { rule: alertRule });
    
    return ruleId;
  }

  /**
   * Update an existing alert rule
   */
  async updateRule(ruleId: string, updates: Partial<AlertRule>): Promise<void> {
    const rule = this.rules.get(ruleId);
    
    if (!rule) {
      throw new Error(`Alert rule ${ruleId} not found`);
    }

    Object.assign(rule, updates, { updatedAt: new Date() });
    
    integrationLogger.info('monitoring', `Alert rule updated: ${rule.name}`, { ruleId });
    this.emit('rule-updated', { rule });
  }

  /**
   * Delete an alert rule
   */
  async deleteRule(ruleId: string): Promise<void> {
    const rule = this.rules.get(ruleId);
    
    if (!rule) {
      throw new Error(`Alert rule ${ruleId} not found`);
    }

    this.rules.delete(ruleId);
    
    // Resolve any active alerts for this rule
    for (const [alertId, alert] of this.activeAlerts.entries()) {
      if (alert.ruleId === ruleId) {
        await this.resolveAlert(alertId, 'system');
      }
    }
    
    integrationLogger.info('monitoring', `Alert rule deleted: ${rule.name}`, { ruleId });
    this.emit('rule-deleted', { ruleId, rule });
  }

  /**
   * Get all alert rules
   */
  async getRules(): Promise<AlertRule[]> {
    return Array.from(this.rules.values());
  }

  /**
   * Get active alerts
   */
  async getActiveAlerts(): Promise<Alert[]> {
    return Array.from(this.activeAlerts.values());
  }

  /**
   * Get all alerts (active + history)
   */
  async getAlerts(): Promise<Alert[]> {
    const active = Array.from(this.activeAlerts.values());
    return [...active, ...this.alertHistory];
  }

  /**
   * Acknowledge an alert
   */
  async acknowledgeAlert(alertId: string, userId: string): Promise<void> {
    const alert = this.activeAlerts.get(alertId);
    
    if (!alert) {
      throw new Error(`Alert ${alertId} not found`);
    }

    alert.status = 'acknowledged';
    alert.acknowledgedAt = new Date();
    alert.acknowledgedBy = userId;

    integrationLogger.info('monitoring', `Alert acknowledged: ${alert.message}`, { alertId, userId });
    this.emit('alert-acknowledged', { alert, userId });
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string, userId: string): Promise<void> {
    const alert = this.activeAlerts.get(alertId);
    
    if (!alert) {
      throw new Error(`Alert ${alertId} not found`);
    }

    alert.status = 'resolved';
    alert.resolvedAt = new Date();
    alert.resolvedBy = userId;

    // Move to history
    this.activeAlerts.delete(alertId);
    this.alertHistory.push(alert);
    
    // Trim history if too large
    if (this.alertHistory.length > this.MAX_ALERT_HISTORY) {
      this.alertHistory = this.alertHistory.slice(-this.MAX_ALERT_HISTORY);
    }

    integrationLogger.info('monitoring', `Alert resolved: ${alert.message}`, { alertId, userId });
    this.emit('alert-resolved', { alert, userId });
  }

  /**
   * Trigger an alert
   */
  async triggerAlert(
    ruleId: string,
    message: string,
    context?: Record<string, any>
  ): Promise<string> {
    const rule = this.rules.get(ruleId);
    
    if (!rule || !rule.enabled) {
      return '';
    }

    // Check if we're in cooldown period
    if (this.isInCooldown(rule)) {
      return '';
    }

    const alertId = this.generateId();
    
    const alert: Alert = {
      id: alertId,
      ruleId,
      ruleName: rule.name,
      provider: rule.provider,
      severity: rule.severity,
      status: 'open',
      message,
      description: rule.description,
      triggeredAt: new Date(),
      tags: rule.tags,
      context,
      actions: []
    };

    this.activeAlerts.set(alertId, alert);

    // Execute alert actions
    await this.executeAlertActions(alert, rule.actions);

    integrationLogger.warn('monitoring', `Alert triggered: ${message}`, { 
      alertId, 
      ruleId, 
      severity: rule.severity 
    });
    
    this.emit('alert-triggered', { alert, rule });
    
    return alertId;
  }

  /**
   * Evaluate all alert rules
   */
  private async evaluateAlertRules(): Promise<void> {
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      try {
        await this.evaluateRule(rule);
      } catch (error) {
        integrationLogger.error('monitoring', `Failed to evaluate alert rule: ${rule.name}`, error);
      }
    }
  }

  /**
   * Evaluate a single alert rule
   */
  private async evaluateRule(rule: AlertRule): Promise<void> {
    const now = new Date();
    let shouldTrigger = false;
    let alertMessage = '';
    let alertContext: Record<string, any> = {};

    // Evaluate each condition
    for (const condition of rule.conditions) {
      const conditionMet = await this.evaluateCondition(condition, rule.provider);
      
      if (conditionMet.met) {
        shouldTrigger = true;
        alertMessage = conditionMet.message;
        alertContext = { ...alertContext, ...conditionMet.context };
        break; // OR logic - any condition triggers the alert
      }
    }

    if (shouldTrigger) {
      // Check if alert is already active
      const existingAlert = Array.from(this.activeAlerts.values())
        .find(alert => alert.ruleId === rule.id && alert.status === 'open');

      if (!existingAlert) {
        await this.triggerAlert(rule.id, alertMessage, alertContext);
      }
    } else {
      // Auto-resolve alerts if conditions are no longer met
      const existingAlert = Array.from(this.activeAlerts.values())
        .find(alert => alert.ruleId === rule.id && alert.status === 'open');

      if (existingAlert) {
        await this.resolveAlert(existingAlert.id, 'system');
      }
    }
  }

  /**
   * Evaluate a single alert condition
   */
  private async evaluateCondition(
    condition: AlertCondition,
    provider: IntegrationProvider
  ): Promise<{ met: boolean; message: string; context: Record<string, any> }> {
    const now = new Date();
    const timeWindowStart = new Date(now.getTime() - (condition.timeWindow * 60000));
    
    const aggregatedMetrics = metricsCollector.getAggregatedMetrics(provider, {
      start: timeWindowStart,
      end: now
    });

    let currentValue: number;
    let metricName: string;

    // Get the current value based on condition type
    switch (condition.type) {
      case 'error_rate':
        currentValue = aggregatedMetrics.requests.total > 0 
          ? (aggregatedMetrics.errors.total / aggregatedMetrics.requests.total) * 100 
          : 0;
        metricName = 'Error Rate';
        break;
      
      case 'error_count':
        currentValue = aggregatedMetrics.errors.total;
        metricName = 'Error Count';
        break;
      
      case 'latency':
        currentValue = condition.aggregation === 'p95' 
          ? aggregatedMetrics.latency.p95
          : aggregatedMetrics.latency.avg;
        metricName = 'Latency';
        break;
      
      case 'request_rate':
        currentValue = aggregatedMetrics.requests.rate;
        metricName = 'Request Rate';
        break;
      
      case 'uptime':
        currentValue = aggregatedMetrics.availability.uptime;
        metricName = 'Uptime';
        break;
      
      case 'custom_metric':
        // For custom metrics, we'd need to look up the specific metric
        const providerMetrics = metricsCollector.getProviderMetrics(provider);
        const customMetric = providerMetrics.find(m => m.name === condition.metric);
        
        if (customMetric && customMetric.points.length > 0) {
          const recentPoints = customMetric.points.filter(p => p.timestamp >= timeWindowStart);
          
          if (recentPoints.length > 0) {
            switch (condition.aggregation) {
              case 'avg':
                currentValue = recentPoints.reduce((sum, p) => sum + p.value, 0) / recentPoints.length;
                break;
              case 'sum':
                currentValue = recentPoints.reduce((sum, p) => sum + p.value, 0);
                break;
              case 'min':
                currentValue = Math.min(...recentPoints.map(p => p.value));
                break;
              case 'max':
                currentValue = Math.max(...recentPoints.map(p => p.value));
                break;
              case 'count':
                currentValue = recentPoints.length;
                break;
              default:
                currentValue = recentPoints[recentPoints.length - 1].value;
            }
          } else {
            currentValue = 0;
          }
        } else {
          currentValue = 0;
        }
        metricName = condition.metric;
        break;
      
      default:
        return { met: false, message: '', context: {} };
    }

    // Evaluate the condition
    let conditionMet = false;
    
    switch (condition.operator) {
      case 'gt':
        conditionMet = currentValue > condition.threshold;
        break;
      case 'gte':
        conditionMet = currentValue >= condition.threshold;
        break;
      case 'lt':
        conditionMet = currentValue < condition.threshold;
        break;
      case 'lte':
        conditionMet = currentValue <= condition.threshold;
        break;
      case 'eq':
        conditionMet = currentValue === condition.threshold;
        break;
      case 'ne':
        conditionMet = currentValue !== condition.threshold;
        break;
    }

    const message = conditionMet 
      ? `${metricName} is ${currentValue} (threshold: ${condition.operator} ${condition.threshold})`
      : '';

    const context = {
      condition: condition.type,
      metric: condition.metric,
      currentValue,
      threshold: condition.threshold,
      operator: condition.operator,
      timeWindow: condition.timeWindow,
      provider
    };

    return { met: conditionMet, message, context };
  }

  /**
   * Execute alert actions
   */
  private async executeAlertActions(alert: Alert, actions: AlertAction[]): Promise<void> {
    for (const action of actions) {
      if (!action.enabled) continue;

      try {
        await this.executeAction(alert, action);
        
        alert.actions?.push({
          type: action.type,
          status: 'sent',
          sentAt: new Date()
        });
      } catch (error) {
        integrationLogger.error('monitoring', `Failed to execute alert action: ${action.type}`, error);
        
        alert.actions?.push({
          type: action.type,
          status: 'failed',
          sentAt: new Date(),
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  /**
   * Execute a single alert action
   */
  private async executeAction(alert: Alert, action: AlertAction): Promise<void> {
    switch (action.type) {
      case 'email':
        await this.sendEmailAlert(alert, action.config);
        break;
      
      case 'slack':
        await this.sendSlackAlert(alert, action.config);
        break;
      
      case 'webhook':
        await this.sendWebhookAlert(alert, action.config);
        break;
      
      case 'pagerduty':
        await this.sendPagerDutyAlert(alert, action.config);
        break;
      
      case 'sms':
        await this.sendSMSAlert(alert, action.config);
        break;
      
      default:
        throw new Error(`Unsupported alert action type: ${action.type}`);
    }
  }

  /**
   * Send email alert
   */
  private async sendEmailAlert(alert: Alert, config: Record<string, any>): Promise<void> {
    // In a real implementation, this would integrate with the email service
    integrationLogger.info('monitoring', `Email alert sent: ${alert.message}`, {
      to: config.to,
      subject: `[${alert.severity.toUpperCase()}] ${alert.ruleName}`
    });
  }

  /**
   * Send Slack alert
   */
  private async sendSlackAlert(alert: Alert, config: Record<string, any>): Promise<void> {
    // In a real implementation, this would send to Slack webhook
    integrationLogger.info('monitoring', `Slack alert sent: ${alert.message}`, {
      channel: config.channel,
      webhook: config.webhook
    });
  }

  /**
   * Send webhook alert
   */
  private async sendWebhookAlert(alert: Alert, config: Record<string, any>): Promise<void> {
    // In a real implementation, this would make HTTP request to webhook URL
    integrationLogger.info('monitoring', `Webhook alert sent: ${alert.message}`, {
      url: config.url,
      method: config.method || 'POST'
    });
  }

  /**
   * Send PagerDuty alert
   */
  private async sendPagerDutyAlert(alert: Alert, config: Record<string, any>): Promise<void> {
    // In a real implementation, this would integrate with PagerDuty API
    integrationLogger.info('monitoring', `PagerDuty alert sent: ${alert.message}`, {
      serviceKey: config.serviceKey
    });
  }

  /**
   * Send SMS alert
   */
  private async sendSMSAlert(alert: Alert, config: Record<string, any>): Promise<void> {
    // In a real implementation, this would integrate with SMS service
    integrationLogger.info('monitoring', `SMS alert sent: ${alert.message}`, {
      to: config.to
    });
  }

  /**
   * Check if rule is in cooldown period
   */
  private isInCooldown(rule: AlertRule): boolean {
    if (!rule.cooldown) return false;

    const lastAlert = Array.from(this.activeAlerts.values())
      .concat(this.alertHistory)
      .filter(alert => alert.ruleId === rule.id)
      .sort((a, b) => b.triggeredAt.getTime() - a.triggeredAt.getTime())[0];

    if (!lastAlert) return false;

    const cooldownEnd = new Date(lastAlert.triggeredAt.getTime() + (rule.cooldown * 60000));
    return new Date() < cooldownEnd;
  }

  /**
   * Setup default alert rules
   */
  private async setupDefaultAlertRules(): Promise<void> {
    const defaultRules = [
      {
        name: 'High Error Rate',
        description: 'Triggers when error rate exceeds 5%',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'error_rate' as const,
          metric: 'error_rate',
          operator: 'gt' as const,
          threshold: 5,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 15,
        severity: 'high' as const,
        tags: { category: 'reliability' }
      },
      {
        name: 'High Latency',
        description: 'Triggers when average latency exceeds 5 seconds',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'latency' as const,
          metric: 'latency',
          operator: 'gt' as const,
          threshold: 5000,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 10,
        severity: 'medium' as const,
        tags: { category: 'performance' }
      },
      {
        name: 'Service Down',
        description: 'Triggers when uptime drops below 95%',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'uptime' as const,
          metric: 'uptime',
          operator: 'lt' as const,
          threshold: 95,
          timeWindow: 10,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 5,
        severity: 'critical' as const,
        tags: { category: 'availability' }
      }
    ];

    for (const rule of defaultRules) {
      await this.createRule(rule);
    }
  }

  /**
   * Start alert evaluation loop
   */
  private startAlertEvaluation(): void {
    this.evaluationInterval = setInterval(async () => {
      try {
        await this.evaluateAlertRules();
      } catch (error) {
        integrationLogger.error('monitoring', 'Alert evaluation failed', error);
      }
    }, this.EVALUATION_INTERVAL_MS);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const alertManager = new AlertManager();