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
import * as fs from 'fs/promises'
import * as path from 'path'
import { existsSync, mkdirSync, statSync, readdirSync } from 'fs'

interface LocalStorageConfig {
  basePath: string
  baseUrl: string
}

export class LocalStorageService extends BaseStorageService {
  name = 'local'
  private basePath: string
  private baseUrl: string

  constructor(config: LocalStorageConfig) {
    super(config)
    this.basePath = path.resolve(config.basePath)
    this.baseUrl = config.baseUrl

    // Ensure base directory exists
    if (!existsSync(this.basePath)) {
      mkdirSync(this.basePath, { recursive: true })
    }
  }

  private getFullPath(filePath: string): string {
    const cleanPath = this.sanitizePath(filePath)
    return path.join(this.basePath, cleanPath)
  }

  private getRelativePath(fullPath: string): string {
    return path.relative(this.basePath, fullPath).replace(/\\/g, '/')
  }

  private ensureDirectoryExists(filePath: string): void {
    const dir = path.dirname(filePath)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    try {
      this.validateFile(file, options)
      
      const filePath = this.generatePath(options)
      const fullPath = this.getFullPath(filePath)
      const contentType = options.contentType || this.getContentType(options.filename || filePath)

      // Ensure directory exists
      this.ensureDirectoryExists(fullPath)

      // Write file
      await fs.writeFile(fullPath, file)

      // Get file stats
      const stats = await fs.stat(fullPath)

      const url = `${this.baseUrl}/${filePath}`

      return {
        id: this.generateFileId(),
        name: options.filename || path.basename(filePath),
        size: stats.size,
        type: contentType,
        url,
        path: filePath,
        uploadedAt: stats.birthtime || new Date(),
        metadata: {
          ...options.metadata,
          provider: this.name,
          fullPath,
          lastModified: stats.mtime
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

  async download(filePath: string, options?: StorageDownloadOptions): Promise<Buffer> {
    try {
      const fullPath = this.getFullPath(filePath)
      
      if (!existsSync(fullPath)) {
        throw new StorageError(
          `File not found: ${filePath}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      return await fs.readFile(fullPath)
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

  async getUrl(filePath: string, options?: StorageDownloadOptions): Promise<string> {
    try {
      const cleanPath = this.sanitizePath(filePath)
      let url = `${this.baseUrl}/${cleanPath}`

      // Add query parameters if needed
      const params = new URLSearchParams()
      
      if (options?.filename) {
        params.append('filename', options.filename)
      }
      
      if (options?.inline !== undefined) {
        params.append('inline', options.inline.toString())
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

  async delete(filePath: string): Promise<void> {
    try {
      const fullPath = this.getFullPath(filePath)
      
      if (!existsSync(fullPath)) {
        // File doesn't exist, consider it success
        return
      }

      await fs.unlink(fullPath)

      // Try to remove empty directories
      try {
        let dir = path.dirname(fullPath)
        while (dir !== this.basePath) {
          const files = await fs.readdir(dir)
          if (files.length === 0) {
            await fs.rmdir(dir)
            dir = path.dirname(dir)
          } else {
            break
          }
        }
      } catch {
        // Ignore errors when cleaning up directories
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
      const files: StorageFile[] = []
      const searchPath = options?.prefix 
        ? this.getFullPath(options.prefix)
        : this.basePath

      const collectFiles = async (dir: string, currentDepth = 0): Promise<void> => {
        if (options?.limit && files.length >= options.limit) {
          return
        }

        try {
          const entries = await fs.readdir(dir, { withFileTypes: true })
          
          for (const entry of entries) {
            if (options?.limit && files.length >= options.limit) {
              break
            }

            const fullPath = path.join(dir, entry.name)
            
            if (entry.isFile()) {
              const stats = await fs.stat(fullPath)
              const relativePath = this.getRelativePath(fullPath)
              
              // Apply prefix filter
              if (options?.prefix && !relativePath.startsWith(options.prefix)) {
                continue
              }

              const url = `${this.baseUrl}/${relativePath}`
              
              files.push({
                id: this.generateFileId(),
                name: entry.name,
                size: stats.size,
                type: this.getContentType(entry.name),
                url,
                path: relativePath,
                uploadedAt: stats.birthtime || stats.ctime,
                metadata: {
                  provider: this.name,
                  fullPath,
                  lastModified: stats.mtime
                }
              })
            } else if (entry.isDirectory() && (options?.recursive !== false)) {
              await collectFiles(fullPath, currentDepth + 1)
            }
          }
        } catch (error) {
          // Skip directories we can't read
        }
      }

      await collectFiles(searchPath)

      // Sort files by path
      files.sort((a, b) => a.path.localeCompare(b.path))

      // Handle pagination with cursor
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
      
      return {
        files: paginatedFiles,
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

  async exists(filePath: string): Promise<boolean> {
    try {
      const fullPath = this.getFullPath(filePath)
      return existsSync(fullPath)
    } catch (error) {
      return false
    }
  }

  async getStats(): Promise<StorageStats> {
    try {
      const files: { size: number }[] = []
      
      const collectStats = async (dir: string): Promise<void> => {
        try {
          const entries = await fs.readdir(dir, { withFileTypes: true })
          
          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name)
            
            if (entry.isFile()) {
              const stats = await fs.stat(fullPath)
              files.push({ size: stats.size })
            } else if (entry.isDirectory()) {
              await collectStats(fullPath)
            }
          }
        } catch (error) {
          // Skip directories we can't read
        }
      }

      await collectStats(this.basePath)

      const totalFiles = files.length
      const totalSize = files.reduce((sum, file) => sum + file.size, 0)
      
      // For local storage, available quota is based on disk space
      let availableQuota = 10 * 1024 * 1024 * 1024 // 10GB default
      
      try {
        // Try to get actual disk space (this is a simplified approach)
        const stats = await fs.stat(this.basePath)
        // In a real implementation, you'd use a library to get disk space
        availableQuota = 100 * 1024 * 1024 * 1024 // 100GB estimate
      } catch {
        // Use default if we can't get disk stats
      }
      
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
      const sourceFullPath = this.getFullPath(sourcePath)
      const destFullPath = this.getFullPath(destinationPath)
      
      if (!existsSync(sourceFullPath)) {
        throw new StorageError(
          `Source file not found: ${sourcePath}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      // Ensure destination directory exists
      this.ensureDirectoryExists(destFullPath)

      // Copy file
      await fs.copyFile(sourceFullPath, destFullPath)

      // Get file stats
      const stats = await fs.stat(destFullPath)
      const contentType = this.getContentType(destinationPath)
      const url = `${this.baseUrl}/${destinationPath}`

      return {
        id: this.generateFileId(),
        name: path.basename(destinationPath),
        size: stats.size,
        type: contentType,
        url,
        path: destinationPath,
        uploadedAt: stats.birthtime || new Date(),
        metadata: {
          provider: this.name,
          fullPath: destFullPath,
          copiedFrom: sourcePath,
          lastModified: stats.mtime
        }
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
    try {
      const sourceFullPath = this.getFullPath(sourcePath)
      const destFullPath = this.getFullPath(destinationPath)
      
      if (!existsSync(sourceFullPath)) {
        throw new StorageError(
          `Source file not found: ${sourcePath}`,
          STORAGE_ERRORS.FILE_NOT_FOUND,
          404,
          this.name
        )
      }

      // Ensure destination directory exists
      this.ensureDirectoryExists(destFullPath)

      // Move file
      await fs.rename(sourceFullPath, destFullPath)

      // Get file stats
      const stats = await fs.stat(destFullPath)
      const contentType = this.getContentType(destinationPath)
      const url = `${this.baseUrl}/${destinationPath}`

      return {
        id: this.generateFileId(),
        name: path.basename(destinationPath),
        size: stats.size,
        type: contentType,
        url,
        path: destinationPath,
        uploadedAt: stats.birthtime || new Date(),
        metadata: {
          provider: this.name,
          fullPath: destFullPath,
          movedFrom: sourcePath,
          lastModified: stats.mtime
        }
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
}