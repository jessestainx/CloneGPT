import { logger } from './logger'

export interface MonitoringService {
  info(message: string, data?: any): void
  warn(message: string, data?: any): void
  error(message: string, data?: any): void
  debug(message: string, data?: any): void
}

class SimpleMonitoringService implements MonitoringService {
  info(message: string, data?: any): void {
    logger.info(message, data)
  }

  warn(message: string, data?: any): void {
    logger.warn(message, data)
  }

  error(message: string, data?: any): void {
    logger.error(message, data)
  }

  debug(message: string, data?: any): void {
    logger.debug(message, data)
  }
}

export function createMonitoringService(): MonitoringService {
  return new SimpleMonitoringService()
}