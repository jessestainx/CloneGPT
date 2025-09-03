import { AxiosRequestConfig } from 'axios';
import { HttpIntegration } from '../base/HttpIntegration';
import type {
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  VercelConfig
} from '../base/types';
import type { DeploymentIntegration } from '../base/interfaces';

export interface VercelProject {
  id: string;
  name: string;
  accountId: string;
  framework?: string;
  devCommand?: string;
  buildCommand?: string;
  outputDirectory?: string;
  publicSource?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface VercelDeployment {
  id: string;
  url: string;
  projectId: string;
  name: string;
  source: 'git' | 'cli' | 'import';
  state: 'BUILDING' | 'ERROR' | 'INITIALIZING' | 'QUEUED' | 'READY' | 'CANCELED';
  type: 'LAMBDAS';
  target?: 'production' | 'staging';
  gitSource?: {
    type: 'github' | 'gitlab' | 'bitbucket';
    repo: string;
    ref: string;
    sha: string;
  };
  createdAt: Date;
  buildingAt?: Date;
  readyAt?: Date;
}

export interface VercelDomain {
  name: string;
  verified: boolean;
  verification?: Array<{
    type: string;
    domain: string;
    value: string;
    reason: string;
  }>;
  configuredBy?: 'CNAME' | 'A' | 'http';
  nameservers?: string[];
  intendedNameservers?: string[];
  creator: {
    uid: string;
    email: string;
    username: string;
  };
  suffix: boolean;
  aliases: string[];
  certs: Array<{
    uid: string;
    created: Date;
    expiration: Date;
    autoRenew: boolean;
  }>;
  createdAt: Date;
}

export interface VercelBuildLog {
  object: 'list';
  data: Array<{
    object: 'build-log';
    message: string;
    timestamp: number;
    type: 'stdout' | 'stderr';
    source: 'build' | 'external';
  }>;
}

export interface VercelTeam {
  id: string;
  slug: string;
  name: string;
  creatorId: string;
  created: Date;
  avatar?: string;
}

/**
 * Vercel integration service
 * Handles project deployment, monitoring, domain management, and build logs
 */
export class VercelService extends HttpIntegration implements DeploymentIntegration {
  private token: string;
  private teamId?: string;
  private defaultTeamId?: string;

  constructor(provider: 'vercel', config: VercelConfig) {
    super(provider, config);
    
    this.token = config.token;
    this.teamId = config.teamId;
    this.defaultTeamId = config.defaultTeamId;
  }

  protected getDefaultBaseUrl(): string {
    return 'https://api.vercel.com';
  }

  protected addAuthHeaders(config: AxiosRequestConfig): void {
    if (!config.headers) {
      config.headers = {};
    }
    
    config.headers['Authorization'] = `Bearer ${this.token}`;
    config.headers['Content-Type'] = 'application/json';
    
    // Add team ID if specified
    if (this.teamId) {
      config.params = { ...config.params, teamId: this.teamId };
    }
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('disconnected');
    
    try {
      // Test the connection by getting user info
      await this.testConnection();
      
      this.setStatus('connected');
      console.log('✅ Vercel service initialized successfully');
      
    } catch (error) {
      this.setStatus('error');
      console.error('❌ Failed to initialize Vercel service:', error);
      throw error;
    }
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const errors: Array<{ field: string; message: string }> = [];
    const vercelConfig = config as VercelConfig;

    if (!vercelConfig.token) {
      errors.push({ field: 'token', message: 'Vercel token is required' });
    }

    // Validate token format (should start with vercel token prefix)
    if (vercelConfig.token && !vercelConfig.token.startsWith('vercel_')) {
      errors.push({ 
        field: 'token', 
        message: 'Invalid Vercel token format. Token should start with "vercel_"' 
      });
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  protected async performHealthCheck(): Promise<void> {
    await this.testConnection();
  }

  private async testConnection(): Promise<void> {
    try {
      await this.get('/v2/user');
    } catch (error: any) {
      if (error.response?.status === 401) {
        throw new Error('Invalid Vercel token');
      } else if (error.response?.status === 403) {
        throw new Error('Vercel token has insufficient permissions');
      } else if (error.code === 'ENOTFOUND') {
        throw new Error('Cannot connect to Vercel API');
      }
      throw error;
    }
  }

  // Deployment Integration Interface Implementation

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
      // First, create or get the project
      const project = await this.createOrGetProject(params.name, {
        framework: params.framework,
        buildCommand: params.buildCommand,
        outputDirectory: params.outputDirectory,
        environmentVariables: params.environmentVariables
      });

      if (!project.success || !project.data) {
        throw new Error('Failed to create or get project');
      }

      // Create deployment
      const deploymentResponse = await this.post('/v13/deployments', {
        name: params.name,
        project: project.data.id,
        target: params.target || 'production',
        gitSource: {
          type: 'github',
          repo: this.extractRepoFromUrl(params.gitUrl),
          ref: 'main'
        }
      });

      return {
        id: deploymentResponse.id,
        url: deploymentResponse.url,
        status: this.mapDeploymentState(deploymentResponse.readyState)
      };
    }, 'deployProject', { name: params.name, gitUrl: params.gitUrl });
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
      const response = await this.get(`/v13/deployments/${deploymentId}`);
      
