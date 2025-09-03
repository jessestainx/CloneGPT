/**
 * Vercel Mock Service
 * 
 * Provides realistic mock responses for Vercel API operations
 * Used for development and testing when real Vercel integration is not available
 */

import { BaseIntegration } from '../base/BaseIntegration';
import type {
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  VercelConfig
} from '../base/types';
import type { DeploymentIntegration } from '../base/interfaces';
import type {
  VercelProject,
  VercelDeployment,
  VercelDomain,
  VercelTeam
} from '../vercel/VercelService';

export class VercelMock extends BaseIntegration implements DeploymentIntegration {
  private mockProjects = new Map<string, VercelProject>();
  private mockDeployments = new Map<string, VercelDeployment>();
  private mockDomains = new Map<string, VercelDomain[]>();
  private deploymentCounter = 0;
  private projectCounter = 0;

  constructor(provider: 'vercel', config: VercelConfig) {
    super(provider, config);
    this.initializeMockData();
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('connected');
    console.log('🎭 Vercel mock service initialized');
    
    // Simulate initialization delay
    await this.delay(500);
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    // Mock always validates successfully
    return {
      valid: true,
      errors: []
    };
  }

  protected async performHealthCheck(): Promise<void> {
    // Mock health check always passes
    await this.delay(100);
  }

  // DeploymentIntegration Interface Implementation

  public async deployProject(params: {
    name: string;
    gitUrl: string;
    framework?: string;
    buildCommand?: string;
    outputDirectory?: string;
    environmentVariables?: Record<string, string>;
    target?: 'production' | 'preview';
  }): Promise<IntegrationResponse<{
    id: string;
    url: string;
    status: 'pending' | 'building' | 'ready' | 'error';
  }>> {
    return this.executeWithRetry(async () => {
      await this.delay(1000); // Simulate API call delay

      const deploymentId = `dpl_mock_${++this.deploymentCounter}_${Date.now()}`;
      const projectName = params.name.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const url = `https://${projectName}-${deploymentId.slice(-8)}.vercel.app`;

      // Create mock deployment
      const deployment: VercelDeployment = {
        id: deploymentId,
        url,
        projectId: `prj_mock_${projectName}`,
        name: params.name,
        source: 'git',
        state: 'BUILDING',
        type: 'LAMBDAS',
        target: params.target || 'production',
        gitSource: {
          type: 'github',
          repo: this.extractRepoFromUrl(params.gitUrl),
          ref: 'main',
          sha: this.generateMockSha()
        },
        createdAt: new Date(),
        buildingAt: new Date()
      };

      this.mockDeployments.set(deploymentId, deployment);

      // Simulate deployment progression
      this.simulateDeploymentProgress(deploymentId);

      console.log(`🎭 Mock deployment started: ${deploymentId}`);

      return {
        id: deploymentId,
        url,
        status: 'building'
      };
    }, 'deployProject', { name: params.name });
  }

  public async getDeploymentStatus(deploymentId: string): Promise<IntegrationResponse<{
    id: string;
    status: 'pending' | 'building' | 'ready' | 'error';
    url?: string;
    logs?: string[];
    createdAt: Date;
    readyAt?: Date;
  }>> {
    return this.executeWithRetry(async () => {
      await this.delay(200);

      const deployment = this.mockDeployments.get(deploymentId);
      if (!deployment) {
        throw new Error(`Deployment not found: ${deploymentId}`);
      }

      const logs = this.generateMockLogs(deployment);
      
      return {
        id: deployment.id,
        status: this.mapDeploymentState(deployment.state),
        url: deployment.url,
        logs,
        createdAt: deployment.createdAt,
        readyAt: deployment.readyAt
      };
    }, 'getDeploymentStatus', { deploymentId });
  }

