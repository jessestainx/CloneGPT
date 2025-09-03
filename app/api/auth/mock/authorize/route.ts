/**
 * Mock OAuth Authorization Endpoint
 * 
 * This endpoint simulates the OAuth authorization flow for development testing.
 * It provides a user selection interface for different mock users.
 */

import { NextRequest, NextResponse } from 'next/server';
import { mockAuthService } from '@/lib/integrations/auth/mock';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const provider = searchParams.get('provider');
  const callbackUrl = searchParams.get('callback') || searchParams.get('redirect_uri');
  const state = searchParams.get('state');
  const clientId = searchParams.get('client_id');

  if (!provider || !callbackUrl) {
    return NextResponse.json(
      { error: 'Missing required parameters: provider and callback' },
      { status: 400 }
    );
  }

  // Get available mock users for this provider
  const allUsers = mockAuthService.getAllUsers();
  const providerUsers = allUsers.filter(user => user.provider === provider || provider === 'credentials');

  // Generate mock authorization code
  const authCode = `mock_auth_code_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Create the mock authorization page HTML
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Mock ${provider.charAt(0).toUpperCase() + provider.slice(1)} Authorization</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 600px;
          margin: 50px auto;
          padding: 20px;
          background: #f5f5f5;
        }
        .container {
          background: white;
          padding: 30px;
          border-radius: 8px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
          text-align: center;
          margin-bottom: 30px;
        }
        .provider-logo {
          width: 48px;
          height: 48px;
          margin: 0 auto 15px;
          background: ${provider === 'google' ? '#4285f4' : '#24292f'};
          border-radius: ${provider === 'google' ? '50%' : '8px'};
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: bold;
          font-size: 20px;
        }
        .user-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }
        .user-item {
          margin-bottom: 10px;
        }
        .user-button {
          width: 100%;
          padding: 15px;
          border: 2px solid #e1e5e9;
          border-radius: 8px;
          background: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 15px;
          transition: all 0.2s;
          text-align: left;
        }
        .user-button:hover {
          border-color: ${provider === 'google' ? '#4285f4' : '#24292f'};
          background: #f8f9fa;
        }
        .user-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #e1e5e9;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          color: #666;
        }
        .user-info {
          flex: 1;
        }
        .user-name {
          font-weight: 600;
          margin-bottom: 2px;
        }
        .user-email {
          color: #666;
          font-size: 14px;
        }
        .user-role {
          background: ${provider === 'google' ? '#4285f4' : '#24292f'};
          color: white;
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 12px;
          text-transform: uppercase;
        }
        .info-box {
          background: #f8f9fa;
          border: 1px solid #e1e5e9;
          border-radius: 6px;
          padding: 15px;
          margin-bottom: 20px;
          font-size: 14px;
          color: #666;
        }
        .cancel-button {
          width: 100%;
          padding: 12px;
          border: 1px solid #e1e5e9;
          border-radius: 6px;
          background: white;
          color: #666;
          cursor: pointer;
          margin-top: 15px;
        }
        .cancel-button:hover {
          background: #f8f9fa;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="provider-logo">
            ${provider === 'google' ? 'G' : provider === 'github' ? 'GH' : 'E'}
          </div>
          <h2>Mock ${provider.charAt(0).toUpperCase() + provider.slice(1)} Authorization</h2>
          <p>Choose a test user to sign in with:</p>
        </div>

        <div class="info-box">
          <strong>🧪 Development Mode:</strong> This is a mock authorization page for testing. 
          In production, this would redirect to the real ${provider} authorization server.
        </div>

        <ul class="user-list">
          ${providerUsers.map(user => `
            <li class="user-item">
              <button class="user-button" onclick="authorizeUser('${user.email}')">
                <div class="user-avatar">
                  ${user.image ? `<img src="${user.image}" alt="${user.name}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">` : user.name.charAt(0)}
                </div>
                <div class="user-info">
                  <div class="user-name">${user.name}</div>
                  <div class="user-email">${user.email}</div>
                </div>
                <div class="user-role">${user.role}</div>
              </button>
            </li>
          `).join('')}
        </ul>

        <button class="cancel-button" onclick="cancelAuth()">
          Cancel Authorization
        </button>
      </div>

      <script>
        function authorizeUser(email) {
          const params = new URLSearchParams({
            code: '${authCode}',
            state: '${state || ''}',
            mock_user: email
          });
          
          const callbackUrl = '${callbackUrl}';
          const separator = callbackUrl.includes('?') ? '&' : '?';
          window.location.href = callbackUrl + separator + params.toString();
        }

        function cancelAuth() {
          const params = new URLSearchParams({
            error: 'access_denied',
            error_description: 'User cancelled authorization',
            state: '${state || ''}'
          });
          
          const callbackUrl = '${callbackUrl}';
          const separator = callbackUrl.includes('?') ? '&' : '?';
          window.location.href = callbackUrl + separator + params.toString();
        }
      </script>
    </body>
    </html>
  `;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html',
    },
  });
}

export async function POST(request: NextRequest) {
  // Handle form-based authorization (for credentials provider)
  const formData = await request.formData();
  const provider = formData.get('provider') as string;
  const email = formData.get('email') as string;
  const callbackUrl = formData.get('callback') as string;
  const state = formData.get('state') as string;

  if (!provider || !email || !callbackUrl) {
    return NextResponse.json(
      { error: 'Missing required parameters' },
      { status: 400 }
    );
  }

  // Generate mock authorization code
  const authCode = `mock_auth_code_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Redirect to callback with authorization code
  const params = new URLSearchParams({
    code: authCode,
    state: state || '',
    mock_user: email
  });

  const separator = callbackUrl.includes('?') ? '&' : '?';
  const redirectUrl = `${callbackUrl}${separator}${params.toString()}`;

  return NextResponse.redirect(redirectUrl);
}