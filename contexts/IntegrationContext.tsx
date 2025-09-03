'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import IntegrationManager, { IntegrationHealth, IntegrationMetrics } from '@/lib/integrations/manager';
import DegradationManager, { DegradationStatus } from '@/lib/integrations/degradation';
import HealthChecker, { HealthCheckResult } from '@/lib/integrations/health';

interface IntegrationContextType {
  // Services
  openai: any;
  stripe: any;
  github: any;
  vercel: any;
  database: any;
  email: any;
  analytics: any;
  storage: any;

  // Status
  health: IntegrationHealth;
  metrics: IntegrationMetrics;
  degradationStatus: DegradationStatus;
  healthCheck: HealthCheckResult | null;

  // Actions
  refreshHealth: () => Promise<void>;
  testService: (serviceName: string) => Promise<boolean>;
  getServiceStatus: (serviceName: string) => 'connected' | 'disconnected' | 'error' | 'mock';
  
  // Loading states
  isInitializing: boolean;
  isHealthy: boolean;
}

const IntegrationContext = createContext<IntegrationContextType | undefined>(undefined);

interface IntegrationProviderProps {
  children: ReactNode;
}

export function IntegrationProvider({ children }: IntegrationProviderProps) {
  const [manager, setManager] = useState<IntegrationManager | null>(null);
  const [health, setHealth] = useState<IntegrationHealth>({
    openai: 'disconnected',
    stripe: 'disconnected',
    github: 'disconnected',
    vercel: 'disconnected',
    database: 'disconnected',
    email: 'disconnected',
    analytics: 'disconnected',
    storage: 'disconnected',
  });
  const [metrics, setMetrics] = useState<IntegrationMetrics>({
    openai: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
    stripe: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
    github: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
    vercel: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
    database: { queryCount: 0, errorCount: 0, avgQueryTime: 0, connectionCount: 0 },
    email: { sentCount: 0, errorCount: 0, avgDeliveryTime: 0 },
    analytics: { eventCount: 0, errorCount: 0, avgProcessTime: 0 },
    storage: { uploadCount: 0, downloadCount: 0, errorCount: 0, avgUploadTime: 0 },
  });
  const [degradationStatus, setDegradationStatus] = useState<DegradationStatus>({
    isActive: false,
    affectedServices: [],
    activeStrategies: [],
    userImpact: 'none',
  });
  const [healthCheck, setHealthCheck] = useState<HealthCheckResult | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Initialize integration manager
  useEffect(() => {
    let mounted = true;

    const initializeManager = async () => {
      try {
        const integrationManager = IntegrationManager.getInstance();
        await integrationManager.initialize();
        
        if (mounted) {
          setManager(integrationManager);
          await updateStatus(integrationManager);
          setIsInitializing(false);
        }
      } catch (error) {
        console.error('Failed to initialize integration manager:', error);
        if (mounted) {
          setIsInitializing(false);
        }
      }
    };

    initializeManager();

    return () => {
      mounted = false;
    };
  }, []);

  // Update status from manager
  const updateStatus = async (integrationManager: IntegrationManager) => {
    try {
      const currentHealth = integrationManager.getHealth();
      const currentMetrics = integrationManager.getMetrics();
      
      setHealth(currentHealth);
      setMetrics(currentMetrics);

      // Update degradation status
      const degradationManager = DegradationManager.getInstance();
      const currentDegradationStatus = degradationManager.getDegradationStatus();
      setDegradationStatus(currentDegradationStatus);

      // Update health check
      const healthChecker = HealthChecker.getInstance();
      const currentHealthCheck = await healthChecker.performHealthCheck();
      setHealthCheck(currentHealthCheck);
    } catch (error) {
      console.error('Failed to update integration status:', error);
    }
  };

  // Refresh health status
  const refreshHealth = async () => {
    if (manager) {
      await updateStatus(manager);
    }
  };

  // Test individual service
  const testService = async (serviceName: string): Promise<boolean> => {
    if (!manager) return false;

    try {
      const healthChecker = HealthChecker.getInstance();
      const result = await healthChecker.testServiceConnection(serviceName);
      
      // Update metrics with test result
      if (result.success) {
        const serviceMetrics = metrics[serviceName as keyof IntegrationMetrics];
        if (serviceMetrics && 'requestCount' in serviceMetrics) {
          manager.updateMetrics(serviceName as keyof IntegrationMetrics, {
            requestCount: serviceMetrics.requestCount + 1,
            avgResponseTime: result.responseTime,
          });
        }
      } else {
        const serviceMetrics = metrics[serviceName as keyof IntegrationMetrics];
        if (serviceMetrics && 'errorCount' in serviceMetrics) {
          manager.updateMetrics(serviceName as keyof IntegrationMetrics, {
            errorCount: serviceMetrics.errorCount + 1,
          });
        }
      }

      await refreshHealth();
      return result.success;
    } catch (error) {
      console.error(`Failed to test ${serviceName}:`, error);
      return false;
    }
  };

  // Get service status
  const getServiceStatus = (serviceName: string) => {
    return health[serviceName as keyof IntegrationHealth];
  };

  // Check if system is healthy
  const isHealthy = healthCheck?.status === 'healthy';

  // Periodic health updates
  useEffect(() => {
    if (!manager) return;

    const interval = setInterval(async () => {
      await updateStatus(manager);
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [manager]);

  const contextValue: IntegrationContextType = {
    // Services
    openai: manager?.getOpenAI(),
    stripe: manager?.getStripe(),
    github: manager?.getGitHub(),
    vercel: manager?.getVercel(),
    database: manager?.getDatabase(),
    email: manager?.getEmail(),
    analytics: manager?.getAnalytics(),
    storage: manager?.getStorage(),

    // Status
    health,
    metrics,
    degradationStatus,
    healthCheck,

    // Actions
    refreshHealth,
    testService,
    getServiceStatus,

    // Loading states
    isInitializing,
    isHealthy,
  };

  return (
    <IntegrationContext.Provider value={contextValue}>
      {children}
    </IntegrationContext.Provider>
  );
}

export function useIntegrations() {
  const context = useContext(IntegrationContext);
  if (context === undefined) {
    throw new Error('useIntegrations must be used within an IntegrationProvider');
  }
  return context;
}

// Individual service hooks for convenience
export function useOpenAI() {
  const { openai, getServiceStatus } = useIntegrations();
  return {
    service: openai,
    status: getServiceStatus('openai'),
    isAvailable: getServiceStatus('openai') === 'connected' || getServiceStatus('openai') === 'mock',
  };
}

export function useStripe() {
  const { stripe, getServiceStatus } = useIntegrations();
  return {
    service: stripe,
    status: getServiceStatus('stripe'),
    isAvailable: getServiceStatus('stripe') === 'connected' || getServiceStatus('stripe') === 'mock',
  };
}

export function useGitHub() {
  const { github, getServiceStatus } = useIntegrations();
  return {
    service: github,
    status: getServiceStatus('github'),
    isAvailable: getServiceStatus('github') === 'connected' || getServiceStatus('github') === 'mock',
  };
}

export function useVercel() {
  const { vercel, getServiceStatus } = useIntegrations();
  return {
    service: vercel,
    status: getServiceStatus('vercel'),
    isAvailable: getServiceStatus('vercel') === 'connected' || getServiceStatus('vercel') === 'mock',
  };
}

export function useDatabase() {
  const { database, getServiceStatus } = useIntegrations();
  return {
    service: database,
    status: getServiceStatus('database'),
    isAvailable: getServiceStatus('database') === 'connected',
  };
}

export function useEmail() {
  const { email, getServiceStatus } = useIntegrations();
  return {
    service: email,
    status: getServiceStatus('email'),
    isAvailable: getServiceStatus('email') === 'connected' || getServiceStatus('email') === 'mock',
  };
}

export function useAnalytics() {
  const { analytics, getServiceStatus } = useIntegrations();
  return {
    service: analytics,
    status: getServiceStatus('analytics'),
    isAvailable: getServiceStatus('analytics') === 'connected' || getServiceStatus('analytics') === 'mock',
  };
}

export function useStorage() {
  const { storage, getServiceStatus } = useIntegrations();
  return {
    service: storage,
    status: getServiceStatus('storage'),
    isAvailable: getServiceStatus('storage') === 'connected' || getServiceStatus('storage') === 'mock',
  };
}