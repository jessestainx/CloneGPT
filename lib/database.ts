import { PrismaClient } from '@prisma/client'
import { getConfig, isDevelopment, isProduction } from '@/lib/config/index'

// Declare global type for Prisma to prevent multiple instances in development
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined
}

// Create a single instance of Prisma Client with configuration
const prismaClientSingleton = () => {
  const config = getConfig()
  
  return new PrismaClient({
    datasources: {
      db: {
        url: config.database.url,
      },
    },
    log: isDevelopment() 
      ? ['query', 'error', 'warn', 'info'] 
      : ['error'],
    errorFormat: 'pretty'
  })
}

// Use global variable in development to preserve client between hot reloads
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton()

if (!isProduction()) {
  globalForPrisma.prisma = prisma
}

// Database connection management with retry logic
export async function connectDB(retries = 3, delay = 1000): Promise<boolean> {
  const config = getConfig()
  
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await prisma.$connect()
      
      // Test the connection with a simple query
      await prisma.$queryRaw`SELECT 1`
      
      console.log('✅ Database connected successfully')
      
      // Log connection info
      const dbType = config.database.url.includes('postgresql') ? 'PostgreSQL' : 
                    config.database.url.includes('mysql') ? 'MySQL' : 'SQLite'
      console.log(`📊 Database: ${dbType}`)
      
      return true
    } catch (error) {
      console.error(`❌ Database connection attempt ${attempt}/${retries} failed:`, error)
      
      if (attempt === retries) {
        // In development, continue with limited functionality
        if (isDevelopment()) {
          console.warn('⚠️ Running in development mode without database')
          return false
        }
        // In production, this is critical
        throw error
      }
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay * attempt))
    }
  }
  
  return false
}

// Disconnect from database
export async function disconnectDB() {
  try {
    await prisma.$disconnect()
    console.log('Database disconnected')
  } catch (error) {
    console.error('Error disconnecting from database:', error)
  }
}

// Transaction helper for complex operations
export async function withTransaction<T>(
  fn: (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>) => Promise<T>
): Promise<T> {
  return prisma.$transaction(fn)
}

