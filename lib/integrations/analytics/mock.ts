import { BaseIntegration } from '../base/BaseIntegration';
import type { 
  AnalyticsIntegration,
  BatchIntegration,
  IntegrationResponse,
  ValidationResult,
  BaseIntegrationConfig
} from '../base/interfaces';
import type {
  AnalyticsConfig,
  AnalyticsEvent,
  PageViewEvent,
  UserIdentification,
  ConversionEvent,
  CustomMetric,
  AnalyticsResponse,
  AnalyticsBatch,
  AnalyticsMetrics,
  AnalyticsDashboardData,
  RealTimeMetrics,
  PrivacySettings,
  CloneGPTAnalyticsEvent,
  CloneGPTEventType
} from './types';

/**
 * Mock Analytics Service for Development and Testing
 * Provides realistic analytics simulation without external dependencies
 */
export class AnalyticsMock extends BaseIntegration implements AnalyticsIntegration, BatchIntegration {
  private config: AnalyticsConfig;
  private events: AnalyticsEvent[] = [];
  private users: Map<string, UserIdentification> = new Map();
  private sessions: Map<string, { startTime: Date; events: AnalyticsEvent[] }> = new Map();
  private batchQueue: Map<string, AnalyticsBatch> = new Map();
  private privacySettings: PrivacySettings;
  private realTimeMetrics: RealTimeMetrics;
  private mockData: {
    countries: string[];
    devices: string[];
    browsers: string[];
    pages: string[];
    eventTypes: CloneGPTEventType[];
  };

  constructor(config: AnalyticsConfig) {
    super('mock', config);
    this.config = config;
    
    // Initialize privacy settings
    this.privacySettings = {
      enableCookies: true,
      enableTracking: true,
      enablePersonalization: true,
      dataRetentionDays: config.dataRetentionDays || 365,
      anonymizeIPs: config.enablePrivacyMode || false,
      respectDoNotTrack: true,
      gdprCompliant: true,
      ccpaCompliant: true,
    };

    // Initialize real-time metrics
    this.realTimeMetrics = {
      activeUsers: 0,
      eventsPerSecond: 0,
      topEvents: [],
      topPages: [],
      errorRate: 0,
      averageResponseTime: 0,
    };

    // Initialize mock data
    this.mockData = {
      countries: ['United States', 'United Kingdom', 'Canada', 'Germany', 'France', 'Australia', 'Japan', 'Brazil'],
      devices: ['Desktop', 'Mobile', 'Tablet'],
      browsers: ['Chrome', 'Firefox', 'Safari', 'Edge', 'Opera'],
      pages: ['/', '/dashboard', '/analyze', '/generate', '/deploy', '/pricing', '/profile'],
      eventTypes: [
        'app_analyzed', 'code_generated', 'deployment_started', 'deployment_completed',
        'subscription_created', 'user_registered', 'user_login', 'project_created',
        'github_connected', 'vercel_connected', 'page_viewed', 'button_clicked'
      ]
    };

    this.generateMockHistoricalData();
  }

  async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.config = config as AnalyticsConfig;
    
    try {
      this.setStatus('connected');
      this.emit('initialized', { provider: this.provider });
      
      if (this.config.enableDebug) {
        console.log('🎭 Analytics mock service initialized with config:', {
          provider: this.config.provider,
          enableAutoTracking: this.config.enableAutoTracking,
          enableDebug: this.config.enableDebug,
          batchSize: this.config.batchSize,
        });
      }

      // Start real-time metrics simulation
      this.startRealTimeSimulation();
    } catch (error) {
      this.setStatus('error');
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    try {
      // Process any remaining batches
      await this.processBatch();
      
      this.setStatus('disconnected');
      this.emit('shutdown', { provider: this.provider });
      
      if (this.config.enableDebug) {
        console.log('🎭 Analytics mock service shutdown');
      }
    } catch (error) {
      console.error('Error during analytics mock shutdown:', error);
    }
  }

  validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const analyticsConfig = config as AnalyticsConfig;
    const errors: Array<{ field: string; message: string }> = [];
    const warnings: string[] = [];

    if (!analyticsConfig.provider) {
      errors.push({ field: 'provider', message: 'Analytics provider is required' });
    }

