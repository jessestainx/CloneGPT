import type { VercelService } from './VercelService';
import type { DeploymentErrorHandler } from './DeploymentErrorHandler';

export interface DeploymentProvider {
  name: string;
  displayName: string;
  priority: number;
  available: boolean;
  features: {
    staticSites: boolean;
    serverlessFunctions: boolean;
    edgeFunctions: boolean;
    customDomains: boolean;
    environmentVariables: boolean;
    buildLogs: boolean;
    rollbacks: boolean;
  };
  limits: {
    buildTime: number; // minutes
    bandwidth: number; // GB/month
    sites: number;
    functions: number;
  };
  pricing: {
    free: boolean;
    paidPlans: Array<{
      name: string;
      price: number; // USD/month
      features: string[];
    }>;
  };
}

export interface DeploymentRequest {
  projectName: string;
  gitUrl: string;
  framework?: string;
  buildCommand?: string;
  outputDirectory?: string;
  environmentVariables?: Record<string, string>;
  customDomain?: string;
  target?: 'production' | 'preview';
}

export interface DeploymentResult {
  success: boolean;
  provider: string;
  deploymentId: string;
  url?: string;
  previewUrl?: string;
  buildLogs?: string[];
  error?: string;
  estimatedTime?: number;
  features: {
    customDomain: boolean;
    ssl: boolean;
    cdn: boolean;
    analytics: boolean;
  };
}

export interface FallbackStrategy {
  name: string;
  description: string;
  providers: string[];
  conditions: {
    errorTypes: string[];
    maxRetries: number;
    timeoutMinutes: number;
  };
  enabled: boolean;
}

/**
 * Alternative deployment service that provides fallback options
 * when Vercel deployment fails or is unavailable
 */
export class AlternativeDeployment {
  private vercelService: VercelService;
  private errorHandler: DeploymentErrorHandler;
  private providers = new Map<string, DeploymentProvider>();
  private fallbackStrategies: FallbackStrategy[] = [];
  private deploymentHistory = new Map<string, DeploymentResult[]>();

  constructor(vercelService: VercelService, errorHandler: DeploymentErrorHandler) {
    this.vercelService = vercelService;
    this.errorHandler = errorHandler;
    this.setupProviders();
    this.setupFallbackStrategies();
  }

  /**
   * Deploy with automatic fallback on failure
   */
  public async deployWithFallback(
    request: DeploymentRequest,
    options: {
      preferredProvider?: string;
      enableFallback?: boolean;
      maxAttempts?: number;
      timeout?: number;
    } = {}
  ): Promise<DeploymentResult> {
    const {
      preferredProvider = 'vercel',
      enableFallback = true,
      maxAttempts = 3,
      timeout = 600000 // 10 minutes
    } = options;

    let lastError: Error | undefined;
    const attemptedProviders: string[] = [];

    // Try preferred provider first
    if (this.providers.has(preferredProvider) && this.providers.get(preferredProvider)!.available) {
      try {
        const result = await this.deployToProvider(preferredProvider, request, timeout);
        this.recordDeployment(request.projectName, result);
        return result;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        attemptedProviders.push(preferredProvider);
        console.warn(`Deployment to ${preferredProvider} failed:`, error);
      }
    }

    // Try fallback providers if enabled
    if (enableFallback && attemptedProviders.length < maxAttempts) {
      const fallbackProviders = this.getFallbackProviders(preferredProvider, attemptedProviders);
      
      for (const provider of fallbackProviders) {
        if (attemptedProviders.length >= maxAttempts) break;
        
        try {
          console.log(`Attempting fallback deployment to ${provider}...`);
          const result = await this.deployToProvider(provider, request, timeout);
          result.provider = provider; // Ensure correct provider is recorded
          this.recordDeployment(request.projectName, result);
          return result;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
          attemptedProviders.push(provider);
          console.warn(`Fallback deployment to ${provider} failed:`, error);
        }
      }
    }

    // All attempts failed
    const failureResult: DeploymentResult = {
      success: false,
      provider: 'none',
      deploymentId: '',
      error: `All deployment attempts failed. Tried: ${attemptedProviders.join(', ')}. Last error: ${lastError?.message}`,
      features: {
        customDomain: false,
        ssl: false,
        cdn: false,
        analytics: false
      }
    };

    this.recordDeployment(request.projectName, failureResult);
    return failureResult;
  }

