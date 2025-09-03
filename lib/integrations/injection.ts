import IntegrationManager from './manager';
import { initializeIntegrations } from './startup';

/**
 * Service injection utilities for API routes and server actions
 */

// Ensure integrations are initialized before accessing services
let initPromise: Promise<void> | null = null;

async function ensureInitialized(): Promise<IntegrationManager> {
  if (!initPromise) {
    initPromise = initializeIntegrations();
  }
  
  await initPromise;
  return IntegrationManager.getInstance();
}

/**
 * Get OpenAI service instance
 */
export async function getOpenAIService() {
  const manager = await ensureInitialized();
  return manager.getOpenAI();
}

/**
 * Get Stripe service instance
 */
export async function getStripeService() {
  const manager = await ensureInitialized();
  return manager.getStripe();
}

/**
 * Get GitHub service instance
 */
export async function getGitHubService() {
  const manager = await ensureInitialized();
  return manager.getGitHub();
}

/**
 * Get Vercel service instance
 */
export async function getVercelService() {
  const manager = await ensureInitialized();
  return manager.getVercel();
}

/**
 * Get Database service instance
 */
export async function getDatabaseService() {
  const manager = await ensureInitialized();
  return manager.getDatabase();
}

/**
 * Get Email service instance
 */
export async function getEmailService() {
  const manager = await ensureInitialized();
  return manager.getEmail();
}

/**
 * Get Analytics service instance
 */
export async function getAnalyticsService() {
  const manager = await ensureInitialized();
  return manager.getAnalytics();
}

/**
 * Get Storage service instance
 */
export async function getStorageService() {
  const manager = await ensureInitialized();
  return manager.getStorage();
}

/**
 * Get all services at once
 */
export async function getAllServices() {
  const manager = await ensureInitialized();
  
  return {
    openai: manager.getOpenAI(),
    stripe: manager.getStripe(),
    github: manager.getGitHub(),
    vercel: manager.getVercel(),
    database: manager.getDatabase(),
    email: manager.getEmail(),
    analytics: manager.getAnalytics(),
    storage: manager.getStorage(),
  };
}

/**
 * Get integration manager instance
 */
export async function getIntegrationManager(): Promise<IntegrationManager> {
  return await ensureInitialized();
}

/**
 * Decorator for API routes that need services
 */
export function withServices<T extends any[], R>(
  handler: (services: any, ...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    const services = await getAllServices();
    return handler(services, ...args);
  };
}

/**
 * Decorator for API routes that need specific services
 */
export function withService<T extends any[], R>(
  serviceName: 'openai' | 'stripe' | 'github' | 'vercel' | 'database' | 'email' | 'analytics' | 'storage',
  handler: (service: any, ...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    const manager = await ensureInitialized();
    
    let service;
    switch (serviceName) {
      case 'openai':
        service = manager.getOpenAI();
        break;
      case 'stripe':
        service = manager.getStripe();
        break;
      case 'github':
        service = manager.getGitHub();
        break;
      case 'vercel':
        service = manager.getVercel();
        break;
      case 'database':
        service = manager.getDatabase();
        break;
      case 'email':
        service = manager.getEmail();
        break;
      case 'analytics':
        service = manager.getAnalytics();
        break;
      case 'storage':
        service = manager.getStorage();
        break;
      default:
        throw new Error(`Unknown service: ${serviceName}`);
    }
    
    return handler(service, ...args);
  };
}

/**
 * Middleware for tracking service usage
 */
export function trackServiceUsage(serviceName: string, operation: string) {
  return function <T extends any[], R>(
    target: any,
    propertyKey: string,
    descriptor: TypedPropertyDescriptor<(...args: T) => Promise<R>>
  ) {
    const originalMethod = descriptor.value;
    
    if (originalMethod) {
      descriptor.value = async function (...args: T): Promise<R> {
        const startTime = Date.now();
        const manager = await ensureInitialized();
        
        try {
          const result = await originalMethod.apply(this, args);
          
          // Track successful operation
          const responseTime = Date.now() - startTime;
          manager.updateMetrics(serviceName as any, {
            requestCount: 1,
            avgResponseTime: responseTime,
          });
          
          return result;
        } catch (error) {
          // Track error
          manager.updateMetrics(serviceName as any, {
            errorCount: 1,
          });
          
          // Handle service failure
          await manager.handleServiceFailure(serviceName, error as Error);
          
          throw error;
        }
      };
    }
    
    return descriptor;
  };
}

/**
 * Helper to check if a service is available
 */
export async function isServiceAvailable(serviceName: string): Promise<boolean> {
  try {
    const manager = await ensureInitialized();
    const health = manager.getHealth();
    const status = health[serviceName as keyof typeof health];
    return status === 'connected' || status === 'mock';
  } catch {
    return false;
  }
}

/**
 * Helper to get service status
 */
export async function getServiceStatus(serviceName: string): Promise<'connected' | 'disconnected' | 'error' | 'mock'> {
  try {
    const manager = await ensureInitialized();
    const health = manager.getHealth();
    return health[serviceName as keyof typeof health];
  } catch {
    return 'error';
  }
}

/**
 * Helper to get all service statuses
 */
export async function getAllServiceStatuses() {
  try {
    const manager = await ensureInitialized();
    return manager.getHealth();
  } catch {
    return {
      openai: 'error' as const,
      stripe: 'error' as const,
      github: 'error' as const,
      vercel: 'error' as const,
      database: 'error' as const,
      email: 'error' as const,
      analytics: 'error' as const,
      storage: 'error' as const,
    };
  }
}