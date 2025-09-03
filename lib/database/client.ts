import { integrationLogger } from '../integrations/base/logger';

/**
 * Database client interface
 */
export interface DatabaseClient {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  query(sql: string, params?: any[]): Promise<any>;
  getHealth(): Promise<{
    status: 'connected' | 'disconnected' | 'error';
    timestamp: Date;
    service: string;
  }>;
}

/**
 * Mock database client for development/testing
 */
class MockDatabaseClient implements DatabaseClient {
  private connected: boolean = false;
  private mockData: Map<string, any[]> = new Map();

  async connect(): Promise<void> {
    this.connected = true;
    integrationLogger.info('database', 'Mock database client connected');
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    integrationLogger.info('database', 'Mock database client disconnected');
  }

  isConnected(): boolean {
    return this.connected;
  }

  async query(sql: string, params?: any[]): Promise<any> {
    integrationLogger.info('database', `Mock database query: ${sql}`, { params });
    
    // Simple mock responses based on query type
    if (sql.toLowerCase().includes('select')) {
      return { rows: [], rowCount: 0 };
    } else if (sql.toLowerCase().includes('insert')) {
      return { rows: [{ id: Math.floor(Math.random() * 1000) }], rowCount: 1 };
    } else if (sql.toLowerCase().includes('update')) {
      return { rows: [], rowCount: 1 };
    } else if (sql.toLowerCase().includes('delete')) {
      return { rows: [], rowCount: 1 };
    }
    
    return { rows: [], rowCount: 0 };
  }

  async getHealth(): Promise<{
    status: 'connected' | 'disconnected' | 'error';
    timestamp: Date;
    service: string;
  }> {
    return {
      status: this.connected ? 'connected' : 'disconnected',
      timestamp: new Date(),
      service: 'mock-database'
    };
  }
}

/**
 * Database client factory
 */
export class DatabaseClientFactory {
  private static instance: DatabaseClient | null = null;

  /**
   * Create database client instance
   */
  public static create(): DatabaseClient {
    if (this.instance) {
      return this.instance;
    }

    // For now, always use mock client
    // In the future, this can be extended to support real database connections
    integrationLogger.info('database', 'Creating mock database client');
    this.instance = new MockDatabaseClient();
    
    return this.instance;
  }

  /**
   * Reset the singleton instance
   */
  public static reset(): void {
    this.instance = null;
  }

  /**
   * Get current instance without creating new one
   */
  public static getInstance(): DatabaseClient | null {
    return this.instance;
  }
}

// Export default client instance
export const databaseClient = DatabaseClientFactory.create();
export default databaseClient;