      // Get build logs if deployment is building or has errors
      let logs: string[] | undefined;
      if (response.readyState === 'BUILDING' || response.readyState === 'ERROR') {
        try {
          const logsResponse = await this.getDeploymentLogs(deploymentId);
          if (logsResponse.success && logsResponse.data) {
            logs = logsResponse.data;
          }
        } catch (error) {
          // Logs might not be available yet, that's okay
          console.warn('Could not fetch deployment logs:', error);
        }
      }

      return {
        id: response.uid,
        status: this.mapDeploymentState(response.readyState),
        url: response.url ? `https://${response.url}` : undefined,
        logs,
        createdAt: new Date(response.createdAt),
        readyAt: response.readyAt ? new Date(response.readyAt) : undefined
      };
    }, 'getDeploymentStatus', { deploymentId });
  }

  public async addDomain(projectId: string, domain: string): Promise<IntegrationResponse<{
    domain: string;
    verified: boolean;
  }>> {
    return this.executeWithRetry(async () => {
      const response = await this.post(`/v9/projects/${projectId}/domains`, {
        name: domain
      });

      return {
        domain: response.name,
        verified: response.verified
      };
    }, 'addDomain', { projectId, domain });
  }

  // Additional Vercel-specific methods

  public async createProject(
    name: string,
    options: {
      framework?: string;
      buildCommand?: string;
      outputDirectory?: string;
      devCommand?: string;
      installCommand?: string;
      environmentVariables?: Record<string, string>;
      gitRepository?: {
        type: 'github' | 'gitlab' | 'bitbucket';
        repo: string;
      };
    } = {}
  ): Promise<IntegrationResponse<VercelProject>> {
    return this.executeWithRetry(async () => {
      const projectData: any = {
        name,
        framework: options.framework,
        buildCommand: options.buildCommand,
        outputDirectory: options.outputDirectory,
        devCommand: options.devCommand,
        installCommand: options.installCommand
      };

      if (options.gitRepository) {
        projectData.gitRepository = options.gitRepository;
      }

      const response = await this.post('/v10/projects', projectData);

      // Set environment variables if provided
      if (options.environmentVariables) {
        await this.setEnvironmentVariables(response.id, options.environmentVariables);
      }

      return this.mapProject(response);
    }, 'createProject', { name });
  }

  public async getProject(projectId: string): Promise<IntegrationResponse<VercelProject>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/v9/projects/${projectId}`);
      return this.mapProject(response);
    }, 'getProject', { projectId });
  }

  public async listProjects(options: {
    limit?: number;
    since?: Date;
    until?: Date;
  } = {}): Promise<IntegrationResponse<VercelProject[]>> {
    return this.executeWithRetry(async () => {
      const params: any = {
        limit: options.limit || 20
      };

      if (options.since) params.since = options.since.getTime();
      if (options.until) params.until = options.until.getTime();

      const response = await this.get('/v9/projects', params);
      return response.projects.map((project: any) => this.mapProject(project));
    }, 'listProjects');
  }

  public async deleteProject(projectId: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delete(`/v9/projects/${projectId}`);
    }, 'deleteProject', { projectId });
  }

  public async listDeployments(
    projectId?: string,
    options: {
      limit?: number;
      since?: Date;
      until?: Date;
      state?: 'BUILDING' | 'ERROR' | 'INITIALIZING' | 'QUEUED' | 'READY' | 'CANCELED';
    } = {}
  ): Promise<IntegrationResponse<VercelDeployment[]>> {
    return this.executeWithRetry(async () => {
      const params: any = {
        limit: options.limit || 20
      };

      if (projectId) params.projectId = projectId;
      if (options.since) params.since = options.since.getTime();
      if (options.until) params.until = options.until.getTime();
      if (options.state) params.state = options.state;

      const response = await this.get('/v6/deployments', params);
      return response.deployments.map((deployment: any) => this.mapDeployment(deployment));
    }, 'listDeployments', { projectId });
  }

  public async cancelDeployment(deploymentId: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.patch(`/v12/deployments/${deploymentId}/cancel`);
    }, 'cancelDeployment', { deploymentId });
  }

  public async getDeploymentLogs(deploymentId: string): Promise<IntegrationResponse<string[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/v2/deployments/${deploymentId}/events`);
      
      return response.map((log: any) => {
        const timestamp = new Date(log.created).toISOString();
        return `[${timestamp}] ${log.text}`;
      });
    }, 'getDeploymentLogs', { deploymentId });
  }

  // Environment variables management

  public async setEnvironmentVariables(
    projectId: string,
    variables: Record<string, string>,
    target: ('production' | 'preview' | 'development')[] = ['production', 'preview', 'development']
  ): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const promises = Object.entries(variables).map(([key, value]) =>
        this.post(`/v9/projects/${projectId}/env`, {
          key,
          value,
          target,
          type: 'encrypted'
        })
      );

      await Promise.all(promises);
    }, 'setEnvironmentVariables', { projectId, variableCount: Object.keys(variables).length });
  }

  public async getEnvironmentVariables(
    projectId: string
  ): Promise<IntegrationResponse<Array<{
    key: string;
    value: string;
    target: string[];
    configurationId?: string;
    updatedAt: Date;
    createdAt: Date;
  }>>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/v9/projects/${projectId}/env`);
      
      return response.envs.map((env: any) => ({
        key: env.key,
        value: env.value,
        target: env.target,
        configurationId: env.configurationId,
        updatedAt: new Date(env.updatedAt),
        createdAt: new Date(env.createdAt)
      }));
    }, 'getEnvironmentVariables', { projectId });
  }

  public async deleteEnvironmentVariable(
    projectId: string,
    envId: string
  ): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delete(`/v9/projects/${projectId}/env/${envId}`);
    }, 'deleteEnvironmentVariable', { projectId, envId });
  }

  // Domain management

  public async listDomains(projectId: string): Promise<IntegrationResponse<VercelDomain[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/v9/projects/${projectId}/domains`);
      return response.domains.map((domain: any) => this.mapDomain(domain));
    }, 'listDomains', { projectId });
  }

  public async removeDomain(projectId: string, domain: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delete(`/v9/projects/${projectId}/domains/${domain}`);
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
      const response = await this.post(`/v9/projects/${projectId}/domains/${domain}/verify`);
      
      return {
        verified: response.verified,
        verification: response.verification
      };
    }, 'verifyDomain', { projectId, domain });
  }

  // Team management

  public async getCurrentUser(): Promise<IntegrationResponse<{
    id: string;
    email: string;
    name: string;
    username: string;
    avatar?: string;
  }>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/v2/user');
      
      return {
        id: response.uid,
        email: response.email,
        name: response.name,
        username: response.username,
        avatar: response.avatar
      };
    }, 'getCurrentUser');
  }

  public async listTeams(): Promise<IntegrationResponse<VercelTeam[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/v2/teams');
      return response.teams.map((team: any) => this.mapTeam(team));
    }, 'listTeams');
  }

  // Webhook handling

  public validateWebhook(payload: string, signature: string): boolean {
    // Vercel uses HMAC-SHA1 for webhook signatures
    // Implementation would depend on having a webhook secret
    // For now, return true as a placeholder
    return true;
  }

  public async processWebhook(payload: any): Promise<void> {
    // Handle different webhook events
    switch (payload.type) {
      case 'deployment.created':
        this.emit('deployment-created', payload.payload);
        break;
      case 'deployment.ready':
        this.emit('deployment-ready', payload.payload);
        break;
      case 'deployment.error':
        this.emit('deployment-error', payload.payload);
        break;
      case 'deployment.canceled':
        this.emit('deployment-canceled', payload.payload);
        break;
      default:
        console.log('Unknown webhook event:', payload.type);
    }
  }

  public getWebhookUrl(): string {
    return `${process.env.NEXTAUTH_URL}/api/webhooks/vercel`;
  }

  // Helper methods

  private async createOrGetProject(
    name: string,
    options: {
      framework?: string;
      buildCommand?: string;
      outputDirectory?: string;
      environmentVariables?: Record<string, string>;
    }
  ): Promise<IntegrationResponse<VercelProject>> {
    try {
      // Try to get existing project first
      const projects = await this.listProjects();
      if (projects.success && projects.data) {
        const existingProject = projects.data.find(p => p.name === name);
        if (existingProject) {
          return { success: true, data: existingProject, metadata: { timestamp: new Date(), latency: 0, cached: false } };
        }
      }
    } catch (error) {
      // Project doesn't exist, create it
    }

    return this.createProject(name, options);
  }

  private extractRepoFromUrl(gitUrl: string): string {
    // Extract owner/repo from GitHub URL
    const match = gitUrl.match(/github\.com[\/:]([^\/]+\/[^\/]+?)(?:\.git)?$/);
    if (match) {
      return match[1];
    }
    throw new Error(`Invalid GitHub URL format: ${gitUrl}`);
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

  private mapProject(project: any): VercelProject {
    return {
      id: project.id,
      name: project.name,
      accountId: project.accountId,
      framework: project.framework,
      devCommand: project.devCommand,
      buildCommand: project.buildCommand,
      outputDirectory: project.outputDirectory,
      publicSource: project.publicSource,
      createdAt: new Date(project.createdAt),
      updatedAt: new Date(project.updatedAt)
    };
  }

  private mapDeployment(deployment: any): VercelDeployment {
    return {
      id: deployment.uid,
      url: deployment.url ? `https://${deployment.url}` : '',
      projectId: deployment.projectId,
      name: deployment.name,
      source: deployment.source,
      state: deployment.state,
      type: deployment.type,
      target: deployment.target,
      gitSource: deployment.gitSource ? {
        type: deployment.gitSource.type,
        repo: deployment.gitSource.repo,
        ref: deployment.gitSource.ref,
        sha: deployment.gitSource.sha
      } : undefined,
      createdAt: new Date(deployment.createdAt),
      buildingAt: deployment.buildingAt ? new Date(deployment.buildingAt) : undefined,
      readyAt: deployment.readyAt ? new Date(deployment.readyAt) : undefined
    };
  }

  private mapDomain(domain: any): VercelDomain {
    return {
      name: domain.name,
      verified: domain.verified,
      verification: domain.verification,
      configuredBy: domain.configuredBy,
      nameservers: domain.nameservers,
      intendedNameservers: domain.intendedNameservers,
      creator: domain.creator,
      suffix: domain.suffix,
      aliases: domain.aliases || [],
      certs: domain.certs?.map((cert: any) => ({
        uid: cert.uid,
        created: new Date(cert.created),
        expiration: new Date(cert.expiration),
        autoRenew: cert.autoRenew
      })) || [],
      createdAt: new Date(domain.createdAt)
    };
  }

  private mapTeam(team: any): VercelTeam {
    return {
      id: team.id,
      slug: team.slug,
      name: team.name,
      creatorId: team.creatorId,
      created: new Date(team.created),
      avatar: team.avatar
    };
  }

  // Token management

  public setToken(token: string): void {
    this.token = token;
    // Update headers for future requests
    this.setHeaders({ 'Authorization': `Bearer ${token}` });
  }

  public getToken(): string {
    return this.token;
  }

  public hasValidToken(): boolean {
    return !!this.token && this.token.length > 0;
  }

  public setTeamId(teamId: string): void {
    this.teamId = teamId;
  }

  public getTeamId(): string | undefined {
    return this.teamId;
  }
}

export default VercelService;