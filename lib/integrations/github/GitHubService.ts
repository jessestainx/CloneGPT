import { AxiosRequestConfig } from 'axios';
import { HttpIntegration } from '../base/HttpIntegration';
import type {
  RepositoryIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  GitHubConfig
} from '../base/types';

export interface GitHubRepository {
  id: string;
  name: string;
  fullName: string;
  url: string;
  cloneUrl: string;
  sshUrl: string;
  private: boolean;
  description?: string;
  defaultBranch: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GitHubCommit {
  sha: string;
  url: string;
  message: string;
  author: {
    name: string;
    email: string;
    date: Date;
  };
  committer: {
    name: string;
    email: string;
    date: Date;
  };
}

export interface GitHubFile {
  path: string;
  sha: string;
  url: string;
  downloadUrl: string;
  size: number;
  content?: string;
}

export interface GitHubBranch {
  name: string;
  sha: string;
  protected: boolean;
}

export interface GitHubUser {
  id: number;
  login: string;
  name?: string;
  email?: string;
  avatarUrl: string;
  type: 'User' | 'Organization';
}

/**
 * GitHub integration service
 * Handles repository creation, file operations, commits, and OAuth
 */
export class GitHubService extends HttpIntegration implements RepositoryIntegration {
  private token?: string;
  private clientId: string;
  private clientSecret: string;
  private appId?: string;
  private privateKey?: string;

  constructor(provider: 'github', config: GitHubConfig) {
    super(provider, config);
    
    this.token = config.token;
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.appId = config.appId;
    this.privateKey = config.privateKey;
  }

  protected getDefaultBaseUrl(): string {
    return 'https://api.github.com';
  }

  protected addAuthHeaders(config: AxiosRequestConfig): void {
    if (!config.headers) {
      config.headers = {};
    }
    
    if (this.token) {
      config.headers['Authorization'] = `Bearer ${this.token}`;
    }
    
    config.headers['Accept'] = 'application/vnd.github.v3+json';
    config.headers['X-GitHub-Api-Version'] = '2022-11-28';
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('disconnected');
    
    try {
      // Test the connection by getting user info
      await this.testConnection();
      
      this.setStatus('connected');
      console.log('✅ GitHub service initialized successfully');
      
    } catch (error) {
      this.setStatus('error');
      console.error('❌ Failed to initialize GitHub service:', error);
      throw error;
    }
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const errors: Array<{ field: string; message: string }> = [];
    const githubConfig = config as GitHubConfig;

    if (!githubConfig.clientId) {
      errors.push({ field: 'clientId', message: 'GitHub client ID is required' });
    }

    if (!githubConfig.clientSecret) {
      errors.push({ field: 'clientSecret', message: 'GitHub client secret is required' });
    }

    // Token is optional for OAuth flow, but required for direct API access
    if (!githubConfig.token && !githubConfig.appId) {
      errors.push({ 
        field: 'token', 
        message: 'GitHub token or App ID is required for API access' 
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
      if (this.token) {
        await this.get('/user');
      } else {
        // If no token, just test the API endpoint
        await this.get('/');
      }
    } catch (error: any) {
      if (error.response?.status === 401) {
        throw new Error('Invalid GitHub token or credentials');
      } else if (error.response?.status === 403) {
        throw new Error('GitHub API rate limit exceeded or insufficient permissions');
      } else if (error.code === 'ENOTFOUND') {
        throw new Error('Cannot connect to GitHub API');
      }
      throw error;
    }
  }

  // Repository Integration Interface Implementation

  public async createRepository(
    name: string,
    options: {
      description?: string;
      private?: boolean;
      template?: string;
      autoInit?: boolean;
      gitignoreTemplate?: string;
      licenseTemplate?: string;
    } = {}
  ): Promise<IntegrationResponse<GitHubRepository>> {
    return this.executeWithRetry(async () => {
      const response = await this.post('/user/repos', {
        name,
        description: options.description,
        private: options.private || false,
        auto_init: options.autoInit || true,
        gitignore_template: options.gitignoreTemplate,
        license_template: options.licenseTemplate
      });

      return this.mapRepository(response);
    }, 'createRepository', { name, private: options.private });
  }

  public async getRepository(owner: string, repo: string): Promise<IntegrationResponse<GitHubRepository>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}`);
      return this.mapRepository(response);
    }, 'getRepository', { owner, repo });
  }

  public async listRepositories(options: {
    type?: 'all' | 'owner' | 'member';
    sort?: 'created' | 'updated' | 'pushed' | 'full_name';
    direction?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  } = {}): Promise<IntegrationResponse<GitHubRepository[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/user/repos', {
        type: options.type || 'owner',
        sort: options.sort || 'updated',
        direction: options.direction || 'desc',
        per_page: options.per_page || 30,
        page: options.page || 1
      });

      return response.map((repo: any) => this.mapRepository(repo));
    }, 'listRepositories', options);
  }

  public async deleteRepository(owner: string, repo: string): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delete(`/repos/${owner}/${repo}`);
    }, 'deleteRepository', { owner, repo });
  }

  // File operations

  public async createFile(
    owner: string,
    repo: string,
    path: string,
    content: string,
    message?: string,
    options: {
      branch?: string;
      committer?: {
        name: string;
        email: string;
      };
    } = {}
  ): Promise<IntegrationResponse<{ sha: string; url: string }>> {
    return this.executeWithRetry(async () => {
      const encodedContent = Buffer.from(content).toString('base64');
      
      const response = await this.put(`/repos/${owner}/${repo}/contents/${path}`, {
        message: message || `Create ${path}`,
        content: encodedContent,
        branch: options.branch,
        committer: options.committer
      });

      return {
        sha: response.content.sha,
        url: response.content.html_url
      };
    }, 'createFile', { owner, repo, path });
  }

  public async updateFile(
    owner: string,
    repo: string,
    path: string,
    content: string,
    sha: string,
    message?: string,
    options: {
      branch?: string;
      committer?: {
        name: string;
        email: string;
      };
    } = {}
  ): Promise<IntegrationResponse<{ sha: string; url: string }>> {
    return this.executeWithRetry(async () => {
      const encodedContent = Buffer.from(content).toString('base64');
      
      const response = await this.put(`/repos/${owner}/${repo}/contents/${path}`, {
        message: message || `Update ${path}`,
        content: encodedContent,
        sha,
        branch: options.branch,
        committer: options.committer
      });

      return {
        sha: response.content.sha,
        url: response.content.html_url
      };
    }, 'updateFile', { owner, repo, path });
  }

  public async getFile(
    owner: string,
    repo: string,
    path: string,
    ref?: string
  ): Promise<IntegrationResponse<GitHubFile>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/contents/${path}`, {
        ref
      });

