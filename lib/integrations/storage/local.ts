import { promises as fs, existsSync, mkdirSync, statSync, readdirSync } from 'fs';
import { join, dirname, basename, extname, relative } from 'path';
import { StorageService, UploadOptions, DownloadOptions, StorageMetadata } from './types';
import { createHash } from 'crypto';

export class LocalStorageService implements StorageService {
  private basePath: string;
  private baseUrl?: string;

  constructor(basePath: string = './storage', baseUrl?: string) {
    this.basePath = basePath;
    this.baseUrl = baseUrl;
    this.ensureBaseDirectory();
  }

  private ensureBaseDirectory(): void {
    if (!existsSync(this.basePath)) {
      mkdirSync(this.basePath, { recursive: true });
    }
  }

  private getFullPath(path: string): string {
    return join(this.basePath, path);
  }

  private getPublicUrl(path: string): string {
    if (this.baseUrl) {
      return `${this.baseUrl}/${path}`;
    }
    return `file://${this.getFullPath(path)}`;
  }

  async uploadFile(file: File | Buffer, path: string, options?: UploadOptions): Promise<string> {
    try {
      const fullPath = this.getFullPath(path);
      const directory = dirname(fullPath);

      // Ensure directory exists
      if (!existsSync(directory)) {
        mkdirSync(directory, { recursive: true });
      }

      // Convert File to Buffer if needed
      const buffer = file instanceof File ? Buffer.from(await file.arrayBuffer()) : file;

      // Write file
      await fs.writeFile(fullPath, buffer);

      // Write metadata if provided
      if (options?.metadata || options?.contentType) {
        const metadataPath = `${fullPath}.meta`;
        const metadata = {
          contentType: options?.contentType || 'application/octet-stream',
          cacheControl: options?.cacheControl,
          contentDisposition: options?.contentDisposition,
          metadata: options?.metadata,
          uploadedAt: new Date().toISOString(),
          size: buffer.length,
          etag: this.generateETag(buffer),
        };
        await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
      }

      return this.getPublicUrl(path);
    } catch (error) {
      throw new Error(`Failed to upload file to local storage: ${error}`);
    }
  }

  async downloadFile(path: string, options?: DownloadOptions): Promise<Buffer> {
    try {
      const fullPath = this.getFullPath(path);

      if (!existsSync(fullPath)) {
        throw new Error('File not found');
      }

      let buffer = await fs.readFile(fullPath);

      // Handle range requests
      if (options?.range) {
        const range = this.parseRange(options.range, buffer.length);
        if (range) {
          buffer = buffer.slice(range.start, range.end + 1);
        }
      }

      return buffer;
    } catch (error) {
      throw new Error(`Failed to download file from local storage: ${error}`);
    }
  }

  async deleteFile(path: string): Promise<void> {
    try {
      const fullPath = this.getFullPath(path);
      const metadataPath = `${fullPath}.meta`;

      // Delete main file
      if (existsSync(fullPath)) {
        await fs.unlink(fullPath);
      }

      // Delete metadata file
      if (existsSync(metadataPath)) {
        await fs.unlink(metadataPath);
      }
    } catch (error) {
      throw new Error(`Failed to delete file from local storage: ${error}`);
    }
  }

  async getFileMetadata(path: string): Promise<StorageMetadata> {
    try {
      const fullPath = this.getFullPath(path);
      const metadataPath = `${fullPath}.meta`;

      if (!existsSync(fullPath)) {
        throw new Error('File not found');
      }

      const stats = statSync(fullPath);
      let metadata: any = {};

      // Load metadata if exists
      if (existsSync(metadataPath)) {
        try {
          const metadataContent = await fs.readFile(metadataPath, 'utf8');
          metadata = JSON.parse(metadataContent);
        } catch (error) {
          // Ignore metadata parsing errors
        }
      }

      // Generate ETag if not in metadata
      if (!metadata.etag) {
        const buffer = await fs.readFile(fullPath);
        metadata.etag = this.generateETag(buffer);
      }

      return {
        path,
        size: stats.size,
        contentType: metadata.contentType || this.guessContentType(path),
        lastModified: stats.mtime,
        etag: metadata.etag,
        url: this.getPublicUrl(path),
        metadata: {
          cacheControl: metadata.cacheControl,
          contentDisposition: metadata.contentDisposition,
          uploadedAt: metadata.uploadedAt,
          ...metadata.metadata,
        },
      };
    } catch (error) {
      throw new Error(`Failed to get file metadata from local storage: ${error}`);
    }
  }

