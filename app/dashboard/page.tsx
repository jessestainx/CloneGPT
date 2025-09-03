'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { Plus, TrendingUp, Clock, Star } from 'lucide-react'
import AnalysisCard from '@/components/AnalysisCard'
import Link from 'next/link'

export default function Dashboard() {
  const { data: session } = useSession()
  const [analyses, setAnalyses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<any>({})

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      // Fetch user analyses from database
      const analysesResponse = await fetch('/api/users/analyses?userId=demo-user')
      if (analysesResponse.ok) {
        const userAnalyses = await analysesResponse.json()
        setAnalyses(userAnalyses)
      } else {
        // Fallback to mock data
        setAnalyses([
          {
            id: '1',
            url: 'https://calendly.com',
            title: 'Calendly',
            score: 8.6,
            category: 'scheduling',
            createdAt: new Date().toISOString(),
            cloneStrategy: { name: 'SimpleScheduler' }
          },
          {
            id: '2',
            url: 'https://notion.so',
            title: 'Notion',
            score: 7.4,
            category: 'productivity',
            createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            cloneStrategy: { name: 'SimpleNotes' }
          }
        ])
      }

      // Fetch metrics
      const metricsResponse = await fetch('/api/admin')
      if (metricsResponse.ok) {
        const metricsData = await metricsResponse.json()
        setMetrics(metricsData)
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
      // Use fallback data
      setAnalyses([])
    } finally {
      setLoading(false)
    }
  }

  const getWeeklyCount = () => {
    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    return analyses.filter(a => new Date(a.createdAt) > weekAgo).length
  }

  const getAverageScore = () => {
    if (analyses.length === 0) return 0
    return (analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length).toFixed(1)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600">Welcome back, {session?.user?.name || 'User'}!</p>
            {metrics.totalUsers && (
              <p className="text-sm text-gray-500">
                System: {metrics.totalUsers} users, {metrics.totalAnalyses} analyses
              </p>
            )}
          </div>
          <Link
            href="/analyze"
            className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 flex items-center space-x-2"
          >
            <Plus className="h-5 w-5" />
            <span>New Analysis</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Analyses</p>
                <p className="text-2xl font-bold text-gray-900">{analyses.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <Clock className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">This Week</p>
                <p className="text-2xl font-bold text-gray-900">{getWeeklyCount()}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Star className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Avg Score</p>
                <p className="text-2xl font-bold text-gray-900">{getAverageScore()}/10</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">Recent Analyses</h2>
          </div>
          <div className="p-6">
            {analyses.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">No analyses yet</p>
                <Link
                  href="/analyze"
                  className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700"
                >
                  Create Your First Analysis
                </Link>
              </div>
            ) : (
              <div className="grid gap-6">
                {analyses.map((analysis) => (
                  <AnalysisCard
                    key={analysis.id}
                    analysis={analysis}
                    onClick={() => window.location.href = `/analysis/${analysis.id}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}