'use client'

import { useState, useEffect } from 'react'
import { TrendingUp, Users, DollarSign, Target, BarChart3, PieChart } from 'lucide-react'
import MetricsCard from '@/components/MetricsCard'

interface AnalyticsData {
  users: {
    totalUsers: number
    activeUsers: number
    newUsers: number
    retention: number
    churnRate: number
  }
  revenue: {
    mrr: number
    arr: number
    ltv: number
    cac: number
    churnRevenue: number
  }
  funnel: {
    pageViews: number
    analyses: number
    codeGenerations: number
    deployments: number
    subscriptions: number
    conversionRates: {
      viewToAnalysis: number
      analysisToCode: number
      codeToDeploy: number
      deployToSubscription: number
    }
  }
  averageScore: number
  topCategories: Array<{ category: string; count: number }>
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d'>('30d')

  useEffect(() => {
    fetchAnalytics()
  }, [timeframe])

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`/api/analytics?metric=overview&timeframe=${timeframe}`)
      const analyticsData = await response.json()
      setData(analyticsData)
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-gray-200 rounded-lg h-32"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Failed to load analytics data</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Timeframe Selector */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h2>
        <div className="flex space-x-2">
          {(['7d', '30d', '90d'] as const).map((period) => (
            <button
              key={period}
              onClick={() => setTimeframe(period)}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                timeframe === period
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {period === '7d' ? '7 Days' : period === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <MetricsCard
          title="Total Users"
          value={data.users.totalUsers.toLocaleString()}
          change={`${data.users.newUsers} new`}
          icon={<Users className="h-6 w-6" />}
          color="blue"
        />
        <MetricsCard
          title="Monthly Revenue"
          value={`$${data.revenue.mrr.toLocaleString()}`}
          change="12.5%"
          icon={<DollarSign className="h-6 w-6" />}
          color="green"
        />
        <MetricsCard
          title="Active Users"
          value={data.users.activeUsers.toLocaleString()}
          change={`${data.users.retention.toFixed(1)}% retention`}
          icon={<TrendingUp className="h-6 w-6" />}
          color="purple"
        />
        <MetricsCard
          title="Avg Score"
          value={data.averageScore.toFixed(1)}
          change="out of 10"
          icon={<Target className="h-6 w-6" />}
          color="orange"
        />
      </div>

      {/* Revenue Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Metrics</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">MRR</span>
              <span className="font-semibold">${data.revenue.mrr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">ARR</span>
              <span className="font-semibold">${data.revenue.arr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">LTV</span>
              <span className="font-semibold">${data.revenue.ltv.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">CAC</span>
              <span className="font-semibold">${data.revenue.cac.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-gray-600">LTV/CAC</span>
              <span className="font-semibold text-green-600">
                {data.revenue.cac > 0 ? (data.revenue.ltv / data.revenue.cac).toFixed(1) : 'N/A'}x
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Conversion Funnel</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Page Views</span>
              <span className="font-semibold">{data.funnel.pageViews.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Analyses</span>
              <span className="font-semibold">
                {data.funnel.analyses.toLocaleString()} 
                <span className="text-sm text-green-600 ml-1">
                  ({data.funnel.conversionRates.viewToAnalysis.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Code Generated</span>
              <span className="font-semibold">
                {data.funnel.codeGenerations.toLocaleString()}
                <span className="text-sm text-green-600 ml-1">
                  ({data.funnel.conversionRates.analysisToCode.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Deployments</span>
              <span className="font-semibold">
                {data.funnel.deployments.toLocaleString()}
                <span className="text-sm text-green-600 ml-1">
                  ({data.funnel.conversionRates.codeToDeploy.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-gray-600">Subscriptions</span>
              <span className="font-semibold text-green-600">
                {data.funnel.subscriptions.toLocaleString()}
                <span className="text-sm ml-1">
                  ({data.funnel.conversionRates.deployToSubscription.toFixed(1)}%)
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Categories</h3>
          <div className="space-y-3">
            {data.topCategories.map((category, index) => (
              <div key={category.category} className="flex justify-between items-center">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
                  <span className="text-gray-900 capitalize">{category.category}</span>
                </div>
                <span className="font-semibold">{category.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Metrics */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">User Metrics</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">{data.users.totalUsers}</div>
            <div className="text-sm text-gray-600">Total Users</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">{data.users.activeUsers}</div>
            <div className="text-sm text-gray-600">Active Users</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-purple-600">{data.users.retention.toFixed(1)}%</div>
            <div className="text-sm text-gray-600">Retention Rate</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-red-600">{data.users.churnRate.toFixed(1)}%</div>
            <div className="text-sm text-gray-600">Churn Rate</div>
          </div>
        </div>
      </div>
    </div>
  )
}