// Enhanced health check for database connection
export async function checkDatabaseHealth(): Promise<{
  connected: boolean
  latency: number
  poolStatus?: {
    active: number
    idle: number
    waiting: number
  }
  version?: string
  error?: string
}> {
  const startTime = Date.now()
  
  try {
    // Test basic connectivity
    await prisma.$queryRaw`SELECT 1`
    
    // Get database version
    let version: string | undefined
    try {
      const result = await prisma.$queryRaw`SELECT version()` as any[]
      version = result[0]?.version
    } catch {
      // Version query might not work on all databases
    }
    
    // Get connection pool status (if available)
    let poolStatus: any
    try {
      // This is a Prisma internal API and might not always be available
      poolStatus = (prisma as any)._engine?.connectionPool?.getStatus?.()
    } catch {
      // Pool status not available
    }
    
    return {
      connected: true,
      latency: Date.now() - startTime,
      poolStatus,
      version
    }
  } catch (error) {
    return {
      connected: false,
      latency: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

// Connection monitoring
let connectionMonitor: NodeJS.Timeout | null = null

export function startConnectionMonitoring(intervalMs = 30000) {
  if (connectionMonitor) {
    clearInterval(connectionMonitor)
  }
  
  connectionMonitor = setInterval(async () => {
    try {
      const health = await checkDatabaseHealth()
      
      if (!health.connected) {
        console.warn('⚠️ Database connection lost, attempting to reconnect...')
        await connectDB()
      } else if (health.latency > 5000) {
        console.warn(`⚠️ High database latency: ${health.latency}ms`)
      }
    } catch (error) {
      console.error('❌ Connection monitoring failed:', error)
    }
  }, intervalMs)
}

export function stopConnectionMonitoring() {
  if (connectionMonitor) {
    clearInterval(connectionMonitor)
    connectionMonitor = null
  }
}

// Utility function to handle database errors
export function handleDatabaseError(error: unknown): {
  message: string
  code?: string
  statusCode: number
} {
  if (error instanceof Error) {
    // Prisma specific errors
    if ('code' in error) {
      const prismaError = error as any
      
      switch (prismaError.code) {
        case 'P2002':
          return {
            message: 'A unique constraint violation occurred',
            code: prismaError.code,
            statusCode: 409
          }
        case 'P2025':
          return {
            message: 'Record not found',
            code: prismaError.code,
            statusCode: 404
          }
        case 'P2003':
          return {
            message: 'Foreign key constraint violation',
            code: prismaError.code,
            statusCode: 400
          }
        case 'P2024':
          return {
            message: 'Connection timeout - database might be unavailable',
            code: prismaError.code,
            statusCode: 503
          }
        default:
          return {
            message: prismaError.message || 'Database error occurred',
            code: prismaError.code,
            statusCode: 500
          }
      }
    }
    
    return {
      message: error.message,
      statusCode: 500
    }
  }
  
  return {
    message: 'An unknown database error occurred',
    statusCode: 500
  }
}

// Database utilities
export class DatabaseUtils {
  // Batch operations
  static async batchInsert<T>(
    model: any,
    data: T[],
    batchSize = 100
  ): Promise<void> {
    for (let i = 0; i < data.length; i += batchSize) {
      const batch = data.slice(i, i + batchSize)
      await model.createMany({
        data: batch,
        skipDuplicates: true
      })
    }
  }
  
  // Soft delete utility
  static async softDelete(
    model: any,
    where: any
  ): Promise<any> {
    return model.update({
      where,
      data: {
        deletedAt: new Date(),
        updatedAt: new Date()
      }
    })
  }
  
  // Pagination helper
  static getPaginationParams(page = 1, limit = 10) {
    const skip = (page - 1) * limit
    return {
      skip,
      take: limit
    }
  }
  
  // Search helper with full-text search
  static buildSearchQuery(searchTerm: string, fields: string[]) {
    if (!searchTerm) return {}
    
    return {
      OR: fields.map(field => ({
        [field]: {
          contains: searchTerm,
          mode: 'insensitive' as const
        }
      }))
    }
  }
  
  // Date range filter
  static buildDateRangeFilter(
    field: string,
    startDate?: Date,
    endDate?: Date
  ) {
    const filter: any = {}
    
    if (startDate || endDate) {
      filter[field] = {}
      if (startDate) filter[field].gte = startDate
      if (endDate) filter[field].lte = endDate
    }
    
    return filter
  }
}

// Database metrics collection
export class DatabaseMetrics {
  static async collectMetrics() {
    try {
      const [
        userCount,
        projectCount,
        deploymentCount,
        activeSubscriptions
      ] = await Promise.all([
        prisma.user.count(),
        prisma.project.count(),
        prisma.deployment.count(),
        prisma.subscription.count({
          where: { status: 'ACTIVE' }
        })
      ])
      
      return {
        users: userCount,
        projects: projectCount,
        deployments: deploymentCount,
        activeSubscriptions,
        timestamp: new Date()
      }
    } catch (error) {
      console.error('Failed to collect database metrics:', error)
      return null
    }
  }
  
  static async getTableSizes() {
    try {
      // This query works for PostgreSQL
      const result = await prisma.$queryRaw`
        SELECT 
          schemaname,
          tablename,
          attname,
          n_distinct,
          correlation
        FROM pg_stats
        WHERE schemaname = 'public'
        ORDER BY tablename, attname;
      ` as any[]
      
      return result
    } catch (error) {
      // Fallback for other databases or if query fails
      console.warn('Could not get table sizes:', error)
      return []
    }
  }
}

// Cache integration
export class DatabaseCache {
  private static cache = new Map<string, { data: any; expires: number }>()
  
  static async get<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlMs = 60000
  ): Promise<T> {
    const cached = this.cache.get(key)
    
    if (cached && cached.expires > Date.now()) {
      return cached.data
    }
    
    const data = await fetcher()
    this.cache.set(key, {
      data,
      expires: Date.now() + ttlMs
    })
    
    return data
  }
  
  static invalidate(pattern?: string) {
    if (pattern) {
      for (const key of Array.from(this.cache.keys())) {
        if (key.includes(pattern)) {
          this.cache.delete(key)
        }
      }
    } else {
      this.cache.clear()
    }
  }
}

// Export types for use in other files
export type { 
  User, 
  Project,
  Analysis, 
  Subscription, 
  Deployment,
  CodeGeneration,
  Integration,
  ApiKey,
  WebhookEvent,
  ProjectStatus,
  DeploymentStatus,
  SubscriptionStatus
} from '@prisma/client'

// Initialize connection and monitoring
export async function initializeDatabase() {
  try {
    const connected = await connectDB()
    
    if (connected && isProduction()) {
      // Start connection monitoring in production
      startConnectionMonitoring()
      
      // Collect initial metrics
      const metrics = await DatabaseMetrics.collectMetrics()
      if (metrics) {
        console.log('📊 Database metrics:', metrics)
      }
    }
    
    return connected
  } catch (error) {
    console.error('Failed to initialize database:', error)
    throw error
  }
}

// Initialize connection on module load in production (but not during build)
if (isProduction() && process.env.NEXT_PHASE !== 'phase-production-build') {
  initializeDatabase().catch(error => {
    console.error('Failed to initialize database on startup:', error)
    // Don't exit during build
    if (process.env.NEXT_PHASE !== 'phase-production-build') {
      process.exit(1)
    }
  })
}

// Check if we're in a Node.js environment (not Edge runtime)
const isNodeEnvironment = typeof process !== 'undefined' && 
  typeof process.on === 'function' && 
  typeof process.exit === 'function';

// Graceful shutdown - only register in Node.js environment
if (isNodeEnvironment) {
  process.on('beforeExit', async () => {
    stopConnectionMonitoring()
    await disconnectDB()
  })

  process.on('SIGTERM', async () => {
    console.log('SIGTERM received, closing database connection...')
    stopConnectionMonitoring()
    await disconnectDB()
    process.exit(0)
  })

  process.on('SIGINT', async () => {
    console.log('SIGINT received, closing database connection...')
    stopConnectionMonitoring()
    await disconnectDB()
    process.exit(0)
  })
}

export default prisma