import type { AnalyticsEvent, PrivacySettings, AnalyticsConfig } from './types';
import { AnalyticsPrivacyError } from './errors';

/**
 * Privacy Compliance Manager for Analytics
 */
export class PrivacyManager {
  private settings: PrivacySettings;
  private consentStatus: Map<string, boolean> = new Map();
  private dataProcessingPurposes: Set<string> = new Set();

  constructor(settings: PrivacySettings) {
    this.settings = settings;
    this.initializeDefaultPurposes();
  }

  /**
   * Update privacy settings
   */
  updateSettings(newSettings: Partial<PrivacySettings>): void {
    this.settings = { ...this.settings, ...newSettings };
  }

  /**
   * Get current privacy settings
   */
  getSettings(): PrivacySettings {
    return { ...this.settings };
  }

  /**
   * Check if tracking is allowed for a specific purpose
   */
  isTrackingAllowed(purpose: string = 'analytics'): boolean {
    if (!this.settings.enableTracking) {
      return false;
    }

    // Check Do Not Track header
    if (this.settings.respectDoNotTrack && this.isDoNotTrackEnabled()) {
      return false;
    }

    // Check consent for specific purpose
    const hasConsent = this.consentStatus.get(purpose);
    if (hasConsent === false) {
      return false;
    }

    return true;
  }

  /**
   * Check if cookies are allowed
   */
  areCookiesAllowed(): boolean {
    return this.settings.enableCookies && this.isTrackingAllowed('cookies');
  }

  /**
   * Check if personalization is allowed
   */
  isPersonalizationAllowed(): boolean {
    return this.settings.enablePersonalization && this.isTrackingAllowed('personalization');
  }

  /**
   * Set consent for a specific purpose
   */
  setConsent(purpose: string, granted: boolean): void {
    this.consentStatus.set(purpose, granted);
    
    // If general analytics consent is revoked, revoke all related consents
    if (purpose === 'analytics' && !granted) {
      this.consentStatus.set('performance', false);
      this.consentStatus.set('personalization', false);
      this.consentStatus.set('marketing', false);
    }
  }

  /**
   * Get consent status for a purpose
   */
  getConsent(purpose: string): boolean | undefined {
    return this.consentStatus.get(purpose);
  }

  /**
   * Get all consent statuses
   */
  getAllConsents(): Record<string, boolean> {
    return Object.fromEntries(this.consentStatus.entries());
  }

  /**
   * Check if event should be tracked based on privacy settings
   */
  shouldTrackEvent(event: AnalyticsEvent): boolean {
    // Check general tracking permission
    if (!this.isTrackingAllowed()) {
      return false;
    }

    // Check event-specific permissions
    const eventType = this.getEventCategory(event.event);
    if (!this.isTrackingAllowed(eventType)) {
      return false;
    }

    // Check user-specific permissions
    if (event.userId && !this.isUserTrackingAllowed(event.userId)) {
      return false;
    }

    return true;
  }

  /**
   * Anonymize event data according to privacy settings
   */
  anonymizeEvent(event: AnalyticsEvent): AnalyticsEvent {
    const anonymized = { ...event };

    // Remove user ID if personalization is not allowed
    if (!this.isPersonalizationAllowed()) {
      delete anonymized.userId;
    }

    // Anonymize IP address
    if (this.settings.anonymizeIPs && anonymized.context?.ip) {
      anonymized.context.ip = this.anonymizeIP(anonymized.context.ip);
    }

    // Remove sensitive properties
    if (anonymized.properties) {
      anonymized.properties = this.sanitizeProperties(anonymized.properties);
    }

    // Remove precise location data if required
    if (anonymized.context?.location && !this.isTrackingAllowed('location')) {
      anonymized.context.location = {
        country: anonymized.context.location.country, // Keep country-level data
        // Remove region and city
      };
    }

    return anonymized;
  }

  /**
   * Check if data retention period has expired
   */
  isDataExpired(timestamp: Date): boolean {
    const now = new Date();
    const retentionPeriod = this.settings.dataRetentionDays * 24 * 60 * 60 * 1000;
    return now.getTime() - timestamp.getTime() > retentionPeriod;
  }

