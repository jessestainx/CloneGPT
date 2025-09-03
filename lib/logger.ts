interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug'
  message: string
  data?: any
  timestamp: string
  userId?: string
  requestId?: string
}

class Logger {
  private logs: LogEntry[] = []
  private maxLogs = 1000

  log(level: LogEntry['level'], message: string, data?: any, userId?: string) {
    const entry: LogEntry = {
      level,
      message,
      data,
      timestamp: new Date().toISOString(),
      userId,
      requestId: this.generateRequestId()
    }

    this.logs.push(entry)
    
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs)
    }

    // Console output in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[${entry.level.toUpperCase()}] ${entry.message}`, data || '')
    }

    // In production, send to external service
    if (process.env.NODE_ENV === 'production') {
      this.sendToExternalService(entry)
    }
  }

  info(message: string, data?: any, userId?: string) {
    this.log('info', message, data, userId)
  }

  warn(message: string, data?: any, userId?: string) {
    this.log('warn', message, data, userId)
  }

  error(message: string, data?: any, userId?: string) {
    this.log('error', message, data, userId)
  }

  debug(message: string, data?: any, userId?: string) {
    this.log('debug', message, data, userId)
  }

  getLogs(level?: LogEntry['level'], limit = 100) {
    let filteredLogs = this.logs
    
    if (level) {
      filteredLogs = this.logs.filter(log => log.level === level)
    }
    
    return filteredLogs.slice(-limit).reverse()
  }

  getMetrics() {
    const now = Date.now()
    const oneHourAgo = now - 60 * 60 * 1000
    
    const recentLogs = this.logs.filter(log => 
      new Date(log.timestamp).getTime() > oneHourAgo
    )

    return {
      total: this.logs.length,
      lastHour: recentLogs.length,
      errors: recentLogs.filter(log => log.level === 'error').length,
      warnings: recentLogs.filter(log => log.level === 'warn').length,
      info: recentLogs.filter(log => log.level === 'info').length
    }
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15)
  }

  private async sendToExternalService(entry: LogEntry) {
    // Placeholder for external logging service
    // Could integrate with Sentry, LogRocket, etc.
  }
}

export const logger = new Logger()