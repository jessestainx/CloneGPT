export interface Metric {
  name: string;
  value: number;
  timestamp: number;
  tags: Record<string, string>;
}

export interface MonitoringService {
  info(msg: string, data?: any): void;
  error(msg: string, error?: any): void;
  trackMetric(name: string, value: number, tags?: Record<string, string>): void;
  measurePerformance<T>(name: string, fn: () => Promise<T>): Promise<T>;
  healthCheck(): Promise<Record<string, boolean>>;
  startSpan(name: string): { end: () => void };
  recordError(error: Error, context?: Record<string, any>): void;
}

export interface CacheMetrics {
  hitRate: number;
  memoryUsage: string;
  totalKeys: number;
  uptime: number;
}

export interface MetricData {
  name: string;
  value: number;
  tags?: Record<string, string>;
  timestamp?: number;
}