      return {
        path: response.path,
        sha: response.sha,
        url: response.html_url,
        downloadUrl: response.download_url,
        size: response.size,
        content: response.content ? Buffer.from(response.content, 'base64').toString() : undefined
      };
    }, 'getFile', { owner, repo, path });
  }

  public async deleteFile(
    owner: string,
    repo: string,
    path: string,
    sha: string,
    message?: string,
    options: {
      branch?: string;
      committer?: {
        name: string;
        email: string;
      };
    } = {}
  ): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      await this.delete(`/repos/${owner}/${repo}/contents/${path}`, {
        message: message || `Delete ${path}`,
        sha,
        branch: options.branch,
        committer: options.committer
      });
    }, 'deleteFile', { owner, repo, path });
  }

  // Commit operations

  public async createCommit(
    owner: string,
    repo: string,
    files: Array<{
      path: string;
      content: string;
    }>,
    message: string,
    options: {
      branch?: string;
      parentSha?: string;
    } = {}
  ): Promise<IntegrationResponse<GitHubCommit>> {
    return this.executeWithRetry(async () => {
      const branch = options.branch || 'main';
      
      // Get the current commit SHA if not provided
      let parentSha = options.parentSha;
      if (!parentSha) {
        const branchResponse = await this.get(`/repos/${owner}/${repo}/branches/${branch}`);
        parentSha = branchResponse.commit.sha;
      }

      // Create blobs for each file
      const blobs = await Promise.all(
        files.map(async (file) => {
          const blobResponse = await this.post(`/repos/${owner}/${repo}/git/blobs`, {
            content: Buffer.from(file.content).toString('base64'),
            encoding: 'base64'
          });
          
          return {
            path: file.path,
            mode: '100644',
            type: 'blob',
            sha: blobResponse.sha
          };
        })
      );

      // Create tree
      const treeResponse = await this.post(`/repos/${owner}/${repo}/git/trees`, {
        base_tree: parentSha,
        tree: blobs
      });

      // Create commit
      const commitResponse = await this.post(`/repos/${owner}/${repo}/git/commits`, {
        message,
        tree: treeResponse.sha,
        parents: [parentSha]
      });

      // Update branch reference
      await this.patch(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        sha: commitResponse.sha
      });

      return this.mapCommit(commitResponse);
    }, 'createCommit', { owner, repo, fileCount: files.length });
  }

  public async getCommit(
    owner: string,
    repo: string,
    sha: string
  ): Promise<IntegrationResponse<GitHubCommit>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/git/commits/${sha}`);
      return this.mapCommit(response);
    }, 'getCommit', { owner, repo, sha });
  }

  public async listCommits(
    owner: string,
    repo: string,
    options: {
      sha?: string;
      path?: string;
      author?: string;
      since?: Date;
      until?: Date;
      per_page?: number;
      page?: number;
    } = {}
  ): Promise<IntegrationResponse<GitHubCommit[]>> {
    return this.executeWithRetry(async () => {
      const params: any = {
        per_page: options.per_page || 30,
        page: options.page || 1
      };

      if (options.sha) params.sha = options.sha;
      if (options.path) params.path = options.path;
      if (options.author) params.author = options.author;
      if (options.since) params.since = options.since.toISOString();
      if (options.until) params.until = options.until.toISOString();

      const response = await this.get(`/repos/${owner}/${repo}/commits`, params);
      return response.map((commit: any) => this.mapCommit(commit));
    }, 'listCommits', { owner, repo });
  }

  // Branch operations

  public async createBranch(
    owner: string,
    repo: string,
    branchName: string,
    fromSha: string
  ): Promise<IntegrationResponse<GitHubBranch>> {
    return this.executeWithRetry(async () => {
      const response = await this.post(`/repos/${owner}/${repo}/git/refs`, {
        ref: `refs/heads/${branchName}`,
        sha: fromSha
      });

      return {
        name: branchName,
        sha: response.object.sha,
        protected: false
      };
    }, 'createBranch', { owner, repo, branchName });
  }

  public async getBranch(
    owner: string,
    repo: string,
    branch: string
  ): Promise<IntegrationResponse<GitHubBranch>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/branches/${branch}`);
      
      return {
        name: response.name,
        sha: response.commit.sha,
        protected: response.protected
      };
    }, 'getBranch', { owner, repo, branch });
  }

  public async listBranches(
    owner: string,
    repo: string,
    options: {
      protected?: boolean;
      per_page?: number;
      page?: number;
    } = {}
  ): Promise<IntegrationResponse<GitHubBranch[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/branches`, {
        protected: options.protected,
        per_page: options.per_page || 30,
        page: options.page || 1
      });

      return response.map((branch: any) => ({
        name: branch.name,
        sha: branch.commit.sha,
        protected: branch.protected
      }));
    }, 'listBranches', { owner, repo });
  }

  // User and organization operations

  public async getCurrentUser(): Promise<IntegrationResponse<GitHubUser>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/user');
      return this.mapUser(response);
    }, 'getCurrentUser');
  }

  public async getUser(username: string): Promise<IntegrationResponse<GitHubUser>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/users/${username}`);
      return this.mapUser(response);
    }, 'getUser', { username });
  }

  // OAuth implementation

  public getAuthUrl(state: string, scopes: string[] = ['repo', 'user:email']): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/callback/github`,
      scope: scopes.join(' '),
      state,
      allow_signup: 'true'
    });

    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  public async exchangeCodeForToken(code: string): Promise<IntegrationResponse<{
    accessToken: string;
    scope: string;
    tokenType: string;
  }>> {
    return this.executeWithRetry(async () => {
      // Use a different base URL for OAuth
      const response = await this.httpClient.post('https://github.com/login/oauth/access_token', {
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code
      }, {
        headers: {
          'Accept': 'application/json'
        }
      });

      if (response.data.error) {
        throw new Error(`OAuth error: ${response.data.error_description || response.data.error}`);
      }

      return {
        accessToken: response.data.access_token,
        scope: response.data.scope,
        tokenType: response.data.token_type
      };
    }, 'exchangeCodeForToken');
  }

  public async refreshToken(refreshToken: string): Promise<IntegrationResponse<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }>> {
    // GitHub doesn't use refresh tokens in the traditional sense
    // Access tokens don't expire, but this method is here for interface compliance
    throw new Error('GitHub access tokens do not expire and cannot be refreshed');
  }

  // Bulk operations for code generation

  public async createRepositoryWithFiles(
    name: string,
    files: Array<{
      path: string;
      content: string;
    }>,
    options: {
      description?: string;
      private?: boolean;
      commitMessage?: string;
    } = {}
  ): Promise<IntegrationResponse<{
    repository: GitHubRepository;
    commit: GitHubCommit;
  }>> {
    return this.executeWithRetry(async () => {
      // First create the repository
      const repoResponse = await this.createRepository(name, {
        description: options.description,
        private: options.private,
        autoInit: true
      });

      if (!repoResponse.success || !repoResponse.data) {
        throw new Error('Failed to create repository');
      }

      const repository = repoResponse.data;
      const [owner] = repository.fullName.split('/');

      // Wait a moment for repository to be ready
      await this.delay(1000);

      // Create commit with all files
      const commitResponse = await this.createCommit(
        owner,
        name,
        files,
        options.commitMessage || 'Initial commit with generated code'
      );

      if (!commitResponse.success || !commitResponse.data) {
        throw new Error('Failed to create initial commit');
      }

      return {
        repository,
        commit: commitResponse.data
      };
    }, 'createRepositoryWithFiles', { name, fileCount: files.length });
  }

  public async updateMultipleFiles(
    owner: string,
    repo: string,
    files: Array<{
      path: string;
      content: string;
      sha?: string;
    }>,
    message: string,
    options: {
      branch?: string;
    } = {}
  ): Promise<IntegrationResponse<GitHubCommit>> {
    return this.executeWithRetry(async () => {
      // For multiple files, we need to create a commit with all changes
      const filesToCommit = await Promise.all(
        files.map(async (file) => {
          // If no SHA provided, try to get current file SHA
          let sha = file.sha;
          if (!sha) {
            try {
              const existingFile = await this.getFile(owner, repo, file.path);
              if (existingFile.success && existingFile.data) {
                sha = existingFile.data.sha;
              }
            } catch (error) {
              // File doesn't exist, that's okay for new files
            }
          }

          return {
            path: file.path,
            content: file.content,
            sha
          };
        })
      );

      return this.createCommit(owner, repo, filesToCommit, message, options);
    }, 'updateMultipleFiles', { owner, repo, fileCount: files.length });
  }

  // Utility methods

  public async searchRepositories(
    query: string,
    options: {
      sort?: 'stars' | 'forks' | 'help-wanted-issues' | 'updated';
      order?: 'desc' | 'asc';
      per_page?: number;
      page?: number;
    } = {}
  ): Promise<IntegrationResponse<{
    repositories: GitHubRepository[];
    totalCount: number;
  }>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/search/repositories', {
        q: query,
        sort: options.sort,
        order: options.order || 'desc',
        per_page: options.per_page || 30,
        page: options.page || 1
      });

      return {
        repositories: response.items.map((repo: any) => this.mapRepository(repo)),
        totalCount: response.total_count
      };
    }, 'searchRepositories', { query });
  }

  public async getRepositoryLanguages(
    owner: string,
    repo: string
  ): Promise<IntegrationResponse<Record<string, number>>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/languages`);
      return response;
    }, 'getRepositoryLanguages', { owner, repo });
  }

  public async getRepositoryTopics(
    owner: string,
    repo: string
  ): Promise<IntegrationResponse<string[]>> {
    return this.executeWithRetry(async () => {
      const response = await this.get(`/repos/${owner}/${repo}/topics`);
      return response.names;
    }, 'getRepositoryTopics', { owner, repo });
  }

  // Helper methods for mapping API responses

  private mapRepository(repo: any): GitHubRepository {
    return {
      id: repo.id.toString(),
      name: repo.name,
      fullName: repo.full_name,
      url: repo.html_url,
      cloneUrl: repo.clone_url,
      sshUrl: repo.ssh_url,
      private: repo.private,
      description: repo.description,
      defaultBranch: repo.default_branch,
      createdAt: new Date(repo.created_at),
      updatedAt: new Date(repo.updated_at)
    };
  }

  private mapCommit(commit: any): GitHubCommit {
    return {
      sha: commit.sha,
      url: commit.html_url || commit.url,
      message: commit.message,
      author: {
        name: commit.author.name,
        email: commit.author.email,
        date: new Date(commit.author.date)
      },
      committer: {
        name: commit.committer.name,
        email: commit.committer.email,
        date: new Date(commit.committer.date)
      }
    };
  }

  private mapUser(user: any): GitHubUser {
    return {
      id: user.id,
      login: user.login,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatar_url,
      type: user.type
    };
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Token management

  public setToken(token: string): void {
    this.token = token;
    // Update headers for future requests
    this.setHeaders({ 'Authorization': `Bearer ${token}` });
  }

  public getToken(): string | undefined {
    return this.token;
  }

  public hasValidToken(): boolean {
    return !!this.token && this.token.length > 0;
  }
}

export default GitHubService;