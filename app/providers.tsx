'use client'

import { SessionProvider } from 'next-auth/react'
import { AppProvider } from '@/contexts/AppContext'
import { useEffect } from 'react'
import { analytics } from '@/lib/integrations/analytics'
import { wsManager } from '@/lib/websocket'

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Initialize analytics
    analytics.init()
    
    // Initialize WebSocket
    wsManager.connect()
    
    // Track page views
    analytics.track('Page View', {
      path: window.location.pathname,
      referrer: document.referrer
    })

    // Cleanup on unmount
    return () => {
      wsManager.disconnect()
    }
  }, [])

  return (
    <SessionProvider>
      <AppProvider>
        {children}
      </AppProvider>
    </SessionProvider>
  )
}