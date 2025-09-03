'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Save, 
  TestTube, 
  Eye, 
  EyeOff, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  RefreshCw,
  Trash2
} from 'lucide-react'
import { toast } from 'react-hot-toast'

interface IntegrationConfig {
  enabled: boolean
  configured: boolean
  [key: string]: any
}

interface IntegrationConfigPanelProps {
  integration: string
  config: IntegrationConfig
  onSave: (integration: string, config: IntegrationConfig) => Promise<boolean>
  onTest: (integration: string, config: IntegrationConfig) => Promise<{ success: boolean; message: string }>
  onReset: (integration: string) => Promise<boolean>
  isLoading?: boolean
}

export function IntegrationConfigPanel({
  integration,
  config: initialConfig,
  onSave,
  onTest,
  onReset,
  isLoading = false
}: IntegrationConfigPanelProps) {
  const [config, setConfig] = useState<IntegrationConfig>(initialConfig)
  const [showSecrets, setShowSecrets] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    setConfig(initialConfig)
    setHasChanges(false)
    setTestResult(null)
  }, [initialConfig])

  const handleConfigChange = (key: string, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }))
    setHasChanges(true)
    setTestResult(null)
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const success = await onSave(integration, config)
      if (success) {
        setHasChanges(false)
        toast.success('Configuration saved successfully')
      } else {
        toast.error('Failed to save configuration')
      }
    } catch (error) {
      toast.error('Error saving configuration')
    } finally {
      setIsSaving(false)
    }
  }

  const handleTest = async () => {
    setIsTesting(true)
    try {
      const result = await onTest(integration, config)
      setTestResult(result)
      if (result.success) {
        toast.success('Test successful')
      } else {
        toast.error('Test failed')
      }
    } catch (error) {
      setTestResult({ success: false, message: 'Test failed with error' })
      toast.error('Error running test')
    } finally {
      setIsTesting(false)
    }
  }

  const handleReset = async () => {
    if (!confirm('Are you sure you want to reset this integration to default settings?')) {
      return
    }

    setIsResetting(true)
    try {
      const success = await onReset(integration)
      if (success) {
        toast.success('Configuration reset successfully')
        // The parent component should refresh the config
      } else {
        toast.error('Failed to reset configuration')
      }
    } catch (error) {
      toast.error('Error resetting configuration')
    } finally {
      setIsResetting(false)
    }
  }

  const renderConfigFields = () => {
    switch (integration) {
      case 'openai':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <div className="relative">
                <Input
                  id="apiKey"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.apiKey || ''}
                  onChange={(e) => handleConfigChange('apiKey', e.target.value)}
                  placeholder="sk-..."
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Select value={config.model || 'gpt-4-turbo-preview'} onValueChange={(value) => handleConfigChange('model', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-4-turbo-preview">GPT-4 Turbo</SelectItem>
                  <SelectItem value="gpt-4">GPT-4</SelectItem>
                  <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxTokens">Max Tokens</Label>
              <Input
                id="maxTokens"
                type="number"
                value={config.maxTokens || 2000}
                onChange={(e) => handleConfigChange('maxTokens', parseInt(e.target.value))}
                min="1"
                max="4000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="temperature">Temperature</Label>
              <Input
                id="temperature"
                type="number"
                step="0.1"
                value={config.temperature || 0.3}
                onChange={(e) => handleConfigChange('temperature', parseFloat(e.target.value))}
                min="0"
                max="2"
              />
            </div>
          </>
        )

      case 'stripe':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="secretKey">Secret Key</Label>
              <div className="relative">
                <Input
                  id="secretKey"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.secretKey || ''}
                  onChange={(e) => handleConfigChange('secretKey', e.target.value)}
                  placeholder="sk_..."
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="publishableKey">Publishable Key</Label>
              <Input
                id="publishableKey"
                value={config.publishableKey || ''}
                onChange={(e) => handleConfigChange('publishableKey', e.target.value)}
                placeholder="pk_..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="webhookSecret">Webhook Secret</Label>
              <div className="relative">
                <Input
                  id="webhookSecret"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.webhookSecret || ''}
                  onChange={(e) => handleConfigChange('webhookSecret', e.target.value)}
                  placeholder="whsec_..."
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        )

      case 'github':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="token">Personal Access Token</Label>
              <div className="relative">
                <Input
                  id="token"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.token || ''}
                  onChange={(e) => handleConfigChange('token', e.target.value)}
                  placeholder="ghp_..."
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="defaultOrg">Default Organization</Label>
              <Input
                id="defaultOrg"
                value={config.defaultOrg || ''}
                onChange={(e) => handleConfigChange('defaultOrg', e.target.value)}
                placeholder="your-org"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="webhookSecret">Webhook Secret</Label>
              <div className="relative">
                <Input
                  id="webhookSecret"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.webhookSecret || ''}
                  onChange={(e) => handleConfigChange('webhookSecret', e.target.value)}
                  placeholder="webhook-secret"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        )

      case 'vercel':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="token">API Token</Label>
              <div className="relative">
                <Input
                  id="token"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.token || ''}
                  onChange={(e) => handleConfigChange('token', e.target.value)}
                  placeholder="vercel-token"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="teamId">Team ID (Optional)</Label>
              <Input
                id="teamId"
                value={config.teamId || ''}
                onChange={(e) => handleConfigChange('teamId', e.target.value)}
                placeholder="team_..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="webhookSecret">Webhook Secret</Label>
              <div className="relative">
                <Input
                  id="webhookSecret"
                  type={showSecrets ? 'text' : 'password'}
                  value={config.webhookSecret || ''}
                  onChange={(e) => handleConfigChange('webhookSecret', e.target.value)}
                  placeholder="webhook-secret"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        )

      case 'email':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="provider">Provider</Label>
              <Select value={config.provider || 'mock'} onValueChange={(value) => handleConfigChange('provider', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resend">Resend</SelectItem>
                  <SelectItem value="sendgrid">SendGrid</SelectItem>
                  <SelectItem value="mock">Mock (Development)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {config.provider !== 'mock' && (
              <div className="space-y-2">
                <Label htmlFor="apiKey">API Key</Label>
                <div className="relative">
                  <Input
                    id="apiKey"
                    type={showSecrets ? 'text' : 'password'}
                    value={config.apiKey || ''}
                    onChange={(e) => handleConfigChange('apiKey', e.target.value)}
                    placeholder="API key"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={() => setShowSecrets(!showSecrets)}
                  >
                    {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="fromEmail">From Email</Label>
              <Input
                id="fromEmail"
                type="email"
                value={config.fromEmail || ''}
                onChange={(e) => handleConfigChange('fromEmail', e.target.value)}
                placeholder="noreply@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fromName">From Name</Label>
              <Input
                id="fromName"
                value={config.fromName || ''}
                onChange={(e) => handleConfigChange('fromName', e.target.value)}
                placeholder="CloneGPT"
              />
            </div>
          </>
        )

      case 'analytics':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="provider">Provider</Label>
              <Select value={config.provider || 'mock'} onValueChange={(value) => handleConfigChange('provider', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vercel">Vercel Analytics</SelectItem>
                  <SelectItem value="google">Google Analytics</SelectItem>
                  <SelectItem value="posthog">PostHog</SelectItem>
                  <SelectItem value="mixpanel">Mixpanel</SelectItem>
                  <SelectItem value="mock">Mock (Development)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {config.provider !== 'mock' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="apiKey">API Key / Tracking ID</Label>
                  <div className="relative">
                    <Input
                      id="apiKey"
                      type={showSecrets ? 'text' : 'password'}
                      value={config.apiKey || ''}
                      onChange={(e) => handleConfigChange('apiKey', e.target.value)}
                      placeholder="API key or tracking ID"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setShowSecrets(!showSecrets)}
                    >
                      {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="projectId">Project ID (Optional)</Label>
                  <Input
                    id="projectId"
                    value={config.projectId || ''}
                    onChange={(e) => handleConfigChange('projectId', e.target.value)}
                    placeholder="project-id"
                  />
                </div>
              </>
            )}
          </>
        )

      default:
        return (
          <div className="text-center py-8 text-gray-500">
            Configuration options for {integration} are not available.
          </div>
        )
    }
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <CardTitle>{formatIntegrationName(integration)} Configuration</CardTitle>
            <Badge className={config.configured ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'}>
              {config.configured ? 'Configured' : 'Not Configured'}
            </Badge>
          </div>
          <div className="flex items-center space-x-2">
            <Label htmlFor="enabled" className="text-sm">Enabled</Label>
            <Switch
              id="enabled"
              checked={config.enabled}
              onCheckedChange={(checked) => handleConfigChange('enabled', checked)}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Test Result */}
        {testResult && (
          <Alert className={testResult.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
            <div className="flex items-center space-x-2">
              {testResult.success ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <AlertDescription className={testResult.success ? 'text-green-800' : 'text-red-800'}>
                {testResult.message}
              </AlertDescription>
            </div>
          </Alert>
        )}

        {/* Configuration Fields */}
        <div className="space-y-4">
          {renderConfigFields()}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-6 border-t">
          <div className="flex space-x-2">
            <Button
              onClick={handleSave}
              disabled={!hasChanges || isSaving || isLoading}
            >
              {isSaving ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Changes
            </Button>

            <Button
              variant="outline"
              onClick={handleTest}
              disabled={isTesting || isLoading}
            >
              {isTesting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <TestTube className="h-4 w-4 mr-2" />
              )}
              Test Connection
            </Button>
          </div>

          <Button
            variant="destructive"
            onClick={handleReset}
            disabled={isResetting || isLoading}
          >
            {isResetting ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4 mr-2" />
            )}
            Reset to Defaults
          </Button>
        </div>

        {hasChanges && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You have unsaved changes. Don't forget to save your configuration.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}