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

interface AWSS3Config {
  accessKeyId: string
  secretAccessKey: string
  region: string
  bucket: string
  endpoint?: string
}

interface S3Object {
  Key: string
  Size: number
  LastModified: Date
  ETag: string
  StorageClass: string
}

export class AWSS3Service extends BaseStorageService {
  name = 'aws-s3'
  private config: AWSS3Config
  private baseUrl: string

  constructor(config: AWSS3Config) {
    super(config)
    this.config = config
    this.baseUrl = config.endpoint || `https://s3.${config.region}.amazonaws.com`
  }

  private async makeS3Request(
    method: string, 
    path: string, 
    body?: Buffer | Uint8Array | string,
    headers: Record<string, string> = {}
  ): Promise<Response> {
    const url = `${this.baseUrl}/${this.config.bucket}/${path}`
    const timestamp = new Date().toISOString().replace(/[:\-]|\.\d{3}/g, '')
    
    // Basic AWS signature v4 implementation (simplified)
    const canonicalHeaders = Object.entries({
      'host': new URL(url).host,
      'x-amz-date': timestamp,
      ...headers
    }).sort().map(([k, v]) => `${k.toLowerCase()}:${v}`).join('\n')
    
    const signedHeaders = Object.keys({
      'host': '',
      'x-amz-date': '',
      ...headers
    }).sort().map(k => k.toLowerCase()).join(';')

    return fetch(url, {
      method,
      headers: {
        'Authorization': `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId}/${timestamp.slice(0, 8)}/${this.config.region}/s3/aws4_request, SignedHeaders=${signedHeaders}, Signature=placeholder`,
        'x-amz-date': timestamp,
        ...headers
      },
      body: body as any
    })
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    try {
      this.validateFile(file, options)
      
      const path = this.sanitizePath(this.generatePath(options))
      const contentType = options.contentType || this.getContentType(options.filename || path)

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Content-Length': file.length.toString()
      }

      if (options.metadata) {
        Object.entries(options.metadata).forEach(([key, value]) => {
          headers[`x-amz-meta-${key}`] = String(value)
        })
      }

      if (options.public) {
        headers['x-amz-acl'] = 'public-read'
      }

      const response = await this.makeS3Request('PUT', path, file, headers)

      if (!response.ok) {
        const errorText = await response.text()
        throw new StorageError(
          `S3 upload failed: ${errorText}`,
          STORAGE_ERRORS.UPLOAD_FAILED,
          response.status,
          this.name
        )
      }

      const url = options.public 
        ? `${this.baseUrl}/${this.config.bucket}/${path}`
        : await this.getUrl(path)

      return {
        id: this.generateFileId(),
        name: options.filename || path.split('/').pop() || 'unknown',
        size: file.length,
        type: contentType,
        url,
        path,
        uploadedAt: new Date(),
        metadata: {
          ...options.metadata,
          provider: this.name,
          bucket: this.config.bucket,
          region: this.config.region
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
      const response = await this.makeS3Request('GET', this.sanitizePath(path))
      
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
      const cleanPath = this.sanitizePath(path)
      
      // For public files, return direct URL
      const publicUrl = `${this.baseUrl}/${this.config.bucket}/${cleanPath}`
      
      // Check if file is public by trying to access it
      try {
        const response = await fetch(publicUrl, { method: 'HEAD' })
        if (response.ok) {
          return publicUrl
        }
      } catch {
        // File is not public, generate signed URL
      }

      // Generate pre-signed URL (simplified implementation)
      const expiresIn = options?.expiresIn || 3600 // 1 hour default
      const expires = Math.floor(Date.now() / 1000) + expiresIn
      
      const params = new URLSearchParams({
        'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
        'X-Amz-Credential': `${this.config.accessKeyId}/${new Date().toISOString().slice(0, 10).replace(/-/g, '')}/${this.config.region}/s3/aws4_request`,
        'X-Amz-Date': new Date().toISOString().replace(/[:\-]|\.\d{3}/g, ''),
        'X-Amz-Expires': expiresIn.toString(),
        'X-Amz-SignedHeaders': 'host'
      })

      if (options?.filename) {
        params.append('response-content-disposition', `${options.inline ? 'inline' : 'attachment'}; filename="${options.filename}"`)
      }

      // Note: This is a simplified implementation. In production, you'd use AWS SDK
      return `${publicUrl}?${params.toString()}&X-Amz-Signature=placeholder`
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
      const response = await this.makeS3Request('DELETE', this.sanitizePath(path))

      if (!response.ok && response.status !== 404) {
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
        params.append('max-keys', options.limit.toString())
      }
      
      if (options?.cursor) {
        params.append('continuation-token', options.cursor)
      }

      const path = params.toString() ? `?${params.toString()}` : ''
      const response = await this.makeS3Request('GET', path)

      if (!response.ok) {
        throw new StorageError(
          `List failed: ${response.statusText}`,
          STORAGE_ERRORS.PROVIDER_ERROR,
          response.status,
          this.name
        )
      }

      const xmlText = await response.text()
      
      // Simple XML parsing (in production, use proper XML parser)
      const objects: S3Object[] = []
      const keyMatches = xmlText.match(/<Key>(.*?)<\/Key>/g) || []
      const sizeMatches = xmlText.match(/<Size>(.*?)<\/Size>/g) || []
      const dateMatches = xmlText.match(/<LastModified>(.*?)<\/LastModified>/g) || []

      for (let i = 0; i < keyMatches.length; i++) {
        const key = keyMatches[i].replace(/<\/?Key>/g, '')
        const size = parseInt(sizeMatches[i]?.replace(/<\/?Size>/g, '') || '0')
        const lastModified = new Date(dateMatches[i]?.replace(/<\/?LastModified>/g, '') || '')

        objects.push({
          Key: key,
          Size: size,
          LastModified: lastModified,
          ETag: '',
          StorageClass: 'STANDARD'
        })
      }

      const files: StorageFile[] = objects.map(obj => ({
        id: this.generateFileId(),
        name: obj.Key.split('/').pop() || 'unknown',
        size: obj.Size,
        type: this.getContentType(obj.Key),
        url: `${this.baseUrl}/${this.config.bucket}/${obj.Key}`,
        path: obj.Key,
        uploadedAt: obj.LastModified,
        metadata: {
          provider: this.name,
          bucket: this.config.bucket,
          storageClass: obj.StorageClass,
          etag: obj.ETag
        }
      }))

      const isTruncated = xmlText.includes('<IsTruncated>true</IsTruncated>')
      const nextContinuationToken = xmlText.match(/<NextContinuationToken>(.*?)<\/NextContinuationToken>/)?.[1]

      return {
        files,
        hasMore: isTruncated,
        nextCursor: nextContinuationToken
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
      const response = await this.makeS3Request('HEAD', this.sanitizePath(path))
      return response.ok
    } catch (error) {
      return false
    }
  }

  async getStats(): Promise<StorageStats> {
    try {
      const listResult = await this.list({ limit: 1000 })
      
      const totalFiles = listResult.files.length
      const totalSize = listResult.files.reduce((sum, file) => sum + file.size, 0)
      
      // S3 doesn't have a direct quota, but we can estimate based on usage
      const availableQuota = 5 * 1024 * 1024 * 1024 * 1024 // 5TB default estimate
      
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
      const headers = {
        'x-amz-copy-source': `/${this.config.bucket}/${this.sanitizePath(sourcePath)}`
      }

      const response = await this.makeS3Request('PUT', this.sanitizePath(destinationPath), undefined, headers)

      if (!response.ok) {
        throw new StorageError(
          `Copy failed: ${response.statusText}`,
          STORAGE_ERRORS.PROVIDER_ERROR,
          response.status,
          this.name
        )
      }

      // Get file info for the copied file
      const headResponse = await this.makeS3Request('HEAD', this.sanitizePath(destinationPath))
      const contentLength = parseInt(headResponse.headers.get('content-length') || '0')
      const contentType = headResponse.headers.get('content-type') || 'application/octet-stream'

      return {
        id: this.generateFileId(),
        name: destinationPath.split('/').pop() || 'unknown',
        size: contentLength,
        type: contentType,
        url: `${this.baseUrl}/${this.config.bucket}/${destinationPath}`,
        path: destinationPath,
        uploadedAt: new Date(),
        metadata: {
          provider: this.name,
          bucket: this.config.bucket,
          copiedFrom: sourcePath
        }
      }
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