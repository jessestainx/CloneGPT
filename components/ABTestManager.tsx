'use client'

import { useState, useEffect } from 'react'
import { Play, Pause, BarChart3, TrendingUp } from 'lucide-react'

interface ABTest {
  id: string
  name: string
  status: 'draft' | 'running' | 'completed'
  variants: Array<{
    id: string
    name: string
    traffic: number
    conversions: number
    revenue: number
  }>
  trafficSplit: number[]
}

interface ABResult {
  testId: string
  winningVariant: string
  confidence: number
  improvement: number
  significance: boolean
}

export default function ABTestManager() {
  const [tests, setTests] = useState<ABTest[]>([])
  const [results, setResults] = useState<Record<string, ABResult>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchTests()
  }, [])

  const fetchTests = async () => {
    try {
      const response = await fetch('/api/ab-test?action=get_tests')
      const data = await response.json()
      setTests(data.tests || [])

      // Fetch results for completed tests
      const resultsPromises = data.tests
        .filter((test: ABTest) => test.status === 'completed')
        .map(async (test: ABTest) => {
          const resultResponse = await fetch(`/api/ab-test?action=get_results&testId=${test.id}`)
          const resultData = await resultResponse.json()
          return { testId: test.id, result: resultData.results }
        })

      const resultsArray = await Promise.all(resultsPromises)
      const resultsMap = resultsArray.reduce((acc, { testId, result }) => {
        if (result) acc[testId] = result
        return acc
      }, {} as Record<string, ABResult>)

      setResults(resultsMap)
    } catch (error) {
      console.error('Failed to fetch tests:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleStartTest = async (testId: string) => {
    try {
      const response = await fetch('/api/ab-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start_test', testId })
      })

      if (response.ok) {
        fetchTests()
      }
    } catch (error) {
      console.error('Failed to start test:', error)
    }
  }

  const handleStopTest = async (testId: string) => {
    try {
      const response = await fetch('/api/ab-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'stop_test', testId })
      })

      if (response.ok) {
        fetchTests()
      }
    } catch (error) {
      console.error('Failed to stop test:', error)
    }
  }

  const getConversionRate = (variant: any) => {
    return variant.traffic > 0 ? ((variant.conversions / variant.traffic) * 100).toFixed(2) : '0.00'
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'text-green-600 bg-green-100'
      case 'completed': return 'text-blue-600 bg-blue-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-gray-200 rounded-lg h-48 mb-4"></div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">A/B Tests</h2>
        <div className="text-sm text-gray-600">
          {tests.filter(t => t.status === 'running').length} running, {tests.filter(t => t.status === 'completed').length} completed
        </div>
      </div>

      {tests.length === 0 ? (
        <div className="text-center py-12">
          <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No A/B tests found</p>
        </div>
      ) : (
        <div className="space-y-6">
          {tests.map((test) => (
            <div key={test.id} className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">{test.name}</h3>
                  <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(test.status)}`}>
                    {test.status.toUpperCase()}
                  </span>
                </div>
                <div className="flex space-x-2">
                  {test.status === 'draft' && (
                    <button
                      onClick={() => handleStartTest(test.id)}
                      className="inline-flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                    >
                      <Play className="h-4 w-4" />
                      <span>Start</span>
                    </button>
                  )}
                  {test.status === 'running' && (
                    <button
                      onClick={() => handleStopTest(test.id)}
                      className="inline-flex items-center space-x-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
                    >
                      <Pause className="h-4 w-4" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Variants */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                {test.variants.map((variant, index) => (
                  <div key={variant.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="font-medium text-gray-900">{variant.name}</h4>
                      <span className="text-sm text-gray-600">{test.trafficSplit[index]}%</span>
                    </div>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Traffic:</span>
                        <span>{variant.traffic.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Conversions:</span>
                        <span>{variant.conversions.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Rate:</span>
                        <span className="font-medium">{getConversionRate(variant)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Revenue:</span>
                        <span>${variant.revenue.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Results */}
              {test.status === 'completed' && results[test.id] && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <h4 className="font-medium text-gray-900">Test Results</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Winning Variant:</span>
                      <div className="font-medium">{results[test.id].winningVariant}</div>
                    </div>
                    <div>
                      <span className="text-gray-600">Improvement:</span>
                      <div className="font-medium text-green-600">+{results[test.id].improvement.toFixed(1)}%</div>
                    </div>
                    <div>
                      <span className="text-gray-600">Confidence:</span>
                      <div className="font-medium">{results[test.id].confidence.toFixed(1)}%</div>
                    </div>
                  </div>
                  {results[test.id].significance && (
                    <div className="mt-2 text-sm text-green-600 font-medium">
                      ✓ Statistically significant result
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}