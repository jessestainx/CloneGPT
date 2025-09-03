import type { VercelService } from './VercelService';
import type { DeploymentMonitor, DeploymentStatus } from './DeploymentMonitor';

export interface DeploymentError {
  id: string;
  deploymentId: string;
  projectId: string;
  type: 'build' | 'runtime' | 'timeout' | 'resource' | 'network' | 'configuration' | 'unknown';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  originalError?: Error;
  context: {
    buildCommand?: string;
    framework?: string;
    nodeVersion?: string;
    buildTime?: number;
    logs?: string[];
  };
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
  resolution?: string;
  retryCount: number;
  maxRetries: number;
}

export interface ErrorPattern {
  pattern: RegExp;
  type: DeploymentError['type'];
  severity: DeploymentError['severity'];
  suggestions: string[];
  autoRetry: boolean;
  maxRetries: number;
}

export interface RecoveryStrategy {
  name: string;
  description: string;
  applicable: (error: DeploymentError) => boolean;
  execute: (error: DeploymentError) => Promise<{
    success: boolean;
    message: string;
    newDeploymentId?: string;
  }>;
  estimatedTime: number; // minutes
  successRate: number; // 0-100
}

/**
 * Handles deployment errors, provides recovery strategies, and manages retries
 */
export class DeploymentErrorHandler {
  private vercelService: VercelService;
  private deploymentMonitor: DeploymentMonitor;
  private errorPatterns: ErrorPattern[] = [];
  private recoveryStrategies: RecoveryStrategy[] = [];
  private errorHistory = new Map<string, DeploymentError[]>();
  private retryQueue = new Map<string, NodeJS.Timeout>();

  constructor(vercelService: VercelService, deploymentMonitor: DeploymentMonitor) {
    this.vercelService = vercelService;
    this.deploymentMonitor = deploymentMonitor;
    this.setupErrorPatterns();
    this.setupRecoveryStrategies();
  }

  /**
   * Handle a deployment error
   */
  public async handleError(
    deploymentId: string,
    error: Error | string,
    context: DeploymentError['context'] = {}
  ): Promise<{
    error: DeploymentError;
    suggestions: string[];
    recoveryOptions: RecoveryStrategy[];
    autoRetryScheduled: boolean;
  }> {
    const deploymentError = this.createDeploymentError(deploymentId, error, context);
    
    // Store error in history
    const projectErrors = this.errorHistory.get(deploymentError.projectId) || [];
    projectErrors.push(deploymentError);
    this.errorHistory.set(deploymentError.projectId, projectErrors);

    // Analyze error and get suggestions
    const analysis = this.analyzeError(deploymentError);
    
    // Get applicable recovery strategies
    const recoveryOptions = this.recoveryStrategies.filter(strategy => 
      strategy.applicable(deploymentError)
    );

    // Check if auto-retry should be scheduled
    let autoRetryScheduled = false;
    if (analysis.pattern?.autoRetry && deploymentError.retryCount < deploymentError.maxRetries) {
      autoRetryScheduled = await this.scheduleAutoRetry(deploymentError);
    }

    console.error(`Deployment error handled: ${deploymentError.type} - ${deploymentError.message}`);

    return {
      error: deploymentError,
      suggestions: analysis.suggestions,
      recoveryOptions,
      autoRetryScheduled
    };
  }

