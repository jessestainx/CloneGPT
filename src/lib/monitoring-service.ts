import { MonitoringService, Metric } from '@/types/monitoring';

export function createMonitoringService(): MonitoringService {
  return new DefaultMonitoringService();
}

class DefaultMonitoringService implements MonitoringService {
  info(msg: string, data?: any): void {
    console.log(`[INFO] ${msg}`, data || '');
  }

  error(msg: string, error?: any): void {
    console.error(`[ERROR] ${msg}`, error || '');
  }

  trackMetric(name: string, value: number, tags?: Record<string, string>): void {
    console.log(`[METRIC] ${name}: ${value}`, tags || '');
  }

  async measurePerformance<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = Date.now();
    try {
      const result = await fn();
      const duration = Date.now() - start;
      this.trackMetric(`${name}_duration`, duration);
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      this.trackMetric(`${name}_duration`, duration);
      this.trackMetric(`${name}_errors`, 1);
      throw error;
    }
  }

  startSpan(name: string) {
    const start = Date.now();
    console.log(`[SPAN_START] ${name}`);
    return {
      end: () => {
        const duration = Date.now() - start;
        console.log(`[SPAN_END] ${name} - ${duration}ms`);
        this.trackMetric(`${name}_duration`, duration);
      }
    };
  }

  recordError(error: Error, context?: Record<string, any>): void {
    console.error(`[ERROR] ${error.message}`, {
      error,
      context,
      stack: error.stack
    });
    this.trackMetric('errors', 1);
  }

  async healthCheck(): Promise<Record<string, boolean>> {
    // TODO: Implement actual health checks
    return {
      database: true,
      cache: true,
      queue: true
    };
  }
}