  /**
   * Get data retention period in milliseconds
   */
  getRetentionPeriod(): number {
    return this.settings.dataRetentionDays * 24 * 60 * 60 * 1000;
  }

  /**
   * Validate privacy compliance for analytics configuration
   */
  validateCompliance(config: AnalyticsConfig): { compliant: boolean; issues: string[] } {
    const issues: string[] = [];

    // Check GDPR compliance
    if (this.settings.gdprCompliant) {
      if (!config.cookieConsent) {
        issues.push('Cookie consent is required for GDPR compliance');
      }
      
      if (config.dataRetentionDays && config.dataRetentionDays > 2555) { // ~7 years
        issues.push('Data retention period exceeds GDPR recommendations');
      }
      
      if (!this.settings.anonymizeIPs) {
        issues.push('IP anonymization is recommended for GDPR compliance');
      }
    }

    // Check CCPA compliance
    if (this.settings.ccpaCompliant) {
      if (!this.settings.respectDoNotTrack) {
        issues.push('Do Not Track respect is required for CCPA compliance');
      }
    }

    // Check data minimization
    if (config.enableUserTracking && !this.isPersonalizationAllowed()) {
      issues.push('User tracking enabled but personalization consent not granted');
    }

    return {
      compliant: issues.length === 0,
      issues,
    };
  }

  /**
   * Generate privacy policy text based on current settings
   */
  generatePrivacyPolicyText(): string {
    const purposes = Array.from(this.dataProcessingPurposes);
    const retention = this.settings.dataRetentionDays;
    
    return `
Analytics Privacy Policy

Data Collection:
We collect analytics data for the following purposes: ${purposes.join(', ')}.

Data Retention:
Analytics data is retained for ${retention} days and then automatically deleted.

Your Rights:
- You can opt out of tracking at any time
- You can request deletion of your data
- You can access your data upon request

Compliance:
${this.settings.gdprCompliant ? '✓ GDPR Compliant' : '✗ Not GDPR Compliant'}
${this.settings.ccpaCompliant ? '✓ CCPA Compliant' : '✗ Not CCPA Compliant'}

Contact:
For privacy-related questions, please contact our data protection officer.
    `.trim();
  }

  /**
   * Export user data for GDPR/CCPA requests
   */
  async exportUserData(userId: string, events: AnalyticsEvent[]): Promise<{
    userData: any;
    events: AnalyticsEvent[];
    metadata: any;
  }> {
    const userEvents = events.filter(event => event.userId === userId);
    
    return {
      userData: {
        userId,
        consentStatus: this.getAllConsents(),
        dataRetentionDays: this.settings.dataRetentionDays,
      },
      events: userEvents,
      metadata: {
        exportDate: new Date().toISOString(),
        totalEvents: userEvents.length,
        dateRange: {
          earliest: userEvents.length > 0 ? 
            Math.min(...userEvents.map(e => e.timestamp?.getTime() || 0)) : null,
          latest: userEvents.length > 0 ? 
            Math.max(...userEvents.map(e => e.timestamp?.getTime() || 0)) : null,
        },
      },
    };
  }

  /**
   * Delete user data for GDPR/CCPA requests
   */
  async deleteUserData(userId: string): Promise<void> {
    // Remove consent records
    const userConsentKeys = Array.from(this.consentStatus.keys())
      .filter(key => key.includes(userId));
    
    userConsentKeys.forEach(key => {
      this.consentStatus.delete(key);
    });

    // Note: Actual event deletion should be handled by the analytics service
    // This method just handles privacy manager cleanup
  }

  /**
   * Private helper methods
   */

  private initializeDefaultPurposes(): void {
    this.dataProcessingPurposes.add('analytics');
    this.dataProcessingPurposes.add('performance');
    this.dataProcessingPurposes.add('error_tracking');
    this.dataProcessingPurposes.add('user_experience');
  }

