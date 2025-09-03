'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, CheckCircle, AlertCircle, XCircle, Settings } from 'lucide-react';

interface IntegrationStatus {
  name: string;
  status: 'connected' | 'disconnected' | 'error' | 'mock';
  configured: boolean;
  provider?: string;
  message?: string;
}

interface ConfigData {
  app: {
    name: string;
    version: string;
    environment: string;
    url: string;
  };
  features: Record<string, boolean>;
  integrations: Record<string, IntegrationStatus>;
}

export function ConfigStatus() {
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/config/status');
      
      if (!response.ok) {
        throw new Error('Failed to fetch configuration status');
      }
      
      const data = await response.json();
      setConfig(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'mock':
        return <Settings className="h-4 w-4 text-yellow-500" />;
      case 'disconnected':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      connected: 'default',
      mock: 'secondary',
      disconnected: 'outline',
      error: 'destructive'
    } as const;

    return (
      <Badge variant={variants[status as keyof typeof variants] || 'outline'}>
        {status}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 animate-spin" />
            Loading Configuration...
          </CardTitle>
        </CardHeader>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <XCircle className="h-5 w-5" />
            Configuration Error
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 mb-4">{error}</p>
          <Button onClick={fetchConfig} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!config) {
    return null;
  }

  const integrationEntries = Object.entries(config.integrations);
  const connectedCount = integrationEntries.filter(([_, integration]) => 
    integration.status === 'connected'
  ).length;
  const totalCount = integrationEntries.length;

  return (
    <div className="space-y-6">
      {/* Application Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Application Status
            <Button onClick={fetchConfig} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm font-medium text-gray-500">Name</p>
              <p className="text-lg font-semibold">{config.app.name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Version</p>
              <p className="text-lg font-semibold">{config.app.version}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Environment</p>
              <Badge variant={config.app.environment === 'production' ? 'default' : 'secondary'}>
                {config.app.environment}
              </Badge>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Integrations</p>
              <p className="text-lg font-semibold">
                {connectedCount}/{totalCount}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feature Flags */}
      <Card>
        <CardHeader>
          <CardTitle>Feature Flags</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(config.features).map(([feature, enabled]) => (
              <div key={feature} className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {feature.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                </span>
                <Badge variant={enabled ? 'default' : 'outline'}>
                  {enabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Integrations Status */}
      <Card>
        <CardHeader>
          <CardTitle>Integration Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {integrationEntries.map(([name, integration]) => (
              <div key={name} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  {getStatusIcon(integration.status)}
                  <div>
                    <p className="font-medium capitalize">{name}</p>
                    {integration.provider && (
                      <p className="text-sm text-gray-500">Provider: {integration.provider}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusBadge(integration.status)}
                  <Badge variant={integration.configured ? 'default' : 'outline'}>
                    {integration.configured ? 'Configured' : 'Not Configured'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Configuration Tips */}
      {config.app.environment === 'development' && (
        <Card>
          <CardHeader>
            <CardTitle>Development Tips</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <p>• Copy <code className="bg-gray-100 px-1 rounded">env.example</code> to <code className="bg-gray-100 px-1 rounded">.env.local</code> to configure integrations</p>
              <p>• Mock services are enabled by default in development</p>
              <p>• Run <code className="bg-gray-100 px-1 rounded">npm run check:config</code> to validate your configuration</p>
              <p>• Check the console for detailed configuration logs</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}