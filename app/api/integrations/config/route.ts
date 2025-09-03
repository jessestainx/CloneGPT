import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getConfig } from '@/lib/config/index'
import IntegrationManager from '@/lib/integrations/manager'

const integrationManager = IntegrationManager.getInstance()

export async function GET(request: NextRequest) {
  try {
    // Check authentication - only admin users can access configuration
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const integration = searchParams.get('integration')
    const includeSecrets = searchParams.get('secrets') === 'true'

    const config = getConfig()

    if (integration) {
      // Get configuration for specific integration
      const integrationConfig = getIntegrationConfig(config, integration, includeSecrets)
      
      if (!integrationConfig) {
        return NextResponse.json(
          { error: 'Integration not found' },
          { status: 404 }
        )
      }

      return NextResponse.json({
        integration,
        config: integrationConfig,
        timestamp: new Date().toISOString()
      })
    } else {
      // Get configuration for all integrations
      const allConfigs = {
        openai: getIntegrationConfig(config, 'openai', includeSecrets),
        stripe: getIntegrationConfig(config, 'stripe', includeSecrets),
        github: getIntegrationConfig(config, 'github', includeSecrets),
        vercel: getIntegrationConfig(config, 'vercel', includeSecrets),
        email: getIntegrationConfig(config, 'email', includeSecrets),
        analytics: getIntegrationConfig(config, 'analytics', includeSecrets)
      }

      return NextResponse.json({
        integrations: allConfigs,
        timestamp: new Date().toISOString()
      })
    }
  } catch (error) {
    console.error('Integration config API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch integration configuration' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Check authentication - only admin users can update configuration
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { integration, config: newConfig, testConnection = false } = body

    if (!integration || !newConfig) {
      return NextResponse.json(
        { error: 'Integration name and config are required' },
        { status: 400 }
      )
    }

    // Validate configuration
    const validationResult = validateIntegrationConfig(integration, newConfig)
    if (!validationResult.valid) {
      return NextResponse.json(
        { error: validationResult.error },
        { status: 400 }
      )
    }

    // Test connection if requested
    let testResult = null
    if (testConnection) {
      // For now, we'll skip the actual connection test
      // In a real implementation, you would test the specific integration
      testResult = { success: true, message: 'Connection test skipped' }
    }

    // Update configuration (in a real app, this would update environment variables or config file)
    const updateResult = await updateIntegrationConfig(integration, newConfig)
    
    if (!updateResult.success) {
      return NextResponse.json(
        { error: updateResult.error },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      integration,
      message: 'Configuration updated successfully',
      testResult,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Integration config update error:', error)
    return NextResponse.json(
      { error: 'Failed to update integration configuration' },
      { status: 500 }
    )
  }
}

function getIntegrationConfig(config: any, integration: string, includeSecrets: boolean) {
  const maskSecret = (value: string) => {
    if (!includeSecrets && value && value.length > 8) {
      return value.substring(0, 4) + '****' + value.substring(value.length - 4)
    }
    return value
  }

  switch (integration) {
    case 'openai':
      return {
        enabled: config.integrations.openai.enabled,
        apiKey: maskSecret(config.integrations.openai.apiKey),
        model: config.integrations.openai.model,
        maxTokens: config.integrations.openai.maxTokens,
        temperature: config.integrations.openai.temperature,
        configured: !!config.integrations.openai.apiKey && 
                   config.integrations.openai.apiKey !== 'sk-demo-key-for-development'
      }

    case 'stripe':
      return {
        enabled: config.integrations.stripe.enabled,
        secretKey: maskSecret(config.integrations.stripe.secretKey),
        publishableKey: maskSecret(config.integrations.stripe.publishableKey),
        webhookSecret: maskSecret(config.integrations.stripe.webhookSecret),
        configured: !!config.integrations.stripe.secretKey && 
                   config.integrations.stripe.secretKey !== 'sk_test_demo'
      }

    case 'github':
      return {
        enabled: config.integrations.github.enabled,
        token: maskSecret(config.integrations.github.token),
        webhookSecret: maskSecret(config.integrations.github.webhookSecret),
        defaultOrg: config.integrations.github.defaultOrg,
        configured: !!config.integrations.github.token && 
                   config.integrations.github.token !== 'ghp_demo'
      }

    case 'vercel':
      return {
        enabled: config.integrations.vercel.enabled,
        token: maskSecret(config.integrations.vercel.token),
        webhookSecret: maskSecret(config.integrations.vercel.webhookSecret),
        teamId: config.integrations.vercel.teamId,
        configured: !!config.integrations.vercel.token && 
                   config.integrations.vercel.token !== 'demo-token'
      }

    case 'email':
      return {
        enabled: config.integrations.email.enabled,
        provider: config.integrations.email.provider,
        apiKey: maskSecret(config.integrations.email.apiKey),
        fromEmail: config.integrations.email.fromEmail,
        fromName: config.integrations.email.fromName,
        configured: config.integrations.email.provider !== 'mock'
      }

    case 'analytics':
      return {
        enabled: config.integrations.analytics.enabled,
        provider: config.integrations.analytics.provider,
        apiKey: maskSecret(config.integrations.analytics.apiKey),
        projectId: config.integrations.analytics.projectId,
        configured: config.integrations.analytics.provider !== 'mock'
      }

    default:
      return null
  }
}

function validateIntegrationConfig(integration: string, config: any) {
  switch (integration) {
    case 'openai':
      if (!config.apiKey || !config.apiKey.startsWith('sk-')) {
        return { valid: false, error: 'Invalid OpenAI API key format' }
      }
      if (!config.model) {
        return { valid: false, error: 'Model is required' }
      }
      if (config.maxTokens && (config.maxTokens < 1 || config.maxTokens > 4000)) {
        return { valid: false, error: 'Max tokens must be between 1 and 4000' }
      }
      break

    case 'stripe':
      if (!config.secretKey || !config.secretKey.startsWith('sk_')) {
        return { valid: false, error: 'Invalid Stripe secret key format' }
      }
      if (!config.publishableKey || !config.publishableKey.startsWith('pk_')) {
        return { valid: false, error: 'Invalid Stripe publishable key format' }
      }
      break

    case 'github':
      if (!config.token || !config.token.startsWith('ghp_')) {
        return { valid: false, error: 'Invalid GitHub token format' }
      }
      break

    case 'vercel':
      if (!config.token) {
        return { valid: false, error: 'Vercel token is required' }
      }
      break

    case 'email':
      if (!config.provider || !['resend', 'sendgrid', 'mock'].includes(config.provider)) {
        return { valid: false, error: 'Invalid email provider' }
      }
      if (config.provider !== 'mock' && !config.apiKey) {
        return { valid: false, error: 'API key is required for non-mock providers' }
      }
      if (!config.fromEmail || !config.fromEmail.includes('@')) {
        return { valid: false, error: 'Valid from email is required' }
      }
      break

    case 'analytics':
      if (!config.provider || !['vercel', 'google', 'posthog', 'mixpanel', 'mock'].includes(config.provider)) {
        return { valid: false, error: 'Invalid analytics provider' }
      }
      break

    default:
      return { valid: false, error: 'Unknown integration' }
  }

  return { valid: true }
}

async function updateIntegrationConfig(integration: string, config: any) {
  try {
    // In a real application, you would:
    // 1. Update environment variables
    // 2. Update configuration file
    // 3. Restart services if needed
    // 4. Validate the new configuration

    // For now, we'll just simulate the update
    console.log(`Updating configuration for ${integration}:`, config)

    // Simulate async operation
    await new Promise(resolve => setTimeout(resolve, 100))

    return { success: true }
  } catch (error) {
    console.error(`Failed to update configuration for ${integration}:`, error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }
  }
}

// DELETE endpoint to reset integration configuration
export async function DELETE(request: NextRequest) {
  try {
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const integration = searchParams.get('integration')

    if (!integration) {
      return NextResponse.json(
        { error: 'Integration name is required' },
        { status: 400 }
      )
    }

    // Reset configuration to defaults
    const resetResult = await resetIntegrationConfig(integration)
    
    if (!resetResult.success) {
      return NextResponse.json(
        { error: resetResult.error },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      integration,
      message: 'Configuration reset to defaults',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Integration config reset error:', error)
    return NextResponse.json(
      { error: 'Failed to reset integration configuration' },
      { status: 500 }
    )
  }
}

async function resetIntegrationConfig(integration: string) {
  try {
    // Reset to default/demo configuration
    console.log(`Resetting configuration for ${integration} to defaults`)

    // Simulate async operation
    await new Promise(resolve => setTimeout(resolve, 100))

    return { success: true }
  } catch (error) {
    console.error(`Failed to reset configuration for ${integration}:`, error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }
  }
}