  private isDoNotTrackEnabled(): boolean {
    if (typeof navigator === 'undefined') {
      return false;
    }
    
    return navigator.doNotTrack === '1' || 
           (navigator as any).msDoNotTrack === '1' ||
           (window as any).doNotTrack === '1';
  }

  private getEventCategory(eventName: string): string {
    // Categorize events for privacy purposes
    if (eventName.includes('error') || eventName.includes('exception')) {
      return 'error_tracking';
    }
    
    if (eventName.includes('performance') || eventName.includes('timing')) {
      return 'performance';
    }
    
    if (eventName.includes('user') || eventName.includes('profile')) {
      return 'personalization';
    }
    
    if (eventName.includes('marketing') || eventName.includes('campaign')) {
      return 'marketing';
    }
    
    return 'analytics';
  }

  private isUserTrackingAllowed(userId: string): boolean {
    // Check if specific user has opted out
    const userConsent = this.consentStatus.get(`user_${userId}`);
    return userConsent !== false;
  }

  private anonymizeIP(ip: string): string {
    // IPv4 anonymization
    if (ip.includes('.')) {
      const parts = ip.split('.');
      if (parts.length === 4) {
        return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
      }
    }
    
    // IPv6 anonymization
    if (ip.includes(':')) {
      const parts = ip.split(':');
      if (parts.length >= 4) {
        return `${parts.slice(0, 4).join(':')}::`;
      }
    }
    
    return 'anonymized';
  }

  private sanitizeProperties(properties: Record<string, any>): Record<string, any> {
    const sensitiveKeys = [
      'email', 'phone', 'address', 'name', 'ssn', 'credit_card',
      'password', 'token', 'api_key', 'secret', 'private_key'
    ];
    
    const sanitized: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(properties)) {
      const isSensitive = sensitiveKeys.some(sensitiveKey => 
        key.toLowerCase().includes(sensitiveKey)
      );
      
      if (!isSensitive) {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }
}

/**
 * Consent Manager for handling user consent
 */
export class ConsentManager {
  private consentBanner: HTMLElement | null = null;
  private consentCallbacks: Map<string, Array<(granted: boolean) => void>> = new Map();

  /**
   * Show consent banner
   */
  showConsentBanner(options: {
    message?: string;
    acceptText?: string;
    declineText?: string;
    onAccept?: () => void;
    onDecline?: () => void;
  } = {}): void {
    if (typeof document === 'undefined') {
      return; // Server-side
    }

    // Remove existing banner
    this.hideConsentBanner();

    const banner = document.createElement('div');
    banner.id = 'analytics-consent-banner';
    banner.style.cssText = `
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      background: #333;
      color: white;
      padding: 16px;
      z-index: 10000;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 14px;
    `;

    const message = document.createElement('div');
    message.textContent = options.message || 
      'We use analytics to improve your experience. Do you consent to analytics tracking?';
    
    const buttons = document.createElement('div');
    buttons.style.cssText = 'display: flex; gap: 8px;';

    const acceptButton = document.createElement('button');
    acceptButton.textContent = options.acceptText || 'Accept';
    acceptButton.style.cssText = `
      background: #007bff;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
    `;
    acceptButton.onclick = () => {
      this.setConsent('analytics', true);
      this.hideConsentBanner();
      options.onAccept?.();
    };

    const declineButton = document.createElement('button');
    declineButton.textContent = options.declineText || 'Decline';
    declineButton.style.cssText = `
      background: #6c757d;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
    `;
    declineButton.onclick = () => {
      this.setConsent('analytics', false);
      this.hideConsentBanner();
      options.onDecline?.();
    };

    buttons.appendChild(acceptButton);
    buttons.appendChild(declineButton);
    banner.appendChild(message);
    banner.appendChild(buttons);

    document.body.appendChild(banner);
    this.consentBanner = banner;
  }

  /**
   * Hide consent banner
   */
  hideConsentBanner(): void {
    if (this.consentBanner) {
      this.consentBanner.remove();
      this.consentBanner = null;
    }
  }

