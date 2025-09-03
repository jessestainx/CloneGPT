export interface StorageFile {
  id: string
  name: string
  size: number
  type: string
  url: string
  path: string
  uploadedAt: Date
  metadata?: Record<string, any>
}

export interface StorageUploadOptions {
  path?: string
  filename?: string
  contentType?: string
  metadata?: Record<string, any>
  public?: boolean
  maxSize?: number
  allowedTypes?: string[]
}

export interface StorageDownloadOptions {
  expiresIn?: number
  inline?: boolean
  filename?: string
}

export interface StorageListOptions {
  prefix?: string
  limit?: number
  cursor?: string
  recursive?: boolean
}

export interface StorageListResult {
  files: StorageFile[]
  hasMore: boolean
  nextCursor?: string
}

export interface StorageStats {
  totalFiles: number
  totalSize: number
  usedQuota: number
  availableQuota: number
}

export interface StorageProvider {
  name: string
  upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile>
  download(path: string, options?: StorageDownloadOptions): Promise<Buffer>
  getUrl(path: string, options?: StorageDownloadOptions): Promise<string>
  delete(path: string): Promise<void>
  list(options?: StorageListOptions): Promise<StorageListResult>
  exists(path: string): Promise<boolean>
  getStats(): Promise<StorageStats>
  copy(sourcePath: string, destinationPath: string): Promise<StorageFile>
  move(sourcePath: string, destinationPath: string): Promise<StorageFile>
}

export type StorageProviderType = 'vercel-blob' | 'aws-s3' | 'local' | 'mock'

export interface StorageConfig {
  provider: StorageProviderType
  vercelBlob?: {
    token: string
    baseUrl?: string
  }
  awsS3?: {
    accessKeyId: string
    secretAccessKey: string
    region: string
    bucket: string
    endpoint?: string
  }
  local?: {
    basePath: string
    baseUrl: string
  }
  mock?: {
    enabled: boolean
    delay?: number
  }
}

export class StorageError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public provider?: string
  ) {
    super(message)
    this.name = 'StorageError'
  }
}

export const STORAGE_ERRORS = {
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  UPLOAD_FAILED: 'UPLOAD_FAILED',
  DOWNLOAD_FAILED: 'DOWNLOAD_FAILED',
  DELETE_FAILED: 'DELETE_FAILED',
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  CONFIGURATION_ERROR: 'CONFIGURATION_ERROR'
} as const