  async listFiles(prefix?: string, options?: { limit?: number; cursor?: string }): Promise<{
    files: StorageMetadata[];
    nextCursor?: string;
  }> {
    try {
      const searchPath = prefix ? this.getFullPath(prefix) : this.basePath;
      const files: StorageMetadata[] = [];
      
      const collectFiles = async (dirPath: string, currentPrefix: string = '') => {
        if (!existsSync(dirPath)) {
          return;
        }

        const entries = readdirSync(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = join(dirPath, entry.name);
          const relativePath = currentPrefix ? join(currentPrefix, entry.name) : entry.name;

          if (entry.isDirectory()) {
            await collectFiles(fullPath, relativePath);
          } else if (entry.isFile() && !entry.name.endsWith('.meta')) {
            // Skip metadata files
            try {
              const metadata = await this.getFileMetadata(relativePath);
              files.push(metadata);
            } catch (error) {
              // Skip files that can't be read
              console.warn(`Failed to read metadata for ${relativePath}:`, error);
            }
          }
        }
      };

      await collectFiles(searchPath, prefix);

      // Sort by path
      files.sort((a, b) => a.path.localeCompare(b.path));

      // Apply cursor-based pagination
      let startIndex = 0;
      if (options?.cursor) {
        const cursorIndex = parseInt(options.cursor);
        if (!isNaN(cursorIndex)) {
          startIndex = cursorIndex;
        }
      }

      const limit = options?.limit || 1000;
      const endIndex = startIndex + limit;
      const paginatedFiles = files.slice(startIndex, endIndex);

      return {
        files: paginatedFiles,
        nextCursor: endIndex < files.length ? endIndex.toString() : undefined,
      };
    } catch (error) {
      throw new Error(`Failed to list files from local storage: ${error}`);
    }
  }

  async getSignedUrl(path: string, expiresIn: number = 3600, operation: 'read' | 'write' = 'read'): Promise<string> {
    try {
      // For local storage, we'll generate a simple signed URL with expiration
      const expiration = Date.now() + (expiresIn * 1000);
      const signature = this.generateSignature(path, expiration, operation);
      
      const url = new URL(this.getPublicUrl(path));
      url.searchParams.set('expires', expiration.toString());
      url.searchParams.set('signature', signature);
      url.searchParams.set('operation', operation);

      return url.toString();
    } catch (error) {
      throw new Error(`Failed to get signed URL from local storage: ${error}`);
    }
  }

  async copyFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      const sourceFullPath = this.getFullPath(sourcePath);
      const destFullPath = this.getFullPath(destinationPath);
      const sourceMetaPath = `${sourceFullPath}.meta`;
      const destMetaPath = `${destFullPath}.meta`;

      // Ensure destination directory exists
      const destDirectory = dirname(destFullPath);
      if (!existsSync(destDirectory)) {
        mkdirSync(destDirectory, { recursive: true });
      }

      // Copy main file
      await fs.copyFile(sourceFullPath, destFullPath);

