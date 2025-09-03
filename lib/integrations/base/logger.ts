/**
 * Integration Logger
 * Provides logging functionality for integrations
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  integration: string;
  message: string;
  data?: any;
}

class IntegrationLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 1000;

  private log(level: LogLevel, integration: string, message: string, data?: any) {
    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      integration,
      message,
      data
    };

    this.logs.push(entry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console output in development
    if (process.env.NODE_ENV === 'development') {
      const timestamp = entry.timestamp.toISOString();
      const prefix = `[${timestamp}] [${level.toUpperCase()}] [${integration}]`;
      
      switch (level) {
        case 'debug':
          console.debug(prefix, message, data || '');
          break;
        case 'info':
          console.info(prefix, message, data || '');
          break;
        case 'warn':
          console.warn(prefix, message, data || '');
          break;
        case 'error':
          console.error(prefix, message, data || '');
          break;
      }
    }
  }

  debug(integration: string, message: string, data?: any) {
    this.log('debug', integration, message, data);
  }

  info(integration: string, message: string, data?: any) {
    this.log('info', integration, message, data);
  }

  warn(integration: string, message: string, data?: any) {
    this.log('warn', integration, message, data);
  }

  error(integration: string, message: string, data?: any) {
    this.log('error', integration, message, data);
  }

  getLogs(integration?: string, level?: LogLevel): LogEntry[] {
    let filteredLogs = this.logs;

    if (integration) {
      filteredLogs = filteredLogs.filter(log => log.integration === integration);
    }

    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }

    return filteredLogs;
  }

  clearLogs() {
    this.logs = [];
  }
}

// Export singleton instance
export const integrationLogger = new IntegrationLogger();
export { IntegrationLogger, LogLevel, LogEntry };