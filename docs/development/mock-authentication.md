# Mock Authentication System

The CloneGPT platform includes a comprehensive mock authentication system for development and testing purposes. This system provides realistic authentication flows without requiring external OAuth provider configuration.

## Overview

The mock authentication system automatically activates when:
- `NODE_ENV=development`
- `ENABLE_MOCKS=true`
- OAuth provider credentials are not configured

## Features

### Mock Providers
- **Google OAuth**: Simulates Google OAuth 2.0 flow
- **GitHub OAuth**: Simulates GitHub OAuth flow with repository access
- **Email Authentication**: Mock magic link authentication
- **Credentials**: Username/password authentication for testing

### Test Users

The system includes pre-configured test users with different roles and subscription plans:

| Email | Password | Role | Provider | Plan | Features |
|-------|----------|------|----------|------|----------|
| `user@example.com` | `test123` | user | google | explorer | Basic user |
| `developer@example.com` | `test123` | user | github | creator | GitHub integration |
| `business@example.com` | `test123` | user | email | business | Business features |
| `admin@clonegpt.com` | `admin123` | admin | credentials | enterprise | Admin access |
| `enterprise@company.com` | `test123` | enterprise | google | enterprise | Enterprise features |
| `demo@clonegpt.com` | `demo123` | user | credentials | creator | Demo account |

## Development Tools

### Mock User Switcher
A development component that allows switching between test users:

```tsx
import MockUserSwitcher from '@/components/dev/MockUserSwitcher';

// Add to your development layout
<MockUserSwitcher />
```

### Authentication Test Page
Visit `/dev/auth-test` in development mode to access a comprehensive testing dashboard that includes:
- Current session information
- Provider testing interface
- Mock user management
- Test result tracking
- Authentication status monitoring

## API Endpoints

### Mock OAuth Endpoints
- `GET /api/auth/mock/authorize` - OAuth authorization page
- `POST /api/auth/mock/token` - Token exchange endpoint
- `GET /api/auth/mock/userinfo` - User profile endpoint

### Mock User Management
- `GET /api/auth/mock/users` - List all mock users
- `POST /api/auth/mock/users` - Create/update mock user
- `DELETE /api/auth/mock/users` - Delete mock user

## Usage Examples

### Testing OAuth Flows
```typescript
// Test Google OAuth
await signIn('google');

// Test GitHub OAuth
await signIn('github');

// Test credentials
await signIn('credentials', {
  email: 'demo@clonegpt.com',
  password: 'demo123'
});
```

### Creating Custom Test Users
```typescript
const response = await fetch('/api/auth/mock/users', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'test@example.com',
    name: 'Test User',
    role: 'user',
    provider: 'google',
    subscription: {
      plan: 'creator',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  })
});
```

### Checking Authentication Status
```typescript
import { getCurrentAuthUser, hasRole, getUserPlan } from '@/lib/integrations/auth/utils';

// Get current user
const user = await getCurrentAuthUser();

// Check permissions
const isAdmin = await hasRole('admin');

// Get subscription plan
const plan = await getUserPlan();
```

## Testing

The mock authentication system includes comprehensive tests:

```bash
# Run mock authentication tests
npm test -- __tests__/lib/integrations/auth/mock.test.ts

# Run provider tests
npm test -- __tests__/lib/integrations/auth/providers.test.ts
```

## Configuration

### Environment Variables
```env
# Enable mock mode explicitly
ENABLE_MOCKS=true

# NextAuth configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key

# OAuth providers (leave empty to use mocks)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

### NextAuth Configuration
The system automatically configures NextAuth.js providers based on environment variables:

```typescript
// lib/integrations/auth/providers.ts
export function getAuthProviders() {
  // Returns mock providers when OAuth credentials are not configured
  // Returns real providers when credentials are available and not in mock mode
}
```

## Security Considerations

⚠️ **Important**: The mock authentication system is designed for development only:

- Mock users have predictable passwords
- OAuth flows are simulated locally
- Session tokens are not cryptographically secure
- Never use in production environments

## Troubleshooting

### Common Issues

1. **Mock mode not activating**
   - Check `NODE_ENV` is set to `development`
   - Verify OAuth credentials are not set
   - Set `ENABLE_MOCKS=true` explicitly

2. **Test users not working**
   - Ensure you're using the correct passwords (`test123`, `demo123`, `admin123`)
   - Check that mock users are properly initialized

3. **OAuth flows failing**
   - Verify mock API endpoints are accessible
   - Check browser console for JavaScript errors
   - Ensure NextAuth.js is properly configured

### Debug Mode
Enable debug logging for authentication:

```env
NEXTAUTH_DEBUG=true
```

This will provide detailed logs of the authentication flow in development.