/**
 * Authentication Providers Tests
 * 
 * Tests for mock authentication providers and provider selection logic.
 */

import { 
  MockGoogleProvider, 
  MockGitHubProvider, 
  MockCredentialsProvider,
  MockEmailProvider,
  getAuthProviders,
  isMockAuthMode
} from '@/lib/integrations/auth/providers';

// Mock environment variables
const originalEnv = process.env;

beforeEach(() => {
  jest.resetModules();
  process.env = { ...originalEnv };
});

afterAll(() => {
  process.env = originalEnv;
});

describe('Mock Authentication Providers', () => {
  describe('MockGoogleProvider', () => {
    it('should create Google provider with correct configuration', () => {
      const provider = MockGoogleProvider({});
      
      expect(provider.id).toBe('google');
      expect(provider.name).toBe('Google (Mock)');
      expect(provider.type).toBe('oauth');
      expect(provider.authorization.url).toContain('/api/auth/mock/authorize');
      expect(provider.token).toContain('/api/auth/mock/token');
      expect(provider.userinfo).toContain('/api/auth/mock/userinfo');
    });

    it('should have correct authorization parameters', () => {
      const provider = MockGoogleProvider({});
      
      expect(provider.authorization.params).toEqual({
        provider: 'google',
        scope: 'openid email profile',
        response_type: 'code',
        access_type: 'offline',
        prompt: 'consent'
      });
    });

    it('should transform profile correctly', () => {
      const provider = MockGoogleProvider({});
      const mockProfile = {
        sub: 'mock-user-123',
        name: 'John Doe',
        email: 'john@example.com',
        picture: 'https://example.com/avatar.jpg',
        given_name: 'John',
        family_name: 'Doe',
        email_verified: true,
        locale: 'en'
      };

      const user = provider.profile(mockProfile);
      
      expect(user).toEqual({
        id: 'mock-user-123',
        name: 'John Doe',
        email: 'john@example.com',
        image: 'https://example.com/avatar.jpg'
      });
    });
  });

  describe('MockGitHubProvider', () => {
    it('should create GitHub provider with correct configuration', () => {
      const provider = MockGitHubProvider({});
      
      expect(provider.id).toBe('github');
      expect(provider.name).toBe('GitHub (Mock)');
      expect(provider.type).toBe('oauth');
      expect(provider.authorization.url).toContain('/api/auth/mock/authorize');
    });

    it('should have correct authorization parameters', () => {
      const provider = MockGitHubProvider({});
      
      expect(provider.authorization.params).toEqual({
        provider: 'github',
        scope: 'read:user user:email repo',
        response_type: 'code'
      });
    });

    it('should transform profile correctly', () => {
      const provider = MockGitHubProvider({});
      const mockProfile = {
        id: 12345,
        login: 'johndoe',
        node_id: 'MDQ6VXNlcjEyMzQ1',
        avatar_url: 'https://github.com/avatar.jpg',
        gravatar_id: '',
        url: 'https://api.github.com/users/johndoe',
        html_url: 'https://github.com/johndoe',
        type: 'User',
        site_admin: false,
        name: 'John Doe',
        company: null,
        blog: '',
        location: 'San Francisco',
        email: 'john@example.com',
        hireable: true,
        bio: 'Developer',
        twitter_username: null,
        public_repos: 10,
        public_gists: 5,
        followers: 100,
        following: 50,
        created_at: '2020-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z'
      };

      const user = provider.profile(mockProfile);
      
      expect(user).toEqual({
        id: '12345',
        name: 'John Doe',
        email: 'john@example.com',
        image: 'https://github.com/avatar.jpg'
      });
    });

    it('should use login as name fallback', () => {
      const provider = MockGitHubProvider({});
      const mockProfile = {
        id: 12345,
        login: 'johndoe',
        name: null,
        email: 'john@example.com',
        avatar_url: 'https://github.com/avatar.jpg',
        // ... other required fields
      } as any;

      const user = provider.profile(mockProfile);
      
      expect(user.name).toBe('johndoe');
    });
  });

  describe('MockCredentialsProvider', () => {
    it('should create credentials provider with correct configuration', () => {
      const provider = MockCredentialsProvider();
      
      expect(provider.id).toBe('credentials');
      expect(provider.name).toBe('Credentials (Mock)');
      expect(provider.type).toBe('credentials');
      expect(provider.credentials).toBeDefined();
    });

    it('should have correct credential fields', () => {
      const provider = MockCredentialsProvider();
      
      expect(provider.credentials.email).toEqual({
        label: 'Email',
        type: 'email',
        placeholder: 'test@example.com'
      });
      
      expect(provider.credentials.password).toEqual({
        label: 'Password',
        type: 'password',
        placeholder: 'Use: test123 for mock users'
      });
    });

    it('should authorize valid credentials', async () => {
      const provider = MockCredentialsProvider();
      const credentials = {
        email: 'demo@clonegpt.com',
        password: 'demo123'
      };

      const user = await provider.authorize(credentials);
      
      expect(user).toBeDefined();
      expect(user?.email).toBe('demo@clonegpt.com');
      expect(user?.id).toBe('demo-user');
    });

    it('should reject invalid credentials', async () => {
      const provider = MockCredentialsProvider();
      const credentials = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      const user = await provider.authorize(credentials);
      
      expect(user).toBeNull();
    });

    it('should reject missing credentials', async () => {
      const provider = MockCredentialsProvider();
      
      const user1 = await provider.authorize(undefined);
      expect(user1).toBeNull();
      
      const user2 = await provider.authorize({ email: 'test@example.com' } as any);
      expect(user2).toBeNull();
      
      const user3 = await provider.authorize({ password: 'test123' } as any);
      expect(user3).toBeNull();
    });
  });

  describe('MockEmailProvider', () => {
    it('should create email provider with correct configuration', () => {
      const provider = MockEmailProvider();
      
      expect(provider.id).toBe('email');
      expect(provider.name).toBe('Email (Mock)');
      expect(provider.type).toBe('email');
      expect(provider.server).toBeDefined();
      expect(provider.from).toBe('noreply@clonegpt.com');
    });

    it('should have mock server configuration', () => {
      const provider = MockEmailProvider();
      
      expect(provider.server).toEqual({
        host: 'mock-smtp-server',
        port: 587,
        auth: {
          user: 'mock-user',
          pass: 'mock-password'
        }
      });
    });

    it('should mock email sending', async () => {
      const provider = MockEmailProvider();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await provider.sendVerificationRequest({
        identifier: 'test@example.com',
        url: 'http://localhost:3000/verify',
        provider: provider as any,
        theme: {} as any
      });
      
      expect(consoleSpy).toHaveBeenCalledWith('📧 Mock Email Verification Request:');
      expect(consoleSpy).toHaveBeenCalledWith('To: test@example.com');
      expect(consoleSpy).toHaveBeenCalledWith('Verification URL: http://localhost:3000/verify');
      
      consoleSpy.mockRestore();
    });
  });
});

