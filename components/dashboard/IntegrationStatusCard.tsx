'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  RefreshCw, 
  Settings,
  Activity,
  Clock,
  TrendingUp,
  TrendingDown
} from 'lucide-react'

interface IntegrationStatus {
  name: string
  status: 'healthy' | 'unhealthy' | 'degraded' | 'unknown'
  lastChecked: string
  responseTime?: number
  uptime?: number
  errorRate?: number
  version?: string
  config?: {
    configured: boolean
    provider?: string
  }
  metrics?: {
    totalRequests: number
    successfulRequests: number
    failedRequests: number
    averageResponseTime: number
  }
}

interface IntegrationStatusCardProps {
  integration: IntegrationStatus
  onRefresh?: (integrationName: string) => void
  onConfigure?: (integrationName: string) => void
  onViewDetails?: (integrationName: string) => void
  showMetrics?: boolean
  compact?: boolean
}

export function IntegrationStatusCard({
  integration,
  onRefresh,
  onConfigure,
  onViewDetails,
  showMetrics = true,
  compact = false
}: IntegrationStatusCardProps) {
  const [isRefreshing, setIsRefreshing] = useState(false)

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case 'unhealthy':
        return <XCircle className="h-5 w-5 text-red-500" />
      case 'degraded':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'unhealthy':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'degraded':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const handleRefresh = async () => {
    if (onRefresh && !isRefreshing) {
      setIsRefreshing(true)
      try {
        await onRefresh(integration.name)
      } finally {
        setIsRefreshing(false)
      }
    }
  }

  const formatLastChecked = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
    return `${Math.floor(diffMins / 1440)}d ago`
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  if (compact) {
    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {getStatusIcon(integration.status)}
              <div>
                <h3 className="font-medium">{formatIntegrationName(integration.name)}</h3>
                <p className="text-sm text-gray-500">
                  {formatLastChecked(integration.lastChecked)}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge className={getStatusColor(integration.status)}>
                {integration.status}
              </Badge>
              {onRefresh && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {getStatusIcon(integration.status)}
            <div>
              <CardTitle className="text-lg">
                {formatIntegrationName(integration.name)}
              </CardTitle>
              {integration.config?.provider && (
                <p className="text-sm text-gray-500">
                  Provider: {integration.config.provider}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Badge className={getStatusColor(integration.status)}>
              {integration.status}
            </Badge>
            {!integration.config?.configured && (
              <Badge variant="outline" className="text-orange-600 border-orange-200">
                Not Configured
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Status Information */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center space-x-2">
            <Clock className="h-4 w-4 text-gray-400" />
            <span className="text-gray-600">Last checked:</span>
            <span className="font-medium">{formatLastChecked(integration.lastChecked)}</span>
          </div>
          
          {integration.responseTime && (
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-gray-400" />
              <span className="text-gray-600">Response time:</span>
              <span className="font-medium">{integration.responseTime}ms</span>
            </div>
          )}
          
          {integration.uptime && (
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4 text-green-400" />
              <span className="text-gray-600">Uptime:</span>
              <span className="font-medium">{integration.uptime.toFixed(1)}%</span>
            </div>
          )}
          
          {integration.errorRate !== undefined && (
            <div className="flex items-center space-x-2">
              <TrendingDown className="h-4 w-4 text-red-400" />
              <span className="text-gray-600">Error rate:</span>
              <span className="font-medium">{integration.errorRate.toFixed(1)}%</span>
            </div>
          )}
        </div>

        {/* Metrics */}
        {showMetrics && integration.metrics && (
          <div className="border-t pt-4">
            <h4 className="font-medium text-sm text-gray-700 mb-2">Recent Activity</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Total Requests:</span>
                <span className="font-medium ml-2">{integration.metrics.totalRequests}</span>
              </div>
              <div>
                <span className="text-gray-600">Success Rate:</span>
                <span className="font-medium ml-2">
                  {integration.metrics.totalRequests > 0 
                    ? ((integration.metrics.successfulRequests / integration.metrics.totalRequests) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
              <div>
                <span className="text-gray-600">Avg Response:</span>
                <span className="font-medium ml-2">{integration.metrics.averageResponseTime}ms</span>
              </div>
              <div>
                <span className="text-gray-600">Failed:</span>
                <span className="font-medium ml-2">{integration.metrics.failedRequests}</span>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="flex space-x-2">
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            )}
            
            {onConfigure && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onConfigure(integration.name)}
              >
                <Settings className="h-4 w-4 mr-2" />
                Configure
              </Button>
            )}
          </div>

          {onViewDetails && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onViewDetails(integration.name)}
            >
              View Details
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// Grid component for multiple integration status cards
interface IntegrationStatusGridProps {
  integrations: IntegrationStatus[]
  onRefresh?: (integrationName: string) => void
  onConfigure?: (integrationName: string) => void
  onViewDetails?: (integrationName: string) => void
  onRefreshAll?: () => void
  compact?: boolean
  showMetrics?: boolean
}

export function IntegrationStatusGrid({
  integrations,
  onRefresh,
  onConfigure,
  onViewDetails,
  onRefreshAll,
  compact = false,
  showMetrics = true
}: IntegrationStatusGridProps) {
  const [isRefreshingAll, setIsRefreshingAll] = useState(false)

  const handleRefreshAll = async () => {
    if (onRefreshAll && !isRefreshingAll) {
      setIsRefreshingAll(true)
      try {
        await onRefreshAll()
      } finally {
        setIsRefreshingAll(false)
      }
    }
  }

  const healthyCount = integrations.filter(i => i.status === 'healthy').length
  const totalCount = integrations.length

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h2 className="text-2xl font-bold">Integration Status</h2>
          <Badge 
            className={
              healthyCount === totalCount 
                ? 'bg-green-100 text-green-800 border-green-200'
                : healthyCount > totalCount / 2
                ? 'bg-yellow-100 text-yellow-800 border-yellow-200'
                : 'bg-red-100 text-red-800 border-red-200'
            }
          >
            {healthyCount}/{totalCount} Healthy
          </Badge>
        </div>

        {onRefreshAll && (
          <Button
            variant="outline"
            onClick={handleRefreshAll}
            disabled={isRefreshingAll}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshingAll ? 'animate-spin' : ''}`} />
            Refresh All
          </Button>
        )}
      </div>

      {/* Grid */}
      <div className={`grid gap-6 ${
        compact 
          ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' 
          : 'grid-cols-1 lg:grid-cols-2'
      }`}>
        {integrations.map((integration) => (
          <IntegrationStatusCard
            key={integration.name}
            integration={integration}
            onRefresh={onRefresh}
            onConfigure={onConfigure}
            onViewDetails={onViewDetails}
            compact={compact}
            showMetrics={showMetrics}
          />
        ))}
      </div>

      {integrations.length === 0 && (
        <div className="text-center py-12">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No integrations found</h3>
          <p className="text-gray-500">
            Configure your integrations to see their status here.
          </p>
        </div>
      )}
    </div>
  )
}