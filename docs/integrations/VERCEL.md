# 🚀 Vercel Integration Documentation

## Overview

The Vercel integration provides comprehensive deployment automation for CloneGPT, enabling seamless project deployment, monitoring, and management through the Vercel platform.

## Features

### Core Deployment
- **Project Creation**: Automated Vercel project setup
- **GitHub Integration**: Direct deployment from GitHub repositories
- **Framework Detection**: Automatic framework configuration (Next.js, React, etc.)
- **Build Configuration**: Custom build commands and output directories
- **Environment Variables**: Secure environment variable management

### Monitoring & Management
- **Real-time Status**: Live deployment status tracking
- **Build Logs**: Comprehensive build log retrieval and analysis
- **Performance Metrics**: Deployment timing and success rates
- **Error Handling**: Intelligent error detection and recovery

### Domain Management
- **Custom Domains**: Add and verify custom domains
- **SSL Certificates**: Automatic SSL certificate provisioning
- **DNS Configuration**: Domain verification and setup assistance
- **Subdomain Management**: Support for multiple subdomains

### Team & Access Control
- **Team Management**: Multi-team support for enterprise users
- **User Permissions**: Granular access control
- **Project Sharing**: Collaborative project management
- **Audit Logging**: Complete deployment audit trails

## Configuration

### Environment Variables

```env
# Required
VERCEL_TOKEN=vercel_your-deployment-token

# Optional
VERCEL_TEAM_ID=team_your-team-id
VERCEL_DEFAULT_TEAM_ID=team_default-team-id
```

### Getting Your Vercel Token

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Navigate to Settings → Tokens
3. Create a new token with deployment permissions
4. Copy the token (starts with `vercel_`)

### Team Configuration

For enterprise users with multiple teams:

1. Get your team ID from the Vercel dashboard URL
2. Set `VERCEL_TEAM_ID` for default team operations
3. Individual operations can override team context

## Usage Examples

### Basic Deployment

```typescript
import { VercelService } from '@/lib/integrations/vercel/VercelService'

const vercel = new VercelService('vercel', {
  enabled: true,
  provider: 'vercel',
  token: process.env.VERCEL_TOKEN!,
  teamId: process.env.VERCEL_TEAM_ID
})

// Initialize the service
await vercel.initialize({
  enabled: true,
  provider: 'vercel'
})

// Deploy a project
const deployment = await vercel.deployProject({
  name: 'my-awesome-app',
  gitUrl: 'https://github.com/username/my-awesome-app',
  framework: 'nextjs',
  buildCommand: 'npm run build',
  outputDirectory: '.next',
  target: 'production',
  environmentVariables: {
    NODE_ENV: 'production',
    API_URL: 'https://api.myapp.com'
  }
})

if (deployment.success) {
  console.log(`Deployed to: ${deployment.data.url}`)
  console.log(`Deployment ID: ${deployment.data.id}`)
}
```

### Monitoring Deployment Status

```typescript
// Get deployment status
const status = await vercel.getDeploymentStatus(deploymentId)

if (status.success) {
  console.log(`Status: ${status.data.status}`)
  console.log(`URL: ${status.data.url}`)
  
  if (status.data.logs) {
    console.log('Build logs:', status.data.logs)
  }
}

// List all deployments for a project
const deployments = await vercel.listDeployments(projectId, {
  limit: 10,
  state: 'READY'
})
```

### Project Management

```typescript
// Create a new project
const project = await vercel.createProject('my-new-project', {
  framework: 'nextjs',
  buildCommand: 'npm run build',
  outputDirectory: '.next',
  environmentVariables: {
    DATABASE_URL: 'postgresql://...',
    NEXTAUTH_SECRET: 'your-secret'
  },
  gitRepository: {
    type: 'github',
    repo: 'username/my-new-project'
  }
})

// Get project details
const projectDetails = await vercel.getProject(projectId)

// List all projects
const projects = await vercel.listProjects({
  limit: 20
})

// Delete a project
await vercel.deleteProject(projectId)
```

### Domain Management

```typescript
// Add a custom domain
const domain = await vercel.addDomain(projectId, 'myapp.com')

if (domain.success) {
  console.log(`Domain added: ${domain.data.domain}`)
  console.log(`Verified: ${domain.data.verified}`)
}

// List all domains for a project
const domains = await vercel.listDomains(projectId)

// Verify domain ownership
const verification = await vercel.verifyDomain(projectId, 'myapp.com')

// Remove a domain
await vercel.removeDomain(projectId, 'myapp.com')
```

### Environment Variables

```typescript
// Set environment variables
await vercel.setEnvironmentVariables(projectId, {
  DATABASE_URL: 'postgresql://...',
  STRIPE_SECRET_KEY: 'sk_live_...',
  NEXTAUTH_SECRET: 'your-secret'
}, ['production', 'preview'])

// Get environment variables
const envVars = await vercel.getEnvironmentVariables(projectId)

// Delete an environment variable
await vercel.deleteEnvironmentVariable(projectId, envVarId)
```

### Team Operations

```typescript
// Get current user info
const user = await vercel.getCurrentUser()

// List available teams
const teams = await vercel.listTeams()

// Switch team context
vercel.setTeamId('team_new_team_id')
```

## Webhook Integration

