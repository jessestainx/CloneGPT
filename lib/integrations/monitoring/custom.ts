import { MonitoringService, ErrorReport, PerformanceMetric, CustomMetric } from './types';
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

export class CustomMonitoringService implements MonitoringService {
  private logDir: string;
  private metricsDir: string;
  private service: string;
  private environment: string;
  private enableFileLogging: boolean;
  private enableConsoleLogging: boolean;

  constructor(
    service: string = 'clonegpt',
    environment: string = process.env.NODE_ENV || 'development',
    options: {
      logDir?: string;
      enableFileLogging?: boolean;
      enableConsoleLogging?: boolean;
    } = {}
  ) {
    this.service = service;
    this.environment = environment;
    this.logDir = options.logDir || join(process.cwd(), 'logs');
    this.metricsDir = join(this.logDir, 'metrics');
    this.enableFileLogging = options.enableFileLogging !== false;
    this.enableConsoleLogging = options.enableConsoleLogging !== false;

    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    try {
      if (this.enableFileLogging) {
        if (!existsSync(this.logDir)) {
          mkdirSync(this.logDir, { recursive: true });
        }
        if (!existsSync(this.metricsDir)) {
          mkdirSync(this.metricsDir, { recursive: true });
        }
      }
    } catch (error) {
      console.warn('Failed to create monitoring directories:', error);
      this.enableFileLogging = false;
    }
  }

  async reportError(error: ErrorReport): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const logEntry = {
        timestamp,
        level: error.severity.toUpperCase(),
        service: this.service,
        environment: this.environment,
        type: 'error',
        message: error.message,
        error: {
          name: error.error instanceof Error ? error.error.name : 'Unknown',
          message: error.error instanceof Error ? error.error.message : error.message,
          stack: error.error instanceof Error ? error.error.stack : undefined,
        },
        userId: error.userId,
        context: error.context,
        tags: error.tags,
        fingerprint: error.fingerprint,
      };

      // Console logging
      if (this.enableConsoleLogging) {
        const emoji = this.getSeverityEmoji(error.severity);
        console.error(`${emoji} [${timestamp}] ${error.severity.toUpperCase()}: ${error.message}`);
        if (error.error instanceof Error && error.error.stack) {
          console.error(error.error.stack);
        }
        if (error.context) {
          console.error('Context:', JSON.stringify(error.context, null, 2));
        }
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.logDir, `errors-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }
    } catch (loggingError) {
      console.error('Failed to report error:', loggingError);
    }
  }

  async reportPerformance(metric: PerformanceMetric): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const logEntry = {
        timestamp,
        service: this.service,
        environment: this.environment,
        type: 'performance',
        name: metric.name,
        value: metric.value,
        unit: metric.unit || 'milliseconds',
        operation: metric.operation,
        measurements: metric.measurements,
        context: metric.context,
        tags: metric.tags,
      };

      // Console logging
      if (this.enableConsoleLogging) {
        const valueStr = metric.value !== undefined ? `${metric.value}${metric.unit || 'ms'}` : 'N/A';
        console.log(`⚡ [${timestamp}] PERFORMANCE: ${metric.name} = ${valueStr}`);
        if (metric.measurements) {
          Object.entries(metric.measurements).forEach(([key, value]) => {
            console.log(`   ${key}: ${value}ms`);
          });
        }
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.metricsDir, `performance-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }

      // Store metrics for aggregation
      await this.storeMetricForAggregation('performance', metric.name, metric.value || 0, metric.tags);
    } catch (error) {
      console.error('Failed to report performance metric:', error);
    }
  }

  async reportCustomMetric(metric: CustomMetric): Promise<void> {
    try {
      const timestamp = metric.timestamp || new Date();
      const logEntry = {
        timestamp: timestamp.toISOString(),
        service: this.service,
        environment: this.environment,
        type: 'custom_metric',
        name: metric.name,
        value: metric.value,
        unit: metric.unit || 'count',
        context: metric.context,
        tags: metric.tags,
      };

      // Console logging
      if (this.enableConsoleLogging) {
        console.log(`📊 [${timestamp.toISOString()}] METRIC: ${metric.name} = ${metric.value} ${metric.unit || 'count'}`);
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.metricsDir, `custom-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }

      // Store metrics for aggregation
      await this.storeMetricForAggregation('custom', metric.name, metric.value, metric.tags);
    } catch (error) {
      console.error('Failed to report custom metric:', error);
    }
  }

  async setUserContext(userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const logEntry = {
        timestamp,
        service: this.service,
        environment: this.environment,
        type: 'user_context',
        userId,
        properties,
      };

      // Console logging
      if (this.enableConsoleLogging) {
        console.log(`👤 [${timestamp}] USER CONTEXT: ${userId}`);
        if (properties) {
          console.log('   Properties:', JSON.stringify(properties, null, 2));
        }
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.logDir, `user-context-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }
    } catch (error) {
      console.error('Failed to set user context:', error);
    }
  }

  async addBreadcrumb(message: string, category?: string, level?: string, data?: Record<string, any>): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const logEntry = {
        timestamp,
        service: this.service,
        environment: this.environment,
        type: 'breadcrumb',
        message,
        category: category || 'custom',
        level: level || 'info',
        data,
      };

      // Console logging
      if (this.enableConsoleLogging) {
        const emoji = this.getLevelEmoji(level || 'info');
        console.log(`${emoji} [${timestamp}] BREADCRUMB [${category || 'custom'}]: ${message}`);
        if (data) {
          console.log('   Data:', JSON.stringify(data, null, 2));
        }
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.logDir, `breadcrumbs-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }
    } catch (error) {
      console.error('Failed to add breadcrumb:', error);
    }
  }

  async startTransaction(name: string, operation?: string): Promise<string> {
    try {
      const transactionId = `${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
      const timestamp = new Date().toISOString();
      
      const logEntry = {
        timestamp,
        service: this.service,
        environment: this.environment,
        type: 'transaction_start',
        transactionId,
        name,
        operation: operation || 'custom',
      };

      // Console logging
      if (this.enableConsoleLogging) {
        console.log(`🚀 [${timestamp}] TRANSACTION START: ${name} (${transactionId})`);
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.logDir, `transactions-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }

      return transactionId;
    } catch (error) {
      console.error('Failed to start transaction:', error);
      return '';
    }
  }

  async finishTransaction(transactionId: string, status?: string): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const logEntry = {
        timestamp,
        service: this.service,
        environment: this.environment,
        type: 'transaction_finish',
        transactionId,
        status: status || 'completed',
      };

      // Console logging
      if (this.enableConsoleLogging) {
        const emoji = status === 'error' ? '❌' : '✅';
        console.log(`${emoji} [${timestamp}] TRANSACTION FINISH: ${transactionId} (${status || 'completed'})`);
      }

      // File logging
      if (this.enableFileLogging) {
        const logFile = join(this.logDir, `transactions-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }
    } catch (error) {
      console.error('Failed to finish transaction:', error);
    }
  }

  async testConnection(): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const testMessage = 'Custom monitoring service connection test';

      // Console logging
      if (this.enableConsoleLogging) {
        console.log(`✅ [${timestamp}] CONNECTION TEST: ${testMessage}`);
      }

      // File logging
      if (this.enableFileLogging) {
        const logEntry = {
          timestamp,
          service: this.service,
          environment: this.environment,
          type: 'connection_test',
          message: testMessage,
        };

        const logFile = join(this.logDir, `system-${this.getDateString()}.log`);
        const logLine = JSON.stringify(logEntry) + '\n';
        appendFileSync(logFile, logLine);
      }
    } catch (error) {
      throw new Error(`Custom monitoring connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // Custom monitoring specific methods
  async generateReport(startDate?: Date, endDate?: Date): Promise<string> {
    try {
      const start = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000); // Last 24 hours
      const end = endDate || new Date();

      const report = `
# Custom Monitoring Report
Service: ${this.service}
Environment: ${this.environment}
Period: ${start.toISOString()} to ${end.toISOString()}

## Summary
- Log Directory: ${this.logDir}
- Metrics Directory: ${this.metricsDir}
- File Logging: ${this.enableFileLogging ? 'Enabled' : 'Disabled'}
- Console Logging: ${this.enableConsoleLogging ? 'Enabled' : 'Disabled'}

## Metrics Collected
${await this.getMetricsSummary()}

## Recent Errors
${await this.getRecentErrors(10)}

## Performance Summary
${await this.getPerformanceSummary()}
`;

      return report.trim();
    } catch (error) {
      console.error('Failed to generate report:', error);
      return 'Failed to generate monitoring report';
    }
  }

  private async storeMetricForAggregation(type: string, name: string, value: number, tags?: Record<string, string>): Promise<void> {
    try {
      if (!this.enableFileLogging) return;

      const aggregationFile = join(this.metricsDir, `aggregation-${this.getDateString()}.json`);
      let aggregationData: any = {};

      if (existsSync(aggregationFile)) {
        try {
          const content = require('fs').readFileSync(aggregationFile, 'utf8');
          aggregationData = JSON.parse(content);
        } catch (error) {
          // File might be corrupted, start fresh
          aggregationData = {};
        }
      }

      const key = `${type}.${name}`;
      if (!aggregationData[key]) {
        aggregationData[key] = {
          count: 0,
          sum: 0,
          min: value,
          max: value,
          avg: 0,
          tags,
        };
      }

      aggregationData[key].count++;
      aggregationData[key].sum += value;
      aggregationData[key].min = Math.min(aggregationData[key].min, value);
      aggregationData[key].max = Math.max(aggregationData[key].max, value);
      aggregationData[key].avg = aggregationData[key].sum / aggregationData[key].count;

      writeFileSync(aggregationFile, JSON.stringify(aggregationData, null, 2));
    } catch (error) {
      console.error('Failed to store metric for aggregation:', error);
    }
  }

  private async getMetricsSummary(): Promise<string> {
    try {
      const aggregationFile = join(this.metricsDir, `aggregation-${this.getDateString()}.json`);
      if (!existsSync(aggregationFile)) {
        return 'No metrics data available for today';
      }

      const content = require('fs').readFileSync(aggregationFile, 'utf8');
      const data = JSON.parse(content);

      let summary = '';
      Object.entries(data).forEach(([key, metrics]: [string, any]) => {
        summary += `- ${key}: count=${metrics.count}, avg=${metrics.avg.toFixed(2)}, min=${metrics.min}, max=${metrics.max}\n`;
      });

      return summary || 'No metrics available';
    } catch (error) {
      return 'Failed to load metrics summary';
    }
  }

  private async getRecentErrors(limit: number = 10): Promise<string> {
    try {
      const errorFile = join(this.logDir, `errors-${this.getDateString()}.log`);
      if (!existsSync(errorFile)) {
        return 'No errors logged today';
      }

      const content = require('fs').readFileSync(errorFile, 'utf8');
      const lines = content.trim().split('\n').slice(-limit);
      
      let errorSummary = '';
      lines.forEach(line => {
        try {
          const error = JSON.parse(line);
          errorSummary += `- [${error.timestamp}] ${error.level}: ${error.message}\n`;
        } catch (parseError) {
          // Skip malformed lines
        }
      });

      return errorSummary || 'No recent errors';
    } catch (error) {
      return 'Failed to load recent errors';
    }
  }

  private async getPerformanceSummary(): Promise<string> {
    try {
      const perfFile = join(this.metricsDir, `performance-${this.getDateString()}.log`);
      if (!existsSync(perfFile)) {
        return 'No performance data available for today';
      }

      const content = require('fs').readFileSync(perfFile, 'utf8');
      const lines = content.trim().split('\n');
      
      const metrics: Record<string, number[]> = {};
      lines.forEach(line => {
        try {
          const perf = JSON.parse(line);
          if (perf.value !== undefined) {
            if (!metrics[perf.name]) {
              metrics[perf.name] = [];
            }
            metrics[perf.name].push(perf.value);
          }
        } catch (parseError) {
          // Skip malformed lines
        }
      });

      let summary = '';
      Object.entries(metrics).forEach(([name, values]) => {
        const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
        const min = Math.min(...values);
        const max = Math.max(...values);
        summary += `- ${name}: avg=${avg.toFixed(2)}ms, min=${min}ms, max=${max}ms, samples=${values.length}\n`;
      });

      return summary || 'No performance metrics available';
    } catch (error) {
      return 'Failed to load performance summary';
    }
  }

  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getSeverityEmoji(severity: string): string {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'fatal':
        return '🔥';
      case 'error':
        return '❌';
      case 'warning':
      case 'warn':
        return '⚠️';
      case 'info':
        return 'ℹ️';
      case 'debug':
        return '🐛';
      default:
        return '📝';
    }
  }

  private getLevelEmoji(level: string): string {
    switch (level.toLowerCase()) {
      case 'error':
        return '❌';
      case 'warn':
      case 'warning':
        return '⚠️';
      case 'info':
        return 'ℹ️';
      case 'debug':
        return '🐛';
      default:
        return '📝';
    }
  }
}