describe('Provider Selection Logic', () => {
  describe('getAuthProviders', () => {
    it('should return mock providers when no OAuth config is present', () => {
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GITHUB_CLIENT_ID;
      delete process.env.EMAIL_SERVER_HOST;
      
      const providers = getAuthProviders();
      
      expect(providers).toHaveLength(4); // Google, GitHub, Email, Credentials
      expect(providers.find(p => p.id === 'google')?.name).toBe('Google (Mock)');
      expect(providers.find(p => p.id === 'github')?.name).toBe('GitHub (Mock)');
      expect(providers.find(p => p.id === 'email')?.name).toBe('Email (Mock)');
      expect(providers.find(p => p.id === 'credentials')?.name).toBe('Credentials (Mock)');
    });

    it('should return real providers when OAuth config is present and not in mock mode', () => {
      process.env.GOOGLE_CLIENT_ID = 'real-google-id';
      process.env.GOOGLE_CLIENT_SECRET = 'real-google-secret';
      process.env.GITHUB_CLIENT_ID = 'real-github-id';
      process.env.GITHUB_CLIENT_SECRET = 'real-github-secret';
      process.env.EMAIL_SERVER_HOST = 'smtp.example.com';
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_MOCKS = 'false';
      
      // Mock the require calls since we can't actually import the real providers in tests
      const mockGoogleProvider = jest.fn(() => ({ id: 'google', name: 'Google' }));
      const mockGitHubProvider = jest.fn(() => ({ id: 'github', name: 'GitHub' }));
      const mockEmailProvider = jest.fn(() => ({ id: 'email', name: 'Email' }));
      
      jest.doMock('next-auth/providers/google', () => ({ default: mockGoogleProvider }));
      jest.doMock('next-auth/providers/github', () => ({ default: mockGitHubProvider }));
      jest.doMock('next-auth/providers/email', () => ({ default: mockEmailProvider }));
      
      // Re-import to get the mocked version
      const { getAuthProviders: getAuthProvidersWithMocks } = require('@/lib/integrations/auth/providers');
      const providers = getAuthProvidersWithMocks();
      
      expect(providers).toHaveLength(4);
      expect(mockGoogleProvider).toHaveBeenCalled();
      expect(mockGitHubProvider).toHaveBeenCalled();
      expect(mockEmailProvider).toHaveBeenCalled();
    });

    it('should always include credentials provider', () => {
      const providers = getAuthProviders();
      const credentialsProvider = providers.find(p => p.id === 'credentials');
      
      expect(credentialsProvider).toBeDefined();
      expect(credentialsProvider?.name).toBe('Credentials (Mock)');
    });
  });

  describe('isMockAuthMode', () => {
    it('should return true in development', () => {
      process.env.NODE_ENV = 'development';
      expect(isMockAuthMode()).toBe(true);
    });

    it('should return true when ENABLE_MOCKS is true', () => {
      process.env.ENABLE_MOCKS = 'true';
      process.env.NODE_ENV = 'production';
      expect(isMockAuthMode()).toBe(true);
    });

    it('should return true when OAuth providers are not configured', () => {
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_MOCKS = 'false';
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GITHUB_CLIENT_ID;
      expect(isMockAuthMode()).toBe(true);
    });

    it('should return false when OAuth providers are configured in production', () => {
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_MOCKS = 'false';
      process.env.GOOGLE_CLIENT_ID = 'test-google-id';
      process.env.GITHUB_CLIENT_ID = 'test-github-id';
      expect(isMockAuthMode()).toBe(false);
    });
  });
});