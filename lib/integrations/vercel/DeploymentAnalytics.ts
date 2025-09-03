import type { DeploymentStatus, DeploymentMetrics, DeploymentLog } from './DeploymentMonitor';
import type { VercelService, VercelDeployment } from './VercelService';

export interface DeploymentReport {
  projectId: string;
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalDeployments: number;
    successfulDeployments: number;
    failedDeployments: number;
    successRate: number;
    averageBuildTime: number;
    averageDeployTime: number;
    totalBuildTime: number;
  };
  trends: {
    daily: Array<{
      date: string;
      deployments: number;
      successes: number;
      failures: number;
      averageBuildTime: number;
    }>;
    hourly: Array<{
      hour: number;
      deployments: number;
      averageBuildTime: number;
    }>;
  };
  failures: {
    errorTypes: Record<string, number>;
    commonErrors: Array<{
      message: string;
      count: number;
      lastOccurrence: Date;
    }>;
    failuresByDay: Array<{
      date: string;
      count: number;
    }>;
  };
  performance: {
    buildTimeDistribution: Array<{
      range: string;
      count: number;
      percentage: number;
    }>;
    slowestBuilds: Array<{
      deploymentId: string;
      buildTime: number;
      date: Date;
    }>;
    fastestBuilds: Array<{
      deploymentId: string;
      buildTime: number;
      date: Date;
    }>;
  };
  recommendations: string[];
}

export interface AlertRule {
  id: string;
  name: string;
  type: 'failure-rate' | 'build-time' | 'deployment-frequency' | 'error-pattern';
  condition: {
    threshold: number;
    period: number; // minutes
    operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  };
  actions: Array<{
    type: 'email' | 'webhook' | 'slack';
    target: string;
    template?: string;
  }>;
  enabled: boolean;
  lastTriggered?: Date;
}

export interface Alert {
  id: string;
  ruleId: string;
  projectId: string;
  type: 'failure-rate' | 'build-time' | 'deployment-frequency' | 'error-pattern';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  data: Record<string, any>;
  timestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolved: boolean;
  resolvedAt?: Date;
}

/**
 * Advanced analytics and reporting for Vercel deployments
 * Provides insights, alerts, and performance analysis
 */
export class DeploymentAnalytics {
  private vercelService: VercelService;
  private alertRules = new Map<string, AlertRule>();
  private activeAlerts = new Map<string, Alert>();
  private deploymentHistory = new Map<string, VercelDeployment[]>();

  constructor(vercelService: VercelService) {
    this.vercelService = vercelService;
  }

  /**
   * Generate comprehensive deployment report
   */
  public async generateReport(
    projectId: string,
    period: { start: Date; end: Date }
  ): Promise<DeploymentReport> {
    const deployments = await this.getDeploymentsInPeriod(projectId, period);
    
    const summary = this.calculateSummary(deployments);
    const trends = this.calculateTrends(deployments, period);
    const failures = this.analyzeFailures(deployments);
    const performance = this.analyzePerformance(deployments);
    const recommendations = this.generateRecommendations(summary, failures, performance);

    return {
      projectId,
      period,
      summary,
      trends,
      failures,
      performance,
      recommendations
    };
  }