  public async addDomain(projectId: string, domain: string): Promise<IntegrationResponse<{
    domain: string;
    verified: boolean;
  }>> {
    return this.executeWithRetry(async () => {
      await this.delay(500);

      const mockDomain: VercelDomain = {
        name: domain,
        verified: Math.random() > 0.3, // 70% chance of being verified
        configuredBy: 'CNAME',
        creator: {
          uid: 'usr_mock_user',
          email: 'demo@clonegpt.com',
          username: 'demo-user'
        },
        suffix: false,
        aliases: [],
        certs: [],
        createdAt: new Date()
      };

      const projectDomains = this.mockDomains.get(projectId) || [];
      projectDomains.push(mockDomain);
      this.mockDomains.set(projectId, projectDomains);

      console.log(`🎭 Mock domain added: ${domain} to project ${projectId}`);

      return {
        domain: mockDomain.name,
        verified: mockDomain.verified
      };
    }, 'addDomain', { projectId, domain });
  }

  // Additional Vercel methods

  public async createProject(
    name: string,
    options: {
      framework?: string;
      buildCommand?: string;
      outputDirectory?: string;
      devCommand?: string;
      installCommand?: string;
      environmentVariables?: Record<string, string>;
    } = {}
  ): Promise<IntegrationResponse<VercelProject>> {
    return this.executeWithRetry(async () => {
      await this.delay(800);

      const projectId = `prj_mock_${++this.projectCounter}_${Date.now()}`;
      const project: VercelProject = {
        id: projectId,
        name,
        accountId: 'acc_mock_account',
        framework: options.framework,
        buildCommand: options.buildCommand,
        outputDirectory: options.outputDirectory,
        devCommand: options.devCommand,
        publicSource: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      this.mockProjects.set(projectId, project);

      console.log(`🎭 Mock project created: ${name} (${projectId})`);

      return project;
    }, 'createProject', { name });
  }

  public async getProject(projectId: string): Promise<IntegrationResponse<VercelProject>> {
    return this.executeWithRetry(async () => {
      await this.delay(200);

      const project = this.mockProjects.get(projectId);
      if (!project) {
        throw new Error(`Project not found: ${projectId}`);
      }

      return project;
    }, 'getProject', { projectId });
  }

  public async listProjects(): Promise<IntegrationResponse<VercelProject[]>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      return Array.from(this.mockProjects.values());
    }, 'listProjects');
  }

  public async deleteProject(projectId: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delay(500);

      this.mockProjects.delete(projectId);
      this.mockDomains.delete(projectId);

      console.log(`🎭 Mock project deleted: ${projectId}`);
    }, 'deleteProject', { projectId });
  }

  public async listDeployments(
    projectId?: string
  ): Promise<IntegrationResponse<VercelDeployment[]>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      let deployments = Array.from(this.mockDeployments.values());
      
      if (projectId) {
        deployments = deployments.filter(d => d.projectId === projectId);
      }

      return deployments.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }, 'listDeployments', { projectId });
  }

  public async cancelDeployment(deploymentId: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      const deployment = this.mockDeployments.get(deploymentId);
      if (deployment) {
        deployment.state = 'CANCELED';
        console.log(`🎭 Mock deployment canceled: ${deploymentId}`);
      }
    }, 'cancelDeployment', { deploymentId });
  }

  public async getDeploymentLogs(deploymentId: string): Promise<IntegrationResponse<string[]>> {
    return this.executeWithRetry(async () => {
      await this.delay(400);

      const deployment = this.mockDeployments.get(deploymentId);
      if (!deployment) {
        throw new Error(`Deployment not found: ${deploymentId}`);
      }

      return this.generateMockLogs(deployment);
    }, 'getDeploymentLogs', { deploymentId });
  }

  public async getCurrentUser(): Promise<IntegrationResponse<{
    id: string;
    email: string;
    name: string;
    username: string;
    avatar?: string;
  }>> {
    return this.executeWithRetry(async () => {
      await this.delay(200);

      return {
        id: 'usr_mock_user',
        email: 'demo@clonegpt.com',
        name: 'Demo User',
        username: 'demo-user',
        avatar: 'https://avatar.vercel.sh/demo-user'
      };
    }, 'getCurrentUser');
  }

  public async listTeams(): Promise<IntegrationResponse<VercelTeam[]>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      const mockTeams: VercelTeam[] = [
        {
          id: 'team_mock_personal',
          slug: 'personal',
          name: 'Personal Account',
          creatorId: 'usr_mock_user',
          created: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
          avatar: 'https://avatar.vercel.sh/personal'
        },
        {
          id: 'team_mock_company',
          slug: 'clonegpt-team',
          name: 'CloneGPT Team',
          creatorId: 'usr_mock_user',
          created: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
          avatar: 'https://avatar.vercel.sh/clonegpt-team'
        }
      ];

      return mockTeams;
    }, 'listTeams');
  }

  // Environment variables (mock)
  public async setEnvironmentVariables(
    projectId: string,
    variables: Record<string, string>
  ): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delay(600);
      
      console.log(`🎭 Mock environment variables set for project ${projectId}:`, Object.keys(variables));
    }, 'setEnvironmentVariables', { projectId, variableCount: Object.keys(variables).length });
  }

  public async getEnvironmentVariables(projectId: string): Promise<IntegrationResponse<Array<{
    key: string;
    value: string;
    target: string[];
    updatedAt: Date;
    createdAt: Date;
  }>>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      const mockEnvVars = [
        {
          key: 'NODE_ENV',
          value: 'production',
          target: ['production'],
          updatedAt: new Date(),
          createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        },
        {
          key: 'DATABASE_URL',
          value: 'postgresql://***',
          target: ['production', 'preview'],
          updatedAt: new Date(),
          createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        },
        {
          key: 'NEXTAUTH_SECRET',
          value: '***',
          target: ['production', 'preview', 'development'],
          updatedAt: new Date(),
          createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      ];

      return mockEnvVars;
    }, 'getEnvironmentVariables', { projectId });
  }

  // Domain management (mock)
  public async listDomains(projectId: string): Promise<IntegrationResponse<VercelDomain[]>> {
    return this.executeWithRetry(async () => {
      await this.delay(300);

      return this.mockDomains.get(projectId) || [];
    }, 'listDomains', { projectId });
  }

  public async removeDomain(projectId: string, domain: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delay(400);

      const domains = this.mockDomains.get(projectId) || [];
      const filtered = domains.filter(d => d.name !== domain);
      this.mockDomains.set(projectId, filtered);

      console.log(`🎭 Mock domain removed: ${domain} from project ${projectId}`);
    }, 'removeDomain', { projectId, domain });
  }

  public async verifyDomain(projectId: string, domain: string): Promise<IntegrationResponse<{
    verified: boolean;
    verification?: Array<{
      type: string;
      domain: string;
      value: string;
      reason: string;
    }>;
  }>> {
    return this.executeWithRetry(async () => {
      await this.delay(800);

      const verified = Math.random() > 0.2; // 80% chance of verification success

      const result = {
        verified,
        verification: verified ? undefined : [
          {
            type: 'TXT',
            domain: `_vercel.${domain}`,
            value: 'vc-domain-verify=mock-verification-token',
            reason: 'Domain verification pending'
          }
        ]
      };

      console.log(`🎭 Mock domain verification: ${domain} - ${verified ? 'verified' : 'pending'}`);

      return result;
    }, 'verifyDomain', { projectId, domain });
  }

  // Webhook handling (mock)
  public validateWebhook(payload: string, signature: string): boolean {
    // Mock webhook validation always passes
    return true;
  }

  public async processWebhook(payload: any): Promise<void> {
    console.log('🎭 Mock webhook processed:', payload.type);
    
    // Emit mock webhook events
    this.emit('webhook-received', {
      provider: this.provider,
      eventType: payload.type,
      eventId: payload.id || `mock_${Date.now()}`
    });
  }

  public getWebhookUrl(): string {
    return `${process.env.NEXTAUTH_URL}/api/webhooks/vercel`;
  }

  // Private helper methods

  private initializeMockData(): void {
    // Create some initial mock projects
    const demoProjects = [
      {
        name: 'demo-ecommerce',
        framework: 'nextjs' as const,
        description: 'Demo e-commerce platform'
      },
      {
        name: 'demo-blog',
        framework: 'nextjs' as const,
        description: 'Demo blog application'
      }
    ];

    demoProjects.forEach((project, index) => {
      const projectId = `prj_mock_demo_${index + 1}`;
      const mockProject: VercelProject = {
        id: projectId,
        name: project.name,
        accountId: 'acc_mock_account',
        framework: project.framework,
        publicSource: true,
        createdAt: new Date(Date.now() - (index + 1) * 24 * 60 * 60 * 1000),
        updatedAt: new Date(Date.now() - index * 60 * 60 * 1000)
      };

      this.mockProjects.set(projectId, mockProject);
    });

    console.log(`🎭 Initialized ${demoProjects.length} mock projects`);
  }

  private simulateDeploymentProgress(deploymentId: string): void {
    const deployment = this.mockDeployments.get(deploymentId);
    if (!deployment) return;

    // Simulate deployment stages
    const stages = [
      { state: 'BUILDING', delay: 2000 },
      { state: 'READY', delay: 8000 }
    ];

    stages.forEach((stage, index) => {
      setTimeout(() => {
        if (this.mockDeployments.has(deploymentId)) {
          deployment.state = stage.state as any;
          
          if (stage.state === 'READY') {
            deployment.readyAt = new Date();
            console.log(`🎭 Mock deployment completed: ${deploymentId}`);
          }
        }
      }, stage.delay);
    });
  }

  private generateMockLogs(deployment: VercelDeployment): string[] {
    const logs = [
      `[${new Date().toISOString()}] Cloning repository...`,
      `[${new Date().toISOString()}] Installing dependencies...`,
      `[${new Date().toISOString()}] Running build command...`,
    ];

    if (deployment.state === 'BUILDING') {
      logs.push(`[${new Date().toISOString()}] Building application...`);
    } else if (deployment.state === 'READY') {
      logs.push(
        `[${new Date().toISOString()}] Build completed successfully`,
        `[${new Date().toISOString()}] Deployment ready at ${deployment.url}`
      );
    } else if (deployment.state === 'ERROR') {
      logs.push(`[${new Date().toISOString()}] Build failed: Mock error for testing`);
    }

    return logs;
  }

  private extractRepoFromUrl(gitUrl: string): string {
    const match = gitUrl.match(/github\.com[\/:]([^\/]+\/[^\/]+?)(?:\.git)?$/);
    return match ? match[1] : 'mock-user/mock-repo';
  }

  private generateMockSha(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  private mapDeploymentState(state: string): 'pending' | 'building' | 'ready' | 'error' {
    switch (state) {
      case 'INITIALIZING':
      case 'QUEUED':
        return 'pending';
      case 'BUILDING':
        return 'building';
      case 'READY':
        return 'ready';
      case 'ERROR':
      case 'CANCELED':
        return 'error';
      default:
        return 'pending';
    }
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Mock-specific methods for testing

  public getMockProjects(): Map<string, VercelProject> {
    return this.mockProjects;
  }

  public getMockDeployments(): Map<string, VercelDeployment> {
    return this.mockDeployments;
  }

  public simulateDeploymentError(deploymentId: string): void {
    const deployment = this.mockDeployments.get(deploymentId);
    if (deployment) {
      deployment.state = 'ERROR';
      console.log(`🎭 Mock deployment error simulated: ${deploymentId}`);
    }
  }

  public simulateDeploymentSuccess(deploymentId: string): void {
    const deployment = this.mockDeployments.get(deploymentId);
    if (deployment) {
      deployment.state = 'READY';
      deployment.readyAt = new Date();
      console.log(`🎭 Mock deployment success simulated: ${deploymentId}`);
    }
  }

  public clearMockData(): void {
    this.mockProjects.clear();
    this.mockDeployments.clear();
    this.mockDomains.clear();
    this.deploymentCounter = 0;
    this.projectCounter = 0;
    console.log('🎭 Mock data cleared');
  }
}

export default VercelMock;