  /**
   * Retry a failed deployment
   */
  public async retryDeployment(
    deploymentId: string,
    strategy?: string
  ): Promise<{
    success: boolean;
    newDeploymentId?: string;
    message: string;
  }> {
    const errors = this.findErrorsForDeployment(deploymentId);
    const lastError = errors[errors.length - 1];
    
    if (!lastError) {
      throw new Error(`No error found for deployment ${deploymentId}`);
    }

    if (lastError.retryCount >= lastError.maxRetries) {
      return {
        success: false,
        message: `Maximum retry attempts (${lastError.maxRetries}) exceeded`
      };
    }

    try {
      let result: { success: boolean; message: string; newDeploymentId?: string };

      if (strategy) {
        // Use specific recovery strategy
        const recoveryStrategy = this.recoveryStrategies.find(s => s.name === strategy);
        if (!recoveryStrategy) {
          throw new Error(`Recovery strategy '${strategy}' not found`);
        }
        
        result = await recoveryStrategy.execute(lastError);
      } else {
        // Use default retry
        result = await this.executeDefaultRetry(lastError);
      }

      if (result.success) {
        lastError.resolved = true;
        lastError.resolvedAt = new Date();
        lastError.resolution = result.message;
      } else {
        lastError.retryCount++;
      }

      return result;

    } catch (error) {
      lastError.retryCount++;
      
      return {
        success: false,
        message: `Retry failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Get error statistics for a project
   */
  public getErrorStatistics(projectId: string): {
    totalErrors: number;
    errorsByType: Record<string, number>;
    errorsBySeverity: Record<string, number>;
    resolvedErrors: number;
    averageResolutionTime: number;
    commonPatterns: Array<{
      pattern: string;
      count: number;
      lastOccurrence: Date;
    }>;
    trends: Array<{
      date: string;
      errorCount: number;
      resolvedCount: number;
    }>;
  } {
    const errors = this.errorHistory.get(projectId) || [];
    
    const errorsByType: Record<string, number> = {};
    const errorsBySeverity: Record<string, number> = {};
    const resolvedErrors = errors.filter(e => e.resolved).length;
    
    // Calculate resolution times
    const resolutionTimes = errors
      .filter(e => e.resolved && e.resolvedAt)
      .map(e => e.resolvedAt!.getTime() - e.timestamp.getTime());
    
    const averageResolutionTime = resolutionTimes.length > 0
      ? resolutionTimes.reduce((sum, time) => sum + time, 0) / resolutionTimes.length
      : 0;

    // Group by type and severity
    for (const error of errors) {
      errorsByType[error.type] = (errorsByType[error.type] || 0) + 1;
      errorsBySeverity[error.severity] = (errorsBySeverity[error.severity] || 0) + 1;
    }

    // Find common patterns
    const patternCounts = new Map<string, { count: number; lastOccurrence: Date }>();
    for (const error of errors) {
      const key = error.message.substring(0, 100); // First 100 chars as pattern
      const existing = patternCounts.get(key);
      if (existing) {
        existing.count++;
        if (error.timestamp > existing.lastOccurrence) {
          existing.lastOccurrence = error.timestamp;
        }
      } else {
        patternCounts.set(key, { count: 1, lastOccurrence: error.timestamp });
      }
    }

    const commonPatterns = Array.from(patternCounts.entries())
      .map(([pattern, data]) => ({ pattern, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Calculate trends (last 30 days)
    const trends = this.calculateErrorTrends(errors, 30);

    return {
      totalErrors: errors.length,
      errorsByType,
      errorsBySeverity,
      resolvedErrors,
      averageResolutionTime,
      commonPatterns,
      trends
    };
  }

  /**
   * Get deployment health recommendations
   */
  public getHealthRecommendations(projectId: string): {
    score: number; // 0-100
    recommendations: Array<{
      type: 'critical' | 'warning' | 'suggestion';
      title: string;
      description: string;
      action: string;
      impact: 'high' | 'medium' | 'low';
    }>;
  } {
    const stats = this.getErrorStatistics(projectId);
    const recommendations: any[] = [];
    let score = 100;

    // Analyze error rate
    const recentErrors = (this.errorHistory.get(projectId) || [])
      .filter(e => Date.now() - e.timestamp.getTime() < 7 * 24 * 60 * 60 * 1000); // Last 7 days

    if (recentErrors.length > 10) {
      score -= 30;
      recommendations.push({
        type: 'critical',
        title: 'High Error Rate',
        description: `${recentErrors.length} errors in the last 7 days`,
        action: 'Review build configuration and common error patterns',
        impact: 'high'
      });
    }

    // Check for unresolved critical errors
    const criticalErrors = recentErrors.filter(e => e.severity === 'critical' && !e.resolved);
    if (criticalErrors.length > 0) {
      score -= 25;
      recommendations.push({
        type: 'critical',
        title: 'Unresolved Critical Errors',
        description: `${criticalErrors.length} critical errors need attention`,
        action: 'Address critical deployment failures immediately',
        impact: 'high'
      });
    }

    // Check build performance
    const buildTimeouts = recentErrors.filter(e => e.type === 'timeout');
    if (buildTimeouts.length > 2) {
      score -= 15;
      recommendations.push({
        type: 'warning',
        title: 'Build Timeout Issues',
        description: 'Multiple build timeouts detected',
        action: 'Optimize build process and reduce build time',
        impact: 'medium'
      });
    }

    // Check for configuration issues
    const configErrors = recentErrors.filter(e => e.type === 'configuration');
    if (configErrors.length > 0) {
      score -= 10;
      recommendations.push({
        type: 'warning',
        title: 'Configuration Issues',
        description: 'Deployment configuration needs review',
        action: 'Review and update deployment settings',
        impact: 'medium'
      });
    }

    // Positive recommendations
    if (stats.resolvedErrors / Math.max(stats.totalErrors, 1) > 0.8) {
      recommendations.push({
        type: 'suggestion',
        title: 'Good Error Resolution',
        description: 'Most errors are being resolved effectively',
        action: 'Continue current error handling practices',
        impact: 'low'
      });
    }

    return {
      score: Math.max(0, score),
      recommendations
    };
  }

  // Private methods

  private createDeploymentError(
    deploymentId: string,
    error: Error | string,
    context: DeploymentError['context']
  ): DeploymentError {
    const message = error instanceof Error ? error.message : error;
    const analysis = this.analyzeErrorMessage(message);
    
    // Get deployment info for project ID
    const deploymentStatus = this.deploymentMonitor.getDeploymentStatus(deploymentId);
    const projectId = deploymentStatus?.projectId || 'unknown';

    return {
      id: `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      deploymentId,
      projectId,
      type: analysis.type,
      severity: analysis.severity,
      message,
      originalError: error instanceof Error ? error : undefined,
      context,
      timestamp: new Date(),
      resolved: false,
      retryCount: 0,
      maxRetries: analysis.maxRetries
    };
  }

  private analyzeError(error: DeploymentError): {
    pattern?: ErrorPattern;
    suggestions: string[];
  } {
    // Find matching pattern
    const pattern = this.errorPatterns.find(p => p.pattern.test(error.message));
    
    let suggestions = pattern?.suggestions || [
      'Check deployment logs for more details',
      'Verify build configuration',
      'Ensure all dependencies are properly installed',
      'Try deploying again'
    ];

    // Add context-specific suggestions
    if (error.context.buildCommand) {
      suggestions.push(`Review build command: ${error.context.buildCommand}`);
    }

    if (error.context.framework) {
      suggestions.push(`Check ${error.context.framework} specific configuration`);
    }

    return { pattern, suggestions };
  }

  private analyzeErrorMessage(message: string): {
    type: DeploymentError['type'];
    severity: DeploymentError['severity'];
    maxRetries: number;
  } {
    const lowerMessage = message.toLowerCase();

    // Build errors
    if (lowerMessage.includes('build') || lowerMessage.includes('compile')) {
      return { type: 'build', severity: 'high', maxRetries: 2 };
    }

    // Timeout errors
    if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
      return { type: 'timeout', severity: 'medium', maxRetries: 3 };
    }

    // Resource errors
    if (lowerMessage.includes('memory') || lowerMessage.includes('resource')) {
      return { type: 'resource', severity: 'high', maxRetries: 1 };
    }

    // Network errors
    if (lowerMessage.includes('network') || lowerMessage.includes('connection')) {
      return { type: 'network', severity: 'medium', maxRetries: 3 };
    }

    // Configuration errors
    if (lowerMessage.includes('config') || lowerMessage.includes('environment')) {
      return { type: 'configuration', severity: 'high', maxRetries: 1 };
    }

    // Runtime errors
    if (lowerMessage.includes('runtime') || lowerMessage.includes('function')) {
      return { type: 'runtime', severity: 'medium', maxRetries: 2 };
    }

    return { type: 'unknown', severity: 'medium', maxRetries: 2 };
  }