      // Copy metadata file if exists
      if (existsSync(sourceMetaPath)) {
        await fs.copyFile(sourceMetaPath, destMetaPath);
      }
    } catch (error) {
      throw new Error(`Failed to copy file in local storage: ${error}`);
    }
  }

  async moveFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      await this.copyFile(sourcePath, destinationPath);
      await this.deleteFile(sourcePath);
    } catch (error) {
      throw new Error(`Failed to move file in local storage: ${error}`);
    }
  }

  async fileExists(path: string): Promise<boolean> {
    try {
      const fullPath = this.getFullPath(path);
      return existsSync(fullPath);
    } catch (error) {
      return false;
    }
  }

  async testConnection(): Promise<void> {
    try {
      // Test by ensuring base directory exists and is writable
      this.ensureBaseDirectory();
      
      // Try to write a test file
      const testPath = join(this.basePath, '.test');
      await fs.writeFile(testPath, 'test');
      await fs.unlink(testPath);
    } catch (error) {
      throw new Error(`Local storage connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // Local storage specific methods
  async createFolder(path: string): Promise<void> {
    try {
      const fullPath = this.getFullPath(path);
      if (!existsSync(fullPath)) {
        mkdirSync(fullPath, { recursive: true });
      }
    } catch (error) {
      throw new Error(`Failed to create folder in local storage: ${error}`);
    }
  }

  async deleteFolder(path: string): Promise<void> {
    try {
      const fullPath = this.getFullPath(path);
      if (existsSync(fullPath)) {
        await fs.rmdir(fullPath, { recursive: true });
      }
    } catch (error) {
      throw new Error(`Failed to delete folder from local storage: ${error}`);
    }
  }

  async uploadFromUrl(url: string, path: string, options?: UploadOptions): Promise<string> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch from URL: ${response.status} ${response.statusText}`);
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      const contentType = options?.contentType || response.headers.get('content-type') || 'application/octet-stream';

      return await this.uploadFile(buffer, path, {
        ...options,
        contentType,
      });
    } catch (error) {
      throw new Error(`Failed to upload from URL to local storage: ${error}`);
    }
  }

  async uploadMultiple(files: Array<{ file: File | Buffer; path: string; options?: UploadOptions }>): Promise<string[]> {
    try {
      const uploadPromises = files.map(({ file, path, options }) =>
        this.uploadFile(file, path, options)
      );

      return await Promise.all(uploadPromises);
    } catch (error) {
      throw new Error(`Failed to upload multiple files to local storage: ${error}`);
    }
  }

  async deleteMultiple(paths: string[]): Promise<void> {
    try {
      const deletePromises = paths.map(path => this.deleteFile(path));
      await Promise.all(deletePromises);
    } catch (error) {
      throw new Error(`Failed to delete multiple files from local storage: ${error}`);
    }
  }

  async getStorageUsage(): Promise<{
    totalSize: number;
    fileCount: number;
    lastUpdated: Date;
  }> {
    try {
      let totalSize = 0;
      let fileCount = 0;
      let lastUpdated = new Date(0);

      const calculateSize = (dirPath: string) => {
        const entries = readdirSync(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = join(dirPath, entry.name);
          
          if (entry.isDirectory()) {
            calculateSize(fullPath);
          } else if (entry.isFile() && !entry.name.endsWith('.meta')) {
            const stats = statSync(fullPath);
            totalSize += stats.size;
            fileCount++;
            if (stats.mtime > lastUpdated) {
              lastUpdated = stats.mtime;
            }
          }
        }
      };

      calculateSize(this.basePath);

      return {
        totalSize,
        fileCount,
        lastUpdated,
      };
    } catch (error) {
      throw new Error(`Failed to get storage usage from local storage: ${error}`);
    }
  }

  async cleanup(olderThanDays: number = 30): Promise<{
    deletedFiles: number;
    freedSpace: number;
  }> {
    try {
      const cutoffDate = new Date(Date.now() - (olderThanDays * 24 * 60 * 60 * 1000));
      let deletedFiles = 0;
      let freedSpace = 0;

      const cleanupDirectory = async (dirPath: string) => {
        const entries = readdirSync(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = join(dirPath, entry.name);
          
          if (entry.isDirectory()) {
            await cleanupDirectory(fullPath);
            
            // Remove empty directories
            try {
              const remainingEntries = readdirSync(fullPath);
              if (remainingEntries.length === 0) {
                await fs.rmdir(fullPath);
              }
            } catch (error) {
              // Ignore errors when removing directories
            }
          } else if (entry.isFile() && !entry.name.endsWith('.meta')) {
            const stats = statSync(fullPath);
            
            if (stats.mtime < cutoffDate) {
              freedSpace += stats.size;
              deletedFiles++;
              
              // Delete main file
              await fs.unlink(fullPath);
              
              // Delete metadata file if exists
              const metaPath = `${fullPath}.meta`;
              if (existsSync(metaPath)) {
                await fs.unlink(metaPath);
              }
            }
          }
        }
      };

      await cleanupDirectory(this.basePath);

      return {
        deletedFiles,
        freedSpace,
      };
    } catch (error) {
      throw new Error(`Failed to cleanup local storage: ${error}`);
    }
  }

  // Utility methods
  private generateETag(buffer: Buffer): string {
    return createHash('md5').update(buffer).digest('hex');
  }

  private generateSignature(path: string, expiration: number, operation: string): string {
    const data = `${path}:${expiration}:${operation}`;
    return createHash('sha256').update(data).digest('hex').substring(0, 16);
  }

  private guessContentType(path: string): string {
    const ext = extname(path).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.xml': 'application/xml',
      '.zip': 'application/zip',
      '.tar': 'application/x-tar',
      '.gz': 'application/gzip',
    };

    return mimeTypes[ext] || 'application/octet-stream';
  }

  private parseRange(range: string, fileSize: number): { start: number; end: number } | null {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) return null;

    const start = parseInt(match[1]);
    const end = match[2] ? parseInt(match[2]) : fileSize - 1;

    if (start >= fileSize || end >= fileSize || start > end) {
      return null;
    }

    return { start, end };
  }

  // Development helpers
  async serveFile(path: string, req: any, res: any): Promise<void> {
    try {
      const fullPath = this.getFullPath(path);
      
      if (!existsSync(fullPath)) {
        res.status(404).send('File not found');
        return;
      }

      const metadata = await this.getFileMetadata(path);
      
      // Set headers
      res.setHeader('Content-Type', metadata.contentType);
      res.setHeader('Content-Length', metadata.size);
      res.setHeader('ETag', metadata.etag);
      res.setHeader('Last-Modified', metadata.lastModified.toUTCString());

      if (metadata.metadata?.cacheControl) {
        res.setHeader('Cache-Control', metadata.metadata.cacheControl);
      }

      // Handle range requests
      const range = req.headers.range;
      if (range) {
        const rangeData = this.parseRange(range, metadata.size);
        if (rangeData) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${rangeData.start}-${rangeData.end}/${metadata.size}`);
          res.setHeader('Content-Length', rangeData.end - rangeData.start + 1);
          
          const buffer = await this.downloadFile(path, { range });
          res.send(buffer);
          return;
        }
      }

      // Send full file
      const buffer = await this.downloadFile(path);
      res.send(buffer);
    } catch (error) {
      res.status(500).send(`Error serving file: ${error}`);
    }
  }
}