  /**
   * Get available deployment providers
   */
  public getAvailableProviders(): DeploymentProvider[] {
    return Array.from(this.providers.values())
      .filter(p => p.available)
      .sort((a, b) => a.priority - b.priority);
  }

  /**
   * Check provider availability
   */
  public async checkProviderAvailability(providerName: string): Promise<{
    available: boolean;
    latency?: number;
    error?: string;
    features: string[];
  }> {
    const provider = this.providers.get(providerName);
    
    if (!provider) {
      return {
        available: false,
        error: 'Provider not found',
        features: []
      };
    }

    const startTime = Date.now();
    
    try {
      // Perform health check based on provider
      await this.performProviderHealthCheck(providerName);
      
      const latency = Date.now() - startTime;
      
      return {
        available: true,
        latency,
        features: Object.entries(provider.features)
          .filter(([_, enabled]) => enabled)
          .map(([feature, _]) => feature)
      };
    } catch (error) {
      return {
        available: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        features: []
      };
    }
  }

  /**
   * Get deployment recommendations based on project requirements
   */
  public getDeploymentRecommendations(
    request: DeploymentRequest
  ): Array<{
    provider: string;
    score: number;
    reasons: string[];
    warnings: string[];
    estimatedCost: number;
  }> {
    const recommendations: Array<{
      provider: string;
      score: number;
      reasons: string[];
      warnings: string[];
      estimatedCost: number;
    }> = [];

    for (const provider of this.providers.values()) {
      if (!provider.available) continue;

      let score = 50; // Base score
      const reasons: string[] = [];
      const warnings: string[] = [];
      let estimatedCost = 0;

      // Framework compatibility
      if (this.isFrameworkSupported(provider.name, request.framework)) {
        score += 20;
        reasons.push(`Supports ${request.framework || 'static sites'}`);
      } else {
        score -= 10;
        warnings.push(`Limited ${request.framework} support`);
      }

      // Feature requirements
      if (request.customDomain && provider.features.customDomains) {
        score += 15;
        reasons.push('Supports custom domains');
      } else if (request.customDomain) {
        score -= 15;
        warnings.push('Custom domains not supported');
      }

      if (request.environmentVariables && provider.features.environmentVariables) {
        score += 10;
        reasons.push('Supports environment variables');
      }

      // Build requirements
      if (request.buildCommand && provider.features.buildLogs) {
        score += 5;
        reasons.push('Provides build logs');
      }

      // Cost estimation
      if (provider.pricing.free) {
        reasons.push('Free tier available');
      } else {
        estimatedCost = provider.pricing.paidPlans[0]?.price || 0;
        if (estimatedCost > 20) {
          warnings.push(`Higher cost: $${estimatedCost}/month`);
          score -= 5;
        }
      }

      // Provider reliability (based on history)
      const history = this.getProviderHistory(provider.name);
      if (history.successRate > 0.9) {
        score += 10;
        reasons.push('High reliability');
      } else if (history.successRate < 0.7) {
        score -= 10;
        warnings.push('Lower reliability');
      }

      recommendations.push({
        provider: provider.name,
        score: Math.max(0, Math.min(100, score)),
        reasons,
        warnings,
        estimatedCost
      });
    }

    return recommendations.sort((a, b) => b.score - a.score);
  }

  /**
   * Generate deployment code for manual deployment
   */
  public generateManualDeploymentCode(
    request: DeploymentRequest,
    provider: string
  ): {
    instructions: string;
    commands: string[];
    configFiles: Array<{
      filename: string;
      content: string;
    }>;
    notes: string[];
  } {
    const providerInfo = this.providers.get(provider);
    
    if (!providerInfo) {
      throw new Error(`Provider ${provider} not found`);
    }

    switch (provider) {
      case 'netlify':
        return this.generateNetlifyDeploymentCode(request);
      case 'github-pages':
        return this.generateGitHubPagesDeploymentCode(request);
      case 'aws-amplify':
        return this.generateAWSAmplifyDeploymentCode(request);
      case 'railway':
        return this.generateRailwayDeploymentCode(request);
      default:
        return this.generateGenericDeploymentCode(request, provider);
    }
  }

