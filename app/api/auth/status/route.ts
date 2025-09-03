/**
 * Authentication Status API Endpoint
 * 
 * This endpoint provides information about the current authentication configuration
 * and status, useful for development and debugging.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAuthStatus } from '@/lib/integrations/auth/utils';

export async function GET(request: NextRequest) {
  try {
    const status = getAuthStatus();
    
    return NextResponse.json(status);
  } catch (error) {
    console.error('Auth status error:', error);
    return NextResponse.json(
      { error: 'Failed to get authentication status' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return NextResponse.json(
    { error: 'Method not allowed' },
    { status: 405 }
  );
}