'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { IntegrationStatusGrid } from '@/components/dashboard/IntegrationStatusCard'
import { IntegrationConfigPanel } from '@/components/dashboard/IntegrationConfigPanel'
import { IntegrationTestPanel, IntegrationTestSuite } from '@/components/dashboard/IntegrationTestPanel'
import { IntegrationMetricsChart } from '@/components/dashboard/IntegrationMetricsChart'
import { 
  Settings, 
  Activity, 
  TestTube, 
  BarChart3, 
  RefreshCw,
  AlertCircle,
  CheckCircle,
  XCircle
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

export default function IntegrationsPage() {
  const { data: session, status } = useSession()
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([])
  const [selectedIntegration, setSelectedIntegration] = useState<string>('')
  const [integrationConfig, setIntegrationConfig] = useState<IntegrationConfig | null>(null)
  const [availableTests, setAvailableTests] = useState<TestType[]>([])
  const [integrationMetrics, setIntegrationMetrics] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('status')

  // Redirect if not authenticated or not admin
  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      redirect('/auth/signin')
    }
    if (session.user.role !== 'admin' && session.user.email !== 'demo@clonegpt.com') {
      redirect('/dashboard')
    }
  }, [session, status])

  // Load integrations data
  useEffect(() => {
    loadIntegrations()
  }, [])

  // Load integration-specific data when selection changes
  useEffect(() => {
    if (selectedIntegration) {
      loadIntegrationConfig(selectedIntegration)
      loadAvailableTests(selectedIntegration)
      loadIntegrationMetrics(selectedIntegration)
    }
  }, [selectedIntegration])

  const loadIntegrations = async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/integrations?config=true&metrics=true')
      if (!response.ok) throw new Error('Failed to load integrations')
      
      const data = await response.json()
      setIntegrations(data.integrations || [])
      
      // Select first integration by default
      if (data.integrations?.length > 0 && !selectedIntegration) {
        setSelectedIntegration(data.integrations[0].name)
      }
    } catch (error) {
      console.error('Error loading integrations:', error)
      toast.error('Failed to load integrations')
    } finally {
      setIsLoading(false)
    }
  }

  const loadIntegrationConfig = async (integration: string) => {
    try {
      const response = await fetch(`/api/integrations/config?integration=${integration}&secrets=true`)
      if (!response.ok) throw new Error('Failed to load config')
      
      const data = await response.json()
      setIntegrationConfig(data.config)
    } catch (error) {
      console.error('Error loading integration config:', error)
      toast.error('Failed to load integration configuration')
    }
  }

  const loadAvailableTests = async (integration: string) => {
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

  const loadIntegrationMetrics = async (integration: string, timeRange = 'hour') => {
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

  const handleRefreshIntegration = async (integrationName: string) => {
    try {
      const response = await fetch('/api/integrations/health?detailed=true')
      if (!response.ok) throw new Error('Failed to refresh')
      
      await loadIntegrations()
      toast.success('Integration status refreshed')
    } catch (error) {
      console.error('Error refreshing integration:', error)
      toast.error('Failed to refresh integration status')
    }
  }

  const handleRefreshAll = async () => {
    await loadIntegrations()
  }

  const handleConfigureIntegration = (integrationName: string) => {
    setSelectedIntegration(integrationName)
    setActiveTab('config')
  }

  const handleViewDetails = (integrationName: string) => {
    setSelectedIntegration(integrationName)
    setActiveTab('metrics')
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
      
      await loadIntegrations()
      await loadIntegrationConfig(integration)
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
      
      await loadIntegrations()
      await loadIntegrationConfig(integration)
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

  const handleMetricsTimeRangeChange = (timeRange: string) => {
    if (selectedIntegration) {
      loadIntegrationMetrics(selectedIntegration, timeRange)
    }
  }

  const handleRefreshMetrics = () => {
    if (selectedIntegration && integrationMetrics) {
      loadIntegrationMetrics(selectedIntegration, integrationMetrics.timeRange)
    }
  }

  if (status === 'loading' || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
        <span className="ml-2 text-gray-500">Loading integrations...</span>
      </div>
    )
  }

  const selectedIntegrationData = integrations.find(i => i.name === selectedIntegration)
  const healthyCount = integrations.filter(i => i.status === 'healthy').length
  const totalCount = integrations.length

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Integration Management</h1>
          <p className="text-gray-600 mt-2">
            Monitor and configure your integrations
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <Badge className={
            healthyCount === totalCount 
              ? 'bg-green-100 text-green-800 border-green-200'
              : healthyCount > totalCount / 2
              ? 'bg-yellow-100 text-yellow-800 border-yellow-200'
              : 'bg-red-100 text-red-800 border-red-200'
          }>
            {healthyCount}/{totalCount} Healthy
          </Badge>
          
          <Button onClick={handleRefreshAll} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh All
          </Button>
        </div>
      </div>

      {/* System Status Alert */}
      {healthyCount < totalCount && (
        <Alert className="border-yellow-200 bg-yellow-50">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-800">
            {totalCount - healthyCount} integration(s) need attention. Check the status below for details.
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Integration List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Activity className="h-5 w-5" />
                <span>Integrations</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {integrations.map((integration) => (
                <div
                  key={integration.name}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedIntegration === integration.name
                      ? 'border-blue-200 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedIntegration(integration.name)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {integration.status === 'healthy' ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : integration.status === 'degraded' ? (
                        <AlertCircle className="h-4 w-4 text-yellow-500" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500" />
                      )}
                      <div>
                        <p className="font-medium capitalize">{integration.name}</p>
                        <p className="text-xs text-gray-500">
                          {integration.config?.configured ? 'Configured' : 'Not configured'}
                        </p>
                      </div>
                    </div>
                    <Badge 
                      variant="outline" 
                      className={
                        integration.status === 'healthy' 
                          ? 'border-green-200 text-green-700'
                          : integration.status === 'degraded'
                          ? 'border-yellow-200 text-yellow-700'
                          : 'border-red-200 text-red-700'
                      }
                    >
                      {integration.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Integration Details */}
        <div className="lg:col-span-2">
          {selectedIntegration ? (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="status" className="flex items-center space-x-2">
                  <Activity className="h-4 w-4" />
                  <span>Status</span>
                </TabsTrigger>
                <TabsTrigger value="config" className="flex items-center space-x-2">
                  <Settings className="h-4 w-4" />
                  <span>Config</span>
                </TabsTrigger>
                <TabsTrigger value="test" className="flex items-center space-x-2">
                  <TestTube className="h-4 w-4" />
                  <span>Test</span>
                </TabsTrigger>
                <TabsTrigger value="metrics" className="flex items-center space-x-2">
                  <BarChart3 className="h-4 w-4" />
                  <span>Metrics</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="status" className="mt-6">
                {selectedIntegrationData && (
                  <IntegrationStatusGrid
                    integrations={[selectedIntegrationData]}
                    onRefresh={handleRefreshIntegration}
                    onConfigure={handleConfigureIntegration}
                    onViewDetails={handleViewDetails}
                    compact={false}
                    showMetrics={true}
                  />
                )}
              </TabsContent>

              <TabsContent value="config" className="mt-6">
                {integrationConfig && (
                  <IntegrationConfigPanel
                    integration={selectedIntegration}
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
                    integration={selectedIntegration}
                    availableTests={availableTests}
                    onRunTest={handleRunTest}
                    isLoading={isLoading}
                  />
                  
                  {availableTests.length > 1 && (
                    <IntegrationTestSuite
                      integration={selectedIntegration}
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
                    integration={selectedIntegration}
                    metrics={integrationMetrics}
                    onRefresh={handleRefreshMetrics}
                    onTimeRangeChange={handleMetricsTimeRangeChange}
                    isLoading={isLoading}
                  />
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Select an Integration
                  </h3>
                  <p className="text-gray-500">
                    Choose an integration from the list to view its details and configuration.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}