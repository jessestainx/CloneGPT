import { useState, useCallback } from 'react'
import { analytics } from '@/lib/integrations/analytics'
import toast from 'react-hot-toast'

export function useAnalysis() {
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)

  const analyzeApp = useCallback(async (url: string) => {
    setLoading(true)
    setProgress(0)

    const progressInterval = setInterval(() => {
      setProgress(prev => Math.min(prev + Math.random() * 15, 90))
    }, 1000)

    try {
      analytics.track('Analysis Started', { url })
      
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      })

      if (!response.ok) {
        throw new Error('Analysis failed')
      }

      const data = await response.json()
      
      setProgress(100)
      analytics.trackAnalysis(url, data.score, data.category)
      toast.success(`Analysis complete! Score: ${data.score}/10`)
      
      return data
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      analytics.track('Analysis Failed', { url, error: errorMessage })
      toast.error('Analysis failed. Please try again.')
      throw error
    } finally {
      clearInterval(progressInterval)
      setLoading(false)
      setProgress(0)
    }
  }, [])

  return { analyzeApp, loading, progress }
}