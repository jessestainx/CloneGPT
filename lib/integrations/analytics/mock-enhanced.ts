import { 
  AnalyticsEvent, 
  PageViewEvent, 
  UserIdentification, 
  ConversionEvent, 
  CustomMetric,
  AnalyticsResponse,
  AnalyticsMetrics,
  AnalyticsDashboardData,
  CloneGPTAnalyticsEvent,
  RealTimeMetrics,
  AnalyticsBatch
} from './types';
import { writeFileSync, existsSync, mkdirSync, appendFileSync } from 'fs';
import { join } from 'path';

interface MockAnalyticsEvent {
  id: string;
  timestamp: Date;
  event: string;
  properties: Record<string, any>;
  userId?: string;
  sessionId?: string;
  context?: Record<string, any>;
}

interface MockUser {
  id: string;
  traits: Record<string, any>;
  firstSeen: Date;
  lastSeen: Date;
  sessionCount: number;
  eventCount: number;
}

interface MockSession {
  id: string;
  userId?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  pageViews: number;
  events: number;
  bounced: boolean;
}

export class AnalyticsMockService {
  private events: MockAnalyticsEvent[] = [];
  private pageViews: PageViewEvent[] = [];
  private users: Map<string, MockUser> = new Map();
  private sessions: Map<string, MockSession> = new Map();
  private conversions: ConversionEvent[] = [];
  private metrics: CustomMetric[] = [];
  private batches: AnalyticsBatch[] = [];
  
  private logDirectory: string;
  private enableConsoleLogging: boolean;
  private enableFileLogging: boolean;
  private enableRealTimeProcessing: boolean;
  private batchSize: number;
  private flushInterval: number;
  private currentBatch: AnalyticsEvent[] = [];
  private flushTimer?: NodeJS.Timeout;

  private readonly MAX_EVENTS = 10000;
  private readonly MAX_USERS = 1000;
  private readonly MAX_SESSIONS = 5000;

  constructor(options: {
    logDirectory?: string;
    enableConsoleLogging?: boolean;
    enableFileLogging?: boolean;
    enableRealTimeProcessing?: boolean;
    batchSize?: number;
    flushInterval?: number;
  } = {}) {
    this.logDirectory = options.logDirectory || join(process.cwd(), 'logs', 'analytics');
    this.enableConsoleLogging = options.enableConsoleLogging !== false;
    this.enableFileLogging = options.enableFileLogging !== false;
    this.enableRealTimeProcessing = options.enableRealTimeProcessing !== false;
    this.batchSize = options.batchSize || 100;
    this.flushInterval = options.flushInterval || 30000; // 30 seconds

    this.ensureLogDirectory();
    this.startBatchProcessing();
    this.generateMockData();
  }

