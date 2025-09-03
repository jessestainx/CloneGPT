/**
 * Mock Authentication Service Tests
 * 
 * Comprehensive tests for the mock authentication service functionality.
 */

import { mockAuthService, MockUser, MOCK_USERS } from '@/lib/integrations/auth/mock';

// Mock environment variables
const originalEnv = process.env;

beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnv };
});

afterAll(() => {
  process.env = originalEnv;
});

describe('MockAuthService', () => {
  beforeEach(() => {
    // Reset mock users before each test
    MOCK_USERS.forEach(user => mockAuthService.setUser(user));
  });

  describe('Mock Mode Detection', () => {
    it('should detect mock mode in development', () => {
      process.env.NODE_ENV = 'development';
      expect(mockAuthService.isMockMode()).toBe(true);
    });

    it('should detect mock mode when ENABLE_MOCKS is true', () => {
      process.env.ENABLE_MOCKS = 'true';
      process.env.NODE_ENV = 'production';
      expect(mockAuthService.isMockMode()).toBe(true);
    });

    it('should detect mock mode when OAuth providers are not configured', () => {
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_MOCKS = 'false';
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GITHUB_CLIENT_ID;
      expect(mockAuthService.isMockMode()).toBe(true);
    });

    it('should not be in mock mode when OAuth providers are configured in production', () => {
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_MOCKS = 'false';
      process.env.GOOGLE_CLIENT_ID = 'test-google-id';
      process.env.GITHUB_CLIENT_ID = 'test-github-id';
      expect(mockAuthService.isMockMode()).toBe(false);
    });
  });

  describe('User Management', () => {
    it('should initialize with default mock users', () => {
      const users = mockAuthService.getAllUsers();
      expect(users.length).toBeGreaterThan(0);
      expect(users).toEqual(expect.arrayContaining([
        expect.objectContaining({
          email: 'user@example.com',
          role: 'user'
        }),
        expect.objectContaining({
          email: 'admin@clonegpt.com',
          role: 'admin'
        })
      ]));
    });

    it('should get user by email', () => {
      const user = mockAuthService.getUserByEmail('user@example.com');
      expect(user).toBeDefined();
      expect(user?.email).toBe('user@example.com');
      expect(user?.name).toBe('John Doe');
    });

    it('should get user by ID', () => {
      const user = mockAuthService.getUserById('mock-user-1');
      expect(user).toBeDefined();
      expect(user?.id).toBe('mock-user-1');
      expect(user?.email).toBe('user@example.com');
    });

    it('should return undefined for non-existent user', () => {
      const user = mockAuthService.getUserByEmail('nonexistent@example.com');
      expect(user).toBeUndefined();
    });

    it('should add new user', () => {
      const newUser: MockUser = {
        id: 'test-user-1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
        provider: 'credentials'
      };

      mockAuthService.setUser(newUser);
      const retrievedUser = mockAuthService.getUserByEmail('test@example.com');
      expect(retrievedUser).toEqual(newUser);
    });

    it('should update existing user', () => {
      const updatedUser: MockUser = {
        id: 'mock-user-1',
        email: 'user@example.com',
        name: 'Updated John Doe',
        role: 'admin',
        provider: 'google'
      };

      mockAuthService.setUser(updatedUser);
      const retrievedUser = mockAuthService.getUserByEmail('user@example.com');
      expect(retrievedUser?.name).toBe('Updated John Doe');
      expect(retrievedUser?.role).toBe('admin');
    });

    it('should remove user', () => {
      const removed = mockAuthService.removeUser('user@example.com');
      expect(removed).toBe(true);

      const user = mockAuthService.getUserByEmail('user@example.com');
      expect(user).toBeUndefined();
    });

    it('should return false when removing non-existent user', () => {
      const removed = mockAuthService.removeUser('nonexistent@example.com');
      expect(removed).toBe(false);
    });
  });

  describe('OAuth Flows', () => {
    describe('Google OAuth', () => {
      it('should simulate Google OAuth flow', async () => {
        // Use a user that actually has Google as provider
        const googleUser = MOCK_USERS.find(u => u.provider === 'google');
        expect(googleUser).toBeDefined();
        
        const result = await mockAuthService.mockGoogleOAuth(googleUser!.email);
        
        expect(result.user).toBeDefined();
        expect(result.account).toBeDefined();
        expect(result.profile).toBeDefined();
        
        expect(result.user.email).toBe(googleUser!.email);
        expect(result.account.provider).toBe('google');
        expect(result.account.type).toBe('oauth');
        expect(result.profile.email).toBe(googleUser!.email);
      });

      it('should use default Google user when no email specified', async () => {
        const result = await mockAuthService.mockGoogleOAuth();
        
        expect(result.user.provider).toBe('google');
        expect(result.account.provider).toBe('google');
      });

      it('should throw error for non-existent user', async () => {
        await expect(mockAuthService.mockGoogleOAuth('nonexistent@example.com'))
          .rejects.toThrow('Mock Google user not found');
      });
    });

    describe('GitHub OAuth', () => {
      it('should simulate GitHub OAuth flow', async () => {
        const result = await mockAuthService.mockGitHubOAuth('developer@example.com');
        
        expect(result.user).toBeDefined();
        expect(result.account).toBeDefined();
        expect(result.profile).toBeDefined();
        
        expect(result.user.email).toBe('developer@example.com');
        expect(result.account.provider).toBe('github');
        expect(result.profile.login).toBeDefined();
      });

      it('should include GitHub token in account', async () => {
        const result = await mockAuthService.mockGitHubOAuth('developer@example.com');
        
        expect(result.account.access_token).toContain('mock_github_token');
        expect(result.account.scope).toBe('read:user user:email repo');
      });
    });
  });

  describe('Credentials Authentication', () => {
    it('should authenticate demo user', async () => {
      const user = await mockAuthService.mockCredentialsAuth('demo@clonegpt.com', 'demo123');
      
      expect(user).toBeDefined();
      expect(user?.email).toBe('demo@clonegpt.com');
      expect(user?.id).toBe('demo-user');
    });

    it('should authenticate admin user', async () => {
      const user = await mockAuthService.mockCredentialsAuth('admin@clonegpt.com', 'admin123');
      
      expect(user).toBeDefined();
      expect(user?.email).toBe('admin@clonegpt.com');
      expect(user?.role).toBe('admin');
    });

    it('should authenticate test users with test123 password', async () => {
      // Use the first mock user
      const testUser = MOCK_USERS[0];
      const user = await mockAuthService.mockCredentialsAuth(testUser.email, 'test123');
      
      expect(user).toBeDefined();
      expect(user?.email).toBe(testUser.email);
    });

    it('should reject invalid credentials', async () => {
      const user = await mockAuthService.mockCredentialsAuth('user@example.com', 'wrongpassword');
      
      expect(user).toBeNull();
    });

    it('should reject non-existent user', async () => {
      const user = await mockAuthService.mockCredentialsAuth('nonexistent@example.com', 'test123');
      
      expect(user).toBeNull();
    });
  });

  describe('Email Authentication', () => {
    it('should authenticate existing user', async () => {
      // Use an email user or create one
      const emailUser = MOCK_USERS.find(u => u.provider === 'email') || MOCK_USERS[0];
      const user = await mockAuthService.mockEmailAuth(emailUser.email);
      
      expect(user).toBeDefined();
      expect(user.email).toBe(emailUser.email);
      // The provider might be updated to 'email' by the mockEmailAuth method
      expect(['email', emailUser.provider]).toContain(user.provider);
    });

    it('should create new user for email authentication', async () => {
      const email = 'newemail@example.com';
      const user = await mockAuthService.mockEmailAuth(email);
      
      expect(user).toBeDefined();
      expect(user.email).toBe(email);
      expect(user.provider).toBe('email');
      expect(user.name).toBe('newemail');
      expect(user.subscription?.plan).toBe('explorer');
    });
  });

  describe('Session Management', () => {
    it('should create session', () => {
      const sessionId = mockAuthService.createSession('mock-user-1');
      
      expect(sessionId).toBeDefined();
      expect(sessionId).toContain('mock_session_');
    });

    it('should validate valid session', () => {
      const sessionId = mockAuthService.createSession('mock-user-1');
      const validation = mockAuthService.validateSession(sessionId);
      
      expect(validation.valid).toBe(true);
      expect(validation.userId).toBe('mock-user-1');
    });

    it('should reject invalid session', () => {
      const validation = mockAuthService.validateSession('invalid-session');
      
      expect(validation.valid).toBe(false);
      expect(validation.userId).toBe('');
    });

    it('should reject expired session', () => {
      const sessionId = mockAuthService.createSession('mock-user-1', -1000); // Expired
      const validation = mockAuthService.validateSession(sessionId);
      
      expect(validation.valid).toBe(false);
    });

    it('should destroy session', () => {
      const sessionId = mockAuthService.createSession('mock-user-1');
      const destroyed = mockAuthService.destroySession(sessionId);
      
      expect(destroyed).toBe(true);
      
      const validation = mockAuthService.validateSession(sessionId);
      expect(validation.valid).toBe(false);
    });
  });

  describe('OAuth Callback Simulation', () => {
    it('should simulate OAuth callback for Google', async () => {
      const result = await mockAuthService.simulateOAuthCallback('google', 'test-code-123');
      
      expect(result.access_token).toContain('mock_google_token');
      expect(result.token_type).toBe('bearer');
      expect(result.expires_in).toBe(3600);
      expect(result.scope).toBe('openid email profile');
    });

    it('should simulate OAuth callback for GitHub', async () => {
      const result = await mockAuthService.simulateOAuthCallback('github', 'test-code-456');
      
      expect(result.access_token).toContain('mock_github_token');
      expect(result.scope).toBe('read:user user:email repo');
    });

    it('should throw error for provider without mock user', async () => {
      // Remove all Google users temporarily
      const googleUsers = mockAuthService.getAllUsers().filter(u => u.provider === 'google');
      googleUsers.forEach(user => mockAuthService.removeUser(user.email));
      
      await expect(mockAuthService.simulateOAuthCallback('google', 'test-code'))
        .rejects.toThrow('No mock user found for provider: google');
      
      // Restore users
      googleUsers.forEach(user => mockAuthService.setUser(user));
    });
  });

  describe('Mock Authorization URLs', () => {
    it('should generate mock auth URL for Google', () => {
      const url = mockAuthService.getMockAuthUrl('google', 'http://localhost:3000/callback', 'state123');
      
      expect(url).toContain('/api/auth/mock/authorize');
      expect(url).toContain('provider=google');
      expect(url).toContain('callback=http%3A%2F%2Flocalhost%3A3000%2Fcallback');
      expect(url).toContain('state=state123');
    });

    it('should generate mock auth URL for GitHub', () => {
      const url = mockAuthService.getMockAuthUrl('github', 'http://localhost:3000/callback');
      
      expect(url).toContain('/api/auth/mock/authorize');
      expect(url).toContain('provider=github');
      expect(url).toContain('callback=http%3A%2F%2Flocalhost%3A3000%2Fcallback');
    });
  });
});

describe('MOCK_USERS', () => {
  it('should have all required user types', () => {
    const roles = MOCK_USERS.map(user => user.role);
    expect(roles).toContain('user');
    expect(roles).toContain('admin');
    expect(roles).toContain('enterprise');
  });

  it('should have users for all providers', () => {
    const providers = MOCK_USERS.map(user => user.provider);
    expect(providers).toContain('google');
    expect(providers).toContain('github');
    expect(providers).toContain('email');
    expect(providers).toContain('credentials');
  });

  it('should have users with different subscription plans', () => {
    const plans = MOCK_USERS
      .filter(user => user.subscription)
      .map(user => user.subscription!.plan);
    
    expect(plans).toContain('explorer');
    expect(plans).toContain('creator');
    expect(plans).toContain('business');
    expect(plans).toContain('enterprise');
  });

  it('should have valid subscription end dates', () => {
    const now = new Date();
    
    MOCK_USERS.forEach(user => {
      if (user.subscription) {
        expect(user.subscription.currentPeriodEnd).toBeInstanceOf(Date);
        expect(user.subscription.currentPeriodEnd.getTime()).toBeGreaterThan(now.getTime());
      }
    });
  });
});