### Setting Up Webhooks

```typescript
// Get webhook URL for your application
const webhookUrl = vercel.getWebhookUrl()
console.log(`Configure this URL in Vercel: ${webhookUrl}`)

// Validate incoming webhooks
const isValid = vercel.validateWebhook(payload, signature)

// Process webhook events
await vercel.processWebhook(webhookPayload)
```

### Webhook Events

The service handles these Vercel webhook events:

- `deployment.created` - New deployment started
- `deployment.ready` - Deployment completed successfully
- `deployment.error` - Deployment failed
- `deployment.canceled` - Deployment was canceled

### Event Handling

```typescript
// Listen for deployment events
vercel.on('deployment-ready', (deployment) => {
  console.log(`Deployment ${deployment.id} is ready at ${deployment.url}`)
  // Notify user, update database, etc.
})

vercel.on('deployment-error', (deployment) => {
  console.error(`Deployment ${deployment.id} failed:`, deployment.error)
  // Handle error, notify user, retry, etc.
})
```

## Error Handling

### Common Errors

```typescript
try {
  const deployment = await vercel.deployProject(params)
} catch (error) {
  if (error.statusCode === 401) {
    console.error('Invalid Vercel token')
  } else if (error.statusCode === 403) {
    console.error('Insufficient permissions')
  } else if (error.statusCode === 429) {
    console.error('Rate limit exceeded')
  } else {
    console.error('Deployment failed:', error.message)
  }
}
```

### Retry Logic

The service includes automatic retry logic for transient failures:

- Network timeouts
- Rate limiting (with exponential backoff)
- Temporary API unavailability
- Build queue delays

## Mock Service for Development

For development and testing, use the mock service:

```typescript
import { VercelMockService } from '@/lib/integrations/vercel/VercelMockService'

const mockVercel = new VercelMockService('vercel', {
  enabled: true,
  provider: 'vercel'
})

// Same API, but returns mock data
const deployment = await mockVercel.deployProject({
  name: 'test-app',
  gitUrl: 'https://github.com/test/repo'
})
```

## Best Practices

### Security
- Store Vercel tokens securely in environment variables
- Use team-scoped tokens for multi-tenant applications
- Regularly rotate deployment tokens
- Validate webhook signatures

### Performance
- Cache project and deployment data when possible
- Use batch operations for multiple deployments
- Implement proper rate limiting in your application
- Monitor deployment metrics and optimize build times

### Reliability
- Always handle deployment failures gracefully
- Implement fallback deployment strategies
- Monitor deployment success rates
- Set up alerts for deployment failures

### Scaling
- Use team management for enterprise customers
- Implement deployment queuing for high-volume usage
- Consider deployment limits and quotas
- Monitor API usage and costs

## Troubleshooting

### Common Issues

**Invalid Token Error**
```
Error: Invalid Vercel token
```
- Verify token format (should start with `vercel_`)
- Check token permissions in Vercel dashboard
- Ensure token hasn't expired

**Project Not Found**
```
Error: Project not found
```
- Verify project ID is correct
- Check team context if using teams
- Ensure project exists in the specified team

**Deployment Timeout**
```
Error: Deployment timed out
```
- Check build logs for errors
- Verify build command and dependencies
- Consider increasing timeout limits

**Domain Verification Failed**
```
Error: Domain verification failed
```
- Check DNS configuration
- Verify domain ownership
- Wait for DNS propagation (up to 48 hours)

### Debug Mode

Enable debug logging:

```typescript
const vercel = new VercelService('vercel', {
  enabled: true,
  provider: 'vercel',
  token: process.env.VERCEL_TOKEN!,
  debug: true // Enable debug logging
})
```

## API Reference

### Core Methods

- `deployProject(params)` - Deploy a project from GitHub
- `getDeploymentStatus(id)` - Get deployment status and logs
- `createProject(name, options)` - Create a new Vercel project
- `getProject(id)` - Get project details
- `listProjects(options)` - List all projects
- `deleteProject(id)` - Delete a project

### Domain Methods

- `addDomain(projectId, domain)` - Add custom domain
- `listDomains(projectId)` - List project domains
- `verifyDomain(projectId, domain)` - Verify domain ownership
- `removeDomain(projectId, domain)` - Remove domain

### Environment Methods

- `setEnvironmentVariables(projectId, vars, targets)` - Set env vars
- `getEnvironmentVariables(projectId)` - Get env vars
- `deleteEnvironmentVariable(projectId, envId)` - Delete env var

### Team Methods

- `getCurrentUser()` - Get current user info
- `listTeams()` - List available teams
- `setTeamId(teamId)` - Switch team context

### Utility Methods

- `validateConfig(config)` - Validate configuration
- `performHealthCheck()` - Check service health
- `getWebhookUrl()` - Get webhook endpoint URL
- `validateWebhook(payload, signature)` - Validate webhook
- `processWebhook(payload)` - Process webhook event

## Integration Status

✅ **Complete** - Full Vercel integration implemented
- Project deployment and management
- Real-time monitoring and logging
- Domain and SSL management
- Environment variable handling
- Team and user management
- Webhook event processing
- Comprehensive error handling
- Mock service for development
- Production-ready with retry logic

The Vercel integration is production-ready and supports all major deployment workflows for CloneGPT! 🚀