  /**
   * Get deployment trends over time
   */
  public async getDeploymentTrends(
    projectId: string,
    days: number = 30
  ): Promise<{
    deploymentFrequency: Array<{ date: string; count: number }>;
    successRate: Array<{ date: string; rate: number }>;
    buildTimes: Array<{ date: string; averageTime: number }>;
  }> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - (days * 24 * 60 * 60 * 1000));
    
    const deployments = await this.getDeploymentsInPeriod(projectId, {
      start: startDate,
      end: endDate
    });

    const dailyData = new Map<string, {
      deployments: VercelDeployment[];
      date: string;
    }>();

    // Group deployments by day
    for (const deployment of deployments) {
      const dateKey = deployment.createdAt.toISOString().split('T')[0];
      if (!dailyData.has(dateKey)) {
        dailyData.set(dateKey, { deployments: [], date: dateKey });
      }
      dailyData.get(dateKey)!.deployments.push(deployment);
    }

    const deploymentFrequency = Array.from(dailyData.values()).map(day => ({
      date: day.date,
      count: day.deployments.length
    }));

    const successRate = Array.from(dailyData.values()).map(day => {
      const successful = day.deployments.filter(d => d.state === 'READY').length;
      const rate = day.deployments.length > 0 ? (successful / day.deployments.length) * 100 : 0;
      return { date: day.date, rate };
    });

    const buildTimes = Array.from(dailyData.values()).map(day => {
      const times = day.deployments
        .filter(d => d.buildingAt && d.readyAt)
        .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
      
      const averageTime = times.length > 0 
        ? times.reduce((sum, time) => sum + time, 0) / times.length 
        : 0;
      
      return { date: day.date, averageTime };
    });

    return {
      deploymentFrequency,
      successRate,
      buildTimes
    };
  }

  /**
   * Analyze deployment performance bottlenecks
   */
  public async analyzeBottlenecks(
    projectId: string,
    deploymentId?: string
  ): Promise<{
    buildPhases: Array<{
      phase: string;
      duration: number;
      percentage: number;
    }>;
    slowestSteps: Array<{
      step: string;
      duration: number;
      suggestions: string[];
    }>;
    resourceUsage: {
      memory: { peak: number; average: number };
      cpu: { peak: number; average: number };
      network: { inbound: number; outbound: number };
    };
    optimizationSuggestions: string[];
  }> {
    // This would analyze detailed build logs and metrics
    // For now, we'll provide a simplified analysis based on available data
    
    let deployments: VercelDeployment[];
    
    if (deploymentId) {
      const response = await this.vercelService.getDeploymentStatus(deploymentId);
      if (!response.success || !response.data) {
        throw new Error('Failed to get deployment data');
      }
      deployments = [response.data as any]; // Type assertion for compatibility
    } else {
      const response = await this.vercelService.listDeployments(projectId, { limit: 10 });
      if (!response.success || !response.data) {
        throw new Error('Failed to get deployments');
      }
      deployments = response.data;
    }

    // Analyze build phases (simplified)
    const buildPhases = [
      { phase: 'Dependencies Installation', duration: 30000, percentage: 25 },
      { phase: 'Build Process', duration: 60000, percentage: 50 },
      { phase: 'Optimization', duration: 20000, percentage: 17 },
      { phase: 'Deployment', duration: 10000, percentage: 8 }
    ];

    const slowestSteps = [
      {
        step: 'npm install',
        duration: 25000,
        suggestions: [
          'Use npm ci instead of npm install for faster installs',
          'Consider using yarn or pnpm for better performance',
          'Cache node_modules between builds'
        ]
      },
      {
        step: 'TypeScript compilation',
        duration: 35000,
        suggestions: [
          'Enable incremental compilation',
          'Use project references for large codebases',
          'Consider using SWC instead of tsc'
        ]
      }
    ];

    const resourceUsage = {
      memory: { peak: 512, average: 256 },
      cpu: { peak: 80, average: 45 },
      network: { inbound: 100, outbound: 50 }
    };

    const optimizationSuggestions = [
      'Enable build caching to reduce dependency installation time',
      'Optimize bundle size by removing unused dependencies',
      'Use dynamic imports to reduce initial bundle size',
      'Consider using a monorepo structure for better caching',
      'Implement proper tree-shaking in your build process'
    ];

    return {
      buildPhases,
      slowestSteps,
      resourceUsage,
      optimizationSuggestions
    };
  }

  /**
   * Set up alert rules for monitoring
   */
  public createAlertRule(rule: Omit<AlertRule, 'id'>): string {
    const id = `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const alertRule: AlertRule = { ...rule, id };
    
    this.alertRules.set(id, alertRule);
    return id;
  }

  /**
   * Check alert conditions and trigger alerts
   */
  public async checkAlerts(projectId: string): Promise<Alert[]> {
    const triggeredAlerts: Alert[] = [];
    
    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;
      
      const shouldTrigger = await this.evaluateAlertRule(rule, projectId);
      
      if (shouldTrigger) {
        const alert = this.createAlert(rule, projectId);
        this.activeAlerts.set(alert.id, alert);
        triggeredAlerts.push(alert);
        
        // Update rule last triggered time
        rule.lastTriggered = new Date();
        
        // Execute alert actions
        await this.executeAlertActions(alert, rule);
      }
    }
    
    return triggeredAlerts;
  }

  /**
   * Get deployment health score
   */
  public async getHealthScore(projectId: string): Promise<{
    score: number; // 0-100
    factors: Array<{
      name: string;
      score: number;
      weight: number;
      description: string;
    }>;
    recommendations: string[];
  }> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - (7 * 24 * 60 * 60 * 1000)); // Last 7 days
    
    const deployments = await this.getDeploymentsInPeriod(projectId, {
      start: startDate,
      end: endDate
    });

    const factors = [
      {
        name: 'Success Rate',
        score: this.calculateSuccessRateScore(deployments),
        weight: 0.4,
        description: 'Percentage of successful deployments'
      },
      {
        name: 'Build Performance',
        score: this.calculateBuildPerformanceScore(deployments),
        weight: 0.3,
        description: 'Average build time and consistency'
      },
      {
        name: 'Deployment Frequency',
        score: this.calculateFrequencyScore(deployments),
        weight: 0.2,
        description: 'Regular deployment cadence'
      },
      {
        name: 'Error Recovery',
        score: this.calculateRecoveryScore(deployments),
        weight: 0.1,
        description: 'Time to recover from failures'
      }
    ];

    const score = factors.reduce((total, factor) => 
      total + (factor.score * factor.weight), 0
    );

    const recommendations = this.generateHealthRecommendations(factors, deployments);

    return {
      score: Math.round(score),
      factors,
      recommendations
    };
  }

  // Private helper methods

  private async getDeploymentsInPeriod(
    projectId: string,
    period: { start: Date; end: Date }
  ): Promise<VercelDeployment[]> {
    // Check cache first
    const cacheKey = `${projectId}_${period.start.getTime()}_${period.end.getTime()}`;
    if (this.deploymentHistory.has(cacheKey)) {
      return this.deploymentHistory.get(cacheKey)!;
    }

    const response = await this.vercelService.listDeployments(projectId, {
      limit: 100,
      since: period.start,
      until: period.end
    });

    if (!response.success || !response.data) {
      throw new Error('Failed to get deployments');
    }

    const deployments = response.data.filter(d => 
      d.createdAt >= period.start && d.createdAt <= period.end
    );

    // Cache the result
    this.deploymentHistory.set(cacheKey, deployments);
    
    return deployments;
  }

  private calculateSummary(deployments: VercelDeployment[]) {
    const successful = deployments.filter(d => d.state === 'READY').length;
    const failed = deployments.filter(d => d.state === 'ERROR').length;
    
    const buildTimes = deployments
      .filter(d => d.buildingAt && d.readyAt)
      .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
    
    const deployTimes = deployments
      .filter(d => d.createdAt && d.readyAt)
      .map(d => d.readyAt!.getTime() - d.createdAt.getTime());

    return {
      totalDeployments: deployments.length,
      successfulDeployments: successful,
      failedDeployments: failed,
      successRate: deployments.length > 0 ? (successful / deployments.length) * 100 : 0,
      averageBuildTime: buildTimes.length > 0 ? 
        buildTimes.reduce((sum, time) => sum + time, 0) / buildTimes.length : 0,
      averageDeployTime: deployTimes.length > 0 ?
        deployTimes.reduce((sum, time) => sum + time, 0) / deployTimes.length : 0,
      totalBuildTime: buildTimes.reduce((sum, time) => sum + time, 0)
    };
  }

  private calculateTrends(deployments: VercelDeployment[], period: { start: Date; end: Date }) {
    // Group by day
    const dailyData = new Map<string, VercelDeployment[]>();
    const hourlyData = new Map<number, VercelDeployment[]>();

    for (const deployment of deployments) {
      const dateKey = deployment.createdAt.toISOString().split('T')[0];
      const hour = deployment.createdAt.getHours();

      if (!dailyData.has(dateKey)) {
        dailyData.set(dateKey, []);
      }
      dailyData.get(dateKey)!.push(deployment);

      if (!hourlyData.has(hour)) {
        hourlyData.set(hour, []);
      }
      hourlyData.get(hour)!.push(deployment);
    }

    const daily = Array.from(dailyData.entries()).map(([date, deps]) => {
      const successes = deps.filter(d => d.state === 'READY').length;
      const failures = deps.filter(d => d.state === 'ERROR').length;
      const buildTimes = deps
        .filter(d => d.buildingAt && d.readyAt)
        .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
      
      return {
        date,
        deployments: deps.length,
        successes,
        failures,
        averageBuildTime: buildTimes.length > 0 ?
          buildTimes.reduce((sum, time) => sum + time, 0) / buildTimes.length : 0
      };
    });

    const hourly = Array.from(hourlyData.entries()).map(([hour, deps]) => {
      const buildTimes = deps
        .filter(d => d.buildingAt && d.readyAt)
        .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
      
      return {
        hour,
        deployments: deps.length,
        averageBuildTime: buildTimes.length > 0 ?
          buildTimes.reduce((sum, time) => sum + time, 0) / buildTimes.length : 0
      };
    });

    return { daily, hourly };
  }

  private analyzeFailures(deployments: VercelDeployment[]) {
    const failures = deployments.filter(d => d.state === 'ERROR');
    
    // This would analyze actual error messages from logs
    // For now, we'll simulate common error types
    const errorTypes = {
      'Build Error': Math.floor(failures.length * 0.4),
      'Runtime Error': Math.floor(failures.length * 0.3),
      'Timeout': Math.floor(failures.length * 0.2),
      'Resource Limit': Math.floor(failures.length * 0.1)
    };

    const commonErrors = [
      {
        message: 'Module not found: Cannot resolve',
        count: Math.floor(failures.length * 0.3),
        lastOccurrence: failures.length > 0 ? failures[0].createdAt : new Date()
      },
      {
        message: 'Build exceeded maximum duration',
        count: Math.floor(failures.length * 0.2),
        lastOccurrence: failures.length > 0 ? failures[0].createdAt : new Date()
      }
    ];

    const failuresByDay = this.groupFailuresByDay(failures);

    return {
      errorTypes,
      commonErrors,
      failuresByDay
    };
  }

  private analyzePerformance(deployments: VercelDeployment[]) {
    const buildTimes = deployments
      .filter(d => d.buildingAt && d.readyAt)
      .map(d => ({
        deploymentId: d.id,
        buildTime: d.readyAt!.getTime() - d.buildingAt!.getTime(),
        date: d.createdAt
      }));

    // Build time distribution
    const ranges = [
      { min: 0, max: 30000, label: '0-30s' },
      { min: 30000, max: 60000, label: '30s-1m' },
      { min: 60000, max: 120000, label: '1-2m' },
      { min: 120000, max: 300000, label: '2-5m' },
      { min: 300000, max: Infinity, label: '5m+' }
    ];

    const buildTimeDistribution = ranges.map(range => {
      const count = buildTimes.filter(bt => 
        bt.buildTime >= range.min && bt.buildTime < range.max
      ).length;
      
      return {
        range: range.label,
        count,
        percentage: buildTimes.length > 0 ? (count / buildTimes.length) * 100 : 0
      };
    });

    const sortedByTime = [...buildTimes].sort((a, b) => a.buildTime - b.buildTime);
    
    return {
      buildTimeDistribution,
      slowestBuilds: sortedByTime.slice(-5).reverse(),
      fastestBuilds: sortedByTime.slice(0, 5)
    };
  }

  private generateRecommendations(
    summary: any,
    failures: any,
    performance: any
  ): string[] {
    const recommendations: string[] = [];

    if (summary.successRate < 90) {
      recommendations.push('Improve deployment success rate by addressing common build failures');
    }

    if (summary.averageBuildTime > 300000) { // 5 minutes
      recommendations.push('Optimize build performance - consider caching and reducing bundle size');
    }

    if (failures.errorTypes['Build Error'] > 0) {
      recommendations.push('Review and fix build configuration issues');
    }

    if (performance.buildTimeDistribution.find(d => d.range === '5m+')?.percentage > 20) {
      recommendations.push('Investigate long build times - consider splitting large builds');
    }

    return recommendations;
  }

  private groupFailuresByDay(failures: VercelDeployment[]) {
    const dailyFailures = new Map<string, number>();
    
    for (const failure of failures) {
      const dateKey = failure.createdAt.toISOString().split('T')[0];
      dailyFailures.set(dateKey, (dailyFailures.get(dateKey) || 0) + 1);
    }

    return Array.from(dailyFailures.entries()).map(([date, count]) => ({
      date,
      count
    }));
  }

  private async evaluateAlertRule(rule: AlertRule, projectId: string): Promise<boolean> {
    // Simplified alert evaluation
    // In a real implementation, this would check the specific conditions
    return false; // Placeholder
  }

  private createAlert(rule: AlertRule, projectId: string): Alert {
    return {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ruleId: rule.id,
      projectId,
      type: rule.type,
      severity: 'medium', // Would be determined by the rule
      message: `Alert triggered: ${rule.name}`,
      data: {},
      timestamp: new Date(),
      acknowledged: false,
      resolved: false
    };
  }

  private async executeAlertActions(alert: Alert, rule: AlertRule): Promise<void> {
    // Execute alert actions (email, webhook, etc.)
    console.log(`Executing alert actions for ${alert.id}`);
  }

  private calculateSuccessRateScore(deployments: VercelDeployment[]): number {
    if (deployments.length === 0) return 100;
    
    const successful = deployments.filter(d => d.state === 'READY').length;
    return (successful / deployments.length) * 100;
  }

  private calculateBuildPerformanceScore(deployments: VercelDeployment[]): number {
    const buildTimes = deployments
      .filter(d => d.buildingAt && d.readyAt)
      .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
    
    if (buildTimes.length === 0) return 100;
    
    const averageTime = buildTimes.reduce((sum, time) => sum + time, 0) / buildTimes.length;
    
    // Score based on average build time (lower is better)
    if (averageTime < 60000) return 100; // Under 1 minute
    if (averageTime < 120000) return 80; // Under 2 minutes
    if (averageTime < 300000) return 60; // Under 5 minutes
    return 40; // Over 5 minutes
  }

  private calculateFrequencyScore(deployments: VercelDeployment[]): number {
    // Score based on deployment frequency (regular deployments are good)
    const daysWithDeployments = new Set(
      deployments.map(d => d.createdAt.toISOString().split('T')[0])
    ).size;
    
    const totalDays = 7; // Last 7 days
    return (daysWithDeployments / totalDays) * 100;
  }

  private calculateRecoveryScore(deployments: VercelDeployment[]): number {
    // Simplified recovery score
    // In a real implementation, this would analyze time between failures and fixes
    return 80; // Placeholder
  }

  private generateHealthRecommendations(factors: any[], deployments: VercelDeployment[]): string[] {
    const recommendations: string[] = [];
    
    const successFactor = factors.find(f => f.name === 'Success Rate');
    if (successFactor && successFactor.score < 80) {
      recommendations.push('Focus on improving deployment success rate');
    }
    
    const performanceFactor = factors.find(f => f.name === 'Build Performance');
    if (performanceFactor && performanceFactor.score < 70) {
      recommendations.push('Optimize build performance to reduce deployment times');
    }
    
    return recommendations;
  }
}

export default DeploymentAnalytics;