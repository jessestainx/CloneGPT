import { 
  StorageProvider, 
  StorageFile, 
  StorageUploadOptions, 
  StorageDownloadOptions,
  StorageListOptions,
  StorageListResult,
  StorageStats,
  StorageError,
  STORAGE_ERRORS
} from './types'
import { BaseIntegrationService } from '../base/BaseIntegrationService'

export abstract class BaseStorageService extends BaseIntegrationService implements StorageProvider {
  abstract name: string

  constructor(config: any) {
    super(config)
  }

  // Abstract methods that must be implemented by providers
  abstract upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile>
  abstract download(path: string, options?: StorageDownloadOptions): Promise<Buffer>
  abstract getUrl(path: string, options?: StorageDownloadOptions): Promise<string>
  abstract delete(path: string): Promise<void>
  abstract list(options?: StorageListOptions): Promise<StorageListResult>
  abstract exists(path: string): Promise<boolean>
  abstract getStats(): Promise<StorageStats>
  abstract copy(sourcePath: string, destinationPath: string): Promise<StorageFile>
  abstract move(sourcePath: string, destinationPath: string): Promise<StorageFile>

  // Common utility methods
  protected validateFile(file: Buffer | Uint8Array, options: StorageUploadOptions): void {
    // Check file size
    if (options.maxSize && file.length > options.maxSize) {
      throw new StorageError(
        `File size ${file.length} exceeds maximum allowed size ${options.maxSize}`,
        STORAGE_ERRORS.FILE_TOO_LARGE,
        413,
        this.name
      )
    }

    // Check file type if specified
    if (options.allowedTypes && options.contentType) {
      const isAllowed = options.allowedTypes.some(type => {
        if (type.includes('*')) {
          const baseType = type.split('/')[0]
          return options.contentType?.startsWith(baseType + '/')
        }
        return options.contentType === type
      })

      if (!isAllowed) {
        throw new StorageError(
          `File type ${options.contentType} is not allowed. Allowed types: ${options.allowedTypes.join(', ')}`,
          STORAGE_ERRORS.INVALID_FILE_TYPE,
          400,
          this.name
        )
      }
    }
  }

  protected generatePath(options: StorageUploadOptions): string {
    const timestamp = new Date().toISOString().split('T')[0]
    const randomId = Math.random().toString(36).substring(2, 15)
    
    let path = options.path || `uploads/${timestamp}`
    let filename = options.filename || `file_${randomId}`

    // Ensure path doesn't start with /
    path = path.replace(/^\/+/, '')
    
    // Ensure path ends with /
    if (path && !path.endsWith('/')) {
      path += '/'
    }

    return `${path}${filename}`
  }

  protected generateFileId(): string {
    return `file_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
  }

  protected getContentType(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase()
    
    const mimeTypes: Record<string, string> = {
      // Images
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
      'svg': 'image/svg+xml',
      
      // Documents
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'ppt': 'application/vnd.ms-powerpoint',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      
      // Text
      'txt': 'text/plain',
      'csv': 'text/csv',
      'json': 'application/json',
      'xml': 'application/xml',
      'html': 'text/html',
      'css': 'text/css',
      'js': 'application/javascript',
      'ts': 'application/typescript',
      
      // Archives
      'zip': 'application/zip',
      'rar': 'application/x-rar-compressed',
      '7z': 'application/x-7z-compressed',
      'tar': 'application/x-tar',
      'gz': 'application/gzip',
      
      // Audio
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'ogg': 'audio/ogg',
      
      // Video
      'mp4': 'video/mp4',
      'avi': 'video/x-msvideo',
      'mov': 'video/quicktime',
      'wmv': 'video/x-ms-wmv'
    }

    return mimeTypes[ext || ''] || 'application/octet-stream'
  }

  protected formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    let size = bytes
    let unitIndex = 0

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024
      unitIndex++
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`
  }

  protected sanitizePath(path: string): string {
    // Remove dangerous characters and normalize path
    return path
      .replace(/[<>:"|?*]/g, '_')
      .replace(/\.\./g, '_')
      .replace(/\/+/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '')
  }

  // Health check implementation
  async checkHealth(): Promise<{ healthy: boolean; message: string; details?: any }> {
    try {
      // Test basic functionality
      const testFile = Buffer.from('health-check-test')
      const testPath = `health-check/${Date.now()}.txt`
      
      // Upload test file
      const uploadedFile = await this.upload(testFile, {
        path: testPath,
        contentType: 'text/plain'
      })

      // Check if file exists
      const exists = await this.exists(uploadedFile.path)
      if (!exists) {
        throw new Error('Uploaded file not found')
      }

      // Download test file
      const downloadedFile = await this.download(uploadedFile.path)
      if (downloadedFile.toString() !== 'health-check-test') {
        throw new Error('Downloaded file content mismatch')
      }

      // Clean up test file
      await this.delete(uploadedFile.path)

      return {
        healthy: true,
        message: `${this.name} storage is healthy`,
        details: {
          provider: this.name,
          testFileSize: testFile.length,
          uploadTime: Date.now()
        }
      }
    } catch (error) {
      return {
        healthy: false,
        message: `${this.name} storage health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: {
          provider: this.name,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  // Get service metrics
  async getMetrics(): Promise<Record<string, any>> {
    try {
      const stats = await this.getStats()
      
      return {
        provider: this.name,
        totalFiles: stats.totalFiles,
        totalSize: stats.totalSize,
        usedQuota: stats.usedQuota,
        availableQuota: stats.availableQuota,
        quotaUsagePercent: stats.availableQuota > 0 
          ? Math.round((stats.usedQuota / stats.availableQuota) * 100)
          : 0,
        formattedTotalSize: this.formatFileSize(stats.totalSize),
        formattedUsedQuota: this.formatFileSize(stats.usedQuota),
        formattedAvailableQuota: this.formatFileSize(stats.availableQuota)
      }
    } catch (error) {
      return {
        provider: this.name,
        error: error instanceof Error ? error.message : 'Unknown error',
        totalFiles: 0,
        totalSize: 0,
        usedQuota: 0,
        availableQuota: 0
      }
    }
  }
}