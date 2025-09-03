/**
 * Mock OAuth Token Endpoint
 * 
 * This endpoint simulates the OAuth token exchange for development testing.
 * It exchanges authorization codes for mock access tokens.
 */

import { NextRequest, NextResponse } from 'next/server';
import { mockAuthService } from '@/lib/integrations/auth/mock';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const formData = body || Object.fromEntries(await request.formData().catch(() => []));

    const {
      grant_type,
      code,
      client_id,
      client_secret,
      redirect_uri,
      mock_user
    } = formData;

    // Validate required parameters
    if (grant_type !== 'authorization_code') {
      return NextResponse.json(
        { 
          error: 'unsupported_grant_type',
          error_description: 'Only authorization_code grant type is supported'
        },
        { status: 400 }
      );
    }

    if (!code) {
      return NextResponse.json(
        { 
          error: 'invalid_request',
          error_description: 'Missing authorization code'
        },
        { status: 400 }
      );
    }

    // Extract provider from code or client_id
    let provider = 'google'; // default
    if (code.includes('github') || client_id?.includes('github')) {
      provider = 'github';
    } else if (code.includes('google') || client_id?.includes('google')) {
      provider = 'google';
    }

    // Get mock user if specified
    let mockUser;
    if (mock_user) {
      mockUser = mockAuthService.getUserByEmail(mock_user);
    } else {
      // Get default user for provider
      const allUsers = mockAuthService.getAllUsers();
      mockUser = allUsers.find(user => user.provider === provider);
    }

    if (!mockUser) {
      return NextResponse.json(
        { 
          error: 'invalid_grant',
          error_description: 'Invalid authorization code or user not found'
        },
        { status: 400 }
      );
    }

    // Generate mock tokens
    const accessToken = `mock_${provider}_access_token_${mockUser.id}_${Date.now()}`;
    const refreshToken = `mock_${provider}_refresh_token_${mockUser.id}_${Date.now()}`;
    const idToken = generateMockIdToken(mockUser, provider);

    // Token response
    const tokenResponse = {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600, // 1 hour
      refresh_token: refreshToken,
      scope: provider === 'github' ? 'read:user user:email repo' : 'openid email profile',
      ...(provider === 'google' && { id_token: idToken })
    };

    return NextResponse.json(tokenResponse);

  } catch (error) {
    console.error('Mock token endpoint error:', error);
    return NextResponse.json(
      { 
        error: 'server_error',
        error_description: 'Internal server error'
      },
      { status: 500 }
    );
  }
}

/**
 * Generate a mock ID token (JWT-like structure for Google OAuth)
 */
function generateMockIdToken(user: any, provider: string): string {
  if (provider !== 'google') return '';

  const header = {
    alg: 'RS256',
    typ: 'JWT',
    kid: 'mock-key-id'
  };

  const payload = {
    iss: 'https://accounts.google.com',
    aud: process.env.GOOGLE_CLIENT_ID || 'mock-client-id',
    sub: user.id,
    email: user.email,
    email_verified: true,
    name: user.name,
    picture: user.image,
    given_name: user.name.split(' ')[0],
    family_name: user.name.split(' ').slice(1).join(' '),
    locale: 'en',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  };

  // Create a mock JWT (not actually signed, just base64 encoded)
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mockSignature = 'mock-signature-for-development-only';

  return `${encodedHeader}.${encodedPayload}.${mockSignature}`;
}

// Handle GET requests (some OAuth flows use GET)
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const formData = Object.fromEntries(searchParams.entries());
  
  // Convert to POST-like handling
  const mockRequest = {
    json: () => Promise.resolve(formData),
    formData: () => Promise.resolve(new FormData())
  } as any;

  return POST(mockRequest);
}