import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database'

interface APILogEntry {
  method: string
  path: string
  statusCode: number
  responseTime: number
  ip: string
  userAgent: string
  userId?: string
  requestId: string
  timestamp: Date
  requestSize?: number
  responseSize?: number
  error?: string
}

interface APIMetrics {
  totalRequests: number
  averageResponseTime: number
  errorRate: number
  requestsPerMinute: number
  topEndpoints: Array<{ path: string; count: number }>
  statusCodeDistribution: Record<string, number>
}

// Check if we're in a Node.js environment (not Edge runtime)
const isNodeEnvironment = typeof process !== 'undefined' && 
  typeof process.on === 'function' && 
  typeof process.exit === 'function';

export class APILoggingMiddleware {
  private logBuffer: APILogEntry[] = []
  private readonly bufferSize = 100
  private readonly flushInterval = 30000 // 30 seconds

  constructor() {
    // Flush logs periodically
    setInterval(() => {
      this.flushLogs()
    }, this.flushInterval)

    // Flush logs on process exit - only in Node.js environment
    if (isNodeEnvironment) {
      process.on('beforeExit', () => {
        this.flushLogs()
      })
    }
  }

  async handle(request: NextRequest): Promise<NextResponse> {
    const startTime = Date.now()
    const requestId = this.generateRequestId()
    const ip = this.getClientIP(request)
    const userAgent = request.headers.get('user-agent') || ''
    const { pathname } = request.nextUrl
    const method = request.method

    // Get request size
    const requestSize = this.getRequestSize(request)

    // Continue with the request
    const response = NextResponse.next()
    
    // Add request ID to response headers
    response.headers.set('X-Request-ID', requestId)

    // Log the request (async, don't block the response)
    setImmediate(async () => {
      const endTime = Date.now()
      const responseTime = endTime - startTime
      const statusCode = response.status
      const responseSize = this.getResponseSize(response)

      const logEntry: APILogEntry = {
        method,
        path: pathname,
        statusCode,
        responseTime,
        ip,
        userAgent,
        requestId,
        timestamp: new Date(startTime),
        requestSize,
        responseSize
      }

      // Add to buffer
      this.logBuffer.push(logEntry)

      // Flush if buffer is full
      if (this.logBuffer.length >= this.bufferSize) {
        await this.flushLogs()
      }

      // Log to console for immediate visibility
      console.log(
        `[${requestId}] ${method} ${pathname} - ${statusCode} - ${responseTime}ms - ${ip}`
      )
    })

    return response
  }

  private async flushLogs(): Promise<void> {
    if (this.logBuffer.length === 0) return

    const logsToFlush = [...this.logBuffer]
    this.logBuffer = []

    try {
      // In production, you would send these to a logging service
      // For now, we'll store them in the database
      await this.saveLogs(logsToFlush)
    } catch (error) {
      console.error('Failed to flush API logs:', error)
      // Put logs back in buffer for retry
      this.logBuffer.unshift(...logsToFlush)
    }
  }

  private async saveLogs(logs: APILogEntry[]): Promise<void> {
    try {
      // Create API log entries in database
      await prisma.apiLog.createMany({
        data: logs.map(log => ({
          method: log.method,
          path: log.path,
          statusCode: log.statusCode,
          responseTime: log.responseTime,
          ip: log.ip,
          userAgent: log.userAgent,
          userId: log.userId,
          requestId: log.requestId,
          timestamp: log.timestamp,
          requestSize: log.requestSize,
          responseSize: log.responseSize,
          error: log.error
        })),
        skipDuplicates: true
      })
    } catch (error) {
      console.error('Failed to save API logs to database:', error)
      
      // Fallback: log to console
      logs.forEach(log => {
        console.log(`API_LOG: ${JSON.stringify(log)}`)
      })
    }
  }