  /**
   * Set consent for a purpose
   */
  setConsent(purpose: string, granted: boolean): void {
    // Store in localStorage
    if (typeof localStorage !== 'undefined') {
      const consents = this.getStoredConsents();
      consents[purpose] = granted;
      localStorage.setItem('analytics_consents', JSON.stringify(consents));
    }

    // Trigger callbacks
    const callbacks = this.consentCallbacks.get(purpose) || [];
    callbacks.forEach(callback => {
      try {
        callback(granted);
      } catch (error) {
        console.error('Error in consent callback:', error);
      }
    });
  }

  /**
   * Get consent for a purpose
   */
  getConsent(purpose: string): boolean | null {
    const consents = this.getStoredConsents();
    return consents[purpose] ?? null;
  }

  /**
   * Check if consent has been given for a purpose
   */
  hasConsent(purpose: string): boolean {
    return this.getConsent(purpose) === true;
  }

  /**
   * Register callback for consent changes
   */
  onConsentChange(purpose: string, callback: (granted: boolean) => void): void {
    if (!this.consentCallbacks.has(purpose)) {
      this.consentCallbacks.set(purpose, []);
    }
    this.consentCallbacks.get(purpose)!.push(callback);
  }

  /**
   * Check if consent banner should be shown
   */
  shouldShowConsentBanner(): boolean {
    return this.getConsent('analytics') === null;
  }

  /**
   * Clear all consents
   */
  clearConsents(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('analytics_consents');
    }
  }

  private getStoredConsents(): Record<string, boolean> {
    if (typeof localStorage === 'undefined') {
      return {};
    }

    try {
      const stored = localStorage.getItem('analytics_consents');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }
}

/**
 * Data Anonymization Utilities
 */
export class DataAnonymizer {
  /**
   * Anonymize user identifier
   */
  static anonymizeUserId(userId: string): string {
    // Create a hash of the user ID for anonymization
    return `anon_${this.simpleHash(userId)}`;
  }

  /**
   * Anonymize email address
   */
  static anonymizeEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!domain) return 'anonymized@example.com';
    
    const anonymizedLocal = local.length > 2 ? 
      local.substring(0, 2) + '*'.repeat(local.length - 2) : 
      '**';
    
    return `${anonymizedLocal}@${domain}`;
  }

  /**
   * Anonymize text by replacing with asterisks
   */
  static anonymizeText(text: string, visibleChars: number = 2): string {
    if (text.length <= visibleChars) {
      return '*'.repeat(text.length);
    }
    
    return text.substring(0, visibleChars) + '*'.repeat(text.length - visibleChars);
  }

  /**
   * Remove PII from object
   */
  static removePII(obj: Record<string, any>): Record<string, any> {
    const piiKeys = [
      'email', 'phone', 'address', 'name', 'firstName', 'lastName',
      'ssn', 'socialSecurityNumber', 'creditCard', 'cardNumber',
      'passport', 'driverLicense', 'birthDate', 'dateOfBirth'
    ];

    const cleaned: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      const isPII = piiKeys.some(piiKey => 
        key.toLowerCase().includes(piiKey.toLowerCase())
      );

      if (!isPII) {
        cleaned[key] = value;
      }
    }

    return cleaned;
  }

  private static simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }
}

// Export singleton instances
export const privacyManager = new PrivacyManager({
  enableCookies: true,
  enableTracking: true,
  enablePersonalization: true,
  dataRetentionDays: 365,
  anonymizeIPs: true,
  respectDoNotTrack: true,
  gdprCompliant: true,
  ccpaCompliant: true,
});

export const consentManager = new ConsentManager();

// Export utility functions
export function createPrivacyManager(settings: PrivacySettings): PrivacyManager {
  return new PrivacyManager(settings);
}

export function isPrivacyCompliant(config: AnalyticsConfig, settings: PrivacySettings): boolean {
  const manager = new PrivacyManager(settings);
  const validation = manager.validateCompliance(config);
  return validation.compliant;
}