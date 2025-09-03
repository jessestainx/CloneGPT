class Analytics {
  private isInitialized = false

  init() {
    if (typeof window !== 'undefined') {
      this.isInitialized = true
      console.log('Analytics initialized (demo mode)')
    }
  }

  track(event: string, properties?: any) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Analytics (demo):', event, properties)
    }
  }

  identify(userId: string, properties?: any) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Analytics identify (demo):', userId, properties)
    }
  }

  trackAnalysis(url: string, score: number, category: string) {
    this.track('Analysis Completed', {
      url,
      score,
      category,
      timestamp: new Date().toISOString()
    })
  }

  trackCodeGeneration(analysisId: string, techStack: string) {
    this.track('Code Generated', {
      analysisId,
      techStack,
      timestamp: new Date().toISOString()
    })
  }

  trackSubscription(plan: string, amount: number) {
    this.track('Subscription Created', {
      plan,
      amount,
      timestamp: new Date().toISOString()
    })
  }
}

export const analytics = new Analytics()

export const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_ID

export const pageview = (url: string) => {
  console.log('GA pageview (demo):', url)
}

export const event = ({ action, category, label, value }: {
  action: string
  category: string
  label?: string
  value?: number
}) => {
  console.log('GA event (demo):', { action, category, label, value })
}