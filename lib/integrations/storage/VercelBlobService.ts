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

interface VercelBlobConfig {
  token: string
  baseUrl?: string
}

interface VercelBlobResponse {
  url: string
  downloadUrl: string
  pathname: string
  size: number
  uploadedAt: string
}

export class VercelBlobService extends BaseStorageService {
  name = 'vercel-blob'
  private token: string
  private baseUrl: string

  constructor(config: VercelBlobConfig) {
    super(config)
    this.token = config.token
    this.baseUrl = config.baseUrl || 'https://blob.vercel-storage.com'
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    try {
      this.validateFile(file, options)
      
      const path = this.generatePath(options)
      const contentType = options.contentType || this.getContentType(options.filename || path)

      const formData = new FormData()
      const blob = new Blob([file], { type: contentType })
      formData.append('file', blob, options.filename || path.split('/').pop())

      const response = await fetch(`${this.baseUrl}/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
        },
        body: formData
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new StorageError(
          `Vercel Blob upload failed: ${errorText}`,
          STORAGE_ERRORS.UPLOAD_FAILED,
          response.status,
          this.name
        )
      }

      const result: VercelBlobResponse = await response.json()

      return {
        id: this.generateFileId(),
        name: options.filename || path.split('/').pop() || 'unknown',
        size: file.length,
        type: contentType,
        url: result.url,
        path: result.pathname,
        uploadedAt: new Date(result.uploadedAt),
        metadata: {
          ...options.metadata,
          downloadUrl: result.downloadUrl,
          provider: this.name
        }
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
    try {
      const url = await this.getUrl(path, options)
      
      const response = await fetch(url)
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new StorageError(
            `File not found: ${path}`,
            STORAGE_ERRORS.FILE_NOT_FOUND,
            404,
            this.name
          )
        }
        throw new StorageError(
          `Download failed: ${response.statusText}`,
          STORAGE_ERRORS.DOWNLOAD_FAILED,
          response.status,
          this.name
        )
      }

      const arrayBuffer = await response.arrayBuffer()
      return Buffer.from(arrayBuffer)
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
    try {
      // For Vercel Blob, we need to construct the URL
      const cleanPath = this.sanitizePath(path)
      let url = `${this.baseUrl}/${cleanPath}`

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
    try {
      const response = await fetch(`${this.baseUrl}/delete`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url: `${this.baseUrl}/${this.sanitizePath(path)}` })
      })

      if (!response.ok) {
        if (response.status === 404) {
          // File already doesn't exist, consider it success
          return
        }
        const errorText = await response.text()
        throw new StorageError(
          `Delete failed: ${errorText}`,
          STORAGE_ERRORS.DELETE_FAILED,
          response.status,
          this.name
        )
      }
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
    try {
      const params = new URLSearchParams()
      
      if (options?.prefix) {
        params.append('prefix', options.prefix)
      }
      
      if (options?.limit) {
        params.append('limit', options.limit.toString())
      }
      
      if (options?.cursor) {
        params.append('cursor', options.cursor)
      }

      const response = await fetch(`${this.baseUrl}/list?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${this.token}`
        }
      })

      if (!response.ok) {
        throw new StorageError(
          `List failed: ${response.statusText}`,
          STORAGE_ERRORS.PROVIDER_ERROR,
          response.status,
          this.name
        )
      }

      const result = await response.json()
      
      const files: StorageFile[] = (result.blobs || []).map((blob: any) => ({
        id: this.generateFileId(),
        name: blob.pathname.split('/').pop() || 'unknown',
        size: blob.size,
        type: blob.contentType || 'application/octet-stream',
        url: blob.url,
        path: blob.pathname,
        uploadedAt: new Date(blob.uploadedAt),
        metadata: {
          downloadUrl: blob.downloadUrl,
          provider: this.name
        }
      }))

      return {
        files,
        hasMore: result.hasMore || false,
        nextCursor: result.cursor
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
    try {
      const url = await this.getUrl(path)
      const response = await fetch(url, { method: 'HEAD' })
      return response.ok
    } catch (error) {
      return false
    }
  }

  async getStats(): Promise<StorageStats> {
    try {
      // Vercel Blob doesn't provide direct stats API, so we'll estimate
      const listResult = await this.list({ limit: 1000 })
      
      const totalFiles = listResult.files.length
      const totalSize = listResult.files.reduce((sum, file) => sum + file.size, 0)
      
      // Vercel Blob has different quotas based on plan
      // We'll use a conservative estimate
      const availableQuota = 100 * 1024 * 1024 * 1024 // 100GB default
      
      return {
        totalFiles,
        totalSize,
        usedQuota: totalSize,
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
    try {
      // Download source file
      const sourceFile = await this.download(sourcePath)
      
      // Upload to destination
      const destinationFile = await this.upload(sourceFile, {
        path: destinationPath,
        contentType: this.getContentType(destinationPath)
      })

      return destinationFile
    } catch (error) {
      throw new StorageError(
        `Copy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }

  async move(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    try {
      // Copy file to destination
      const destinationFile = await this.copy(sourcePath, destinationPath)
      
      // Delete source file
      await this.delete(sourcePath)
      
      return destinationFile
    } catch (error) {
      throw new StorageError(
        `Move failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500,
        this.name
      )
    }
  }
}