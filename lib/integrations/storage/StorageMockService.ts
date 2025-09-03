import { 
  StorageFile, 
  StorageUploadOptions, 
  StorageDownloadOptions,
  StorageListOptions,
  StorageListResult,
  StorageStats,
  StorageError,
  STORAGE_ERRORS
} from './types'
import { BaseStorageService } from './BaseStorageService'

interface MockFile {
  id: string
  name: string
  size: number
  type: string
  path: string
  data: Buffer
  uploadedAt: Date
  metadata?: Record<string, any>
}

interface StorageMockConfig {
  enabled: boolean
  delay?: number
  maxFiles?: number
  maxSize?: number
  simulateErrors?: boolean
  errorRate?: number
}

export class StorageMockService extends BaseStorageService {
  name = 'storage-mock'
  private files: Map<string, MockFile> = new Map()
  private config: StorageMockConfig
  private totalSize = 0

  constructor(config: StorageMockConfig) {
    super(config)
    this.config = {
      delay: 100,
      maxFiles: 1000,
      maxSize: 100 * 1024 * 1024, // 100MB
      simulateErrors: false,
      errorRate: 0.1,
      ...config
    }

    // Initialize with some sample files
    this.initializeSampleFiles()
  }

  private initializeSampleFiles(): void {
    const sampleFiles = [
      {
        name: 'sample-image.jpg',
        path: 'images/sample-image.jpg',
        type: 'image/jpeg',
        content: 'fake-image-data'
      },
      {
        name: 'document.pdf',
        path: 'documents/document.pdf',
        type: 'application/pdf',
        content: 'fake-pdf-data'
      },
      {
        name: 'data.json',
        path: 'data/data.json',
        type: 'application/json',
        content: JSON.stringify({ message: 'Hello World', timestamp: new Date().toISOString() })
      }
    ]

    sampleFiles.forEach(file => {
      const buffer = Buffer.from(file.content)
      const mockFile: MockFile = {
        id: this.generateFileId(),
        name: file.name,
        size: buffer.length,
        type: file.type,
        path: file.path,
        data: buffer,
        uploadedAt: new Date(),
        metadata: {
          provider: this.name,
          sample: true
        }
      }
      
      this.files.set(file.path, mockFile)
      this.totalSize += buffer.length
    })

    console.log(`📁 Storage Mock initialized with ${this.files.size} sample files`)
  }

