/**
 * Mock Users Management API
 * 
 * This endpoint provides management functionality for mock users in development.
 * It allows listing, creating, and switching between test users.
 */

import { NextRequest, NextResponse } from 'next/server';
import { mockAuthService, MockUser } from '@/lib/integrations/auth/mock';

/**
 * GET /api/auth/mock/users - List all mock users
 */
export async function GET(request: NextRequest) {
  try {
    // Only allow in development/mock mode
    if (!mockAuthService.isMockMode()) {
      return NextResponse.json(
        { error: 'Mock users API is only available in development mode' },
        { status: 403 }
      );
    }

    const users = mockAuthService.getAllUsers();
    
    // Return sanitized user data (without sensitive info)
    const sanitizedUsers = users.map(user => ({
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
      role: user.role,
      provider: user.provider,
      githubUsername: user.githubUsername,
      subscription: user.subscription,
      hasGitHubToken: !!user.githubToken,
      hasStripeCustomer: !!user.stripeCustomerId
    }));

    return NextResponse.json({
      users: sanitizedUsers,
      total: sanitizedUsers.length,
      mockMode: true
    });

  } catch (error) {
    console.error('Mock users GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch mock users' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/auth/mock/users - Create or update a mock user
 */
export async function POST(request: NextRequest) {
  try {
    // Only allow in development/mock mode
    if (!mockAuthService.isMockMode()) {
      return NextResponse.json(
        { error: 'Mock users API is only available in development mode' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      email,
      name,
      image,
      role = 'user',
      provider = 'credentials',
      githubUsername,
      githubToken,
      stripeCustomerId,
      subscription
    } = body;

    if (!email || !name) {
      return NextResponse.json(
        { error: 'Email and name are required' },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = mockAuthService.getUserByEmail(email);
    
    const mockUser: MockUser = {
      id: existingUser?.id || `mock-user-${Date.now()}`,
      email,
      name,
      image,
      role: role as 'user' | 'admin' | 'enterprise',
      provider: provider as 'google' | 'github' | 'email' | 'credentials',
      githubUsername,
      githubToken,
      stripeCustomerId,
      subscription: subscription || {
        plan: 'explorer',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    };

    mockAuthService.setUser(mockUser);

    return NextResponse.json({
      message: existingUser ? 'Mock user updated' : 'Mock user created',
      user: {
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        image: mockUser.image,
        role: mockUser.role,
        provider: mockUser.provider,
        githubUsername: mockUser.githubUsername,
        subscription: mockUser.subscription,
        hasGitHubToken: !!mockUser.githubToken,
        hasStripeCustomer: !!mockUser.stripeCustomerId
      }
    });

  } catch (error) {
    console.error('Mock users POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create/update mock user' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/auth/mock/users - Delete a mock user
 */
export async function DELETE(request: NextRequest) {
  try {
    // Only allow in development/mock mode
    if (!mockAuthService.isMockMode()) {
      return NextResponse.json(
        { error: 'Mock users API is only available in development mode' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json(
        { error: 'Email parameter is required' },
        { status: 400 }
      );
    }

    const deleted = mockAuthService.removeUser(email);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Mock user not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Mock user deleted',
      email
    });

  } catch (error) {
    console.error('Mock users DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete mock user' },
      { status: 500 }
    );
  }
}