  /**
   * Get deployment history and statistics
   */
  public getDeploymentHistory(projectName?: string): {
    totalDeployments: number;
    successfulDeployments: number;
    failedDeployments: number;
    providerUsage: Record<string, number>;
    averageDeployTime: number;
    recentDeployments: Array<{
      projectName: string;
      provider: string;
      success: boolean;
      timestamp: Date;
      url?: string;
    }>;
  } {
    let allDeployments: Array<{ projectName: string; result: DeploymentResult; timestamp: Date }> = [];
    
    if (projectName) {
      const projectDeployments = this.deploymentHistory.get(projectName) || [];
      allDeployments = projectDeployments.map(result => ({
        projectName,
        result,
        timestamp: new Date() // In real implementation, this would be stored
      }));
    } else {
      for (const [name, deployments] of this.deploymentHistory.entries()) {
        allDeployments.push(...deployments.map(result => ({
          projectName: name,
          result,
          timestamp: new Date()
        })));
      }
    }

    const successful = allDeployments.filter(d => d.result.success).length;
    const failed = allDeployments.filter(d => !d.result.success).length;
    
    const providerUsage: Record<string, number> = {};
    for (const deployment of allDeployments) {
      const provider = deployment.result.provider;
      providerUsage[provider] = (providerUsage[provider] || 0) + 1;
    }

    const deployTimes = allDeployments
      .filter(d => d.result.estimatedTime)
      .map(d => d.result.estimatedTime!);
    
    const averageDeployTime = deployTimes.length > 0
      ? deployTimes.reduce((sum, time) => sum + time, 0) / deployTimes.length
      : 0;

    const recentDeployments = allDeployments
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10)
      .map(d => ({
        projectName: d.projectName,
        provider: d.result.provider,
        success: d.result.success,
        timestamp: d.timestamp,
        url: d.result.url
      }));