  private async simulateDelay(): Promise<void> {
    if (this.config.delay && this.config.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.config.delay))
    }
  }

  private simulateError(operation: string): void {
    if (this.config.simulateErrors && Math.random() < (this.config.errorRate || 0.1)) {
      throw new StorageError(
        `Simulated ${operation} error`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    await this.simulateDelay()
    this.simulateError('upload')

    try {
      this.validateFile(file, options)
      
      // Check storage limits
      if (this.files.size >= (this.config.maxFiles || 1000)) {
        throw new StorageError(
          'Maximum number of files reached',
          STORAGE_ERRORS.QUOTA_EXCEEDED,
          413,
          this.name
        )
      }

      if (this.totalSize + file.length > (this.config.maxSize || 100 * 1024 * 1024)) {
        throw new StorageError(
          'Storage quota exceeded',
          STORAGE_ERRORS.QUOTA_EXCEEDED,
          413,
          this.name
        )
      }

      const path = this.generatePath(options)
      const contentType = options.contentType || this.getContentType(options.filename || path)
      const buffer = Buffer.from(file)

      const mockFile: MockFile = {
        id: this.generateFileId(),
        name: options.filename || path.split('/').pop() || 'unknown',
        size: buffer.length,
        type: contentType,
        path,
        data: buffer,
        uploadedAt: new Date(),
        metadata: {
          ...options.metadata,
          provider: this.name
        }
      }

      this.files.set(path, mockFile)
      this.totalSize += buffer.length

      console.log(`📁 Mock uploaded: ${path} (${this.formatFileSize(buffer.length)})`)

      return {
        id: mockFile.id,
        name: mockFile.name,
        size: mockFile.size,
        type: mockFile.type,
        url: `mock://storage/${path}`,
        path: mockFile.path,
        uploadedAt: mockFile.uploadedAt,
        metadata: mockFile.metadata
      }
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.UPLOAD_FAILED,
        500,
        this.name
      )
    }
  }

  async download(path: string, options?: StorageDownloadOptions): Promise<Buffer> {
    await this.simulateDelay()
    this.simulateError('download')

    try {
      const file = this.files.get(path)
      
      if (!file) {
        throw new StorageError(
          `File not found: ${path}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      console.log(`📁 Mock downloaded: ${path} (${this.formatFileSize(file.size)})`)
      return file.data
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `Download failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.DOWNLOAD_FAILED,
        500,
        this.name
      )
    }
  }

  async getUrl(path: string, options?: StorageDownloadOptions): Promise<string> {
    await this.simulateDelay()
    this.simulateError('getUrl')

    try {
      const file = this.files.get(path)
      
      if (!file) {
        throw new StorageError(
          `File not found: ${path}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      let url = `mock://storage/${path}`

      // Add query parameters if needed
      const params = new URLSearchParams()
      
      if (options?.expiresIn) {
        params.append('expires', (Date.now() + options.expiresIn * 1000).toString())
      }
      
      if (options?.inline !== undefined) {
        params.append('inline', options.inline.toString())
      }
      
      if (options?.filename) {
        params.append('filename', options.filename)
      }

      if (params.toString()) {
        url += `?${params.toString()}`
      }

      return url
    } catch (error) {
      throw new StorageError(
        `Failed to generate URL: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  async delete(path: string): Promise<void> {
    await this.simulateDelay()
    this.simulateError('delete')

    try {
      const file = this.files.get(path)
      
      if (file) {
        this.files.delete(path)
        this.totalSize -= file.size
        console.log(`📁 Mock deleted: ${path}`)
      }
      
      // Don't throw error if file doesn't exist (idempotent operation)
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `Delete failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.DELETE_FAILED,
        500,
        this.name
      )
    }
  }

  async list(options?: StorageListOptions): Promise<StorageListResult> {
    await this.simulateDelay()
    this.simulateError('list')

    try {
      let files = Array.from(this.files.values())

      // Apply prefix filter
      if (options?.prefix) {
        files = files.filter(file => file.path.startsWith(options.prefix!))
      }

      // Sort files by path
      files.sort((a, b) => a.path.localeCompare(b.path))

      // Handle pagination
      let startIndex = 0
      if (options?.cursor) {
        const cursorIndex = parseInt(options.cursor)
        if (!isNaN(cursorIndex)) {
          startIndex = cursorIndex
        }
      }

      const limit = options?.limit || files.length
      const endIndex = startIndex + limit
      const paginatedFiles = files.slice(startIndex, endIndex)

      const storageFiles: StorageFile[] = paginatedFiles.map(file => ({
        id: file.id,
        name: file.name,
        size: file.size,
        type: file.type,
        url: `mock://storage/${file.path}`,
        path: file.path,
        uploadedAt: file.uploadedAt,
        metadata: file.metadata
      }))

      return {
        files: storageFiles,
        hasMore: endIndex < files.length,
        nextCursor: endIndex < files.length ? endIndex.toString() : undefined
      }
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `List failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  async exists(path: string): Promise<boolean> {
    await this.simulateDelay()
    
    try {
      return this.files.has(path)
    } catch (error) {
      return false
    }
  }

  async getStats(): Promise<StorageStats> {
    await this.simulateDelay()
    this.simulateError('getStats')

    try {
      const totalFiles = this.files.size
      const availableQuota = this.config.maxSize || 100 * 1024 * 1024

      return {
        totalFiles,
        totalSize: this.totalSize,
        usedQuota: this.totalSize,
        availableQuota
      }
    } catch (error) {
      return {
        totalFiles: 0,
        totalSize: 0,
        usedQuota: 0,
        availableQuota: 0
      }
    }
  }

  async copy(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    await this.simulateDelay()
    this.simulateError('copy')

    try {
      const sourceFile = this.files.get(sourcePath)
      
      if (!sourceFile) {
        throw new StorageError(
          `Source file not found: ${sourcePath}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      // Check storage limits
      if (this.files.size >= (this.config.maxFiles || 1000)) {
        throw new StorageError(
          'Maximum number of files reached',
          STORAGE_ERRORS.QUOTA_EXCEEDED,
          413,
          this.name
        )
      }

      if (this.totalSize + sourceFile.size > (this.config.maxSize || 100 * 1024 * 1024)) {
        throw new StorageError(
          'Storage quota exceeded',
          STORAGE_ERRORS.QUOTA_EXCEEDED,
          413,
          this.name
        )
      }

      const copiedFile: MockFile = {
        id: this.generateFileId(),
        name: destinationPath.split('/').pop() || 'unknown',
        size: sourceFile.size,
        type: sourceFile.type,
        path: destinationPath,
        data: Buffer.from(sourceFile.data),
        uploadedAt: new Date(),
        metadata: {
          ...sourceFile.metadata,
          copiedFrom: sourcePath,
          provider: this.name
        }
      }

      this.files.set(destinationPath, copiedFile)
      this.totalSize += sourceFile.size

      console.log(`📁 Mock copied: ${sourcePath} → ${destinationPath}`)

      return {
        id: copiedFile.id,
        name: copiedFile.name,
        size: copiedFile.size,
        type: copiedFile.type,
        url: `mock://storage/${destinationPath}`,
        path: copiedFile.path,
        uploadedAt: copiedFile.uploadedAt,
        metadata: copiedFile.metadata
      }
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `Copy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  async move(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    await this.simulateDelay()
    this.simulateError('move')

    try {
      const sourceFile = this.files.get(sourcePath)
      
      if (!sourceFile) {
        throw new StorageError(
          `Source file not found: ${sourcePath}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      const movedFile: MockFile = {
        ...sourceFile,
        id: this.generateFileId(),
        name: destinationPath.split('/').pop() || 'unknown',
        path: destinationPath,
        uploadedAt: new Date(),
        metadata: {
          ...sourceFile.metadata,
          movedFrom: sourcePath,
          provider: this.name
        }
      }

      // Remove from source and add to destination
      this.files.delete(sourcePath)
      this.files.set(destinationPath, movedFile)

      console.log(`📁 Mock moved: ${sourcePath} → ${destinationPath}`)

      return {
        id: movedFile.id,
        name: movedFile.name,
        size: movedFile.size,
        type: movedFile.type,
        url: `mock://storage/${destinationPath}`,
        path: movedFile.path,
        uploadedAt: movedFile.uploadedAt,
        metadata: movedFile.metadata
      }
    } catch (error) {
      if (error instanceof StorageError) {
        throw error
      }
      throw new StorageError(
        `Move failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  // Mock-specific methods
  clearAllFiles(): void {
    this.files.clear()
    this.totalSize = 0
    console.log('📁 Mock storage cleared')
  }

  getFileCount(): number {
    return this.files.size
  }

  getTotalSize(): number {
    return this.totalSize
  }

  setErrorRate(rate: number): void {
    this.config.errorRate = Math.max(0, Math.min(1, rate))
  }

  setDelay(delay: number): void {
    this.config.delay = Math.max(0, delay)
  }
}