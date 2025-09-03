/**
 * Migration Configuration for CloneGPT
 * 
 * This file contains configuration settings for the database migration system
 */

export interface MigrationConfig {
  // Backup settings
  backup: {
    directory: string;
    maxBackups: number;
    compressionEnabled: boolean;
    autoBackupBeforeMigration: boolean;
  };
  
  // Migration settings
  migration: {
    timeout: number; // in milliseconds
    retryAttempts: number;
    retryDelay: number; // in milliseconds
  };
  
  // Seeding settings
  seeding: {
    enableTestData: boolean;
    enableDemoUser: boolean;
    testDataSize: 'small' | 'medium' | 'large';
  };
  
  // Health check settings
  healthCheck: {
    timeout: number;
    checkTables: string[];
    performanceThresholds: {
      connectionTime: number; // in milliseconds
      queryTime: number; // in milliseconds
    };
  };
}

export const defaultMigrationConfig: MigrationConfig = {
  backup: {
    directory: 'backups',
    maxBackups: 10,
    compressionEnabled: true,
    autoBackupBeforeMigration: true
  },
  
  migration: {
    timeout: 300000, // 5 minutes
    retryAttempts: 3,
    retryDelay: 5000 // 5 seconds
  },
  
  seeding: {
    enableTestData: process.env.NODE_ENV !== 'production',
    enableDemoUser: process.env.NODE_ENV !== 'production',
    testDataSize: 'medium'
  },
  
  healthCheck: {
    timeout: 30000, // 30 seconds
    checkTables: [
      'users',
      'projects', 
      'analyses',
      'subscriptions',
      'integrations',
      'feature_flags'
    ],
    performanceThresholds: {
      connectionTime: 5000, // 5 seconds
      queryTime: 2000 // 2 seconds
    }
  }
};

export function getMigrationConfig(): MigrationConfig {
  // Load configuration from environment variables if available
  const config = { ...defaultMigrationConfig };
  
  // Override with environment variables
  if (process.env.DB_BACKUP_MAX_COUNT) {
    config.backup.maxBackups = parseInt(process.env.DB_BACKUP_MAX_COUNT);
  }
  
  if (process.env.DB_MIGRATION_TIMEOUT) {
    config.migration.timeout = parseInt(process.env.DB_MIGRATION_TIMEOUT);
  }
  
  if (process.env.DB_ENABLE_TEST_DATA) {
    config.seeding.enableTestData = process.env.DB_ENABLE_TEST_DATA === 'true';
  }
  
  if (process.env.DB_TEST_DATA_SIZE) {
    config.seeding.testDataSize = process.env.DB_TEST_DATA_SIZE as 'small' | 'medium' | 'large';
  }
  
  return config;
}

// Test data size configurations
export const testDataSizes = {
  small: {
    users: 5,
    projects: 10,
    analyses: 15,
    subscriptions: 3
  },
  medium: {
    users: 20,
    projects: 50,
    analyses: 100,
    subscriptions: 15
  },
  large: {
    users: 100,
    projects: 200,
    analyses: 500,
    subscriptions: 50
  }
};

export default getMigrationConfig;