    return {
      totalDeployments: allDeployments.length,
      successfulDeployments: successful,
      failedDeployments: failed,
      providerUsage,
      averageDeployTime,
      recentDeployments
    };
  }

  // Private methods

  private async deployToProvider(
    providerName: string,
    request: DeploymentRequest,
    timeout: number
  ): Promise<DeploymentResult> {
    const provider = this.providers.get(providerName);
    
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`);
    }

    if (!provider.available) {
      throw new Error(`Provider ${providerName} is not available`);
    }

    const startTime = Date.now();

    try {
      let result: DeploymentResult;

      switch (providerName) {
        case 'vercel':
          result = await this.deployToVercel(request);
          break;
        case 'netlify':
          result = await this.deployToNetlify(request);
          break;
        case 'github-pages':
          result = await this.deployToGitHubPages(request);
          break;
        case 'aws-amplify':
          result = await this.deployToAWSAmplify(request);
          break;
        case 'railway':
          result = await this.deployToRailway(request);
          break;
        default:
          throw new Error(`Deployment to ${providerName} not implemented`);
      }

      result.estimatedTime = Date.now() - startTime;
      return result;

    } catch (error) {
      throw new Error(`Deployment to ${providerName} failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async deployToVercel(request: DeploymentRequest): Promise<DeploymentResult> {
    const response = await this.vercelService.deployProject({
      name: request.projectName,
      gitUrl: request.gitUrl,
      framework: request.framework,
      buildCommand: request.buildCommand,
      outputDirectory: request.outputDirectory,
      environmentVariables: request.environmentVariables,
      target: request.target
    });

    if (!response.success || !response.data) {
      throw new Error('Vercel deployment failed');
    }

    return {
      success: true,
      provider: 'vercel',
      deploymentId: response.data.id,
      url: response.data.url,
      features: {
        customDomain: true,
        ssl: true,
        cdn: true,
        analytics: true
      }
    };
  }

  private async deployToNetlify(request: DeploymentRequest): Promise<DeploymentResult> {
    // Mock Netlify deployment
    const deploymentId = `netlify_${Date.now()}`;
    const url = `https://${request.projectName}-${deploymentId.substring(-8)}.netlify.app`;

    // Simulate deployment process
    await this.delay(5000);

    return {
      success: true,
      provider: 'netlify',
      deploymentId,
      url,
      features: {
        customDomain: true,
        ssl: true,
        cdn: true,
        analytics: false
      }
    };
  }

  private async deployToGitHubPages(request: DeploymentRequest): Promise<DeploymentResult> {
    // Mock GitHub Pages deployment
    const deploymentId = `gh_pages_${Date.now()}`;
    const repoName = request.gitUrl.split('/').pop()?.replace('.git', '') || request.projectName;
    const url = `https://username.github.io/${repoName}`;

    await this.delay(3000);

    return {
      success: true,
      provider: 'github-pages',
      deploymentId,
      url,
      features: {
        customDomain: true,
        ssl: true,
        cdn: false,
        analytics: false
      }
    };
  }

  private async deployToAWSAmplify(request: DeploymentRequest): Promise<DeploymentResult> {
    // Mock AWS Amplify deployment
    const deploymentId = `amplify_${Date.now()}`;
    const url = `https://${request.projectName}.amplifyapp.com`;

    await this.delay(8000);

    return {
      success: true,
      provider: 'aws-amplify',
      deploymentId,
      url,
      features: {
        customDomain: true,
        ssl: true,
        cdn: true,
        analytics: true
      }
    };
  }

  private async deployToRailway(request: DeploymentRequest): Promise<DeploymentResult> {
    // Mock Railway deployment
    const deploymentId = `railway_${Date.now()}`;
    const url = `https://${request.projectName}.up.railway.app`;

    await this.delay(6000);

    return {
      success: true,
      provider: 'railway',
      deploymentId,
      url,
      features: {
        customDomain: true,
        ssl: true,
        cdn: false,
        analytics: false
      }
    };
  }

  private getFallbackProviders(preferredProvider: string, attempted: string[]): string[] {
    const strategy = this.fallbackStrategies.find(s => s.enabled);
    
    if (!strategy) {
      // Default fallback order
      const defaultOrder = ['netlify', 'github-pages', 'aws-amplify', 'railway'];
      return defaultOrder.filter(p => 
        p !== preferredProvider && 
        !attempted.includes(p) && 
        this.providers.get(p)?.available
      );
    }

    return strategy.providers.filter(p => 
      p !== preferredProvider && 
      !attempted.includes(p) && 
      this.providers.get(p)?.available
    );
  }

  private async performProviderHealthCheck(providerName: string): Promise<void> {
    switch (providerName) {
      case 'vercel':
        await this.vercelService.getCurrentUser();
        break;
      case 'netlify':
      case 'github-pages':
      case 'aws-amplify':
      case 'railway':
        // Mock health checks
        await this.delay(100);
        if (Math.random() < 0.05) { // 5% chance of failure
          throw new Error(`${providerName} is temporarily unavailable`);
        }
        break;
      default:
        throw new Error(`Health check not implemented for ${providerName}`);
    }
  }

  private isFrameworkSupported(providerName: string, framework?: string): boolean {
    if (!framework) return true; // Static sites are supported everywhere

    const supportMatrix: Record<string, string[]> = {
      vercel: ['nextjs', 'react', 'vue', 'nuxt', 'svelte', 'angular', 'gatsby'],
      netlify: ['react', 'vue', 'angular', 'gatsby', 'hugo', 'jekyll'],
      'github-pages': ['jekyll', 'react', 'vue', 'angular'],
      'aws-amplify': ['react', 'vue', 'angular', 'nextjs'],
      railway: ['nextjs', 'react', 'vue', 'express', 'fastify']
    };

    return supportMatrix[providerName]?.includes(framework.toLowerCase()) || false;
  }

  private getProviderHistory(providerName: string): { successRate: number; totalDeployments: number } {
    let totalDeployments = 0;
    let successfulDeployments = 0;

    for (const deployments of this.deploymentHistory.values()) {
      for (const deployment of deployments) {
        if (deployment.provider === providerName) {
          totalDeployments++;
          if (deployment.success) {
            successfulDeployments++;
          }
        }
      }
    }

    return {
      successRate: totalDeployments > 0 ? successfulDeployments / totalDeployments : 1,
      totalDeployments
    };
  }

  private recordDeployment(projectName: string, result: DeploymentResult): void {
    const history = this.deploymentHistory.get(projectName) || [];
    history.push(result);
    
    // Keep only last 50 deployments per project
    if (history.length > 50) {
      history.splice(0, history.length - 50);
    }
    
    this.deploymentHistory.set(projectName, history);
  }

  private generateNetlifyDeploymentCode(request: DeploymentRequest) {
    return {
      instructions: `Deploy ${request.projectName} to Netlify`,
      commands: [
        'npm install -g netlify-cli',
        'netlify login',
        'netlify init',
        'netlify deploy --prod'
      ],
      configFiles: [
        {
          filename: 'netlify.toml',
          content: `[build]
  command = "${request.buildCommand || 'npm run build'}"
  publish = "${request.outputDirectory || 'dist'}"

[build.environment]
${Object.entries(request.environmentVariables || {})
  .map(([key, value]) => `  ${key} = "${value}"`)
  .join('\n')}`
        }
      ],
      notes: [
        'Make sure your repository is connected to Netlify',
        'Configure environment variables in Netlify dashboard',
        'Custom domains can be configured in site settings'
      ]
    };
  }

  private generateGitHubPagesDeploymentCode(request: DeploymentRequest) {
    return {
      instructions: `Deploy ${request.projectName} to GitHub Pages`,
      commands: [
        'npm install -g gh-pages',
        `npm run build`,
        `gh-pages -d ${request.outputDirectory || 'dist'}`
      ],
      configFiles: [
        {
          filename: '.github/workflows/deploy.yml',
          content: `name: Deploy to GitHub Pages

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '18'
    - name: Install dependencies
      run: npm ci
    - name: Build
      run: ${request.buildCommand || 'npm run build'}
    - name: Deploy
      uses: peaceiris/actions-gh-pages@v3
      with:
        github_token: \${{ secrets.GITHUB_TOKEN }}
        publish_dir: ./${request.outputDirectory || 'dist'}`
        }
      ],
      notes: [
        'Enable GitHub Pages in repository settings',
        'Set source to gh-pages branch',
        'Custom domains require CNAME file in output directory'
      ]
    };
  }

  private generateAWSAmplifyDeploymentCode(request: DeploymentRequest) {
    return {
      instructions: `Deploy ${request.projectName} to AWS Amplify`,
      commands: [
        'npm install -g @aws-amplify/cli',
        'amplify configure',
        'amplify init',
        'amplify add hosting',
        'amplify publish'
      ],
      configFiles: [
        {
          filename: 'amplify.yml',
          content: `version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - ${request.buildCommand || 'npm run build'}
  artifacts:
    baseDirectory: ${request.outputDirectory || 'dist'}
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*`
        }
      ],
      notes: [
        'Configure AWS credentials',
        'Connect your Git repository in Amplify console',
        'Environment variables can be set in Amplify console'
      ]
    };
  }

  private generateRailwayDeploymentCode(request: DeploymentRequest) {
    return {
      instructions: `Deploy ${request.projectName} to Railway`,
      commands: [
        'npm install -g @railway/cli',
        'railway login',
        'railway init',
        'railway up'
      ],
      configFiles: [
        {
          filename: 'railway.json',
          content: JSON.stringify({
            build: {
              command: request.buildCommand || 'npm run build'
            },
            deploy: {
              startCommand: 'npm start',
              healthcheckPath: '/'
            }
          }, null, 2)
        }
      ],
      notes: [
        'Connect your GitHub repository to Railway',
        'Configure environment variables in Railway dashboard',
        'Custom domains available on paid plans'
      ]
    };
  }

  private generateGenericDeploymentCode(request: DeploymentRequest, provider: string) {
    return {
      instructions: `Manual deployment instructions for ${provider}`,
      commands: [
        `# Build your project`,
        request.buildCommand || 'npm run build',
        `# Upload ${request.outputDirectory || 'dist'} directory to ${provider}`
      ],
      configFiles: [],
      notes: [
        `Refer to ${provider} documentation for specific deployment steps`,
        'Configure environment variables as needed',
        'Set up custom domain if required'
      ]
    };
  }

  private setupProviders(): void {
    this.providers.set('vercel', {
      name: 'vercel',
      displayName: 'Vercel',
      priority: 1,
      available: true,
      features: {
        staticSites: true,
        serverlessFunctions: true,
        edgeFunctions: true,
        customDomains: true,
        environmentVariables: true,
        buildLogs: true,
        rollbacks: true
      },
      limits: {
        buildTime: 45,
        bandwidth: 100,
        sites: 100,
        functions: 12
      },
      pricing: {
        free: true,
        paidPlans: [
          { name: 'Pro', price: 20, features: ['Custom domains', 'Analytics', 'Team collaboration'] },
          { name: 'Enterprise', price: 400, features: ['Advanced security', 'SLA', 'Priority support'] }
        ]
      }
    });

    this.providers.set('netlify', {
      name: 'netlify',
      displayName: 'Netlify',
      priority: 2,
      available: true,
      features: {
        staticSites: true,
        serverlessFunctions: true,
        edgeFunctions: false,
        customDomains: true,
        environmentVariables: true,
        buildLogs: true,
        rollbacks: true
      },
      limits: {
        buildTime: 15,
        bandwidth: 100,
        sites: 500,
        functions: 125000
      },
      pricing: {
        free: true,
        paidPlans: [
          { name: 'Pro', price: 19, features: ['Form handling', 'Identity', 'Analytics'] },
          { name: 'Business', price: 99, features: ['Role-based access', 'Audit log'] }
        ]
      }
    });

    this.providers.set('github-pages', {
      name: 'github-pages',
      displayName: 'GitHub Pages',
      priority: 3,
      available: true,
      features: {
        staticSites: true,
        serverlessFunctions: false,
        edgeFunctions: false,
        customDomains: true,
        environmentVariables: false,
        buildLogs: true,
        rollbacks: false
      },
      limits: {
        buildTime: 10,
        bandwidth: 100,
        sites: 1,
        functions: 0
      },
      pricing: {
        free: true,
        paidPlans: []
      }
    });

    this.providers.set('aws-amplify', {
      name: 'aws-amplify',
      displayName: 'AWS Amplify',
      priority: 4,
      available: true,
      features: {
        staticSites: true,
        serverlessFunctions: true,
        edgeFunctions: false,
        customDomains: true,
        environmentVariables: true,
        buildLogs: true,
        rollbacks: true
      },
      limits: {
        buildTime: 30,
        bandwidth: 15,
        sites: 1000,
        functions: 1000
      },
      pricing: {
        free: true,
        paidPlans: [
          { name: 'Pay-as-you-go', price: 0, features: ['$0.01 per build minute', '$0.15/GB served'] }
        ]
      }
    });

    this.providers.set('railway', {
      name: 'railway',
      displayName: 'Railway',
      priority: 5,
      available: true,
      features: {
        staticSites: true,
        serverlessFunctions: false,
        edgeFunctions: false,
        customDomains: true,
        environmentVariables: true,
        buildLogs: true,
        rollbacks: true
      },
      limits: {
        buildTime: 30,
        bandwidth: 100,
        sites: 100,
        functions: 0
      },
      pricing: {
        free: true,
        paidPlans: [
          { name: 'Developer', price: 5, features: ['Custom domains', 'Increased usage'] },
          { name: 'Team', price: 20, features: ['Team collaboration', 'Priority support'] }
        ]
      }
    });
  }

  private setupFallbackStrategies(): void {
    this.fallbackStrategies = [
      {
        name: 'standard-fallback',
        description: 'Standard fallback strategy for most deployment failures',
        providers: ['netlify', 'github-pages', 'aws-amplify'],
        conditions: {
          errorTypes: ['build', 'timeout', 'resource'],
          maxRetries: 2,
          timeoutMinutes: 10
        },
        enabled: true
      },
      {
        name: 'static-only-fallback',
        description: 'Fallback for static sites only',
        providers: ['github-pages', 'netlify'],
        conditions: {
          errorTypes: ['serverless', 'function'],
          maxRetries: 1,
          timeoutMinutes: 5
        },
        enabled: true
      }
    ];
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default AlternativeDeployment;