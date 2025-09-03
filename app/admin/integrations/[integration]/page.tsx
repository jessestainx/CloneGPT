'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { IntegrationStatusCard } from '@/components/dashboard/IntegrationStatusCard'
import { IntegrationConfigPanel } from '@/components/dashboard/IntegrationConfigPanel'
import { IntegrationTestPanel, IntegrationTestSuite } from '@/components/dashboard/IntegrationTestPanel'
import { IntegrationMetricsChart } from '@/components/dashboard/IntegrationMetricsChart'
import { 
  ArrowLeft,
  Settings, 
  Activity, 
  TestTube, 
  BarChart3, 
  RefreshCw,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  Database,
  Globe
} from 'lucide-react'
import { toast } from 'react-hot-toast'

interface IntegrationStatus {
  name: string
  status: 'healthy' | 'unhealthy' | 'degraded' | 'unknown'
  lastChecked: string
  responseTime?: number
  uptime?: number
  errorRate?: number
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

interface IntegrationConfig {
  enabled: boolean
  configured: boolean
  [key: string]: any
}

interface TestType {
  type: string
  description: string
}

interface IntegrationHealth {
  status: string
  lastChecked: string
  responseTime?: number
  uptime?: number
  errorRate?: number
  recentEvents?: any[]
  metrics?: any
}

export default function IntegrationDetailPage() {
  const { data: session } = useSession()
  const params = useParams()
  const router = useRouter()
  const integration = params.integration as string

  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null)
  const [integrationConfig, setIntegrationConfig] = useState<IntegrationConfig | null>(null)
  const [integrationHealth, setIntegrationHealth] = useState<IntegrationHealth | null>(null)
  const [availableTests, setAvailableTests] = useState<TestType[]>([])
  const [integrationMetrics, setIntegrationMetrics] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    if (integration) {
      loadIntegrationData()
    }
  }, [integration])

  const loadIntegrationData = async () => {
    try {
      setIsLoading(true)
      await Promise.all([
        loadIntegrationStatus(),
        loadIntegrationConfig(),
        loadIntegrationHealth(),
        loadAvailableTests(),
        loadIntegrationMetrics()
      ])
    } catch (error) {
      console.error('Error loading integration data:', error)
      toast.error('Failed to load integration data')
    } finally {
      setIsLoading(false)
    }
  }

  const loadIntegrationStatus = async () => {
    try {
      const response = await fetch(`/api/integrations?config=true&metrics=true`)
      if (!response.ok) throw new Error('Failed to load status')
      
      const data = await response.json()
      const status = data.integrations?.find((i: any) => i.name === integration)
      setIntegrationStatus(status || null)
    } catch (error) {
      console.error('Error loading integration status:', error)
    }
  }

  const loadIntegrationConfig = async () => {
    try {
      const response = await fetch(`/api/integrations/config?integration=${integration}&secrets=true`)
      if (!response.ok) throw new Error('Failed to load config')
      
      const data = await response.json()
      setIntegrationConfig(data.config)
    } catch (error) {
      console.error('Error loading integration config:', error)
    }
  }

  const loadIntegrationHealth = async () => {
    try {
      const response = await fetch(`/api/integrations/health?integration=${integration}&detailed=true`)
      if (!response.ok) throw new Error('Failed to load health')
      
      const data = await response.json()
      setIntegrationHealth(data)
    } catch (error) {
      console.error('Error loading integration health:', error)
    }
  }

  const loadAvailableTests = async () => {
    try {
      const response = await fetch('/api/integrations/test')
      if (!response.ok) throw new Error('Failed to load tests')
      
      const data = await response.json()
      setAvailableTests(data.availableTests[integration] || [])
    } catch (error) {
      console.error('Error loading available tests:', error)
      setAvailableTests([])
    }
  }

  const loadIntegrationMetrics = async (timeRange = 'hour') => {
    try {
      const response = await fetch(`/api/integrations/metrics?integration=${integration}&timeRange=${timeRange}`)
      if (!response.ok) throw new Error('Failed to load metrics')
      
      const data = await response.json()
      setIntegrationMetrics(data)
    } catch (error) {
      console.error('Error loading integration metrics:', error)
      setIntegrationMetrics(null)
    }
  }

  const handleSaveConfig = async (integration: string, config: IntegrationConfig) => {
    try {
      const response = await fetch('/api/integrations/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integration, config, testConnection: true })
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to save configuration')
      }
      
      await loadIntegrationData()
      return true
    } catch (error) {
      console.error('Error saving config:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to save configuration')
      return false
    }
  }

  const handleTestIntegration = async (integration: string, config: IntegrationConfig) => {
    try {
      const response = await fetch('/api/integrations/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integration, testType: 'connection' })
      })
      
      if (!response.ok) throw new Error('Test failed')
      
      const result = await response.json()
      return result
    } catch (error) {
      console.error('Error testing integration:', error)
      return { success: false, message: 'Test failed with error' }
    }
  }

  const handleResetConfig = async (integration: string) => {
    try {
      const response = await fetch(`/api/integrations/config?integration=${integration}`, {
        method: 'DELETE'
      })
      
      if (!response.ok) throw new Error('Failed to reset configuration')
      
      await loadIntegrationData()
      return true
    } catch (error) {
      console.error('Error resetting config:', error)
      toast.error('Failed to reset configuration')
      return false
    }
  }

  const handleRunTest = async (integration: string, testType: string) => {
    try {
      const response = await fetch('/api/integrations/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integration, testType })
      })
      
      const result = await response.json()
      return result
    } catch (error) {
      console.error('Error running test:', error)
      return { 
        success: false, 
        message: 'Test failed with error',
        timestamp: new Date().toISOString()
      }
    }
  }

  const handleRunAllTests = async (integration: string) => {
    const results = []
    for (const test of availableTests) {
      const result = await handleRunTest(integration, test.type)
      results.push(result)
    }
    return results
  }

  const handleRefresh = async () => {
    await loadIntegrationData()
    toast.success('Integration data refreshed')
  }

  const handleMetricsTimeRangeChange = (timeRange: string) => {
    loadIntegrationMetrics(timeRange)
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
    return `${Math.floor(diffMins / 1440)}d ago`
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
        <span className="ml-2 text-gray-500">Loading integration details...</span>
      </div>
    )
  }

  if (!integrationStatus) {
    return (
      <div className="container mx-auto py-8">
        <Alert className="border-red-200 bg-red-50">
          <XCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            Integration "{integration}" not found.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            onClick={() => router.push('/admin/integrations')}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Integrations</span>
          </Button>
          
          <div>
            <h1 className="text-3xl font-bold flex items-center space-x-3">
              {integrationStatus.status === 'healthy' ? (
                <CheckCircle className="h-8 w-8 text-green-500" />
              ) : integrationStatus.status === 'degraded' ? (
                <AlertCircle className="h-8 w-8 text-yellow-500" />
              ) : (
                <XCircle className="h-8 w-8 text-red-500" />
              )}
              <span>{formatIntegrationName(integration)}</span>
            </h1>
            <p className="text-gray-600 mt-2">
              Integration details and management
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <Badge className={
            integrationStatus.status === 'healthy' 
              ? 'bg-green-100 text-green-800 border-green-200'
              : integrationStatus.status === 'degraded'
              ? 'bg-yellow-100 text-yellow-800 border-yellow-200'
              : 'bg-red-100 text-red-800 border-red-200'
          }>
            {integrationStatus.status}
          </Badge>
          
          {!integrationStatus.config?.configured && (
            <Badge variant="outline" className="text-orange-600 border-orange-200">
              Not Configured
            </Badge>
          )}
          
          <Button onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <p className="text-2xl font-bold capitalize">{integrationStatus.status}</p>
                <p className="text-xs text-gray-500">
                  Last checked: {formatTimestamp(integrationStatus.lastChecked)}
                </p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        {integrationStatus.responseTime && (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Response Time</p>
                  <p className="text-2xl font-bold">{integrationStatus.responseTime}ms</p>
                  <p className="text-xs text-gray-500">Average response</p>
                </div>
                <Clock className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
        )}

        {integrationStatus.uptime && (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Uptime</p>
                  <p className="text-2xl font-bold">{integrationStatus.uptime.toFixed(1)}%</p>
                  <p className="text-xs text-gray-500">Last 24 hours</p>
                </div>
                <TrendingUp className="h-8 w-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Configuration</p>
                <p className="text-2xl font-bold">
                  {integrationStatus.config?.configured ? 'Ready' : 'Pending'}
                </p>
                <p className="text-xs text-gray-500">
                  {integrationStatus.config?.provider || 'No provider'}
                </p>
              </div>
              <Settings className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="config">Configuration</TabsTrigger>
          <TabsTrigger value="test">Testing</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Card */}
            <IntegrationStatusCard
              integration={integrationStatus}
              onRefresh={() => handleRefresh()}
              onConfigure={() => setActiveTab('config')}
              onViewDetails={() => setActiveTab('metrics')}
              compact={false}
              showMetrics={true}
            />

            {/* Health Details */}
            {integrationHealth && (
              <Card>
                <CardHeader>
                  <CardTitle>Health Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Status:</span>
                      <span className="font-medium ml-2 capitalize">{integrationHealth.status}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Last Check:</span>
                      <span className="font-medium ml-2">{formatTimestamp(integrationHealth.lastChecked)}</span>
                    </div>
                    {integrationHealth.responseTime && (
                      <div>
                        <span className="text-gray-600">Response Time:</span>
                        <span className="font-medium ml-2">{integrationHealth.responseTime}ms</span>
                      </div>
                    )}
                    {integrationHealth.errorRate !== undefined && (
                      <div>
                        <span className="text-gray-600">Error Rate:</span>
                        <span className="font-medium ml-2">{integrationHealth.errorRate.toFixed(1)}%</span>
                      </div>
                    )}
                  </div>

                  {integrationHealth.recentEvents && integrationHealth.recentEvents.length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2">Recent Events</h4>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {integrationHealth.recentEvents.map((event, index) => (
                          <div key={index} className="flex items-center justify-between text-xs p-2 bg-gray-50 rounded">
                            <span>{event.event}</span>
                            <Badge className={event.status === 'processed' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                              {event.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="config" className="mt-6">
          {integrationConfig && (
            <IntegrationConfigPanel
              integration={integration}
              config={integrationConfig}
              onSave={handleSaveConfig}
              onTest={handleTestIntegration}
              onReset={handleResetConfig}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        <TabsContent value="test" className="mt-6">
          <div className="space-y-6">
            <IntegrationTestPanel
              integration={integration}
              availableTests={availableTests}
              onRunTest={handleRunTest}
              isLoading={isLoading}
            />
            
            {availableTests.length > 1 && (
              <IntegrationTestSuite
                integration={integration}
                availableTests={availableTests}
                onRunTest={handleRunTest}
                onRunAllTests={handleRunAllTests}
                isLoading={isLoading}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="metrics" className="mt-6">
          {integrationMetrics && (
            <IntegrationMetricsChart
              integration={integration}
              metrics={integrationMetrics}
              onRefresh={() => loadIntegrationMetrics(integrationMetrics.timeRange)}
              onTimeRangeChange={handleMetricsTimeRangeChange}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        <TabsContent value="logs" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Integration Logs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Database className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Logs Coming Soon</h3>
                <p>Integration logs and debugging information will be available here.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}