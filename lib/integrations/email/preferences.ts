import { EmailPreferences } from './types';

export interface EmailPreferenceUpdate {
  subscriptions?: Partial<EmailPreferences['subscriptions']>;
  frequency?: EmailPreferences['frequency'];
}

export class EmailPreferencesManager {
  // In a real implementation, these would be stored in a database
  private preferences: Map<string, EmailPreferences> = new Map();

  async getUserPreferences(userId: string): Promise<EmailPreferences | null> {
    return this.preferences.get(userId) || null;
  }

  async createUserPreferences(userId: string, email: string): Promise<EmailPreferences> {
    const preferences: EmailPreferences = {
      userId,
      email,
      subscriptions: {
        marketing: true,
        transactional: true,
        system: true,
      },
      frequency: 'immediate',
      unsubscribeToken: this.generateUnsubscribeToken(userId),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.preferences.set(userId, preferences);
    return preferences;
  }

  async updateUserPreferences(
    userId: string,
    updates: EmailPreferenceUpdate
  ): Promise<EmailPreferences | null> {
    const existing = this.preferences.get(userId);
    if (!existing) {
      return null;
    }

    const updated: EmailPreferences = {
      ...existing,
      subscriptions: {
        ...existing.subscriptions,
        ...updates.subscriptions,
      },
      frequency: updates.frequency || existing.frequency,
      updatedAt: new Date(),
    };

    this.preferences.set(userId, updated);
    return updated;
  }

  async unsubscribeUser(token: string): Promise<boolean> {
    // Find user by unsubscribe token
    for (const [userId, prefs] of this.preferences.entries()) {
      if (prefs.unsubscribeToken === token) {
        const updated: EmailPreferences = {
          ...prefs,
          subscriptions: {
            marketing: false,
            transactional: true, // Keep transactional emails
            system: true, // Keep system emails
          },
          updatedAt: new Date(),
        };
        
        this.preferences.set(userId, updated);
        console.log(`User ${userId} unsubscribed from marketing emails`);
        return true;
      }
    }
    
    return false;
  }

  async unsubscribeFromAll(token: string): Promise<boolean> {
    // Find user by unsubscribe token
    for (const [userId, prefs] of this.preferences.entries()) {
      if (prefs.unsubscribeToken === token) {
        const updated: EmailPreferences = {
          ...prefs,
          subscriptions: {
            marketing: false,
            transactional: false,
            system: true, // Keep critical system emails only
          },
          updatedAt: new Date(),
        };
        
        this.preferences.set(userId, updated);
        console.log(`User ${userId} unsubscribed from all non-system emails`);
        return true;
      }
    }
    
    return false;
  }

  async getUserByUnsubscribeToken(token: string): Promise<EmailPreferences | null> {
    for (const prefs of this.preferences.values()) {
      if (prefs.unsubscribeToken === token) {
        return prefs;
      }
    }
    return null;
  }

  private generateUnsubscribeToken(userId: string): string {
    // In a real implementation, this would be a secure, signed token
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2);
    return `${userId}-${timestamp}-${random}`;
  }

  // Utility methods for checking preferences
  canSendMarketingEmail(userId: string): Promise<boolean> {
    return this.canSendEmailType(userId, 'marketing');
  }

  canSendTransactionalEmail(userId: string): Promise<boolean> {
    return this.canSendEmailType(userId, 'transactional');
  }

  canSendSystemEmail(userId: string): Promise<boolean> {
    return this.canSendEmailType(userId, 'system');
  }

  private async canSendEmailType(
    userId: string,
    type: keyof EmailPreferences['subscriptions']
  ): Promise<boolean> {
    const prefs = await this.getUserPreferences(userId);
    if (!prefs) {
      // Default to allowing transactional and system emails for users without preferences
      return type === 'transactional' || type === 'system';
    }
    
    return prefs.subscriptions[type];
  }

  // Analytics methods
  async getPreferencesStats(): Promise<{
    totalUsers: number;
    marketingSubscribed: number;
    transactionalSubscribed: number;
    systemSubscribed: number;
    frequencyDistribution: Record<EmailPreferences['frequency'], number>;
  }> {
    const stats = {
      totalUsers: this.preferences.size,
      marketingSubscribed: 0,
      transactionalSubscribed: 0,
      systemSubscribed: 0,
      frequencyDistribution: {
        immediate: 0,
        daily: 0,
        weekly: 0,
        never: 0,
      } as Record<EmailPreferences['frequency'], number>,
    };

    for (const prefs of this.preferences.values()) {
      if (prefs.subscriptions.marketing) stats.marketingSubscribed++;
      if (prefs.subscriptions.transactional) stats.transactionalSubscribed++;
      if (prefs.subscriptions.system) stats.systemSubscribed++;
      stats.frequencyDistribution[prefs.frequency]++;
    }

    return stats;
  }

  // Export/Import for database integration
  exportPreferences(): Array<EmailPreferences> {
    return Array.from(this.preferences.values());
  }

  importPreferences(preferences: Array<EmailPreferences>): void {
    this.preferences.clear();
    preferences.forEach(pref => {
      this.preferences.set(pref.userId, pref);
    });
  }

  // Cleanup old preferences (for maintenance)
  cleanupOldPreferences(daysOld: number = 365): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    let cleaned = 0;
    for (const [userId, prefs] of this.preferences.entries()) {
      if (prefs.updatedAt < cutoffDate) {
        this.preferences.delete(userId);
        cleaned++;
      }
    }
    
    console.log(`Cleaned up ${cleaned} old email preferences`);
    return cleaned;
  }
}

// Singleton instance
let preferencesManagerInstance: EmailPreferencesManager | null = null;

export function getEmailPreferencesManager(): EmailPreferencesManager {
  if (!preferencesManagerInstance) {
    preferencesManagerInstance = new EmailPreferencesManager();
  }
  return preferencesManagerInstance;
}

// Export for convenience
export const emailPreferencesManager = getEmailPreferencesManager();