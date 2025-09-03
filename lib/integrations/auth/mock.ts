/**
 * Mock Authentication Service for Development Testing
 * 
 * This service provides mock authentication functionality when OAuth providers
 * are not configured, allowing development and testing without external dependencies.
 */

export interface MockUser {
  id: string;
  email: string;
  name: string;
  image?: string;
  role: 'user' | 'admin' | 'enterprise';
  provider: 'google' | 'github' | 'email' | 'credentials';
  githubToken?: string;
  githubUsername?: string;
  stripeCustomerId?: string;
  subscription?: {
    plan: 'explorer' | 'creator' | 'business' | 'enterprise';
    status: 'active' | 'inactive' | 'canceled';
    currentPeriodEnd: Date;
  };
}

export interface MockOAuthProfile {
  id: string;
  login?: string;
  username?: string;
  name: string;
  email: string;
  avatar_url?: string;
  picture?: string;
}

export interface MockOAuthAccount {
  provider: string;
  type: 'oauth';
  providerAccountId: string;
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  token_type: 'bearer';
  scope?: string;
}

/**
 * Mock test users with different roles and configurations
 */
export const MOCK_USERS: MockUser[] = [
  // Regular user with Google provider
  {
    id: 'mock-user-1',
    email: 'user@example.com',
    name: 'John Doe',
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face',
    role: 'user',
    provider: 'google',
    subscription: {
      plan: 'explorer',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
    }
  },
  
  // Developer user with GitHub provider and token
  {
    id: 'mock-user-2',
    email: 'developer@example.com',
    name: 'Jane Smith',
    image: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=100&h=100&fit=crop&crop=face',
    role: 'user',
    provider: 'github',
    githubToken: 'mock_github_token_123',
    githubUsername: 'janesmith',
    subscription: {
      plan: 'creator',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  },
  
  // Business user with premium subscription
  {
    id: 'mock-user-3',
    email: 'business@example.com',
    name: 'Mike Johnson',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face',
    role: 'user',
    provider: 'email',
    stripeCustomerId: 'cus_mock_business_123',
    subscription: {
      plan: 'business',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  },
  
  // Admin user
  {
    id: 'mock-admin-1',
    email: 'admin@clonegpt.com',
    name: 'Admin User',
    image: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100&h=100&fit=crop&crop=face',
    role: 'admin',
    provider: 'credentials',
    githubToken: 'mock_admin_github_token',
    githubUsername: 'clonegpt-admin',
    subscription: {
      plan: 'enterprise',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) // 1 year
    }
  },
  
  // Enterprise user
  {
    id: 'mock-enterprise-1',
    email: 'enterprise@company.com',
    name: 'Enterprise User',
    image: 'https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?w=100&h=100&fit=crop&crop=face',
    role: 'enterprise',
    provider: 'google',
    stripeCustomerId: 'cus_mock_enterprise_456',
    subscription: {
      plan: 'enterprise',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    }
  },
  
  // Demo user (matches existing credentials provider)
  {
    id: 'demo-user',
    email: 'demo@clonegpt.com',
    name: 'Demo User',
    role: 'user',
    provider: 'credentials',
    subscription: {
      plan: 'creator',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    }
  }
];

/**
 * Mock Authentication Service
 */
export class MockAuthService {
  private static instance: MockAuthService;
  private users: Map<string, MockUser>;
  private sessions: Map<string, { userId: string; expiresAt: Date }>;

  constructor() {
    this.users = new Map();
    this.sessions = new Map();
    
    // Initialize with mock users
    MOCK_USERS.forEach(user => {
      this.users.set(user.email, user);
    });
  }

  static getInstance(): MockAuthService {
    if (!MockAuthService.instance) {
      MockAuthService.instance = new MockAuthService();
    }
    return MockAuthService.instance;
  }

  /**
   * Mock Google OAuth flow
   */
  async mockGoogleOAuth(email?: string): Promise<{ user: MockUser; account: MockOAuthAccount; profile: MockOAuthProfile }> {
    const user = email ? this.users.get(email) : MOCK_USERS.find(u => u.provider === 'google');
    
    if (!user) {
      throw new Error('Mock Google user not found');
    }

    const profile: MockOAuthProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      picture: user.image
    };

    const account: MockOAuthAccount = {
      provider: 'google',
      type: 'oauth',
      providerAccountId: user.id,
      access_token: `mock_google_token_${user.id}`,
      refresh_token: `mock_google_refresh_${user.id}`,
      expires_at: Math.floor(Date.now() / 1000) + 3600, // 1 hour
      token_type: 'bearer',
      scope: 'openid email profile'
    };

    return { user, account, profile };
  }

  /**
   * Mock GitHub OAuth flow
   */
  async mockGitHubOAuth(email?: string): Promise<{ user: MockUser; account: MockOAuthAccount; profile: MockOAuthProfile }> {
    const user = email ? this.users.get(email) : MOCK_USERS.find(u => u.provider === 'github');
    
    if (!user) {
      throw new Error('Mock GitHub user not found');
    }

    const profile: MockOAuthProfile = {
      id: user.id,
      login: user.githubUsername || user.name.toLowerCase().replace(' ', ''),
      username: user.githubUsername || user.name.toLowerCase().replace(' ', ''),
      name: user.name,
      email: user.email,
      avatar_url: user.image
    };

    const account: MockOAuthAccount = {
      provider: 'github',
      type: 'oauth',
      providerAccountId: user.id,
      access_token: user.githubToken || `mock_github_token_${user.id}`,
      token_type: 'bearer',
      scope: 'read:user user:email repo'
    };

    return { user, account, profile };
  }

  /**
   * Mock email authentication
   */
  async mockEmailAuth(email: string): Promise<MockUser> {
    let user = this.users.get(email);
    
    if (!user) {
      // Create new user for email authentication
      user = {
        id: `mock-email-${Date.now()}`,
        email,
        name: email.split('@')[0],
        role: 'user',
        provider: 'email',
        subscription: {
          plan: 'explorer',
          status: 'active',
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      };
      
      this.users.set(email, user);
    }

    return user;
  }

  /**
   * Mock credentials authentication
   */
  async mockCredentialsAuth(email: string, password: string): Promise<MockUser | null> {
    // Handle demo user
    if (email === 'demo@clonegpt.com' && password === 'demo123') {
      return this.users.get(email) || null;
    }

    // Handle admin login
    if (email === 'admin@clonegpt.com' && password === 'admin123') {
      return this.users.get(email) || null;
    }

    // Handle other test users with simple password
    const user = this.users.get(email);
    if (user && password === 'test123') {
      return user;
    }

    return null;
  }

  /**
   * Get user by email
   */
  getUserByEmail(email: string): MockUser | undefined {
    return this.users.get(email);
  }

  /**
   * Get user by ID
   */
  getUserById(id: string): MockUser | undefined {
    return Array.from(this.users.values()).find(user => user.id === id);
  }

  /**
   * Get all mock users
   */
  getAllUsers(): MockUser[] {
    return Array.from(this.users.values());
  }

  /**
   * Add or update a mock user
   */
  setUser(user: MockUser): void {
    this.users.set(user.email, user);
  }

  /**
   * Remove a mock user
   */
  removeUser(email: string): boolean {
    return this.users.delete(email);
  }

  /**
   * Create a mock session
   */
  createSession(userId: string, expiresIn: number = 3600000): string {
    const sessionId = `mock_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const expiresAt = new Date(Date.now() + expiresIn);
    
    this.sessions.set(sessionId, { userId, expiresAt });
    
    return sessionId;
  }

  /**
   * Validate a mock session
   */
  validateSession(sessionId: string): { userId: string; valid: boolean } {
    const session = this.sessions.get(sessionId);
    
    if (!session) {
      return { userId: '', valid: false };
    }

    if (session.expiresAt < new Date()) {
      this.sessions.delete(sessionId);
      return { userId: '', valid: false };
    }

    return { userId: session.userId, valid: true };
  }

  /**
   * Destroy a mock session
   */
  destroySession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Check if mock mode is enabled
   */
  static isMockMode(): boolean {
    return process.env.ENABLE_MOCKS === 'true' || 
           process.env.NODE_ENV === 'development' ||
           !process.env.GOOGLE_CLIENT_ID ||
           !process.env.GITHUB_CLIENT_ID;
  }

  /**
   * Instance method for checking mock mode
   */
  isMockMode(): boolean {
    return MockAuthService.isMockMode();
  }

  /**
   * Get mock authorization URL for OAuth providers
   */
  getMockAuthUrl(provider: 'google' | 'github', callbackUrl: string, state?: string): string {
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const params = new URLSearchParams({
      provider,
      callback: callbackUrl,
      ...(state && { state })
    });
    
    return `${baseUrl}/api/auth/mock/authorize?${params.toString()}`;
  }

  /**
   * Simulate OAuth callback with mock data
   */
  async simulateOAuthCallback(provider: 'google' | 'github', code: string, state?: string) {
    // In a real implementation, this would exchange the code for tokens
    // For mock purposes, we'll just return success
    
    const user = Array.from(this.users.values()).find(u => u.provider === provider);
    if (!user) {
      throw new Error(`No mock user found for provider: ${provider}`);
    }

    return {
      access_token: `mock_${provider}_token_${code}`,
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: `mock_${provider}_refresh_${code}`,
      scope: provider === 'github' ? 'read:user user:email repo' : 'openid email profile'
    };
  }
}

// Export singleton instance
export const mockAuthService = MockAuthService.getInstance();

// Export utility functions
export const isMockAuthEnabled = MockAuthService.isMockMode;

export default MockAuthService;