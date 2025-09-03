import type { BaseIntegrationConfig, IntegrationProvider } from '../base/types';

// GitHub-specific types
export interface GitHubConfig extends BaseIntegrationConfig {
  provider: 'github';
  token: string;
  clientId?: string;
  clientSecret?: string;
  webhookSecret?: string;
  baseUrl?: string; // For GitHub Enterprise
  enableWebhooks?: boolean;
  enableOAuth?: boolean;
  defaultBranch?: string;
  autoInit?: boolean;
  enablePrivateRepos?: boolean;
}

// Repository types
export interface Repository {
  id: number;
  name: string;
  full_name: string;
  description?: string;
  private: boolean;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  default_branch: string;
  language?: string;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  forks_count: number;
  open_issues_count: number;
  created_at: Date;
  updated_at: Date;
  pushed_at: Date;
  owner: GitHubUser;
}

export interface GitHubUser {
  id: number;
  login: string;
  name?: string;
  email?: string;
  avatar_url: string;
  html_url: string;
  type: 'User' | 'Organization';
  created_at: Date;
  updated_at: Date;
}

// Commit types
export interface Commit {
  sha: string;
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
  url: string;
  html_url: string;
  tree: {
    sha: string;
    url: string;
  };
  files?: CommitFile[];
}

export interface CommitFile {
  filename: string;
  status: 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';
  additions: number;
  deletions: number;
  changes: number;
  blob_url: string;
  raw_url: string;
  contents_url: string;
  patch?: string;
}

// Pull Request types
export interface PullRequest {
  id: number;
  number: number;
  title: string;
  body?: string;
  state: 'open' | 'closed';
  head: {
    ref: string;
    sha: string;
    repo: Repository;
  };
  base: {
    ref: string;
    sha: string;
    repo: Repository;
  };
  user: GitHubUser;
  html_url: string;
  diff_url: string;
  patch_url: string;
  created_at: Date;
  updated_at: Date;
  merged_at?: Date;
  merge_commit_sha?: string;
  mergeable?: boolean;
  mergeable_state?: string;
  merged: boolean;
  comments: number;
  review_comments: number;
  commits: number;
  additions: number;
  deletions: number;
  changed_files: number;
}

// Branch types
export interface Branch {
  name: string;
  commit: {
    sha: string;
    url: string;
  };
  protected: boolean;
}

// File types
export interface FileContent {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string;
  type: 'file' | 'dir';
  content?: string;
  encoding?: string;
}

// Webhook types
export interface GitHubWebhookEvent {
  action: string;
  repository?: Repository;
  sender?: GitHubUser;
  pull_request?: PullRequest;
  issue?: any;
  commit?: Commit;
  ref?: string;
  before?: string;
  after?: string;
  created?: boolean;
  deleted?: boolean;
  forced?: boolean;
  head_commit?: Commit;
  commits?: Commit[];
}

export interface WebhookConfig {
  url: string;
  content_type: 'json' | 'form';
  secret?: string;
  insecure_ssl?: boolean;
}

export interface Webhook {
  id: number;
  name: string;
  active: boolean;
  events: string[];
  config: WebhookConfig;
  updated_at: Date;
  created_at: Date;
  url: string;
  test_url: string;
  ping_url: string;
  deliveries_url: string;
  last_response: {
    code?: number;
    status?: string;
    message?: string;
  };
}

// Release types
export interface Release {
  id: number;
  tag_name: string;
  target_commitish: string;
  name?: string;
  body?: string;
  draft: boolean;
  prerelease: boolean;
  created_at: Date;
  published_at?: Date;
  author: GitHubUser;
  assets: ReleaseAsset[];
  tarball_url: string;
  zipball_url: string;
  html_url: string;
}

export interface ReleaseAsset {
  id: number;
  name: string;
  label?: string;
  content_type: string;
  size: number;
  download_count: number;
  created_at: Date;
  updated_at: Date;
  browser_download_url: string;
  uploader: GitHubUser;
}

// Issue types
export interface Issue {
  id: number;
  number: number;
  title: string;
  body?: string;
  state: 'open' | 'closed';
  user: GitHubUser;
  assignee?: GitHubUser;
  assignees: GitHubUser[];
  labels: Label[];
  milestone?: Milestone;
  comments: number;
  created_at: Date;
  updated_at: Date;
  closed_at?: Date;
  html_url: string;
  pull_request?: {
    url: string;
    html_url: string;
    diff_url: string;
    patch_url: string;
  };
}

export interface Label {
  id: number;
  name: string;
  color: string;
  description?: string;
  default: boolean;
}

export interface Milestone {
  id: number;
  number: number;
  title: string;
  description?: string;
  state: 'open' | 'closed';
  creator: GitHubUser;
  open_issues: number;
  closed_issues: number;
  created_at: Date;
  updated_at: Date;
  closed_at?: Date;
  due_on?: Date;
}

