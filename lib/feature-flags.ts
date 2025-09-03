interface FeatureFlag {
  key: string
  enabled: boolean
  rollout: number
  conditions?: {
    userPlan?: string[]
    userEmail?: string[]
    environment?: string[]
  }
}

class FeatureFlagService {
  private flags: Map<string, FeatureFlag> = new Map()

  constructor() {
    this.initializeFlags()
  }

  private initializeFlags() {
    const defaultFlags: FeatureFlag[] = [
      {
        key: 'advanced_analytics',
        enabled: true,
        rollout: 1.0,
        conditions: { userPlan: ['agency', 'enterprise'] }
      },
      {
        key: 'white_label',
        enabled: true,
        rollout: 1.0,
        conditions: { userPlan: ['agency', 'enterprise'] }
      },
      {
        key: 'api_access',
        enabled: true,
        rollout: 1.0,
        conditions: { userPlan: ['agency', 'enterprise'] }
      }
    ]

    defaultFlags.forEach(flag => {
      this.flags.set(flag.key, flag)
    })
  }

  isEnabled(
    flagKey: string, 
    context?: {
      userId?: string
      userPlan?: string
      userEmail?: string
      environment?: string
    }
  ): boolean {
    const flag = this.flags.get(flagKey)
    if (!flag) return false

    if (!flag.enabled) return false

    if (flag.conditions) {
      if (flag.conditions.userPlan && context?.userPlan) {
        if (!flag.conditions.userPlan.includes(context.userPlan)) {
          return false
        }
      }
    }

    if (flag.rollout >= 1.0) return true
    if (flag.rollout <= 0.0) return false

    const userId = context?.userId || 'anonymous'
    const hash = this.hashString(userId + flagKey)
    const rolloutThreshold = (hash % 100) / 100

    return rolloutThreshold < flag.rollout
  }

  getAllFlags(context?: any): Record<string, boolean> {
    const result: Record<string, boolean> = {}
    const keys = Array.from(this.flags.keys())
    
    for (const key of keys) {
      result[key] = this.isEnabled(key, context)
    }

    return result
  }

  private hashString(str: string): number {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }
    return Math.abs(hash)
  }
}

export const featureFlags = new FeatureFlagService()

export function useFeatureFlag(
  flagKey: string,
  context?: {
    userId?: string
    userPlan?: string
    userEmail?: string
  }
) {
  return featureFlags.isEnabled(flagKey, {
    ...context,
    environment: process.env.NODE_ENV
  })
}