    if (analyticsConfig.provider !== 'mock') {
      warnings.push('Using mock analytics service - no real analytics data will be collected');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  protected async performHealthCheck(): Promise<void> {
    // Simulate health check by tracking a test event
    await this.trackEvent({
      event: 'health_check',
      properties: { 
        timestamp: new Date().toISOString(),
        service: 'analytics-mock',
        status: 'healthy'
      },
      timestamp: new Date(),
    });
  }

  // Analytics Integration Interface Implementation

  async trackEvent(params: {
    event: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const event: AnalyticsEvent = {
        event: params.event,
        userId: params.userId,
        sessionId: this.generateSessionId(params.userId),
        properties: params.properties || {},
        timestamp: params.timestamp || new Date(),
        context: this.generateMockContext(),
      };

      // Store event
      this.events.push(event);
      
      // Update session
      this.updateSession(event);
      
      // Update real-time metrics
      this.updateRealTimeMetrics(event);

      if (this.config.enableDebug) {
        console.log('🎭 Mock Analytics - Event Tracked:', {
          event: event.event,
          userId: event.userId,
          properties: event.properties,
          timestamp: event.timestamp,
        });
      }

      this.emit('event-tracked', { event });
    }, 'trackEvent', params);
  }

  async trackPageView(params: {
    page: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const pageViewEvent: PageViewEvent = {
        page: params.page,
        title: this.generatePageTitle(params.page),
        userId: params.userId,
        sessionId: this.generateSessionId(params.userId),
        properties: params.properties || {},
        timestamp: params.timestamp || new Date(),
        context: this.generateMockContext(),
      };

      // Convert to analytics event
      const event: AnalyticsEvent = {
        event: 'page_viewed',
        userId: pageViewEvent.userId,
        sessionId: pageViewEvent.sessionId,
        properties: {
          page: pageViewEvent.page,
          title: pageViewEvent.title,
          ...pageViewEvent.properties,
        },
        timestamp: pageViewEvent.timestamp,
        context: pageViewEvent.context,
      };

      this.events.push(event);
      this.updateSession(event);
      this.updateRealTimeMetrics(event);

      if (this.config.enableDebug) {
        console.log('🎭 Mock Analytics - Page View Tracked:', {
          page: pageViewEvent.page,
          title: pageViewEvent.title,
          userId: pageViewEvent.userId,
        });
      }

      this.emit('page-view-tracked', { event });
    }, 'trackPageView', params);
  }

  async identifyUser(params: {
    userId: string;
    traits?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const identification: UserIdentification = {
        userId: params.userId,
        traits: params.traits || {},
        timestamp: new Date(),
      };

      this.users.set(params.userId, identification);

      if (this.config.enableDebug) {
        console.log('🎭 Mock Analytics - User Identified:', {
          userId: identification.userId,
          traits: identification.traits,
        });
      }

      this.emit('user-identified', { identification });
    }, 'identifyUser', params);
  }

  async trackConversion(params: {
    event: string;
    userId?: string;
    value?: number;
    currency?: string;
    properties?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const conversionEvent: ConversionEvent = {
        event: params.event,
        userId: params.userId,
        value: params.value,
        currency: params.currency || 'USD',
        properties: params.properties || {},
        timestamp: new Date(),
      };

      // Convert to analytics event
      const event: AnalyticsEvent = {
        event: conversionEvent.event,
        userId: conversionEvent.userId,
        sessionId: this.generateSessionId(conversionEvent.userId),
        properties: {
          value: conversionEvent.value,
          currency: conversionEvent.currency,
          conversion: true,
          ...conversionEvent.properties,
        },
        timestamp: conversionEvent.timestamp,
        context: this.generateMockContext(),
      };

      this.events.push(event);
      this.updateSession(event);
      this.updateRealTimeMetrics(event);

      if (this.config.enableDebug) {
        console.log('🎭 Mock Analytics - Conversion Tracked:', {
          event: conversionEvent.event,
          value: conversionEvent.value,
          currency: conversionEvent.currency,
          userId: conversionEvent.userId,
        });
      }

      this.emit('conversion-tracked', { event });
    }, 'trackConversion', params);
  }

  // Batch Integration Interface Implementation

  addToBatch(operation: string, data: any): string {
    const batchId = `mock_batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const batch: AnalyticsBatch = {
      id: batchId,
      events: Array.isArray(data) ? data : [data],
      createdAt: new Date(),
      status: 'pending',
      retryCount: 0,
    };

    this.batchQueue.set(batchId, batch);
    
    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - Added to batch:', {
        batchId,
        eventCount: batch.events.length,
      });
    }

    return batchId;
  }

  async processBatch(): Promise<Array<{ id: string; success: boolean; data?: any; error?: any }>> {
    const results: Array<{ id: string; success: boolean; data?: any; error?: any }> = [];

    for (const [batchId, batch] of this.batchQueue.entries()) {
      if (batch.status === 'pending') {
        try {
          batch.status = 'processing';
          
          // Simulate processing time
          await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
          
          // Process each event in the batch
          for (const event of batch.events) {
            this.events.push(event);
            this.updateSession(event);
            this.updateRealTimeMetrics(event);
          }
          
          batch.status = 'completed';
          batch.processedAt = new Date();
          
          results.push({ id: batchId, success: true, data: { eventCount: batch.events.length } });
          this.batchQueue.delete(batchId);

          if (this.config.enableDebug) {
            console.log('🎭 Mock Analytics - Batch processed:', {
              batchId,
              eventCount: batch.events.length,
            });
          }
        } catch (error) {
          batch.status = 'failed';
          batch.error = error instanceof Error ? error.message : String(error);
          batch.retryCount++;
          
          results.push({ 
            id: batchId, 
            success: false, 
            error: batch.error 
          });

          // Remove failed batches after max retries
          if (batch.retryCount >= 3) {
            this.batchQueue.delete(batchId);
          } else {
            batch.status = 'pending'; // Retry later
          }
        }
      }
    }

    return results;
  }

  clearBatch(): void {
    this.batchQueue.clear();
    
    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - Batch queue cleared');
    }
  }

  getBatchSize(): number {
    return this.batchQueue.size;
  }

  // CloneGPT-specific tracking methods

  async trackCloneGPTEvent(event: CloneGPTAnalyticsEvent): Promise<void> {
    await this.trackEvent({
      event: event.event,
      userId: event.userId,
      properties: event.properties,
      timestamp: event.timestamp,
    });
  }

  async trackCustomMetric(metric: CustomMetric): Promise<void> {
    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - Custom Metric:', {
        name: metric.name,
        value: metric.value,
        unit: metric.unit,
        tags: metric.tags,
      });
    }
  }

  // Analytics data retrieval methods

  async getAnalyticsMetrics(
    startDate: Date,
    endDate: Date,
    filters?: Record<string, any>
  ): Promise<AnalyticsMetrics> {
    const filteredEvents = this.events.filter(event => 
      event.timestamp && 
      event.timestamp >= startDate && 
      event.timestamp <= endDate
    );

    const uniqueUsers = new Set(filteredEvents.map(e => e.userId).filter(Boolean)).size;
    const pageViews = filteredEvents.filter(e => e.event === 'page_viewed').length;
    const conversions = filteredEvents.filter(e => e.properties?.conversion).length;

    // Generate mock top pages
    const pageViewEvents = filteredEvents.filter(e => e.event === 'page_viewed');
    const pageStats = new Map<string, { views: number; uniqueViews: Set<string> }>();
    
    pageViewEvents.forEach(event => {
      const page = event.properties?.page || '/';
      if (!pageStats.has(page)) {
        pageStats.set(page, { views: 0, uniqueViews: new Set() });
      }
      const stats = pageStats.get(page)!;
      stats.views++;
      if (event.userId) stats.uniqueViews.add(event.userId);
    });

    const topPages = Array.from(pageStats.entries())
      .map(([page, stats]) => ({
        page,
        views: stats.views,
        uniqueViews: stats.uniqueViews.size,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    // Generate mock top events
    const eventStats = new Map<string, { count: number; uniqueUsers: Set<string> }>();
    
    filteredEvents.forEach(event => {
      if (!eventStats.has(event.event)) {
        eventStats.set(event.event, { count: 0, uniqueUsers: new Set() });
      }
      const stats = eventStats.get(event.event)!;
      stats.count++;
      if (event.userId) stats.uniqueUsers.add(event.userId);
    });

    const topEvents = Array.from(eventStats.entries())
      .map(([event, stats]) => ({
        event,
        count: stats.count,
        uniqueUsers: stats.uniqueUsers.size,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalEvents: filteredEvents.length,
      uniqueUsers,
      pageViews,
      conversions,
      errorRate: Math.random() * 0.05, // 0-5% error rate
      averageSessionDuration: 180 + Math.random() * 300, // 3-8 minutes
      bounceRate: 0.3 + Math.random() * 0.4, // 30-70% bounce rate
      topPages,
      topEvents,
      userFlow: this.generateMockUserFlow(),
    };
  }

  async getDashboardData(
    startDate: Date,
    endDate: Date
  ): Promise<AnalyticsDashboardData> {
    const metrics = await this.getAnalyticsMetrics(startDate, endDate);
    
    return {
      overview: {
        totalUsers: metrics.uniqueUsers,
        totalSessions: Math.floor(metrics.uniqueUsers * 1.3), // Users can have multiple sessions
        totalPageViews: metrics.pageViews,
        totalEvents: metrics.totalEvents,
        averageSessionDuration: metrics.averageSessionDuration,
        bounceRate: metrics.bounceRate,
      },
      realTime: {
        activeUsers: this.realTimeMetrics.activeUsers,
        currentPageViews: this.realTimeMetrics.topPages.reduce((sum, page) => sum + page.views, 0),
        topPages: this.realTimeMetrics.topPages.map(p => p.page),
      },
      trends: this.generateMockTrends(startDate, endDate),
      demographics: this.generateMockDemographics(),
      conversions: this.generateMockConversions(),
    };
  }

  async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    return { ...this.realTimeMetrics };
  }

  // Privacy and compliance methods

  setPrivacySettings(settings: Partial<PrivacySettings>): void {
    this.privacySettings = { ...this.privacySettings, ...settings };
    
    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - Privacy settings updated:', settings);
    }
  }

  getPrivacySettings(): PrivacySettings {
    return { ...this.privacySettings };
  }

  async deleteUserData(userId: string): Promise<void> {
    // Remove user events
    this.events = this.events.filter(event => event.userId !== userId);
    
    // Remove user identification
    this.users.delete(userId);
    
    // Remove user sessions
    for (const [sessionId, session] of this.sessions.entries()) {
      session.events = session.events.filter(event => event.userId !== userId);
      if (session.events.length === 0) {
        this.sessions.delete(sessionId);
      }
    }

    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - User data deleted:', { userId });
    }

    this.emit('user-data-deleted', { userId });
  }

  // Mock-specific methods

  getStoredEvents(): AnalyticsEvent[] {
    return [...this.events];
  }

  getStoredUsers(): UserIdentification[] {
    return Array.from(this.users.values());
  }

  getStoredSessions(): Array<{ sessionId: string; startTime: Date; events: AnalyticsEvent[] }> {
    return Array.from(this.sessions.entries()).map(([sessionId, session]) => ({
      sessionId,
      startTime: session.startTime,
      events: [...session.events],
    }));
  }

  clearAllData(): void {
    this.events = [];
    this.users.clear();
    this.sessions.clear();
    this.batchQueue.clear();
    
    if (this.config.enableDebug) {
      console.log('🎭 Mock Analytics - All data cleared');
    }
  }

  // Private helper methods

  private generateSessionId(userId?: string): string {
    if (userId) {
      // Try to find existing session for user
      for (const [sessionId, session] of this.sessions.entries()) {
        const hasUserEvent = session.events.some(event => event.userId === userId);
        if (hasUserEvent && Date.now() - session.startTime.getTime() < 30 * 60 * 1000) { // 30 minutes
          return sessionId;
        }
      }
    }
    
    return `mock_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateMockContext(): Record<string, any> {
    return {
      page: this.mockData.pages[Math.floor(Math.random() * this.mockData.pages.length)],
      referrer: Math.random() > 0.5 ? 'https://google.com' : 'https://github.com',
      userAgent: 'Mozilla/5.0 (Mock Browser) CloneGPT/1.0',
      ip: '192.168.1.' + Math.floor(Math.random() * 255),
      location: {
        country: this.mockData.countries[Math.floor(Math.random() * this.mockData.countries.length)],
        region: 'Mock Region',
        city: 'Mock City',
      },
    };
  }

  private generatePageTitle(page: string): string {
    const titles: Record<string, string> = {
      '/': 'CloneGPT - AI-Powered App Cloning',
      '/dashboard': 'Dashboard - CloneGPT',
      '/analyze': 'Analyze App - CloneGPT',
      '/generate': 'Generate Code - CloneGPT',
      '/deploy': 'Deploy App - CloneGPT',
      '/pricing': 'Pricing - CloneGPT',
      '/profile': 'Profile - CloneGPT',
    };
    
    return titles[page] || `${page} - CloneGPT`;
  }

  private updateSession(event: AnalyticsEvent): void {
    if (!event.sessionId) return;
    
    if (!this.sessions.has(event.sessionId)) {
      this.sessions.set(event.sessionId, {
        startTime: event.timestamp || new Date(),
        events: [],
      });
    }
    
    const session = this.sessions.get(event.sessionId)!;
    session.events.push(event);
  }

  private updateRealTimeMetrics(event: AnalyticsEvent): void {
    // Update active users (simulate decay)
    this.realTimeMetrics.activeUsers = Math.max(0, this.realTimeMetrics.activeUsers + (Math.random() > 0.7 ? 1 : -1));
    
    // Update events per second (moving average)
    this.realTimeMetrics.eventsPerSecond = Math.max(0, this.realTimeMetrics.eventsPerSecond * 0.9 + 0.1);
    
    // Update top events
    const existingEvent = this.realTimeMetrics.topEvents.find(e => e.event === event.event);
    if (existingEvent) {
      existingEvent.count++;
    } else {
      this.realTimeMetrics.topEvents.push({ event: event.event, count: 1 });
    }
    
    // Keep only top 10 events
    this.realTimeMetrics.topEvents.sort((a, b) => b.count - a.count);
    this.realTimeMetrics.topEvents = this.realTimeMetrics.topEvents.slice(0, 10);
    
    // Update top pages for page views
    if (event.event === 'page_viewed' && event.properties?.page) {
      const page = event.properties.page;
      const existingPage = this.realTimeMetrics.topPages.find(p => p.page === page);
      if (existingPage) {
        existingPage.views++;
      } else {
        this.realTimeMetrics.topPages.push({ page, views: 1 });
      }
      
      // Keep only top 10 pages
      this.realTimeMetrics.topPages.sort((a, b) => b.views - a.views);
      this.realTimeMetrics.topPages = this.realTimeMetrics.topPages.slice(0, 10);
    }
  }

  private startRealTimeSimulation(): void {
    // Simulate real-time metrics updates
    setInterval(() => {
      // Simulate natural decay of metrics
      this.realTimeMetrics.activeUsers = Math.max(0, this.realTimeMetrics.activeUsers + (Math.random() - 0.6));
      this.realTimeMetrics.eventsPerSecond = Math.max(0, this.realTimeMetrics.eventsPerSecond * 0.95);
      this.realTimeMetrics.errorRate = Math.random() * 0.05;
      this.realTimeMetrics.averageResponseTime = 100 + Math.random() * 200;
    }, 5000);
  }

  private generateMockHistoricalData(): void {
    // Generate some historical events for more realistic analytics
    const now = new Date();
    const daysBack = 30;
    
    for (let i = 0; i < daysBack; i++) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const eventsPerDay = Math.floor(Math.random() * 100) + 50;
      
      for (let j = 0; j < eventsPerDay; j++) {
        const eventType = this.mockData.eventTypes[Math.floor(Math.random() * this.mockData.eventTypes.length)];
        const userId = `mock_user_${Math.floor(Math.random() * 20) + 1}`;
        
        const event: AnalyticsEvent = {
          event: eventType,
          userId,
          sessionId: this.generateSessionId(userId),
          properties: this.generateMockEventProperties(eventType),
          timestamp: new Date(date.getTime() + Math.random() * 24 * 60 * 60 * 1000),
          context: this.generateMockContext(),
        };
        
        this.events.push(event);
      }
    }
  }

  private generateMockEventProperties(eventType: CloneGPTEventType): Record<string, any> {
    const baseProps = {
      mockData: true,
      generatedAt: new Date().toISOString(),
    };

    switch (eventType) {
      case 'app_analyzed':
        return {
          ...baseProps,
          analysisId: `analysis_${Math.random().toString(36).substr(2, 9)}`,
          appUrl: 'https://example-app.com',
          analysisScore: Math.floor(Math.random() * 100),
          techStack: ['React', 'Node.js', 'PostgreSQL'],
          analysisTime: Math.floor(Math.random() * 30) + 10,
        };
      
      case 'code_generated':
        return {
          ...baseProps,
          codeId: `code_${Math.random().toString(36).substr(2, 9)}`,
          framework: ['Next.js', 'React', 'Vue.js'][Math.floor(Math.random() * 3)],
          linesOfCode: Math.floor(Math.random() * 5000) + 1000,
          generationTime: Math.floor(Math.random() * 60) + 30,
        };
      
      case 'deployment_completed':
        return {
          ...baseProps,
          deploymentId: `deploy_${Math.random().toString(36).substr(2, 9)}`,
          platform: ['Vercel', 'Netlify', 'AWS'][Math.floor(Math.random() * 3)],
          deploymentTime: Math.floor(Math.random() * 300) + 60,
          deploymentUrl: `https://mock-app-${Math.random().toString(36).substr(2, 6)}.vercel.app`,
        };
      
      case 'subscription_created':
        return {
          ...baseProps,
          plan: ['starter', 'pro', 'enterprise'][Math.floor(Math.random() * 3)],
          amount: [9, 29, 99][Math.floor(Math.random() * 3)],
          currency: 'USD',
          billingCycle: 'monthly',
        };
      
      default:
        return baseProps;
    }
  }

  private generateMockUserFlow(): Array<{ from: string; to: string; count: number }> {
    return [
      { from: '/', to: '/dashboard', count: Math.floor(Math.random() * 100) + 50 },
      { from: '/dashboard', to: '/analyze', count: Math.floor(Math.random() * 80) + 30 },
      { from: '/analyze', to: '/generate', count: Math.floor(Math.random() * 60) + 20 },
      { from: '/generate', to: '/deploy', count: Math.floor(Math.random() * 40) + 15 },
      { from: '/dashboard', to: '/pricing', count: Math.floor(Math.random() * 30) + 10 },
    ];
  }

  private generateMockTrends(startDate: Date, endDate: Date): any {
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000));
    const trends = {
      users: [] as Array<{ date: string; count: number }>,
      sessions: [] as Array<{ date: string; count: number }>,
      pageViews: [] as Array<{ date: string; count: number }>,
      events: [] as Array<{ date: string; count: number }>,
    };

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      
      trends.users.push({ date: dateStr, count: Math.floor(Math.random() * 50) + 20 });
      trends.sessions.push({ date: dateStr, count: Math.floor(Math.random() * 80) + 30 });
      trends.pageViews.push({ date: dateStr, count: Math.floor(Math.random() * 200) + 100 });
      trends.events.push({ date: dateStr, count: Math.floor(Math.random() * 500) + 200 });
    }

    return trends;
  }

  private generateMockDemographics(): any {
    return {
      countries: this.mockData.countries.map(country => ({
        country,
        users: Math.floor(Math.random() * 100) + 10,
      })),
      devices: this.mockData.devices.map(device => ({
        device,
        users: Math.floor(Math.random() * 200) + 50,
      })),
      browsers: this.mockData.browsers.map(browser => ({
        browser,
        users: Math.floor(Math.random() * 150) + 30,
      })),
    };
  }

  private generateMockConversions(): any {
    return {
      funnels: [
        {
          name: 'User Registration Funnel',
          steps: [
            { name: 'Landing Page', users: 1000, conversionRate: 1.0 },
            { name: 'Sign Up Started', users: 300, conversionRate: 0.3 },
            { name: 'Sign Up Completed', users: 240, conversionRate: 0.8 },
            { name: 'First Analysis', users: 180, conversionRate: 0.75 },
          ],
        },
        {
          name: 'Subscription Funnel',
          steps: [
            { name: 'Pricing Page', users: 500, conversionRate: 1.0 },
            { name: 'Plan Selected', users: 150, conversionRate: 0.3 },
            { name: 'Payment Started', users: 120, conversionRate: 0.8 },
            { name: 'Payment Completed', users: 100, conversionRate: 0.83 },
          ],
        },
      ],
      goals: [
        { name: 'User Registration', completions: 240, value: 0, conversionRate: 0.24 },
        { name: 'First Analysis', completions: 180, value: 0, conversionRate: 0.18 },
        { name: 'Subscription', completions: 100, value: 2900, conversionRate: 0.1 },
        { name: 'First Deployment', completions: 80, value: 0, conversionRate: 0.08 },
      ],
    };
  }
}

// Export singleton instance for easy use
export const analyticsMock = new AnalyticsMock({
  provider: 'mock',
  enableDebug: process.env.NODE_ENV === 'development',
  enableAutoTracking: true,
  batchSize: 10,
  flushInterval: 5000,
});

export default AnalyticsMock;