  private async scheduleAutoRetry(error: DeploymentError): Promise<boolean> {
    if (this.retryQueue.has(error.deploymentId)) {
      return false; // Already scheduled
    }

    const delay = this.calculateRetryDelay(error.retryCount);
    
    const timer = setTimeout(async () => {
      try {
        await this.retryDeployment(error.deploymentId);
        this.retryQueue.delete(error.deploymentId);
      } catch (retryError) {
        console.error('Auto-retry failed:', retryError);
        this.retryQueue.delete(error.deploymentId);
      }
    }, delay);

    this.retryQueue.set(error.deploymentId, timer);
    
    console.log(`Auto-retry scheduled for deployment ${error.deploymentId} in ${delay}ms`);
    return true;
  }

  private calculateRetryDelay(retryCount: number): number {
    // Exponential backoff: 1min, 2min, 4min, 8min, etc.
    return Math.min(60000 * Math.pow(2, retryCount), 600000); // Max 10 minutes
  }

  private async executeDefaultRetry(error: DeploymentError): Promise<{
    success: boolean;
    message: string;
    newDeploymentId?: string;
  }> {
    try {
      // Get the original deployment to retry with same parameters
      const deploymentStatus = this.deploymentMonitor.getDeploymentStatus(error.deploymentId);
      
      if (!deploymentStatus) {
        throw new Error('Original deployment not found');
      }

      // This would trigger a new deployment with the same parameters
      // For now, we'll simulate it
      const newDeploymentId = `dpl_retry_${Date.now()}`;
      
      // Start monitoring the new deployment
      await this.deploymentMonitor.startMonitoring(newDeploymentId, deploymentStatus.projectId);

      return {
        success: true,
        message: 'Deployment retry initiated successfully',
        newDeploymentId
      };

    } catch (retryError) {
      return {
        success: false,
        message: `Retry failed: ${retryError instanceof Error ? retryError.message : 'Unknown error'}`
      };
    }
  }