  async getMetrics(timeRange: 'hour' | 'day' | 'week' = 'hour'): Promise<APIMetrics> {
    const now = new Date()
    let startTime: Date

    switch (timeRange) {
      case 'hour':
        startTime = new Date(now.getTime() - 60 * 60 * 1000)
        break
      case 'day':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        break
      case 'week':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
    }

    try {
      // Get logs from database
      const logs = await prisma.apiLog.findMany({
        where: {
          timestamp: {
            gte: startTime
          }
        },
        orderBy: {
          timestamp: 'desc'
        }
      })

      // Calculate metrics
      const totalRequests = logs.length
      const averageResponseTime = logs.length > 0 
        ? logs.reduce((sum, log) => sum + log.responseTime, 0) / logs.length 
        : 0

      const errorCount = logs.filter(log => log.statusCode >= 400).length
      const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0

      const timeRangeMs = now.getTime() - startTime.getTime()
      const requestsPerMinute = (totalRequests / (timeRangeMs / 60000))

      // Top endpoints
      const endpointCounts = logs.reduce((acc, log) => {
        acc[log.path] = (acc[log.path] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      const topEndpoints = Object.entries(endpointCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([path, count]) => ({ path, count }))

      // Status code distribution
      const statusCodeDistribution = logs.reduce((acc, log) => {
        const statusGroup = `${Math.floor(log.statusCode / 100)}xx`
        acc[statusGroup] = (acc[statusGroup] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      return {
        totalRequests,
        averageResponseTime: Math.round(averageResponseTime),
        errorRate: Math.round(errorRate * 100) / 100,
        requestsPerMinute: Math.round(requestsPerMinute * 100) / 100,
        topEndpoints,
        statusCodeDistribution
      }
    } catch (error) {
      console.error('Failed to get API metrics:', error)
      return {
        totalRequests: 0,
        averageResponseTime: 0,
        errorRate: 0,
        requestsPerMinute: 0,
        topEndpoints: [],
        statusCodeDistribution: {}
      }
    }
  }

  private getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const cfConnectingIP = request.headers.get('cf-connecting-ip')
    
    return cfConnectingIP || realIP || forwarded?.split(',')[0] || 'unknown'
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15)
  }

  private getRequestSize(request: NextRequest): number | undefined {
    const contentLength = request.headers.get('content-length')
    return contentLength ? parseInt(contentLength, 10) : undefined
  }

  private getResponseSize(response: NextResponse): number | undefined {
    const contentLength = response.headers.get('content-length')
    return contentLength ? parseInt(contentLength, 10) : undefined
  }
}

// Error logging middleware
export class ErrorLoggingMiddleware {
  async logError(
    error: Error,
    request: NextRequest,
    context: {
      userId?: string
      requestId?: string
      additionalData?: Record<string, any>
    } = {}
  ): Promise<void> {
    const { pathname } = request.nextUrl
    const method = request.method
    const ip = this.getClientIP(request)
    const userAgent = request.headers.get('user-agent') || ''

    const errorLog = {
      message: error.message,
      stack: error.stack,
      name: error.name,
      method,
      path: pathname,
      ip,
      userAgent,
      userId: context.userId,
      requestId: context.requestId,
      timestamp: new Date(),
      additionalData: context.additionalData
    }

    try {
      // Save error to database
      await prisma.errorLog.create({
        data: {
          message: errorLog.message,
          stack: errorLog.stack || '',
          name: errorLog.name,
          method: errorLog.method,
          path: errorLog.path,
          ip: errorLog.ip,
          userAgent: errorLog.userAgent,
          userId: errorLog.userId,
          requestId: errorLog.requestId,
          timestamp: errorLog.timestamp,
          additionalData: errorLog.additionalData ? JSON.stringify(errorLog.additionalData) : null
        }
      })
    } catch (dbError) {
      console.error('Failed to save error to database:', dbError)
    }

    // Log to console
    console.error(`[ERROR] ${errorLog.message}`, {
      path: errorLog.path,
      method: errorLog.method,
      name: errorLog.name,
      userId: errorLog.userId,
      requestId: errorLog.requestId
    })
  }

  private getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const cfConnectingIP = request.headers.get('cf-connecting-ip')
    
    return cfConnectingIP || realIP || forwarded?.split(',')[0] || 'unknown'
  }
}

// Create singleton instances
export const apiLogger = new APILoggingMiddleware()
export const errorLogger = new ErrorLoggingMiddleware()

// Export a middleware handler function
export default async function apiLoggingMiddleware(
  request: NextRequest
): Promise<NextResponse> {
  return apiLogger.handle(request)
}