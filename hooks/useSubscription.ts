import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import useSWR from 'swr'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useSubscription() {
  const { data: session } = useSession()
  const { data: subscription, mutate } = useSWR(
    session ? '/api/subscription' : null,
    fetcher
  )

  const canAnalyze = (currentCount: number = 0) => {
    if (!subscription) return currentCount < 3 // Free tier
    
    const limits = {
      explorer: 3,
      founder: 20,
      agency: 100,
      enterprise: -1 // unlimited
    }
    
    const limit = limits[subscription.plan as keyof typeof limits]
    return limit === -1 || currentCount < limit
  }

  const upgradeRequired = (feature: string) => {
    const requiredPlans = {
      codeGeneration: ['founder', 'agency', 'enterprise'],
      whiteLabel: ['agency', 'enterprise'],
      apiAccess: ['agency', 'enterprise'],
      customAI: ['enterprise']
    }
    
    const required = requiredPlans[feature as keyof typeof requiredPlans]
    return !required?.includes(subscription?.plan)
  }

  return {
    subscription,
    canAnalyze,
    upgradeRequired,
    refresh: mutate
  }
}