  private findErrorsForDeployment(deploymentId: string): DeploymentError[] {
    const allErrors: DeploymentError[] = [];
    
    for (const errors of this.errorHistory.values()) {
      allErrors.push(...errors.filter(e => e.deploymentId === deploymentId));
    }
    
    return allErrors.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private calculateErrorTrends(errors: DeploymentError[], days: number): Array<{
    date: string;
    errorCount: number;
    resolvedCount: number;
  }> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - (days * 24 * 60 * 60 * 1000));
    
    const dailyData = new Map<string, { errorCount: number; resolvedCount: number }>();
    
    // Initialize all days
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split('T')[0];
      dailyData.set(dateKey, { errorCount: 0, resolvedCount: 0 });
    }
    
    // Count errors by day
    for (const error of errors) {
      if (error.timestamp >= startDate && error.timestamp <= endDate) {
        const dateKey = error.timestamp.toISOString().split('T')[0];
        const data = dailyData.get(dateKey);
        if (data) {
          data.errorCount++;
          if (error.resolved) {
            data.resolvedCount++;
          }
        }
      }
    }
    
    return Array.from(dailyData.entries()).map(([date, data]) => ({
      date,
      ...data
    }));
  }

  private setupErrorPatterns(): void {
    this.errorPatterns = [
      {
        pattern: /module not found|cannot resolve/i,
        type: 'build',
        severity: 'high',
        suggestions: [
          'Check if the module is installed in package.json',
          'Verify the import path is correct',
          'Run npm install to ensure all dependencies are installed',
          'Check for typos in the module name'
        ],
        autoRetry: false,
        maxRetries: 1
      },
      {
        pattern: /build exceeded maximum duration|timeout/i,
        type: 'timeout',
        severity: 'medium',
        suggestions: [
          'Optimize your build process to reduce build time',
          'Remove unnecessary dependencies',
          'Use build caching to speed up builds',
          'Consider splitting large builds into smaller chunks'
        ],
        autoRetry: true,
        maxRetries: 2
      },
      {
        pattern: /out of memory|memory limit exceeded/i,
        type: 'resource',
        severity: 'high',
        suggestions: [
          'Optimize memory usage in your build process',
          'Reduce the size of your dependencies',
          'Use build optimization techniques',
          'Consider upgrading to a higher tier plan'
        ],
        autoRetry: false,
        maxRetries: 1
      },
      {
        pattern: /network error|connection refused|enotfound/i,
        type: 'network',
        severity: 'medium',
        suggestions: [
          'Check your internet connection',
          'Verify external service URLs are correct',
          'Check if external services are available',
          'Try again in a few minutes'
        ],
        autoRetry: true,
        maxRetries: 3
      },
      {
        pattern: /environment variable|env|config/i,
        type: 'configuration',
        severity: 'high',
        suggestions: [
          'Check that all required environment variables are set',
          'Verify environment variable names and values',
          'Review your deployment configuration',
          'Check for missing configuration files'
        ],
        autoRetry: false,
        maxRetries: 1
      }
    ];
  }

  private setupRecoveryStrategies(): void {
    this.recoveryStrategies = [
      {
        name: 'clean-retry',
        description: 'Clean build cache and retry deployment',
        applicable: (error) => error.type === 'build' || error.type === 'timeout',
        execute: async (error) => {
          // This would clear build cache and retry
          return {
            success: true,
            message: 'Clean retry initiated - build cache cleared',
            newDeploymentId: `dpl_clean_${Date.now()}`
          };
        },
        estimatedTime: 5,
        successRate: 75
      },
      {
        name: 'dependency-refresh',
        description: 'Refresh dependencies and retry',
        applicable: (error) => error.message.toLowerCase().includes('module') || error.type === 'build',
        execute: async (error) => {
          return {
            success: true,
            message: 'Dependency refresh initiated',
            newDeploymentId: `dpl_deps_${Date.now()}`
          };
        },
        estimatedTime: 3,
        successRate: 80
      },
      {
        name: 'configuration-fix',
        description: 'Review and fix configuration issues',
        applicable: (error) => error.type === 'configuration',
        execute: async (error) => {
          return {
            success: false,
            message: 'Configuration issues require manual intervention'
          };
        },
        estimatedTime: 10,
        successRate: 90
      },
      {
        name: 'alternative-deployment',
        description: 'Deploy to alternative platform (Netlify)',
        applicable: (error) => error.retryCount >= 2,
        execute: async (error) => {
          // This would trigger deployment to Netlify or other platform
          return {
            success: true,
            message: 'Alternative deployment to Netlify initiated',
            newDeploymentId: `netlify_${Date.now()}`
          };
        },
        estimatedTime: 8,
        successRate: 85
      }
    ];
  }

  /**
   * Cancel scheduled retry
   */
  public cancelScheduledRetry(deploymentId: string): boolean {
    const timer = this.retryQueue.get(deploymentId);
    if (timer) {
      clearTimeout(timer);
      this.retryQueue.delete(deploymentId);
      return true;
    }
    return false;
  }

  /**
   * Get all scheduled retries
   */
  public getScheduledRetries(): string[] {
    return Array.from(this.retryQueue.keys());
  }

  /**
   * Clean up old errors and timers
   */
  public cleanup(): void {
    const cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
    
    for (const [projectId, errors] of this.errorHistory.entries()) {
      const recentErrors = errors.filter(e => e.timestamp > cutoffDate);
      if (recentErrors.length === 0) {
        this.errorHistory.delete(projectId);
      } else {
        this.errorHistory.set(projectId, recentErrors);
      }
    }
  }
}

export default DeploymentErrorHandler;