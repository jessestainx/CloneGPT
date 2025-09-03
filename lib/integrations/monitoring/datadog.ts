import { MonitoringService, ErrorReport, PerformanceMetric, CustomMetric } from './types';

export class DatadogService implements MonitoringService {
  private apiKey: string;
  private appKey: string;
  private site: string;
  private service: string;
  private environment: string;

  constructor(
    apiKey: string, 
    appKey: string, 
    site: string = 'datadoghq.com',
    service: string = 'clonegpt',
    environment: string = process.env.NODE_ENV || 'development'
  ) {
    this.apiKey = apiKey;
    this.appKey = appKey;
    this.site = site;
    this.service = service;
    this.environment = environment;
  }

  async reportError(error: ErrorReport): Promise<void> {
    try {
      const logEntry = {
        message: error.message,
        level: this.mapSeverityToLevel(error.severity),
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          error: {
            message: error.message,
            stack: error.error instanceof Error ? error.error.stack : undefined,
            name: error.error instanceof Error ? error.error.name : undefined,
          },
          user_id: error.userId,
          context: error.context,
          tags: error.tags,
          fingerprint: error.fingerprint,
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `severity:${error.severity}`,
          ...(error.tags ? Object.entries(error.tags).map(([k, v]) => `${k}:${v}`) : []),
        ],
      };

      await this.sendLog(logEntry);
    } catch (datadogError) {
      console.error('Failed to report error to Datadog:', datadogError);
    }
  }

  async reportPerformance(metric: PerformanceMetric): Promise<void> {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      
      // Send main metric
      if (metric.value !== undefined) {
        await this.sendMetric({
          metric: `clonegpt.performance.${metric.name}`,
          points: [[timestamp, metric.value]],
          tags: [
            `service:${this.service}`,
            `environment:${this.environment}`,
            `operation:${metric.operation || 'unknown'}`,
            ...(metric.tags ? Object.entries(metric.tags).map(([k, v]) => `${k}:${v}`) : []),
          ],
          type: 'gauge',
        });
      }

      // Send additional measurements
      if (metric.measurements) {
        for (const [name, value] of Object.entries(metric.measurements)) {
          await this.sendMetric({
            metric: `clonegpt.performance.${metric.name}.${name}`,
            points: [[timestamp, value]],
            tags: [
              `service:${this.service}`,
              `environment:${this.environment}`,
              `operation:${metric.operation || 'unknown'}`,
              ...(metric.tags ? Object.entries(metric.tags).map(([k, v]) => `${k}:${v}`) : []),
            ],
            type: 'gauge',
          });
        }
      }

      // Also send as a log for detailed analysis
      const logEntry = {
        message: `Performance metric: ${metric.name}`,
        level: 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          performance: {
            name: metric.name,
            value: metric.value,
            unit: metric.unit,
            operation: metric.operation,
            measurements: metric.measurements,
          },
          context: metric.context,
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          'metric_type:performance',
          ...(metric.tags ? Object.entries(metric.tags).map(([k, v]) => `${k}:${v}`) : []),
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      console.error('Failed to report performance to Datadog:', error);
    }
  }

  async reportCustomMetric(metric: CustomMetric): Promise<void> {
    try {
      const timestamp = Math.floor((metric.timestamp?.getTime() || Date.now()) / 1000);

      await this.sendMetric({
        metric: `clonegpt.custom.${metric.name}`,
        points: [[timestamp, metric.value]],
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `unit:${metric.unit || 'count'}`,
          ...(metric.tags ? Object.entries(metric.tags).map(([k, v]) => `${k}:${v}`) : []),
        ],
        type: this.getMetricType(metric.unit),
      });

      // Also send as a log
      const logEntry = {
        message: `Custom metric: ${metric.name}`,
        level: 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date(timestamp * 1000).toISOString(),
        attributes: {
          custom_metric: {
            name: metric.name,
            value: metric.value,
            unit: metric.unit,
          },
          context: metric.context,
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          'metric_type:custom',
          ...(metric.tags ? Object.entries(metric.tags).map(([k, v]) => `${k}:${v}`) : []),
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      console.error('Failed to report custom metric to Datadog:', error);
    }
  }

  async setUserContext(userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      // Datadog doesn't have a direct user context API like Sentry
      // We'll store this information for use in subsequent logs/metrics
      const logEntry = {
        message: 'User context updated',
        level: 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          user: {
            id: userId,
            ...properties,
          },
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `user_id:${userId}`,
          'event_type:user_context',
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      console.error('Failed to set user context in Datadog:', error);
    }
  }

  async addBreadcrumb(message: string, category?: string, level?: string, data?: Record<string, any>): Promise<void> {
    try {
      const logEntry = {
        message: `Breadcrumb: ${message}`,
        level: level || 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          breadcrumb: {
            message,
            category: category || 'custom',
            data,
          },
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `category:${category || 'custom'}`,
          'event_type:breadcrumb',
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      console.error('Failed to add breadcrumb to Datadog:', error);
    }
  }

  async startTransaction(name: string, operation?: string): Promise<string> {
    try {
      const transactionId = `${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
      
      const logEntry = {
        message: `Transaction started: ${name}`,
        level: 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          transaction: {
            id: transactionId,
            name,
            operation: operation || 'custom',
            status: 'started',
          },
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `transaction_id:${transactionId}`,
          `operation:${operation || 'custom'}`,
          'event_type:transaction_start',
        ],
      };

      await this.sendLog(logEntry);
      return transactionId;
    } catch (error) {
      console.error('Failed to start transaction in Datadog:', error);
      return '';
    }
  }

  async finishTransaction(transactionId: string, status?: string): Promise<void> {
    try {
      const logEntry = {
        message: `Transaction finished: ${transactionId}`,
        level: status === 'error' ? 'error' : 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          transaction: {
            id: transactionId,
            status: status || 'completed',
          },
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          `transaction_id:${transactionId}`,
          `status:${status || 'completed'}`,
          'event_type:transaction_finish',
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      console.error('Failed to finish transaction in Datadog:', error);
    }
  }

  async testConnection(): Promise<void> {
    try {
      // Test connection by sending a test log
      const logEntry = {
        message: 'Datadog connection test',
        level: 'info',
        service: this.service,
        environment: this.environment,
        timestamp: new Date().toISOString(),
        attributes: {
          test: true,
        },
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          'event_type:connection_test',
        ],
      };

      await this.sendLog(logEntry);
    } catch (error) {
      throw new Error(`Datadog connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  private async sendLog(logEntry: any): Promise<void> {
    try {
      const response = await fetch(`https://http-intake.logs.${this.site}/v1/input/${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DD-API-KEY': this.apiKey,
        },
        body: JSON.stringify(logEntry),
      });

      if (!response.ok) {
        throw new Error(`Datadog Logs API returned ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Failed to send log to Datadog:', error);
      throw error;
    }
  }

  private async sendMetric(metricData: any): Promise<void> {
    try {
      const payload = {
        series: [metricData],
      };

      const response = await fetch(`https://api.${this.site}/api/v1/series`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DD-API-KEY': this.apiKey,
          'DD-APPLICATION-KEY': this.appKey,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Datadog Metrics API returned ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Failed to send metric to Datadog:', error);
      throw error;
    }
  }

  private mapSeverityToLevel(severity: string): string {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'fatal':
        return 'critical';
      case 'error':
        return 'error';
      case 'warning':
      case 'warn':
        return 'warn';
      case 'info':
        return 'info';
      case 'debug':
        return 'debug';
      default:
        return 'error';
    }
  }

  private getMetricType(unit?: string): string {
    if (!unit) return 'count';
    
    switch (unit.toLowerCase()) {
      case 'millisecond':
      case 'second':
      case 'minute':
      case 'hour':
        return 'gauge';
      case 'byte':
      case 'kilobyte':
      case 'megabyte':
      case 'gigabyte':
        return 'gauge';
      case 'percent':
      case 'percentage':
        return 'gauge';
      case 'count':
      case 'occurrence':
        return 'count';
      case 'rate':
        return 'rate';
      default:
        return 'gauge';
    }
  }

  // Datadog-specific methods
  async sendEvent(title: string, text: string, tags?: string[], alertType?: string): Promise<void> {
    try {
      const event = {
        title,
        text,
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          ...(tags || []),
        ],
        alert_type: alertType || 'info',
        source_type_name: 'clonegpt',
      };

      const response = await fetch(`https://api.${this.site}/api/v1/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DD-API-KEY': this.apiKey,
          'DD-APPLICATION-KEY': this.appKey,
        },
        body: JSON.stringify(event),
      });

      if (!response.ok) {
        throw new Error(`Datadog Events API returned ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Failed to send event to Datadog:', error);
    }
  }

  async createDashboard(title: string, widgets: any[]): Promise<string | null> {
    try {
      const dashboard = {
        title,
        widgets,
        layout_type: 'ordered',
        description: `Dashboard for ${this.service}`,
        tags: [`service:${this.service}`, `environment:${this.environment}`],
      };

      const response = await fetch(`https://api.${this.site}/api/v1/dashboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DD-API-KEY': this.apiKey,
          'DD-APPLICATION-KEY': this.appKey,
        },
        body: JSON.stringify(dashboard),
      });

      if (!response.ok) {
        throw new Error(`Datadog Dashboard API returned ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return result.id;
    } catch (error) {
      console.error('Failed to create dashboard in Datadog:', error);
      return null;
    }
  }

  async createMonitor(name: string, query: string, message: string, tags?: string[]): Promise<string | null> {
    try {
      const monitor = {
        name,
        type: 'metric alert',
        query,
        message,
        tags: [
          `service:${this.service}`,
          `environment:${this.environment}`,
          ...(tags || []),
        ],
        options: {
          thresholds: {
            critical: 1,
          },
          notify_audit: false,
          require_full_window: false,
          notify_no_data: false,
          renotify_interval: 0,
          evaluation_delay: 60,
        },
      };

      const response = await fetch(`https://api.${this.site}/api/v1/monitor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DD-API-KEY': this.apiKey,
          'DD-APPLICATION-KEY': this.appKey,
        },
        body: JSON.stringify(monitor),
      });

      if (!response.ok) {
        throw new Error(`Datadog Monitor API returned ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return result.id.toString();
    } catch (error) {
      console.error('Failed to create monitor in Datadog:', error);
      return null;
    }
  }

  // Integration-specific methods
  async reportIntegrationMetrics(service: string, metrics: Record<string, number>): Promise<void> {
    try {
      const timestamp = Math.floor(Date.now() / 1000);

      for (const [metricName, value] of Object.entries(metrics)) {
        await this.sendMetric({
          metric: `clonegpt.integration.${service}.${metricName}`,
          points: [[timestamp, value]],
          tags: [
            `service:${this.service}`,
            `environment:${this.environment}`,
            `integration:${service}`,
          ],
          type: 'gauge',
        });
      }
    } catch (error) {
      console.error('Failed to report integration metrics to Datadog:', error);
    }
  }

  async reportAPIMetrics(endpoint: string, method: string, statusCode: number, duration: number): Promise<void> {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const tags = [
        `service:${this.service}`,
        `environment:${this.environment}`,
        `endpoint:${endpoint}`,
        `method:${method}`,
        `status_code:${statusCode}`,
      ];

      // Send response time metric
      await this.sendMetric({
        metric: 'clonegpt.api.response_time',
        points: [[timestamp, duration]],
        tags,
        type: 'gauge',
      });

      // Send request count metric
      await this.sendMetric({
        metric: 'clonegpt.api.requests',
        points: [[timestamp, 1]],
        tags,
        type: 'count',
      });

      // Send error rate metric if it's an error
      if (statusCode >= 400) {
        await this.sendMetric({
          metric: 'clonegpt.api.errors',
          points: [[timestamp, 1]],
          tags,
          type: 'count',
        });
      }
    } catch (error) {
      console.error('Failed to report API metrics to Datadog:', error);
    }
  }
}