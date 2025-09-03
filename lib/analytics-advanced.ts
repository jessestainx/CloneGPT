interface AnalyticsEvent {
  userId?: string
  sessionId: string
  event: string
  properties: Record<string, any>
  timestamp: number
}

interface UserMetrics {
  totalUsers: number
  activeUsers: number
  newUsers: number
  retention: number
  churnRate: number
}

interface RevenueMetrics {
  mrr: number
  arr: number
  ltv: number
  cac: number
  churnRevenue: number
}

export class AdvancedAnalytics {
  private events: AnalyticsEvent[] = []
  private users: Map<string, any> = new Map()

  trackEvent(event: string, properties: Record<string, any> = {}, userId?: string) {
    const analyticsEvent: AnalyticsEvent = {
      userId,
      sessionId: this.getSessionId(),
      event,
      properties,
      timestamp: Date.now()
    }

    this.events.push(analyticsEvent)
    this.processEvent(analyticsEvent)
  }

  trackPageView(path: string, userId?: string) {
    this.trackEvent('page_view', { path }, userId)
  }

  trackAnalysis(url: string, score: number, category: string, userId?: string) {
    this.trackEvent('analysis_completed', { url, score, category }, userId)
  }

  trackCodeGeneration(projectName: string, filesCount: number, userId?: string) {
    this.trackEvent('code_generated', { projectName, filesCount }, userId)
  }

  trackDeployment(projectName: string, platform: string, userId?: string) {
    this.trackEvent('deployment_completed', { projectName, platform }, userId)
  }

  trackSubscription(plan: string, amount: number, userId?: string) {
    this.trackEvent('subscription_created', { plan, amount }, userId)
  }

  getUserMetrics(timeframe: '7d' | '30d' | '90d' = '30d'): UserMetrics {
    const cutoff = Date.now() - this.getTimeframeDays(timeframe) * 24 * 60 * 60 * 1000
    const recentEvents = this.events.filter(e => e.timestamp > cutoff)
    
    const uniqueUsers = new Set(recentEvents.map(e => e.userId).filter(Boolean))
    const newUsers = recentEvents.filter(e => e.event === 'user_signup').length
    
    return {
      totalUsers: this.users.size,
      activeUsers: uniqueUsers.size,
      newUsers,
      retention: this.calculateRetention(timeframe),
      churnRate: this.calculateChurn(timeframe)
    }
  }

  getRevenueMetrics(): RevenueMetrics {
    const subscriptionEvents = this.events.filter(e => e.event === 'subscription_created')
    const mrr = subscriptionEvents.reduce((sum, e) => sum + (e.properties.amount || 0), 0)
    
    return {
      mrr,
      arr: mrr * 12,
      ltv: this.calculateLTV(),
      cac: this.calculateCAC(),
      churnRevenue: this.calculateChurnRevenue()
    }
  }

  getFunnelMetrics() {
    const pageViews = this.events.filter(e => e.event === 'page_view').length
    const analyses = this.events.filter(e => e.event === 'analysis_completed').length
    const codeGenerations = this.events.filter(e => e.event === 'code_generated').length
    const deployments = this.events.filter(e => e.event === 'deployment_completed').length
    const subscriptions = this.events.filter(e => e.event === 'subscription_created').length

    return {
      pageViews,
      analyses,
      codeGenerations,
      deployments,
      subscriptions,
      conversionRates: {
        viewToAnalysis: analyses / pageViews * 100,
        analysisToCode: codeGenerations / analyses * 100,
        codeToDeploy: deployments / codeGenerations * 100,
        deployToSubscription: subscriptions / deployments * 100
      }
    }
  }

  getTopCategories(limit = 10) {
    const analysisEvents = this.events.filter(e => e.event === 'analysis_completed')
    const categories = analysisEvents.reduce((acc, e) => {
      const category = e.properties.category
      acc[category] = (acc[category] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return Object.entries(categories)
      .sort(([,a], [,b]) => b - a)
      .slice(0, limit)
      .map(([category, count]) => ({ category, count }))
  }

  getAverageScore() {
    const analysisEvents = this.events.filter(e => e.event === 'analysis_completed')
    if (analysisEvents.length === 0) return 0
    
    const totalScore = analysisEvents.reduce((sum, e) => sum + (e.properties.score || 0), 0)
    return totalScore / analysisEvents.length
  }

  private processEvent(event: AnalyticsEvent) {
    if (event.userId) {
      const user = this.users.get(event.userId) || { firstSeen: event.timestamp, events: [] }
      user.events.push(event)
      user.lastSeen = event.timestamp
      this.users.set(event.userId, user)
    }
  }

  private getSessionId(): string {
    if (typeof window !== 'undefined') {
      let sessionId = sessionStorage.getItem('analytics_session')
      if (!sessionId) {
        sessionId = Math.random().toString(36).substr(2, 9)
        sessionStorage.setItem('analytics_session', sessionId)
      }
      return sessionId
    }
    return 'server_session'
  }

  private getTimeframeDays(timeframe: string): number {
    switch (timeframe) {
      case '7d': return 7
      case '30d': return 30
      case '90d': return 90
      default: return 30
    }
  }

  private calculateRetention(timeframe: string): number {
    // Simplified retention calculation
    const days = this.getTimeframeDays(timeframe)
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    const activeUsers = Array.from(this.users.values()).filter(u => u.lastSeen > cutoff)
    return activeUsers.length / this.users.size * 100
  }

  private calculateChurn(timeframe: string): number {
    return 100 - this.calculateRetention(timeframe)
  }

  private calculateLTV(): number {
    const avgRevenue = this.getRevenueMetrics().mrr / Math.max(this.users.size, 1)
    const avgLifetime = 24 // months
    return avgRevenue * avgLifetime
  }

  private calculateCAC(): number {
    const marketingSpend = 5000 // mock marketing spend
    const newUsers = this.events.filter(e => e.event === 'user_signup').length
    return newUsers > 0 ? marketingSpend / newUsers : 0
  }

  private calculateChurnRevenue(): number {
    // Mock churn revenue calculation
    return this.getRevenueMetrics().mrr * 0.05 // 5% churn
  }
}

export const advancedAnalytics = new AdvancedAnalytics()