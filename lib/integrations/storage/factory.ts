import { getConfig } from '../../config';
import { StorageMockService } from './mock';
import { VercelBlobService } from './vercel-blob';
import { AWSS3Service } from './aws-s3';
import { LocalStorageService } from './local';
import { StorageService } from './types';

export class StorageServiceFactory {
  public static create(): StorageService {
    const config = getConfig();
    const provider = config.integrations.storage.provider;

    // If no provider or using mock/local, return appropriate service
    if (!provider || provider === 'mock') {
      return new StorageMockService();
    }

    if (provider === 'local') {
      return new LocalStorageService(
        process.env.STORAGE_LOCAL_PATH || './storage',
        process.env.STORAGE_LOCAL_BASE_URL
      );
    }

    switch (provider) {
      case 'vercel':
      case 'vercel-blob':
        const vercelToken = config.integrations.storage.vercelToken || process.env.VERCEL_BLOB_READ_WRITE_TOKEN;
        if (!vercelToken || vercelToken === 'mock') {
          console.warn('Vercel Blob token not configured, falling back to mock service');
          return new StorageMockService();
        }
        return new VercelBlobService(vercelToken, process.env.VERCEL_BASE_URL);
      
      case 'aws':
      case 's3':
        const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
        const bucket = config.storage.bucket || process.env.AWS_S3_BUCKET;
        const region = config.storage.region || process.env.AWS_REGION || 'us-east-1';

        if (!accessKeyId || !secretAccessKey || !bucket || 
            accessKeyId === 'mock' || secretAccessKey === 'mock' || bucket === 'mock') {
          console.warn('AWS S3 credentials not configured, falling back to mock service');
          return new StorageMockService();
        }
        return new AWSS3Service(accessKeyId, secretAccessKey, bucket, region);
      
      default:
        console.warn(`Unknown storage provider: ${provider}, falling back to mock service`);
        return new StorageMockService();
    }
  }

  public static createMock(): StorageService {
    return new StorageMockService();
  }

  public static createLocal(basePath?: string, baseUrl?: string): StorageService {
    return new LocalStorageService(basePath, baseUrl);
  }

  public static createVercel(token: string, baseUrl?: string): StorageService {
    return new VercelBlobService(token, baseUrl);
  }

  public static createAWS(accessKeyId: string, secretAccessKey: string, bucket: string, region?: string): StorageService {
    return new AWSS3Service(accessKeyId, secretAccessKey, bucket, region);
  }
}

// Export singleton instance
export const StorageService = StorageServiceFactory;