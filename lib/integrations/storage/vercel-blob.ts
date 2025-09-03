import { put, del, head, list } from '@vercel/blob';
import { StorageService, UploadOptions, DownloadOptions, StorageMetadata } from './types';

export class VercelBlobService implements StorageService {
  private token: string;
  private baseUrl?: string;

  constructor(token: string, baseUrl?: string) {
    this.token = token;
    this.baseUrl = baseUrl;
  }

  async uploadFile(file: File | Buffer, path: string, options?: UploadOptions): Promise<string> {
    try {
      const blob = await put(path, file, {
        access: options?.isPublic ? 'public' : 'private',
        token: this.token,
        contentType: options?.contentType,
        cacheControlMaxAge: options?.cacheControl ? this.parseCacheControl(options.cacheControl) : undefined,
      });

      return blob.url;
    } catch (error) {
      throw new Error(`Failed to upload file to Vercel Blob: ${error}`);
    }
  }

  async downloadFile(path: string, options?: DownloadOptions): Promise<Buffer> {
    try {
      // Vercel Blob doesn't have a direct download API
      // We need to fetch the file using the URL
      const metadata = await this.getFileMetadata(path);
      if (!metadata.url) {
        throw new Error('File URL not found');
      }

      const response = await fetch(metadata.url);
      if (!response.ok) {
        throw new Error(`Failed to download file: ${response.status} ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      throw new Error(`Failed to download file from Vercel Blob: ${error}`);
    }
  }

  async deleteFile(path: string): Promise<void> {
    try {
      await del(path, { token: this.token });
    } catch (error) {
      throw new Error(`Failed to delete file from Vercel Blob: ${error}`);
    }
  }

  async getFileMetadata(path: string): Promise<StorageMetadata> {
    try {
      const blob = await head(path, { token: this.token });
      
      return {
        path,
        size: blob.size,
        contentType: blob.contentType || 'application/octet-stream',
        lastModified: blob.uploadedAt,
        url: blob.url,
        etag: blob.pathname, // Vercel Blob uses pathname as identifier
        metadata: {
          cacheControl: blob.cacheControl,
          contentDisposition: blob.contentDisposition,
        },
      };
    } catch (error) {
      throw new Error(`Failed to get file metadata from Vercel Blob: ${error}`);
    }
  }

  async listFiles(prefix?: string, options?: { limit?: number; cursor?: string }): Promise<{
    files: StorageMetadata[];
    nextCursor?: string;
  }> {
    try {
      const result = await list({
        prefix,
        limit: options?.limit || 1000,
        cursor: options?.cursor,
        token: this.token,
      });

      const files: StorageMetadata[] = result.blobs.map(blob => ({
        path: blob.pathname,
        size: blob.size,
        contentType: blob.contentType || 'application/octet-stream',
        lastModified: blob.uploadedAt,
        url: blob.url,
        etag: blob.pathname,
        metadata: {
          cacheControl: blob.cacheControl,
          contentDisposition: blob.contentDisposition,
        },
      }));

      return {
        files,
        nextCursor: result.cursor,
      };
    } catch (error) {
      throw new Error(`Failed to list files from Vercel Blob: ${error}`);
    }
  }

  async getSignedUrl(path: string, expiresIn?: number, operation?: 'read' | 'write'): Promise<string> {
    try {
      // Vercel Blob URLs are already signed and public/private based on access level
      // For existing files, we can get the URL from metadata
      if (operation === 'read' || !operation) {
        const metadata = await this.getFileMetadata(path);
        return metadata.url || '';
      }

      // For write operations, we can't pre-generate signed URLs with Vercel Blob
      // The upload operation itself handles the signing
      throw new Error('Vercel Blob does not support pre-signed write URLs');
    } catch (error) {
      throw new Error(`Failed to get signed URL from Vercel Blob: ${error}`);
    }
  }

  async copyFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      // Vercel Blob doesn't have a direct copy operation
      // We need to download and re-upload
      const fileBuffer = await this.downloadFile(sourcePath);
      const sourceMetadata = await this.getFileMetadata(sourcePath);
      
      await this.uploadFile(fileBuffer, destinationPath, {
        contentType: sourceMetadata.contentType,
        isPublic: true, // Assume public for simplicity
      });
    } catch (error) {
      throw new Error(`Failed to copy file in Vercel Blob: ${error}`);
    }
  }

  async moveFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      // Copy then delete
      await this.copyFile(sourcePath, destinationPath);
      await this.deleteFile(sourcePath);
    } catch (error) {
      throw new Error(`Failed to move file in Vercel Blob: ${error}`);
    }
  }

  async fileExists(path: string): Promise<boolean> {
    try {
      await this.getFileMetadata(path);
      return true;
    } catch (error) {
      return false;
    }
  }

  async testConnection(): Promise<void> {
    try {
      // Test connection by listing files (with limit 1)
      await this.listFiles(undefined, { limit: 1 });
    } catch (error) {
      throw new Error(`Vercel Blob connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  private parseCacheControl(cacheControl: string): number {
    // Parse cache control string to extract max-age
    const match = cacheControl.match(/max-age=(\d+)/);
    return match ? parseInt(match[1]) : 3600; // Default to 1 hour
  }

  // Vercel Blob specific methods
  async uploadFromUrl(url: string, path: string, options?: UploadOptions): Promise<string> {
    try {
      // Download from URL first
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
      throw new Error(`Failed to upload from URL to Vercel Blob: ${error}`);
    }
  }

  async uploadMultiple(files: Array<{ file: File | Buffer; path: string; options?: UploadOptions }>): Promise<string[]> {
    try {
      const uploadPromises = files.map(({ file, path, options }) =>
        this.uploadFile(file, path, options)
      );

      return await Promise.all(uploadPromises);
    } catch (error) {
      throw new Error(`Failed to upload multiple files to Vercel Blob: ${error}`);
    }
  }

  async deleteMultiple(paths: string[]): Promise<void> {
    try {
      const deletePromises = paths.map(path => this.deleteFile(path));
      await Promise.all(deletePromises);
    } catch (error) {
      throw new Error(`Failed to delete multiple files from Vercel Blob: ${error}`);
    }
  }

  async getStorageUsage(): Promise<{
    totalSize: number;
    fileCount: number;
    lastUpdated: Date;
  }> {
    try {
      // List all files to calculate usage
      let totalSize = 0;
      let fileCount = 0;
      let cursor: string | undefined;
      let lastUpdated = new Date(0);

      do {
        const result = await this.listFiles(undefined, { limit: 1000, cursor });
        
        result.files.forEach(file => {
          totalSize += file.size;
          fileCount++;
          if (file.lastModified > lastUpdated) {
            lastUpdated = file.lastModified;
          }
        });

        cursor = result.nextCursor;
      } while (cursor);

      return {
        totalSize,
        fileCount,
        lastUpdated,
      };
    } catch (error) {
      throw new Error(`Failed to get storage usage from Vercel Blob: ${error}`);
    }
  }

  async createFolder(path: string): Promise<void> {
    // Vercel Blob doesn't have explicit folders
    // Folders are created implicitly when files are uploaded with paths
    // We'll create a placeholder file to represent the folder
    try {
      const folderMarker = path.endsWith('/') ? `${path}.folder` : `${path}/.folder`;
      await this.uploadFile(Buffer.from(''), folderMarker, {
        contentType: 'application/x-empty',
        isPublic: false,
      });
    } catch (error) {
      throw new Error(`Failed to create folder in Vercel Blob: ${error}`);
    }
  }

  async deleteFolder(path: string): Promise<void> {
    try {
      // List all files with the folder prefix
      const result = await this.listFiles(path);
      
      if (result.files.length > 0) {
        const paths = result.files.map(file => file.path);
        await this.deleteMultiple(paths);
      }
    } catch (error) {
      throw new Error(`Failed to delete folder from Vercel Blob: ${error}`);
    }
  }

  // CDN and optimization methods
  async getOptimizedImageUrl(path: string, options: {
    width?: number;
    height?: number;
    quality?: number;
    format?: 'webp' | 'avif' | 'jpeg' | 'png';
  }): Promise<string> {
    try {
      const metadata = await this.getFileMetadata(path);
      if (!metadata.url) {
        throw new Error('File URL not found');
      }

      // Vercel Blob integrates with Vercel's image optimization
      // We can construct optimized URLs using Vercel's image API
      const url = new URL('/_next/image', this.baseUrl || 'https://your-app.vercel.app');
      url.searchParams.set('url', metadata.url);
      
      if (options.width) url.searchParams.set('w', options.width.toString());
      if (options.height) url.searchParams.set('h', options.height.toString());
      if (options.quality) url.searchParams.set('q', options.quality.toString());

      return url.toString();
    } catch (error) {
      throw new Error(`Failed to get optimized image URL: ${error}`);
    }
  }

  async generateThumbnail(path: string, options: {
    width: number;
    height: number;
    quality?: number;
  }): Promise<string> {
    try {
      // Use Vercel's image optimization to generate thumbnail
      return await this.getOptimizedImageUrl(path, {
        width: options.width,
        height: options.height,
        quality: options.quality || 80,
        format: 'webp',
      });
    } catch (error) {
      throw new Error(`Failed to generate thumbnail: ${error}`);
    }
  }
}