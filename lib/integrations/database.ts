// Mock database for demo mode
const memoryDB = {
  analyses: new Map(),
  users: new Map(),
  subscriptions: new Map()
}

export const db = {
  async saveAnalysis(analysis: any) {
    const id = `analysis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const analysisWithId = { ...analysis, id, createdAt: new Date() }
    memoryDB.analyses.set(id, analysisWithId)
    return id
  },

  async getAnalysis(id: string) {
    return memoryDB.analyses.get(id)
  },

  async getUserAnalyses(userId: string) {
    return Array.from(memoryDB.analyses.values())
      .filter((a: any) => a.userId === userId)
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  },

  async saveUser(user: any) {
    memoryDB.users.set(user.id, { ...user, createdAt: new Date() })
  },

  async getUser(id: string) {
    return memoryDB.users.get(id)
  },

  async getUserByEmail(email: string) {
    return Array.from(memoryDB.users.values()).find((u: any) => u.email === email)
  },

  async saveSubscription(subscription: any) {
    memoryDB.subscriptions.set(subscription.userId, subscription)
  },

  async getUserSubscription(userId: string) {
    return memoryDB.subscriptions.get(userId) || { plan: 'explorer', status: 'active' }
  },

  async trackEvent(event: any) {
    console.log('Event tracked (demo):', event)
  },

  async getMetrics() {
    return {
      totalUsers: memoryDB.users.size,
      totalAnalyses: memoryDB.analyses.size,
      monthlyRevenue: 45000
    }
  }
}