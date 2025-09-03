/**
 * Authentication Utilities for Mock and Real Authentication
 * 
 * This module provides utilities for working with both mock and real authentication
 * in development and production environments.
 */

import { getServerSession } from 'next-auth/next';
import { mockAuthService, MockUser } from './mock';
import { isMockAuthMode } from './providers';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string;
  role: 'user' | 'admin' | 'enterprise';
  githubToken?: string;
  githubUsername?: string;
  stripeCustomerId?: string;
  subscription?: {
    plan: 'explorer' | 'creator' | 'business' | 'enterprise';
    status: 'active' | 'inactive' | 'canceled';
    currentPeriodEnd: Date;
  };
}

/**
 * Get current authenticated user (works with both mock and real auth)
 */
export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return null;
    }

    // In mock mode, get enhanced user data from mock service
    if (isMockAuthMode()) {
      const mockUser = mockAuthService.getUserByEmail(session.user.email);
      if (mockUser) {
        return {
          id: mockUser.id,
          email: mockUser.email,
          name: mockUser.name,
          image: mockUser.image,
          role: mockUser.role,
          githubToken: mockUser.githubToken,
          githubUsername: mockUser.githubUsername,
          stripeCustomerId: mockUser.stripeCustomerId,
          subscription: mockUser.subscription
        };
      }
    }

    // For real authentication, return session user data
    return {
      id: session.user.id || 'unknown',
      email: session.user.email,
      name: session.user.name || 'Unknown User',
      image: session.user.image,
      role: (session.user as any).role || 'user',
      githubToken: (session.user as any).githubToken,
      githubUsername: (session.user as any).githubUsername,
      stripeCustomerId: (session.user as any).stripeCustomerId,
      subscription: (session.user as any).subscription
    };
  } catch (error) {
    console.error('Get current auth user error:', error);
    return null;
  }
}

/**
 * Check if user has specific role
 */
export async function hasRole(requiredRole: 'user' | 'admin' | 'enterprise'): Promise<boolean> {
  const user = await getCurrentAuthUser();
  if (!user) return false;

  const roleHierarchy = {
    'user': 1,
    'admin': 2,
    'enterprise': 3
  };

  return roleHierarchy[user.role] >= roleHierarchy[requiredRole];
}

/**
 * Check if user has active subscription
 */
export async function hasActiveSubscription(): Promise<boolean> {
  const user = await getCurrentAuthUser();
  if (!user?.subscription) return false;

  return user.subscription.status === 'active' && 
         user.subscription.currentPeriodEnd > new Date();
}

/**
 * Get user's subscription plan
 */
export async function getUserPlan(): Promise<'explorer' | 'creator' | 'business' | 'enterprise'> {
  const user = await getCurrentAuthUser();
  return user?.subscription?.plan || 'explorer';
}

/**
 * Check if user has GitHub integration
 */
export async function hasGitHubIntegration(): Promise<boolean> {
  const user = await getCurrentAuthUser();
  return !!(user?.githubToken && user?.githubUsername);
}

/**
 * Get user's GitHub token (for API calls)
 */
export async function getGitHubToken(): Promise<string | null> {
  const user = await getCurrentAuthUser();
  return user?.githubToken || null;
}

/**
 * Create a test session for development
 */
export function createTestSession(userEmail: string): any {
  if (!isMockAuthMode()) {
    throw new Error('Test sessions can only be created in mock mode');
  }

  const mockUser = mockAuthService.getUserByEmail(userEmail);
  if (!mockUser) {
    throw new Error(`Mock user not found: ${userEmail}`);
  }

  return {
    user: {
      id: mockUser.id,
      email: mockUser.email,
      name: mockUser.name,
      image: mockUser.image,
      role: mockUser.role,
      githubToken: mockUser.githubToken,
      githubUsername: mockUser.githubUsername,
      stripeCustomerId: mockUser.stripeCustomerId,
      subscription: mockUser.subscription
    },
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
  };
}

/**
 * Get all available test users (mock mode only)
 */
export function getTestUsers(): MockUser[] {
  if (!isMockAuthMode()) {
    return [];
  }
  
  return mockAuthService.getAllUsers();
}

/**
 * Switch to a different test user (mock mode only)
 */
export function switchTestUser(userEmail: string): MockUser | null {
  if (!isMockAuthMode()) {
    throw new Error('User switching is only available in mock mode');
  }

  const mockUser = mockAuthService.getUserByEmail(userEmail);
  if (!mockUser) {
    throw new Error(`Mock user not found: ${userEmail}`);
  }

  // In a real implementation, this would update the session
  // For now, we'll just return the user data
  return mockUser;
}

/**
 * Validate authentication requirements for API routes
 */
export async function validateAuth(requiredRole?: 'user' | 'admin' | 'enterprise') {
  const user = await getCurrentAuthUser();
  
  if (!user) {
    throw new Error('Authentication required');
  }

  if (requiredRole && !(await hasRole(requiredRole))) {
    throw new Error(`Insufficient permissions. Required role: ${requiredRole}`);
  }

  return user;
}

/**
 * Get authentication status and configuration info
 */
export function getAuthStatus() {
  const isMock = isMockAuthMode();
  const hasGoogleConfig = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const hasGitHubConfig = !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  const hasEmailConfig = !!(process.env.EMAIL_SERVER_HOST || process.env.EMAIL_FROM);

  return {
    isMockMode: isMock,
    providers: {
      google: {
        configured: hasGoogleConfig,
        mock: isMock || !hasGoogleConfig
      },
      github: {
        configured: hasGitHubConfig,
        mock: isMock || !hasGitHubConfig
      },
      email: {
        configured: hasEmailConfig,
        mock: isMock || !hasEmailConfig
      },
      credentials: {
        configured: true,
        mock: isMock
      }
    },
    testUsers: isMock ? mockAuthService.getAllUsers().length : 0
  };
}

export default {
  getCurrentAuthUser,
  hasRole,
  hasActiveSubscription,
  getUserPlan,
  hasGitHubIntegration,
  getGitHubToken,
  createTestSession,
  getTestUsers,
  switchTestUser,
  validateAuth,
  getAuthStatus
};