// GitHub Service Interface
export interface GitHubService {
  // Repository management
  createRepository(name: string, options?: {
    description?: string;
    private?: boolean;
    autoInit?: boolean;
    gitignoreTemplate?: string;
    licenseTemplate?: string;
  }): Promise<Repository>;
  
  getRepository(repositoryName: string): Promise<Repository>;
  listRepositories(options?: {
    type?: 'all' | 'owner' | 'member';
    sort?: 'created' | 'updated' | 'pushed' | 'full_name';
    direction?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  }): Promise<Repository[]>;
  
  deleteRepository(repositoryName: string): Promise<void>;

  // File and commit management
  commitFiles(repositoryName: string, files: Record<string, string>, message: string, branch?: string): Promise<Commit>;
  getCommits(repositoryName: string, options?: {
    sha?: string;
    path?: string;
    author?: string;
    since?: Date;
    until?: Date;
    per_page?: number;
    page?: number;
  }): Promise<Commit[]>;

  // Pull request management
  createPullRequest(repositoryName: string, options: {
    title: string;
    body?: string;
    head: string;
    base: string;
  }): Promise<PullRequest>;
  
  mergePullRequest(repositoryName: string, pullNumber: number, options?: {
    commitTitle?: string;
    commitMessage?: string;
    mergeMethod?: 'merge' | 'squash' | 'rebase';
  }): Promise<{ merged: boolean; sha: string; message: string }>;

  // Webhook management
  createWebhook(repositoryName: string, options: {
    url: string;
    events: string[];
    secret?: string;
    active?: boolean;
  }): Promise<{ id: number; url: string; events: string[] }>;

  // User management
  getUser(): Promise<GitHubUser>;

  // Health and testing
  testConnection(): Promise<void>;
  healthCheck(): Promise<void>;
}

// OAuth types
export interface GitHubOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scope?: string[];
}

export interface GitHubOAuthToken {
  access_token: string;
  token_type: string;
  scope: string;
  refresh_token?: string;
  expires_in?: number;
}

// API Response types
export interface GitHubApiResponse<T = any> {
  data: T;
  status: number;
  headers: Record<string, string>;
  url: string;
}

export interface GitHubApiError {
  message: string;
  documentation_url?: string;
  errors?: Array<{
    resource: string;
    field: string;
    code: string;
    message?: string;
  }>;
}

// Rate limiting types
export interface GitHubRateLimit {
  limit: number;
  remaining: number;
  reset: number;
  used: number;
  resource: string;
}

// Search types
export interface GitHubSearchResult<T> {
  total_count: number;
  incomplete_results: boolean;
  items: T[];
}

// Tree types (for file structure)
export interface GitHubTree {
  sha: string;
  url: string;
  tree: GitHubTreeItem[];
  truncated: boolean;
}

export interface GitHubTreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  sha: string;
  size?: number;
  url: string;
}

// Deployment types
export interface GitHubDeployment {
  id: number;
  sha: string;
  ref: string;
  task: string;
  payload: any;
  original_environment: string;
  environment: string;
  description?: string;
  creator: GitHubUser;
  created_at: Date;
  updated_at: Date;
  statuses_url: string;
  repository_url: string;
}

export interface GitHubDeploymentStatus {
  id: number;
  state: 'error' | 'failure' | 'inactive' | 'pending' | 'success' | 'queued' | 'in_progress';
  creator: GitHubUser;
  description?: string;
  environment?: string;
  target_url?: string;
  created_at: Date;
  updated_at: Date;
  deployment_url: string;
  repository_url: string;
}

// Event types for GitHub integration
export type GitHubEventType = 
  | 'repository_created'
  | 'repository_deleted'
  | 'commit_created'
  | 'pull_request_opened'
  | 'pull_request_merged'
  | 'pull_request_closed'
  | 'webhook_created'
  | 'deployment_created'
  | 'deployment_status_updated'
  | 'user_authenticated'
  | 'connection_tested'
  | 'error_occurred';

export interface GitHubIntegrationEvent {
  id: string;
  type: GitHubEventType;
  timestamp: Date;
  data: any;
  userId?: string;
  repositoryName?: string;
  error?: string;
}

// Configuration validation
export interface GitHubConfigValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  tokenValid?: boolean;
  permissionsValid?: boolean;
  webhookConfigValid?: boolean;
}

// Statistics and analytics
export interface GitHubStats {
  totalRepositories: number;
  totalCommits: number;
  totalPullRequests: number;
  totalWebhooks: number;
  apiCallsRemaining: number;
  rateLimitReset: Date;
  lastActivity: Date;
}

// Export provider-specific config
export type GitHubProviderConfig = GitHubConfig;