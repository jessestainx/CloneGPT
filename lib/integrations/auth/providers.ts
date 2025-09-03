/**
 * Mock Authentication Providers for NextAuth.js
 * 
 * This module provides mock authentication providers that can be used
 * when real OAuth providers are not configured.
 */

import { OAuthConfig, OAuthUserConfig } from 'next-auth/providers';
import { mockAuthService, MockUser } from './mock';

export interface MockGoogleProfile {
  sub: string;
  name: string;
  given_name: string;
  family_name: string;
  picture?: string;
  email: string;
  email_verified: boolean;
  locale: string;
}

export interface MockGitHubProfile {
  id: number;
  login: string;
  node_id: string;
  avatar_url?: string;
  gravatar_id: string;
  url: string;
  html_url: string;
  type: string;
  site_admin: boolean;
  name: string;
  company?: string;
  blog: string;
  location?: string;
  email: string;
  hireable?: boolean;
  bio?: string;
  twitter_username?: string;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

/**
 * Mock Google Provider
 */
export function MockGoogleProvider(options: OAuthUserConfig<MockGoogleProfile>): OAuthConfig<MockGoogleProfile> {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  
  return {
    id: 'google',
    name: 'Google (Mock)',
    type: 'oauth',
    version: '2.0',
    
    authorization: {
      url: `${baseUrl}/api/auth/mock/authorize`,
      params: {
        provider: 'google',
        scope: 'openid email profile',
        response_type: 'code',
        access_type: 'offline',
        prompt: 'consent'
      }
    },
    
    token: `${baseUrl}/api/auth/mock/token`,
    userinfo: `${baseUrl}/api/auth/mock/userinfo`,
    
    profile(profile: MockGoogleProfile) {
      return {
        id: profile.sub,
        name: profile.name,
        email: profile.email,
        image: profile.picture,
      };
    },
    
    style: {
      logo: 'https://authjs.dev/img/providers/google.svg',
      logoDark: 'https://authjs.dev/img/providers/google-dark.svg',
      bg: '#fff',
      text: '#000',
      bgDark: '#fff',
      textDark: '#000',
    },
    
    options
  };
}

/**
 * Mock GitHub Provider
 */
export function MockGitHubProvider(options: OAuthUserConfig<MockGitHubProfile>): OAuthConfig<MockGitHubProfile> {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  
  return {
    id: 'github',
    name: 'GitHub (Mock)',
    type: 'oauth',
    version: '2.0',
    
    authorization: {
      url: `${baseUrl}/api/auth/mock/authorize`,
      params: {
        provider: 'github',
        scope: 'read:user user:email repo',
        response_type: 'code'
      }
    },
    
    token: `${baseUrl}/api/auth/mock/token`,
    userinfo: `${baseUrl}/api/auth/mock/userinfo`,
    
    profile(profile: MockGitHubProfile) {
      return {
        id: profile.id.toString(),
        name: profile.name || profile.login,
        email: profile.email,
        image: profile.avatar_url,
      };
    },
    
    style: {
      logo: 'https://authjs.dev/img/providers/github.svg',
      logoDark: 'https://authjs.dev/img/providers/github-dark.svg',
      bg: '#24292f',
      text: '#fff',
      bgDark: '#24292f',
      textDark: '#fff',
    },
    
    options
  };
}

/**
 * Enhanced Credentials Provider with security checks
 */
export function MockCredentialsProvider() {
  return {
    id: 'credentials',
    name: 'Credentials',
    type: 'credentials',
    credentials: {
      email: { label: 'Email', type: 'email', placeholder: 'demo@clonegpt.com' },
      password: { label: 'Password', type: 'password', placeholder: 'demo123' }
    },
    
    async authorize(credentials: Record<'email' | 'password', string> | undefined, req: any) {
      if (!credentials?.email || !credentials?.password) {
        throw new Error('CredentialsSignin');
      }

      try {
        const ipAddress = req?.headers?.['x-forwarded-for'] || req?.headers?.['x-real-ip'] || 'unknown';
        const userAgent = req?.headers?.['user-agent'] || 'unknown';

        // Import security service
        const { AuthSecurityService } = await import('@/lib/auth/security');
        const { AuthenticationError, AuthErrorType } = await import('@/lib/auth/errors');

        // Check security constraints
        const securityCheck = await AuthSecurityService.checkLoginAttempt(
          credentials.email,
          ipAddress,
          userAgent
        );

        if (!securityCheck.allowed) {
          if (securityCheck.reason?.includes('locked')) {
            throw new Error('AccountLocked');
          } else if (securityCheck.reason?.includes('attempts')) {
            throw new Error('TooManyAttempts');
          } else {
            throw new Error('SuspiciousActivity');
          }
        }

        let user = null;
        let authSuccess = false;

        // Try mock authentication first (for development)
        if (mockAuthService.isMockMode()) {
          user = await mockAuthService.mockCredentialsAuth(credentials.email, credentials.password);
          authSuccess = !!user;
        } else {
          // Real authentication with database
          const { prisma } = await import('@/lib/database');
          const bcrypt = await import('bcryptjs');

          const dbUser = await prisma.user.findUnique({
            where: { email: credentials.email }
          });

          if (dbUser && dbUser.password) {
            const isValidPassword = await bcrypt.compare(credentials.password, dbUser.password);
            
            if (isValidPassword) {
              // Check if account is banned
              if (dbUser.banned) {
                throw new Error('AccessDenied');
              }

              user = {
                id: dbUser.id,
                email: dbUser.email,
                name: dbUser.name,
                image: dbUser.image,
                role: dbUser.role
              };
              authSuccess = true;
            }
          }
        }

        // Record login attempt
        await AuthSecurityService.recordLoginAttempt({
          userId: user?.id,
          email: credentials.email,
          ipAddress,
          userAgent,
          success: authSuccess,
          timestamp: new Date()
        });

        if (user) {
          return user;
        }
        
        throw new Error('CredentialsSignin');
      } catch (error) {
        console.error('Credentials auth error:', error);
        
        // Re-throw specific auth errors
        if (error instanceof Error) {
          if (['AccountLocked', 'TooManyAttempts', 'SuspiciousActivity', 'AccessDenied', 'CredentialsSignin'].includes(error.message)) {
            throw error;
          }
        }
        
        throw new Error('CredentialsSignin');
      }
    }
  };
}

/**
 * Mock Email Provider
 */
export function MockEmailProvider() {
  return {
    id: 'email',
    name: 'Email (Mock)',
    type: 'email',
    
    server: {
      host: 'mock-smtp-server',
      port: 587,
      auth: {
        user: 'mock-user',
        pass: 'mock-password'
      }
    },
    
    from: 'noreply@clonegpt.com',
    
    // Mock email sending
    async sendVerificationRequest({ identifier: email, url, provider, theme }) {
      console.log('📧 Mock Email Verification Request:');
      console.log(`To: ${email}`);
      console.log(`Verification URL: ${url}`);
      console.log('In a real app, this would send an actual email.');
      
      // In development, you could open the URL automatically
      if (process.env.NODE_ENV === 'development') {
        console.log('🔗 Click this link to verify:', url);
      }
      
      return Promise.resolve();
    }
  };
}

/**
 * Get appropriate providers based on environment configuration
 */
export function getAuthProviders() {
  const providers = [];
  
  // Check if real OAuth providers are configured
  const hasGoogleConfig = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET;
  const hasGitHubConfig = process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET;
  const hasEmailConfig = process.env.EMAIL_SERVER_HOST || process.env.EMAIL_FROM;
  const isMockMode = mockAuthService.isMockMode();
  
  if (hasGoogleConfig && !isMockMode) {
    // Use real Google provider
    const GoogleProvider = require('next-auth/providers/google').default;
    providers.push(GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code"
        }
      }
    }));
  } else {
    // Use mock Google provider
    providers.push(MockGoogleProvider({}));
  }
  
  if (hasGitHubConfig && !isMockMode) {
    // Use real GitHub provider
    const GitHubProvider = require('next-auth/providers/github').default;
    providers.push(GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "read:user user:email repo"
        }
      }
    }));
  } else {
    // Use mock GitHub provider
    providers.push(MockGitHubProvider({}));
  }
  
  if (hasEmailConfig && !isMockMode) {
    // Use real Email provider
    const EmailProvider = require('next-auth/providers/email').default;
    providers.push(EmailProvider({
      server: {
        host: process.env.EMAIL_SERVER_HOST,
        port: process.env.EMAIL_SERVER_PORT,
        auth: {
          user: process.env.EMAIL_SERVER_USER,
          pass: process.env.EMAIL_SERVER_PASSWORD,
        },
      },
      from: process.env.EMAIL_FROM,
    }));
  } else {
    // Use mock Email provider
    providers.push(MockEmailProvider());
  }
  
  // Always include credentials provider for demo/testing
  providers.push(MockCredentialsProvider());
  
  return providers;
}

/**
 * Check if we're in mock authentication mode
 */
export function isMockAuthMode(): boolean {
  return mockAuthService.isMockMode();
}

export default {
  MockGoogleProvider,
  MockGitHubProvider,
  MockCredentialsProvider,
  MockEmailProvider,
  getAuthProviders,
  isMockAuthMode
};