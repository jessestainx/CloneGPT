import type { AnalyticsEvent, AnalyticsConfig } from './types';
import { AnalyticsValidator } from './validation';
import { AnalyticsStorageError, analyticsErrorHandler } from './errors';

/**
 * Fallback Analytics Storage Interface
 */
export interface FallbackStorage {
  store(event: AnalyticsEvent): Promise<void>;
  retrieve(limit?: number): Promise<AnalyticsEvent[]>;
  remove(eventIds: string[]): Promise<void>;
  clear(): Promise<void>;
  size(): Promise<number>;
  isAvailable(): boolean;
}

/**
 * Local Storage Implementation
 */
export class LocalStorageFallback implements FallbackStorage {
  private readonly storageKey: string;
  private readonly maxEvents: number;
  private readonly maxAge: number; // in milliseconds

  constructor(
    storageKey: string = 'clonegpt_analytics_fallback',
    maxEvents: number = 1000,
    maxAge: number = 7 * 24 * 60 * 60 * 1000 // 7 days
  ) {
    this.storageKey = storageKey;
    this.maxEvents = maxEvents;
    this.maxAge = maxAge;
  }

  async store(event: AnalyticsEvent): Promise<void> {
    if (!this.isAvailable()) {
      throw new AnalyticsStorageError('localStorage', 'store', 'localStorage not available');
    }

    try {
      const events = await this.retrieve();
      
      // Add event ID and storage timestamp
      const eventWithMeta = {
        ...event,
        _id: this.generateEventId(),
        _storedAt: new Date().toISOString(),
      };

      events.push(eventWithMeta);

      // Remove old events
      const now = Date.now();
      const filteredEvents = events.filter(e => {
        const storedAt = new Date((e as any)._storedAt || 0).getTime();
        return now - storedAt < this.maxAge;
      });

      // Limit number of events
      const limitedEvents = filteredEvents.slice(-this.maxEvents);

      localStorage.setItem(this.storageKey, JSON.stringify(limitedEvents));
    } catch (error) {
      throw new AnalyticsStorageError(
        'localStorage',
        'store',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async retrieve(limit?: number): Promise<AnalyticsEvent[]> {
    if (!this.isAvailable()) {
      return [];
    }

    try {
      const stored = localStorage.getItem(this.storageKey);
      if (!stored) {
        return [];
      }

      const events = JSON.parse(stored) as AnalyticsEvent[];
      
      // Convert timestamp strings back to Date objects
      const processedEvents = events.map(event => ({
        ...event,
        timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
      }));

      return limit ? processedEvents.slice(-limit) : processedEvents;
    } catch (error) {
      console.error('Error retrieving fallback events:', error);
      return [];
    }
  }

  async remove(eventIds: string[]): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }

    try {
      const events = await this.retrieve();
      const filteredEvents = events.filter(event => 
        !eventIds.includes((event as any)._id)
      );
      
      localStorage.setItem(this.storageKey, JSON.stringify(filteredEvents));
    } catch (error) {
      throw new AnalyticsStorageError(
        'localStorage',
        'remove',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async clear(): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }

    try {
      localStorage.removeItem(this.storageKey);
    } catch (error) {
      throw new AnalyticsStorageError(
        'localStorage',
        'clear',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async size(): Promise<number> {
    const events = await this.retrieve();
    return events.length;
  }

  isAvailable(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch {
      return false;
    }
  }

  private generateEventId(): string {
    return `fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * IndexedDB Implementation (for larger storage capacity)
 */
export class IndexedDBFallback implements FallbackStorage {
  private readonly dbName: string;
  private readonly storeName: string;
  private readonly version: number;
  private readonly maxEvents: number;
  private readonly maxAge: number;
  private db: IDBDatabase | null = null;

  constructor(
    dbName: string = 'CloneGPTAnalytics',
    storeName: string = 'fallback_events',
    version: number = 1,
    maxEvents: number = 10000,
    maxAge: number = 30 * 24 * 60 * 60 * 1000 // 30 days
  ) {
    this.dbName = dbName;
    this.storeName = storeName;
    this.version = version;
    this.maxEvents = maxEvents;
    this.maxAge = maxAge;
  }

  private async initDB(): Promise<IDBDatabase> {
    if (this.db) {
      return this.db;
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: '_id' });
          store.createIndex('timestamp', 'timestamp');
          store.createIndex('storedAt', '_storedAt');
        }
      };
    });
  }

  async store(event: AnalyticsEvent): Promise<void> {
    if (!this.isAvailable()) {
      throw new AnalyticsStorageError('indexedDB', 'store', 'IndexedDB not available');
    }

    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);

      const eventWithMeta = {
        ...event,
        _id: this.generateEventId(),
        _storedAt: Date.now(),
        timestamp: event.timestamp || new Date(),
      };

      await new Promise<void>((resolve, reject) => {
        const request = store.add(eventWithMeta);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });

      // Clean up old events periodically
      if (Math.random() < 0.1) {
        await this.cleanup();
      }
    } catch (error) {
      throw new AnalyticsStorageError(
        'indexedDB',
        'store',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async retrieve(limit?: number): Promise<AnalyticsEvent[]> {
    if (!this.isAvailable()) {
      return [];
    }

    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);

      return new Promise((resolve, reject) => {
        const events: AnalyticsEvent[] = [];
        const request = store.openCursor();

        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            const eventData = cursor.value;
            // Remove metadata fields
            const { _id, _storedAt, ...cleanEvent } = eventData;
            events.push({
              ...cleanEvent,
              timestamp: new Date(cleanEvent.timestamp),
            });
            cursor.continue();
          } else {
            // Return limited results if specified
            const result = limit ? events.slice(-limit) : events;
            resolve(result);
          }
        };

        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Error retrieving fallback events from IndexedDB:', error);
      return [];
    }
  }

  async remove(eventIds: string[]): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }

    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);

      await Promise.all(
        eventIds.map(id => new Promise<void>((resolve, reject) => {
          const request = store.delete(id);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        }))
      );
    } catch (error) {
      throw new AnalyticsStorageError(
        'indexedDB',
        'remove',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async clear(): Promise<void> {
    if (!this.isAvailable()) {
      return;
    }

    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);

      await new Promise<void>((resolve, reject) => {
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      throw new AnalyticsStorageError(
        'indexedDB',
        'clear',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  async size(): Promise<number> {
    if (!this.isAvailable()) {
      return 0;
    }

    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);

      return new Promise((resolve, reject) => {
        const request = store.count();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Error getting fallback storage size:', error);
      return 0;
    }
  }

  isAvailable(): boolean {
    try {
      return typeof indexedDB !== 'undefined' && indexedDB !== null;
    } catch {
      return false;
    }
  }

  private async cleanup(): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const index = store.index('storedAt');

      const cutoffTime = Date.now() - this.maxAge;
      const range = IDBKeyRange.upperBound(cutoffTime);

      // Delete old events
      await new Promise<void>((resolve, reject) => {
        const request = index.openCursor(range);
        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          } else {
            resolve();
          }
        };
        request.onerror = () => reject(request.error);
      });

      // Check if we need to remove excess events
      const count = await this.size();
      if (count > this.maxEvents) {
        const excessCount = count - this.maxEvents;
        await this.removeOldestEvents(excessCount);
      }
    } catch (error) {
      console.error('Error during IndexedDB cleanup:', error);
    }
  }

  private async removeOldestEvents(count: number): Promise<void> {
    const db = await this.initDB();
    const transaction = db.transaction([this.storeName], 'readwrite');
    const store = transaction.objectStore(this.storeName);
    const index = store.index('storedAt');

    return new Promise((resolve, reject) => {
      let deleted = 0;
      const request = index.openCursor();

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor && deleted < count) {
          cursor.delete();
          deleted++;
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  private generateEventId(): string {
    return `idb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Memory-based Fallback (for server-side or when other storage is unavailable)
 */
export class MemoryFallback implements FallbackStorage {
  private events: (AnalyticsEvent & { _id: string; _storedAt: number })[] = [];
  private readonly maxEvents: number;
  private readonly maxAge: number;

  constructor(
    maxEvents: number = 500,
    maxAge: number = 60 * 60 * 1000 // 1 hour
  ) {
    this.maxEvents = maxEvents;
    this.maxAge = maxAge;
  }

  async store(event: AnalyticsEvent): Promise<void> {
    const eventWithMeta = {
      ...event,
      _id: this.generateEventId(),
      _storedAt: Date.now(),
    };

    this.events.push(eventWithMeta);

    // Clean up old events
    this.cleanup();
  }

  async retrieve(limit?: number): Promise<AnalyticsEvent[]> {
    this.cleanup();
    
    const cleanEvents = this.events.map(({ _id, _storedAt, ...event }) => event);
    return limit ? cleanEvents.slice(-limit) : cleanEvents;
  }

  async remove(eventIds: string[]): Promise<void> {
    this.events = this.events.filter(event => !eventIds.includes(event._id));
  }

  async clear(): Promise<void> {
    this.events = [];
  }

  async size(): Promise<number> {
    this.cleanup();
    return this.events.length;
  }

  isAvailable(): boolean {
    return true; // Memory is always available
  }

  private cleanup(): void {
    const now = Date.now();
    
    // Remove old events
    this.events = this.events.filter(event => 
      now - event._storedAt < this.maxAge
    );

    // Limit number of events
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }
  }

  private generateEventId(): string {
    return `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Fallback Manager - manages multiple fallback storage options
 */
export class FallbackManager {
  private storages: FallbackStorage[];
  private primaryStorage: FallbackStorage;

  constructor() {
    this.storages = [
      new IndexedDBFallback(),
      new LocalStorageFallback(),
      new MemoryFallback(),
    ];

    // Find the first available storage
    this.primaryStorage = this.storages.find(storage => storage.isAvailable()) || new MemoryFallback();
  }

  async store(event: AnalyticsEvent): Promise<void> {
    // Validate event before storing
    const validation = AnalyticsValidator.validateEvent(event);
    if (!validation.valid) {
      throw new AnalyticsStorageError(
        'fallback',
        'store',
        `Invalid event: ${validation.errors.join(', ')}`
      );
    }

    try {
      await this.primaryStorage.store(validation.sanitized!);
    } catch (error) {
      // Try next available storage
      for (const storage of this.storages) {
        if (storage !== this.primaryStorage && storage.isAvailable()) {
          try {
            await storage.store(validation.sanitized!);
            this.primaryStorage = storage; // Switch to working storage
            return;
          } catch (fallbackError) {
            console.error('Fallback storage error:', fallbackError);
          }
        }
      }
      
      // If all storages fail, re-throw the original error
      throw error;
    }
  }

  async retrieve(limit?: number): Promise<AnalyticsEvent[]> {
    try {
      return await this.primaryStorage.retrieve(limit);
    } catch (error) {
      // Try other storages
      for (const storage of this.storages) {
        if (storage !== this.primaryStorage && storage.isAvailable()) {
          try {
            const events = await storage.retrieve(limit);
            this.primaryStorage = storage; // Switch to working storage
            return events;
          } catch (fallbackError) {
            console.error('Fallback retrieval error:', fallbackError);
          }
        }
      }
      
      console.error('All fallback storages failed:', error);
      return [];
    }
  }

  async remove(eventIds: string[]): Promise<void> {
    try {
      await this.primaryStorage.remove(eventIds);
    } catch (error) {
      console.error('Error removing events from fallback storage:', error);
    }
  }

  async clear(): Promise<void> {
    // Clear all storages
    await Promise.all(
      this.storages.map(async storage => {
        if (storage.isAvailable()) {
          try {
            await storage.clear();
          } catch (error) {
            console.error('Error clearing fallback storage:', error);
          }
        }
      })
    );
  }

  async size(): Promise<number> {
    try {
      return await this.primaryStorage.size();
    } catch (error) {
      console.error('Error getting fallback storage size:', error);
      return 0;
    }
  }

  getPrimaryStorageType(): string {
    if (this.primaryStorage instanceof IndexedDBFallback) return 'IndexedDB';
    if (this.primaryStorage instanceof LocalStorageFallback) return 'localStorage';
    if (this.primaryStorage instanceof MemoryFallback) return 'Memory';
    return 'Unknown';
  }

  isAvailable(): boolean {
    return this.storages.some(storage => storage.isAvailable());
  }
}

// Export singleton fallback manager
export const fallbackManager = new FallbackManager();

// Export utility functions
export function createFallbackStorage(type: 'indexeddb' | 'localstorage' | 'memory' = 'indexeddb'): FallbackStorage {
  switch (type) {
    case 'indexeddb':
      return new IndexedDBFallback();
    case 'localstorage':
      return new LocalStorageFallback();
    case 'memory':
      return new MemoryFallback();
    default:
      return new MemoryFallback();
  }
}

export function isFallbackStorageAvailable(): boolean {
  return fallbackManager.isAvailable();
}