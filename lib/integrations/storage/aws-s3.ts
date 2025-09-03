import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, CopyObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageService, UploadOptions, DownloadOptions, StorageMetadata } from './types';

export class AWSS3Service implements StorageService {
  private s3Client: S3Client;
  private bucket: string;
  private region: string;

  constructor(
    accessKeyId: string,
    secretAccessKey: string,
    bucket: string,
    region: string = 'us-east-1'
  ) {
    this.bucket = bucket;
    this.region = region;
    
    this.s3Client = new S3Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async uploadFile(file: File | Buffer, path: string, options?: UploadOptions): Promise<string> {
    try {
      const buffer = file instanceof File ? Buffer.from(await file.arrayBuffer()) : file;
      
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: path,
        Body: buffer,
        ContentType: options?.contentType || 'application/octet-stream',
        CacheControl: options?.cacheControl,
        ContentDisposition: options?.contentDisposition,
        Metadata: options?.metadata,
        ACL: options?.isPublic ? 'public-read' : 'private',
        ServerSideEncryption: 'AES256',
      });

      await this.s3Client.send(command);
      
      // Return the public URL if public, otherwise return the S3 URI
      if (options?.isPublic) {
        return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${path}`;
      } else {
        return `s3://${this.bucket}/${path}`;
      }
    } catch (error) {
      throw new Error(`Failed to upload file to S3: ${error}`);
    }
  }

  async downloadFile(path: string, options?: DownloadOptions): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: path,
        Range: options?.range,
      });

      const response = await this.s3Client.send(command);
      
      if (!response.Body) {
        throw new Error('No file content received');
      }

      // Convert stream to buffer
      const chunks: Uint8Array[] = [];
      const reader = response.Body.transformToWebStream().getReader();
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      return Buffer.concat(chunks);
    } catch (error) {
      throw new Error(`Failed to download file from S3: ${error}`);
    }
  }

  async deleteFile(path: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: path,
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to delete file from S3: ${error}`);
    }
  }

  async getFileMetadata(path: string): Promise<StorageMetadata> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: path,
      });

      const response = await this.s3Client.send(command);

      return {
        path,
        size: response.ContentLength || 0,
        contentType: response.ContentType || 'application/octet-stream',
        lastModified: response.LastModified || new Date(),
        etag: response.ETag?.replace(/"/g, '') || '',
        url: `https://${this.bucket}.s3.${this.region}.amazonaws.com/${path}`,
        metadata: {
          cacheControl: response.CacheControl,
          contentDisposition: response.ContentDisposition,
          contentEncoding: response.ContentEncoding,
          contentLanguage: response.ContentLanguage,
          serverSideEncryption: response.ServerSideEncryption,
          storageClass: response.StorageClass,
          versionId: response.VersionId,
          ...response.Metadata,
        },
      };
    } catch (error) {
      throw new Error(`Failed to get file metadata from S3: ${error}`);
    }
  }

  async listFiles(prefix?: string, options?: { limit?: number; cursor?: string }): Promise<{
    files: StorageMetadata[];
    nextCursor?: string;
  }> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        MaxKeys: options?.limit || 1000,
        ContinuationToken: options?.cursor,
      });

      const response = await this.s3Client.send(command);

      const files: StorageMetadata[] = (response.Contents || []).map(object => ({
        path: object.Key || '',
        size: object.Size || 0,
        contentType: 'application/octet-stream', // S3 list doesn't return content type
        lastModified: object.LastModified || new Date(),
        etag: object.ETag?.replace(/"/g, '') || '',
        url: `https://${this.bucket}.s3.${this.region}.amazonaws.com/${object.Key}`,
        metadata: {
          storageClass: object.StorageClass,
        },
      }));

      return {
        files,
        nextCursor: response.NextContinuationToken,
      };
    } catch (error) {
      throw new Error(`Failed to list files from S3: ${error}`);
    }
  }

  async getSignedUrl(path: string, expiresIn: number = 3600, operation: 'read' | 'write' = 'read'): Promise<string> {
    try {
      let command;
      
      if (operation === 'read') {
        command = new GetObjectCommand({
          Bucket: this.bucket,
          Key: path,
        });
      } else {
        command = new PutObjectCommand({
          Bucket: this.bucket,
          Key: path,
        });
      }

      return await getSignedUrl(this.s3Client, command, { expiresIn });
    } catch (error) {
      throw new Error(`Failed to get signed URL from S3: ${error}`);
    }
  }

  async copyFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      const command = new CopyObjectCommand({
        Bucket: this.bucket,
        Key: destinationPath,
        CopySource: `${this.bucket}/${sourcePath}`,
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to copy file in S3: ${error}`);
    }
  }

  async moveFile(sourcePath: string, destinationPath: string): Promise<void> {
    try {
      await this.copyFile(sourcePath, destinationPath);
      await this.deleteFile(sourcePath);
    } catch (error) {
      throw new Error(`Failed to move file in S3: ${error}`);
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
      // Test connection by listing objects with limit 1
      await this.listFiles(undefined, { limit: 1 });
    } catch (error) {
      throw new Error(`S3 connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // AWS S3 specific methods
  async uploadMultipart(file: Buffer, path: string, options?: UploadOptions & { partSize?: number }): Promise<string> {
    try {
      // For large files, we could implement multipart upload
      // For now, we'll use regular upload
      return await this.uploadFile(file, path, options);
    } catch (error) {
      throw new Error(`Failed to upload multipart file to S3: ${error}`);
    }
  }

  async setObjectAcl(path: string, acl: 'private' | 'public-read' | 'public-read-write'): Promise<void> {
    try {
      const { PutObjectAclCommand } = await import('@aws-sdk/client-s3');
      
      const command = new PutObjectAclCommand({
        Bucket: this.bucket,
        Key: path,
        ACL: acl,
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to set object ACL in S3: ${error}`);
    }
  }

  async enableVersioning(): Promise<void> {
    try {
      const { PutBucketVersioningCommand } = await import('@aws-sdk/client-s3');
      
      const command = new PutBucketVersioningCommand({
        Bucket: this.bucket,
        VersioningConfiguration: {
          Status: 'Enabled',
        },
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to enable versioning in S3: ${error}`);
    }
  }

  async listObjectVersions(path: string): Promise<Array<{
    versionId: string;
    lastModified: Date;
    size: number;
    isLatest: boolean;
  }>> {
    try {
      const { ListObjectVersionsCommand } = await import('@aws-sdk/client-s3');
      
      const command = new ListObjectVersionsCommand({
        Bucket: this.bucket,
        Prefix: path,
      });

      const response = await this.s3Client.send(command);

      return (response.Versions || []).map(version => ({
        versionId: version.VersionId || '',
        lastModified: version.LastModified || new Date(),
        size: version.Size || 0,
        isLatest: version.IsLatest || false,
      }));
    } catch (error) {
      throw new Error(`Failed to list object versions in S3: ${error}`);
    }
  }

  async restoreObject(path: string, days: number = 1): Promise<void> {
    try {
      const { RestoreObjectCommand } = await import('@aws-sdk/client-s3');
      
      const command = new RestoreObjectCommand({
        Bucket: this.bucket,
        Key: path,
        RestoreRequest: {
          Days: days,
          GlacierJobParameters: {
            Tier: 'Standard',
          },
        },
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to restore object from Glacier in S3: ${error}`);
    }
  }

  async setLifecyclePolicy(rules: Array<{
    id: string;
    prefix: string;
    transitions: Array<{
      days: number;
      storageClass: 'STANDARD_IA' | 'GLACIER' | 'DEEP_ARCHIVE';
    }>;
    expiration?: { days: number };
  }>): Promise<void> {
    try {
      const { PutBucketLifecycleConfigurationCommand } = await import('@aws-sdk/client-s3');
      
      const command = new PutBucketLifecycleConfigurationCommand({
        Bucket: this.bucket,
        LifecycleConfiguration: {
          Rules: rules.map(rule => ({
            ID: rule.id,
            Status: 'Enabled',
            Filter: { Prefix: rule.prefix },
            Transitions: rule.transitions.map(transition => ({
              Days: transition.days,
              StorageClass: transition.storageClass,
            })),
            Expiration: rule.expiration ? { Days: rule.expiration.days } : undefined,
          })),
        },
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to set lifecycle policy in S3: ${error}`);
    }
  }

  async enableCORS(origins: string[] = ['*']): Promise<void> {
    try {
      const { PutBucketCorsCommand } = await import('@aws-sdk/client-s3');
      
      const command = new PutBucketCorsCommand({
        Bucket: this.bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedHeaders: ['*'],
              AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
              AllowedOrigins: origins,
              ExposeHeaders: ['ETag'],
              MaxAgeSeconds: 3000,
            },
          ],
        },
      });

      await this.s3Client.send(command);
    } catch (error) {
      throw new Error(`Failed to enable CORS in S3: ${error}`);
    }
  }

  async createPresignedPost(path: string, options?: {
    expiresIn?: number;
    contentLengthRange?: [number, number];
    contentType?: string;
  }): Promise<{
    url: string;
    fields: Record<string, string>;
  }> {
    try {
      const { createPresignedPost } = await import('@aws-sdk/s3-presigned-post');
      
      const { url, fields } = await createPresignedPost(this.s3Client, {
        Bucket: this.bucket,
        Key: path,
        Conditions: [
          ...(options?.contentLengthRange ? [['content-length-range', ...options.contentLengthRange]] : []),
          ...(options?.contentType ? [['eq', '$Content-Type', options.contentType]] : []),
        ],
        Fields: {
          ...(options?.contentType ? { 'Content-Type': options.contentType } : {}),
        },
        Expires: options?.expiresIn || 3600,
      });

      return { url, fields };
    } catch (error) {
      throw new Error(`Failed to create presigned POST in S3: ${error}`);
    }
  }

  // CloudFront integration
  async invalidateCloudFrontCache(paths: string[], distributionId: string): Promise<void> {
    try {
      const { CloudFrontClient, CreateInvalidationCommand } = await import('@aws-sdk/client-cloudfront');
      
      const cloudFrontClient = new CloudFrontClient({
        region: this.region,
        credentials: this.s3Client.config.credentials as any,
      });

      const command = new CreateInvalidationCommand({
        DistributionId: distributionId,
        InvalidationBatch: {
          Paths: {
            Quantity: paths.length,
            Items: paths.map(path => `/${path}`),
          },
          CallerReference: `invalidation-${Date.now()}`,
        },
      });

      await cloudFrontClient.send(command);
    } catch (error) {
      throw new Error(`Failed to invalidate CloudFront cache: ${error}`);
    }
  }

  // Batch operations
  async uploadMultiple(files: Array<{ file: File | Buffer; path: string; options?: UploadOptions }>): Promise<string[]> {
    try {
      const uploadPromises = files.map(({ file, path, options }) =>
        this.uploadFile(file, path, options)
      );

      return await Promise.all(uploadPromises);
    } catch (error) {
      throw new Error(`Failed to upload multiple files to S3: ${error}`);
    }
  }

  async deleteMultiple(paths: string[]): Promise<void> {
    try {
      const { DeleteObjectsCommand } = await import('@aws-sdk/client-s3');
      
      // S3 supports batch delete up to 1000 objects
      const batchSize = 1000;
      const batches = [];
      
      for (let i = 0; i < paths.length; i += batchSize) {
        batches.push(paths.slice(i, i + batchSize));
      }

      for (const batch of batches) {
        const command = new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: {
            Objects: batch.map(path => ({ Key: path })),
            Quiet: true,
          },
        });

        await this.s3Client.send(command);
      }
    } catch (error) {
      throw new Error(`Failed to delete multiple files from S3: ${error}`);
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
      let continuationToken: string | undefined;

      do {
        const result = await this.listFiles(undefined, { limit: 1000, cursor: continuationToken });
        
        result.files.forEach(file => {
          totalSize += file.size;
          fileCount++;
          if (file.lastModified > lastUpdated) {
            lastUpdated = file.lastModified;
          }
        });

        continuationToken = result.nextCursor;
      } while (continuationToken);

      return {
        totalSize,
        fileCount,
        lastUpdated,
      };
    } catch (error) {
      throw new Error(`Failed to get storage usage from S3: ${error}`);
    }
  }
}