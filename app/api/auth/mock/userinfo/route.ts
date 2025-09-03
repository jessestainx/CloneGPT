/**
 * Mock OAuth UserInfo Endpoint
 * 
 * This endpoint simulates the OAuth userinfo endpoint for development testing.
 * It returns user profile information based on the access token.
 */

import { NextRequest, NextResponse } from 'next/server';
import { mockAuthService } from '@/lib/integrations/auth/mock';

export async function GET(request: NextRequest) {
  try {
    // Extract access token from Authorization header
    const authHeader = request.headers.get('Authorization');
    const accessToken = authHeader?.replace('Bearer ', '');

    if (!accessToken) {
      return NextResponse.json(
        { 
          error: 'invalid_request',
          error_description: 'Missing access token'
        },
        { status: 401 }
      );
    }

    // Parse token to extract user info
    const tokenParts = accessToken.split('_');
    if (tokenParts.length < 4 || !tokenParts[0].startsWith('mock')) {
      return NextResponse.json(
        { 
          error: 'invalid_token',
          error_description: 'Invalid access token format'
        },
        { status: 401 }
      );
    }

    const provider = tokenParts[1]; // google, github, etc.
    const userId = tokenParts[4]; // user ID

    // Find the mock user
    const mockUser = mockAuthService.getUserById(userId);
    if (!mockUser) {
      return NextResponse.json(
        { 
          error: 'invalid_token',
          error_description: 'User not found for token'
        },
        { status: 401 }
      );
    }

    // Return user info based on provider format
    let userInfo;

    if (provider === 'google') {
      userInfo = {
        sub: mockUser.id,
        name: mockUser.name,
        given_name: mockUser.name.split(' ')[0],
        family_name: mockUser.name.split(' ').slice(1).join(' '),
        picture: mockUser.image,
        email: mockUser.email,
        email_verified: true,
        locale: 'en'
      };
    } else if (provider === 'github') {
      userInfo = {
        id: parseInt(mockUser.id.replace(/\D/g, '')) || 12345,
        login: mockUser.githubUsername || mockUser.name.toLowerCase().replace(' ', ''),
        node_id: `MDQ6VXNlcjEyMzQ1`,
        avatar_url: mockUser.image,
        gravatar_id: '',
        url: `https://api.github.com/users/${mockUser.githubUsername || 'mockuser'}`,
        html_url: `https://github.com/${mockUser.githubUsername || 'mockuser'}`,
        type: 'User',
        site_admin: mockUser.role === 'admin',
        name: mockUser.name,
        company: mockUser.role === 'enterprise' ? 'Enterprise Corp' : null,
        blog: '',
        location: 'Mock City',
        email: mockUser.email,
        hireable: true,
        bio: `Mock ${mockUser.role} user for development testing`,
        twitter_username: null,
        public_repos: mockUser.role === 'admin' ? 50 : 10,
        public_gists: 5,
        followers: mockUser.role === 'admin' ? 100 : 20,
        following: 30,
        created_at: '2020-01-01T00:00:00Z',
        updated_at: new Date().toISOString()
      };
    } else {
      // Generic user info
      userInfo = {
        id: mockUser.id,
        name: mockUser.name,
        email: mockUser.email,
        image: mockUser.image,
        role: mockUser.role
      };
    }

    return NextResponse.json(userInfo);

  } catch (error) {
    console.error('Mock userinfo endpoint error:', error);
    return NextResponse.json(
      { 
        error: 'server_error',
        error_description: 'Internal server error'
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  // Some implementations use POST for userinfo
  return GET(request);
}