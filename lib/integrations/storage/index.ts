// Types and interfaces
export * from './types'

// Base service
export { BaseStorageService } from './BaseStorageService'

// Service implementations
export { VercelBlobService } from './VercelBlobService'
export { AWSS3Service } from './AWSS3Service'
export { LocalStorageService } from './LocalStorageService'
export { StorageMockService } from './StorageMockService'

// CDN and optimization services
export * from './CDNService'
export { OptimizedStorageService } from './OptimizedStorageService'

// Error handling and resilience
export * from './StorageErrorHandler'
export { ResilientStorageService } from './ResilientStorageService'

// Factory and main service
export { StorageServiceFactory, storageService } from './StorageServiceFactory'

// Utility functions
export const createStorageService = StorageServiceFactory.getStorageService
export const testStorageProvider = StorageServiceFactory.testStorageService
export const getStorageMetrics = StorageServiceFactory.getStorageMetrics
export const getAvailableStorageProviders = StorageServiceFactory.getAvailableProviders