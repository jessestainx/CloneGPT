'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts'
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Clock, 
  AlertTriangle,
  RefreshCw,
  Download
} from 'lucide-react'

interface MetricData {
  timestamp: string
  value: number
  label?: string
}

interface IntegrationMetrics {
  integration: string
  timeRange: string
  webhooks?: {
    total: number
    successful: number
    failed: number
    successRate: number
    eventsPerHour: number
    eventTypes: Record<string, number>
  }
  api?: {
    total: number
    successful: number
    failed: number
    successRate: number
    averageResponseTime: number
    callsPerHour: number
  }
  errors?: {
    total: number
    errorsPerHour: number
    errorTypes: Record<string, number>
  }
  performance?: {
    averageResponseTime: number
    minResponseTime: number
    maxResponseTime: number
    p95ResponseTime: number
    totalRequests: number
  }
}

interface IntegrationMetricsChartProps {
  integration: string
  metrics: IntegrationMetrics
  onRefresh?: () => void
  onTimeRangeChange?: (timeRange: string) => void
  isLoading?: boolean
}

export function IntegrationMetricsChart({
  integration,
  metrics,
  onRefresh,
  onTimeRangeChange,
  isLoading = false
}: IntegrationMetricsChartProps) {
  const [selectedChart, setSelectedChart] = useState<'overview' | 'webhooks' | 'api' | 'errors' | 'performance'>('overview')
  const [timeRange, setTimeRange] = useState(metrics.timeRange || 'hour')

  const handleTimeRangeChange = (newTimeRange: string) => {
    setTimeRange(newTimeRange)
    onTimeRangeChange?.(newTimeRange)
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  const formatPercentage = (num: number) => {
    return `${num.toFixed(1)}%`
  }

  // Colors for charts
  const colors = {
    primary: '#3b82f6',
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
    info: '#6366f1'
  }

  // Prepare data for different chart types
  const prepareWebhookData = () => {
    if (!metrics.webhooks) return []
    
    return Object.entries(metrics.webhooks.eventTypes).map(([event, count]) => ({
      name: event,
      value: count,
      percentage: ((count / metrics.webhooks!.total) * 100).toFixed(1)
    }))
  }

  const prepareErrorData = () => {
    if (!metrics.errors) return []
    
    return Object.entries(metrics.errors.errorTypes).map(([error, count]) => ({
      name: error,
      value: count,
      percentage: ((count / metrics.errors!.total) * 100).toFixed(1)
    }))
  }

  const preparePerformanceData = () => {
    if (!metrics.performance) return []
    
    return [
      { name: 'Min', value: metrics.performance.minResponseTime, color: colors.success },
      { name: 'Avg', value: metrics.performance.averageResponseTime, color: colors.primary },
      { name: 'P95', value: metrics.performance.p95ResponseTime, color: colors.warning },
      { name: 'Max', value: metrics.performance.maxResponseTime, color: colors.error }
    ]
  }

  const renderOverviewChart = () => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {/* Webhooks */}
      {metrics.webhooks && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Webhooks</p>
                <p className="text-2xl font-bold">{formatNumber(metrics.webhooks.total)}</p>
                <p className="text-xs text-green-600">
                  {formatPercentage(metrics.webhooks.successRate)} success
                </p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* API Calls */}
      {metrics.api && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">API Calls</p>
                <p className="text-2xl font-bold">{formatNumber(metrics.api.total)}</p>
                <p className="text-xs text-green-600">
                  {formatPercentage(metrics.api.successRate)} success
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Errors */}
      {metrics.errors && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Errors</p>
                <p className="text-2xl font-bold">{formatNumber(metrics.errors.total)}</p>
                <p className="text-xs text-red-600">
                  {metrics.errors.errorsPerHour.toFixed(1)}/hour
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Performance */}
      {metrics.performance && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Response</p>
                <p className="text-2xl font-bold">{metrics.performance.averageResponseTime}ms</p>
                <p className="text-xs text-blue-600">
                  P95: {metrics.performance.p95ResponseTime}ms
                </p>
              </div>
              <Clock className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )

  const renderWebhooksChart = () => {
    const data = prepareWebhookData()
    
    if (data.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          No webhook data available
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Success Rate</h4>
              <div className="text-3xl font-bold text-green-600">
                {formatPercentage(metrics.webhooks!.successRate)}
              </div>
              <p className="text-sm text-gray-600">
                {metrics.webhooks!.successful} / {metrics.webhooks!.total} successful
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Events per Hour</h4>
              <div className="text-3xl font-bold text-blue-600">
                {metrics.webhooks!.eventsPerHour.toFixed(1)}
              </div>
              <p className="text-sm text-gray-600">
                {metrics.webhooks!.total} total events
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Event Types Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name} (${percentage}%)`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={Object.values(colors)[index % Object.values(colors).length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderAPIChart = () => {
    if (!metrics.api) {
      return (
        <div className="text-center py-8 text-gray-500">
          No API data available
        </div>
      )
    }

    const data = [
      { name: 'Successful', value: metrics.api.successful, color: colors.success },
      { name: 'Failed', value: metrics.api.failed, color: colors.error }
    ]

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Total Calls</h4>
              <div className="text-3xl font-bold text-blue-600">
                {formatNumber(metrics.api.total)}
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Success Rate</h4>
              <div className="text-3xl font-bold text-green-600">
                {formatPercentage(metrics.api.successRate)}
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Avg Response</h4>
              <div className="text-3xl font-bold text-purple-600">
                {metrics.api.averageResponseTime}ms
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">API Calls Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill={colors.primary} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderErrorsChart = () => {
    const data = prepareErrorData()
    
    if (data.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          No error data available
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Total Errors</h4>
              <div className="text-3xl font-bold text-red-600">
                {formatNumber(metrics.errors!.total)}
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h4 className="font-medium mb-2">Errors per Hour</h4>
              <div className="text-3xl font-bold text-orange-600">
                {metrics.errors!.errorsPerHour.toFixed(1)}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Error Types</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} layout="horizontal">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={100} />
                <Tooltip />
                <Bar dataKey="value" fill={colors.error} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderPerformanceChart = () => {
    const data = preparePerformanceData()
    
    if (data.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          No performance data available
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="p-4">
            <h4 className="font-medium mb-2">Total Requests</h4>
            <div className="text-3xl font-bold text-blue-600">
              {formatNumber(metrics.performance!.totalRequests)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Response Time Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => [`${value}ms`, 'Response Time']} />
                <Bar dataKey="value" fill={colors.primary} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderSelectedChart = () => {
    switch (selectedChart) {
      case 'overview':
        return renderOverviewChart()
      case 'webhooks':
        return renderWebhooksChart()
      case 'api':
        return renderAPIChart()
      case 'errors':
        return renderErrorsChart()
      case 'performance':
        return renderPerformanceChart()
      default:
        return renderOverviewChart()
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>{formatIntegrationName(integration)} Metrics</span>
          </CardTitle>
          
          <div className="flex items-center space-x-2">
            <Select value={timeRange} onValueChange={handleTimeRangeChange}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hour">Last Hour</SelectItem>
                <SelectItem value="day">Last Day</SelectItem>
                <SelectItem value="week">Last Week</SelectItem>
                <SelectItem value="month">Last Month</SelectItem>
              </SelectContent>
            </Select>
            
            {onRefresh && (
              <Button variant="outline" size="sm" onClick={onRefresh} disabled={isLoading}>
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            )}
          </div>
        </div>
        
        {/* Chart Type Selector */}
        <div className="flex space-x-2">
          <Button
            variant={selectedChart === 'overview' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedChart('overview')}
          >
            Overview
          </Button>
          {metrics.webhooks && (
            <Button
              variant={selectedChart === 'webhooks' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedChart('webhooks')}
            >
              Webhooks
            </Button>
          )}
          {metrics.api && (
            <Button
              variant={selectedChart === 'api' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedChart('api')}
            >
              API
            </Button>
          )}
          {metrics.errors && (
            <Button
              variant={selectedChart === 'errors' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedChart('errors')}
            >
              Errors
            </Button>
          )}
          {metrics.performance && (
            <Button
              variant={selectedChart === 'performance' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedChart('performance')}
            >
              Performance
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
            <span className="ml-2 text-gray-500">Loading metrics...</span>
          </div>
        ) : (
          renderSelectedChart()
        )}
      </CardContent>
    </Card>
  )
}