  private ensureLogDirectory(): void {
    if (this.enableFileLogging && !existsSync(this.logDirectory)) {
      mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  private startBatchProcessing(): void {
    if (this.enableRealTimeProcessing) {
      this.flushTimer = setInterval(() => {
        this.flushBatch();
      }, this.flushInterval);
    }
  }

  private generateMockData(): void {
    // Generate mock users
    for (let i = 0; i < 50; i++) {
      const userId = `user_${i + 1}`;
      this.users.set(userId, {
        id: userId,
        traits: {
          name: `User ${i + 1}`,
          email: `user${i + 1}@example.com`,
          plan: i % 4 === 0 ? 'premium' : i % 3 === 0 ? 'pro' : 'free',
          signupDate: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
        },
        firstSeen: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
        lastSeen: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        sessionCount: Math.floor(Math.random() * 50) + 1,
        eventCount: Math.floor(Math.random() * 500) + 10,
      });
    }

    // Generate mock events
    for (let i = 0; i < 200; i++) {
      const userId = `user_${Math.floor(Math.random() * 50) + 1}`;
      const sessionId = `session_${Math.floor(Math.random() * 100) + 1}`;
      
      this.events.push({
        id: this.generateEventId(),
        timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        event: this.getRandomEvent(),
        properties: this.getRandomProperties(),
        userId,
        sessionId,
        context: this.getRandomContext(),
      });
    }

    // Generate mock page views
    for (let i = 0; i < 300; i++) {
      const userId = `user_${Math.floor(Math.random() * 50) + 1}`;
      const sessionId = `session_${Math.floor(Math.random() * 100) + 1}`;
      
      this.pageViews.push({
        page: this.getRandomPage(),
        title: `Page Title ${i + 1}`,
        userId,
        sessionId,
        timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        properties: {
          loadTime: Math.floor(Math.random() * 3000) + 500,
          referrer: Math.random() > 0.5 ? 'https://google.com' : 'direct',
        },
        context: this.getRandomContext(),
      });
    }

    // Generate mock conversions
    for (let i = 0; i < 25; i++) {
      const userId = `user_${Math.floor(Math.random() * 50) + 1}`;
      
      this.conversions.push({
        event: 'subscription_created',
        userId,
        value: [9.99, 29.99, 99.99][Math.floor(Math.random() * 3)],
        currency: 'USD',
        timestamp: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
        properties: {
          plan: ['free', 'pro', 'premium'][Math.floor(Math.random() * 3)],
          source: ['organic', 'paid', 'referral'][Math.floor(Math.random() * 3)],
        },
      });
    }

    console.log(`📊 Analytics Mock initialized with ${this.events.length} events, ${this.users.size} users, ${this.pageViews.length} page views`);
  }

  async trackEvent(event: AnalyticsEvent): Promise<AnalyticsResponse> {
    try {
      const mockEvent: MockAnalyticsEvent = {
        id: this.generateEventId(),
        timestamp: event.timestamp || new Date(),
        event: event.event,
        properties: event.properties || {},
        userId: event.userId,
        sessionId: event.sessionId,
        context: event.context,
      };

      this.events.push(mockEvent);
      this.trimEvents();

      // Update user data
      if (event.userId) {
        this.updateUser(event.userId, mockEvent);
      }

      // Update session data
      if (event.sessionId) {
        this.updateSession(event.sessionId, event.userId, mockEvent);
      }

      // Add to batch for processing
      if (this.enableRealTimeProcessing) {
        this.currentBatch.push(event);
        if (this.currentBatch.length >= this.batchSize) {
          await this.flushBatch();
        }
      }

      // Console logging
      if (this.enableConsoleLogging) {
        this.logEventToConsole(mockEvent);
      }

      // File logging
      if (this.enableFileLogging) {
        await this.logEventToFile(mockEvent);
      }

      return {
        success: true,
        eventId: mockEvent.id,
        timestamp: mockEvent.timestamp,
        processed: true,
      };
    } catch (error) {
      return {
        success: false,
        timestamp: new Date(),
        processed: false,
      };
    }
  }

  async trackPageView(pageView: PageViewEvent): Promise<AnalyticsResponse> {
    try {
      const mockPageView: PageViewEvent = {
        ...pageView,
        timestamp: pageView.timestamp || new Date(),
      };

      this.pageViews.push(mockPageView);
      this.trimPageViews();

      // Also track as an event
      await this.trackEvent({
        event: 'page_viewed',
        userId: pageView.userId,
        sessionId: pageView.sessionId,
        properties: {
          page: pageView.page,
          title: pageView.title,
          ...pageView.properties,
        },
        context: pageView.context,
        timestamp: pageView.timestamp,
      });

      return {
        success: true,
        eventId: this.generateEventId(),
        timestamp: mockPageView.timestamp,
        processed: true,
      };
    } catch (error) {
      return {
        success: false,
        timestamp: new Date(),
        processed: false,
      };
    }
  }

  async identifyUser(identification: UserIdentification): Promise<AnalyticsResponse> {
    try {
      const existingUser = this.users.get(identification.userId);
      const user: MockUser = {
        id: identification.userId,
        traits: { ...existingUser?.traits, ...identification.traits },
        firstSeen: existingUser?.firstSeen || new Date(),
        lastSeen: new Date(),
        sessionCount: existingUser?.sessionCount || 0,
        eventCount: existingUser?.eventCount || 0,
      };

      this.users.set(identification.userId, user);

      if (this.enableConsoleLogging) {
        console.log(`📊 [MOCK ANALYTICS] User identified: ${identification.userId}`, identification.traits);
      }

      return {
        success: true,
        timestamp: identification.timestamp || new Date(),
        processed: true,
      };
    } catch (error) {
      return {
        success: false,
        timestamp: new Date(),
        processed: false,
      };
    }
  }

  async trackConversion(conversion: ConversionEvent): Promise<AnalyticsResponse> {
    try {
      const mockConversion: ConversionEvent = {
        ...conversion,
        timestamp: conversion.timestamp || new Date(),
      };

      this.conversions.push(mockConversion);
      this.trimConversions();

      // Also track as an event
      await this.trackEvent({
        event: conversion.event,
        userId: conversion.userId,
        properties: {
          value: conversion.value,
          currency: conversion.currency,
          ...conversion.properties,
        },
        timestamp: conversion.timestamp,
      });

      if (this.enableConsoleLogging) {
        console.log(`📊 [MOCK ANALYTICS] Conversion tracked: ${conversion.event}`, {
          value: conversion.value,
          currency: conversion.currency,
        });
      }

      return {
        success: true,
        eventId: this.generateEventId(),
        timestamp: mockConversion.timestamp,
        processed: true,
      };
    } catch (error) {
      return {
        success: false,
        timestamp: new Date(),
        processed: false,
      };
    }
  }

  async trackCustomMetric(metric: CustomMetric): Promise<AnalyticsResponse> {
    try {
      const mockMetric: CustomMetric = {
        ...metric,
        timestamp: metric.timestamp || new Date(),
      };

      this.metrics.push(mockMetric);
      this.trimMetrics();

      if (this.enableConsoleLogging) {
        console.log(`📊 [MOCK ANALYTICS] Custom metric tracked: ${metric.name}`, {
          value: metric.value,
          unit: metric.unit,
          tags: metric.tags,
        });
      }

      return {
        success: true,
        timestamp: mockMetric.timestamp,
        processed: true,
      };
    } catch (error) {
      return {
        success: false,
        timestamp: new Date(),
        processed: false,
      };
    }
  }

  async getMetrics(timeRange?: { start: Date; end: Date }): Promise<AnalyticsMetrics> {
    const start = timeRange?.start || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const end = timeRange?.end || new Date();

    const filteredEvents = this.events.filter(e => e.timestamp >= start && e.timestamp <= end);
    const filteredPageViews = this.pageViews.filter(pv => pv.timestamp >= start && pv.timestamp <= end);
    const filteredConversions = this.conversions.filter(c => c.timestamp >= start && c.timestamp <= end);

    const uniqueUsers = new Set(filteredEvents.map(e => e.userId).filter(Boolean)).size;
    const uniqueSessions = new Set(filteredEvents.map(e => e.sessionId).filter(Boolean)).size;

    // Calculate top pages
    const pageViewCounts = new Map<string, { views: number; uniqueViews: Set<string> }>();
    filteredPageViews.forEach(pv => {
      const existing = pageViewCounts.get(pv.page) || { views: 0, uniqueViews: new Set() };
      existing.views++;
      if (pv.userId) existing.uniqueViews.add(pv.userId);
      pageViewCounts.set(pv.page, existing);
    });

    const topPages = Array.from(pageViewCounts.entries())
      .map(([page, data]) => ({
        page,
        views: data.views,
        uniqueViews: data.uniqueViews.size,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    // Calculate top events
    const eventCounts = new Map<string, { count: number; uniqueUsers: Set<string> }>();
    filteredEvents.forEach(e => {
      const existing = eventCounts.get(e.event) || { count: 0, uniqueUsers: new Set() };
      existing.count++;
      if (e.userId) existing.uniqueUsers.add(e.userId);
      eventCounts.set(e.event, existing);
    });

    const topEvents = Array.from(eventCounts.entries())
      .map(([event, data]) => ({
        event,
        count: data.count,
        uniqueUsers: data.uniqueUsers.size,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate session metrics
    const sessionDurations = Array.from(this.sessions.values())
      .filter(s => s.duration)
      .map(s => s.duration!);
    
    const averageSessionDuration = sessionDurations.length > 0 
      ? sessionDurations.reduce((sum, duration) => sum + duration, 0) / sessionDurations.length 
      : 0;

    const bouncedSessions = Array.from(this.sessions.values()).filter(s => s.bounced).length;
    const bounceRate = uniqueSessions > 0 ? (bouncedSessions / uniqueSessions) * 100 : 0;

    return {
      totalEvents: filteredEvents.length,
      uniqueUsers,
      pageViews: filteredPageViews.length,
      conversions: filteredConversions.length,
      errorRate: Math.random() * 5, // Mock error rate
      averageSessionDuration,
      bounceRate,
      topPages,
      topEvents,
      userFlow: [], // Mock user flow - would be complex to calculate
    };
  }

  async getDashboardData(timeRange?: { start: Date; end: Date }): Promise<AnalyticsDashboardData> {
    const start = timeRange?.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = timeRange?.end || new Date();

    const metrics = await this.getMetrics({ start, end });

    // Generate trend data
    const days = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    const trends = {
      users: Array.from({ length: days }, (_, i) => ({
        date: new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        count: Math.floor(Math.random() * 50) + 10,
      })),
      sessions: Array.from({ length: days }, (_, i) => ({
        date: new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        count: Math.floor(Math.random() * 100) + 20,
      })),
      pageViews: Array.from({ length: days }, (_, i) => ({
        date: new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        count: Math.floor(Math.random() * 200) + 50,
      })),
      events: Array.from({ length: days }, (_, i) => ({
        date: new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        count: Math.floor(Math.random() * 300) + 100,
      })),
    };

    return {
      overview: {
        totalUsers: metrics.uniqueUsers,
        totalSessions: Array.from(this.sessions.values()).length,
        totalPageViews: metrics.pageViews,
        totalEvents: metrics.totalEvents,
        averageSessionDuration: metrics.averageSessionDuration,
        bounceRate: metrics.bounceRate,
      },
      realTime: {
        activeUsers: Math.floor(Math.random() * 20) + 5,
        currentPageViews: Math.floor(Math.random() * 50) + 10,
        topPages: metrics.topPages.slice(0, 5).map(p => p.page),
      },
      trends,
      demographics: {
        countries: [
          { country: 'United States', users: Math.floor(Math.random() * 100) + 50 },
          { country: 'United Kingdom', users: Math.floor(Math.random() * 50) + 20 },
          { country: 'Canada', users: Math.floor(Math.random() * 30) + 10 },
          { country: 'Germany', users: Math.floor(Math.random() * 25) + 8 },
          { country: 'France', users: Math.floor(Math.random() * 20) + 5 },
        ],
        devices: [
          { device: 'Desktop', users: Math.floor(Math.random() * 100) + 80 },
          { device: 'Mobile', users: Math.floor(Math.random() * 80) + 60 },
          { device: 'Tablet', users: Math.floor(Math.random() * 30) + 15 },
        ],
        browsers: [
          { browser: 'Chrome', users: Math.floor(Math.random() * 120) + 100 },
          { browser: 'Safari', users: Math.floor(Math.random() * 60) + 40 },
          { browser: 'Firefox', users: Math.floor(Math.random() * 40) + 20 },
          { browser: 'Edge', users: Math.floor(Math.random() * 30) + 15 },
        ],
      },
      conversions: {
        funnels: [
          {
            name: 'Signup Funnel',
            steps: [
              { name: 'Landing Page', users: 1000, conversionRate: 100 },
              { name: 'Sign Up Form', users: 300, conversionRate: 30 },
              { name: 'Email Verification', users: 250, conversionRate: 25 },
              { name: 'Onboarding Complete', users: 200, conversionRate: 20 },
            ],
          },
        ],
        goals: [
          { name: 'Subscription Created', completions: 25, value: 2500, conversionRate: 5 },
          { name: 'Project Created', completions: 150, value: 0, conversionRate: 30 },
          { name: 'Code Generated', completions: 100, value: 0, conversionRate: 20 },
        ],
      },
    };
  }

  async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    return {
      activeUsers: Math.floor(Math.random() * 50) + 10,
      eventsPerSecond: Math.floor(Math.random() * 10) + 2,
      topEvents: [
        { event: 'page_viewed', count: Math.floor(Math.random() * 100) + 50 },
        { event: 'button_clicked', count: Math.floor(Math.random() * 50) + 20 },
        { event: 'form_submitted', count: Math.floor(Math.random() * 30) + 10 },
      ],
      topPages: [
        { page: '/dashboard', views: Math.floor(Math.random() * 100) + 50 },
        { page: '/analyze', views: Math.floor(Math.random() * 80) + 30 },
        { page: '/generate', views: Math.floor(Math.random() * 60) + 20 },
      ],
      errorRate: Math.random() * 2,
      averageResponseTime: Math.floor(Math.random() * 200) + 100,
    };
  }

  async testConnection(): Promise<void> {
    console.log('📊 [MOCK ANALYTICS] Testing analytics connection');
    
    // Simulate connection test
    await new Promise(resolve => setTimeout(resolve, 500));
    
    console.log('✅ [MOCK ANALYTICS] Analytics connection test successful');
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // Mock-specific utility methods
  private async flushBatch(): Promise<void> {
    if (this.currentBatch.length === 0) return;

    const batch: AnalyticsBatch = {
      id: this.generateBatchId(),
      events: [...this.currentBatch],
      createdAt: new Date(),
      status: 'pending',
      retryCount: 0,
    };

    this.batches.push(batch);
    this.currentBatch = [];

    // Simulate batch processing
    setTimeout(() => {
      batch.status = 'completed';
      batch.processedAt = new Date();
    }, Math.random() * 1000 + 500);

    if (this.enableConsoleLogging) {
      console.log(`📊 [MOCK ANALYTICS] Batch flushed: ${batch.id} (${batch.events.length} events)`);
    }
  }

  private updateUser(userId: string, event: MockAnalyticsEvent): void {
    const user = this.users.get(userId);
    if (user) {
      user.lastSeen = event.timestamp;
      user.eventCount++;
    } else {
      this.users.set(userId, {
        id: userId,
        traits: {},
        firstSeen: event.timestamp,
        lastSeen: event.timestamp,
        sessionCount: 1,
        eventCount: 1,
      });
    }
  }

  private updateSession(sessionId: string, userId: string | undefined, event: MockAnalyticsEvent): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.endTime = event.timestamp;
      session.duration = session.endTime.getTime() - session.startTime.getTime();
      session.events++;
      if (event.event === 'page_viewed') {
        session.pageViews++;
      }
      session.bounced = session.pageViews <= 1 && session.events <= 1;
    } else {
      this.sessions.set(sessionId, {
        id: sessionId,
        userId,
        startTime: event.timestamp,
        pageViews: event.event === 'page_viewed' ? 1 : 0,
        events: 1,
        bounced: false,
      });
    }
  }

  private logEventToConsole(event: MockAnalyticsEvent): void {
    console.log(`📊 [MOCK ANALYTICS] ${event.timestamp.toISOString()}`);
    console.log(`   Event: ${event.event}`);
    console.log(`   User: ${event.userId || 'anonymous'}`);
    console.log(`   Session: ${event.sessionId || 'none'}`);
    if (Object.keys(event.properties).length > 0) {
      console.log(`   Properties: ${JSON.stringify(event.properties, null, 2)}`);
    }
    console.log('');
  }

  private async logEventToFile(event: MockAnalyticsEvent): Promise<void> {
    try {
      const logFile = join(this.logDirectory, `analytics-${this.getDateString()}.jsonl`);
      const logData = {
        ...event,
        timestamp: event.timestamp.toISOString(),
      };
      
      const logLine = JSON.stringify(logData) + '\n';
      appendFileSync(logFile, logLine);
    } catch (error) {
      console.error('Failed to log analytics event to file:', error);
    }
  }

  private getRandomEvent(): string {
    const events = [
      'page_viewed', 'button_clicked', 'form_submitted', 'app_analyzed', 
      'code_generated', 'deployment_started', 'user_login', 'project_created',
      'subscription_created', 'error_occurred', 'feature_used', 'search_performed'
    ];
    return events[Math.floor(Math.random() * events.length)];
  }

  private getRandomPage(): string {
    const pages = [
      '/dashboard', '/analyze', '/generate', '/deploy', '/projects', 
      '/settings', '/billing', '/help', '/', '/login', '/signup'
    ];
    return pages[Math.floor(Math.random() * pages.length)];
  }

  private getRandomProperties(): Record<string, any> {
    const properties = [
      { framework: 'React', language: 'TypeScript' },
      { plan: 'premium', source: 'organic' },
      { device: 'desktop', browser: 'Chrome' },
      { feature: 'code-generation', success: true },
      { error_type: 'validation', severity: 'low' },
      {},
    ];
    return properties[Math.floor(Math.random() * properties.length)];
  }

  private getRandomContext(): Record<string, any> {
    return {
      page: this.getRandomPage(),
      referrer: Math.random() > 0.5 ? 'https://google.com' : 'direct',
      userAgent: 'Mozilla/5.0 (Mock Browser)',
      ip: `192.168.1.${Math.floor(Math.random() * 255)}`,
      location: {
        country: ['US', 'UK', 'CA', 'DE', 'FR'][Math.floor(Math.random() * 5)],
        region: 'Mock Region',
        city: 'Mock City',
      },
    };
  }

  private trimEvents(): void {
    if (this.events.length > this.MAX_EVENTS) {
      this.events = this.events.slice(-this.MAX_EVENTS);
    }
  }

  private trimPageViews(): void {
    if (this.pageViews.length > this.MAX_EVENTS) {
      this.pageViews = this.pageViews.slice(-this.MAX_EVENTS);
    }
  }

  private trimConversions(): void {
    if (this.conversions.length > 1000) {
      this.conversions = this.conversions.slice(-1000);
    }
  }

  private trimMetrics(): void {
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }
  }

  private generateEventId(): string {
    return `mock_event_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  private generateBatchId(): string {
    return `mock_batch_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  // Public methods for testing and debugging
  public getEvents(): MockAnalyticsEvent[] {
    return [...this.events];
  }

  public getPageViews(): PageViewEvent[] {
    return [...this.pageViews];
  }

  public getUsers(): MockUser[] {
    return Array.from(this.users.values());
  }

  public getSessions(): MockSession[] {
    return Array.from(this.sessions.values());
  }

  public getConversions(): ConversionEvent[] {
    return [...this.conversions];
  }

  public getCustomMetrics(): CustomMetric[] {
    return [...this.metrics];
  }

  public getBatches(): AnalyticsBatch[] {
    return [...this.batches];
  }

  public clearData(): void {
    this.events = [];
    this.pageViews = [];
    this.users.clear();
    this.sessions.clear();
    this.conversions = [];
    this.metrics = [];
    this.batches = [];
    this.currentBatch = [];
  }

  public getStats(): {
    totalEvents: number;
    totalPageViews: number;
    totalUsers: number;
    totalSessions: number;
    totalConversions: number;
    totalMetrics: number;
    totalBatches: number;
  } {
    return {
      totalEvents: this.events.length,
      totalPageViews: this.pageViews.length,
      totalUsers: this.users.size,
      totalSessions: this.sessions.size,
      totalConversions: this.conversions.length,
      totalMetrics: this.metrics.length,
      totalBatches: this.batches.length,
    };
  }

  public simulateRealTimeActivity(): void {
    // Simulate some real-time events
    const events = ['page_viewed', 'button_clicked', 'form_submitted'];
    const pages = ['/dashboard', '/analyze', '/generate'];
    
    setInterval(() => {
      const userId = `user_${Math.floor(Math.random() * 50) + 1}`;
      const sessionId = `session_${Math.floor(Math.random() * 100) + 1}`;
      
      this.trackEvent({
        event: events[Math.floor(Math.random() * events.length)],
        userId,
        sessionId,
        properties: {
          page: pages[Math.floor(Math.random() * pages.length)],
          timestamp: new Date(),
        },
      });
    }, 5000); // Every 5 seconds
  }

  public destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
  }
}

export default MockEnhancedAnalytics;