import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';
import { integrationLogger } from '@/lib/integrations/monitoring/IntegrationLogger';
import type { IntegrationProvider } from '@/lib/integrations/base/types';

/**
 * POST /api/monitoring/webhook - Handle monitoring webhooks from external services
 */
export async function POST(request: NextRequest) {
  try {
    const headersList = headers();
    const signature = headersList.get('x-signature');
    const provider = headersList.get('x-provider') as IntegrationProvider;
    const eventType = headersList.get('x-event-type');
    
    if (!provider) {
      return NextResponse.json(
        { error: 'Provider header is required' },
        { status: 400 }
      );
    }

    const body = await request.json();
    
    // Log the webhook event
    integrationLogger.info(provider, `Webhook received from ${provider}`, {
      eventType,
      signature: signature ? 'present' : 'missing'
    });

    // Verify webhook signature if present
    if (signature && !await verifyWebhookSignature(body, signature, provider)) {
      integrationLogger.warn(provider, `Invalid webhook signature from ${provider}`);
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 401 }
      );
    }

    // Process webhook based on provider and event type
    await processWebhookEvent(provider, eventType, body);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Monitoring webhook error:', error);
    
    // Capture the webhook processing error
    await monitoringManager.captureError(
      error instanceof Error ? error : new Error('Webhook processing failed'),
      {
        level: 'error',
        tags: { component: 'webhook', type: 'processing_error' }
      }
    );
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Process webhook events based on provider and event type
 */
async function processWebhookEvent(
  provider: IntegrationProvider,
  eventType: string | null,
  payload: any
): Promise<void> {
  switch (provider) {
    case 'sentry':
      await processSentryWebhook(eventType, payload);
      break;
    
    case 'datadog':
      await processDatadogWebhook(eventType, payload);
      break;
    
    case 'sentry':
      await processSentryWebhook(eventType, payload);
      break;
    
    case 'datadog':
      await processDatadogWebhook(eventType, payload);
      break;
    
    default:
      integrationLogger.warn(provider, `Unknown webhook provider: ${provider}`);
  }
}

/**
 * Process Sentry webhook events
 */
async function processSentryWebhook(eventType: string | null, payload: any): Promise<void> {
  switch (eventType) {
    case 'error':
    case 'issue':
      if (payload.data?.issue) {
        const issue = payload.data.issue;
        const error = new Error(issue.title || issue.culprit || 'Sentry issue');
        error.name = 'SentryIssue';
        
        await monitoringManager.captureError(error, {
          provider: 'sentry',
          level: mapSentryLevel(issue.level),
          tags: {
            sentry_id: issue.id,
            project: issue.project?.name,
            environment: payload.data.environment,
            ...issue.tags
          },
          extra: {
            url: issue.permalink,
            count: issue.count,
            userCount: issue.userCount,
            firstSeen: issue.firstSeen,
            lastSeen: issue.lastSeen
          }
        });
      }
      break;
    
    case 'event.alert':
      if (payload.data?.event) {
        const event = payload.data.event;
        const error = new Error(event.title || 'Sentry alert');
        error.name = 'SentryAlert';
        
        await monitoringManager.captureError(error, {
          provider: 'sentry',
          level: 'error',
          tags: {
            alert_rule: payload.data.triggered_rule,
            project: event.project,
            environment: event.environment
          }
        });
      }
      break;
    
    default:
      integrationLogger.info('sentry', `Unhandled Sentry webhook event: ${eventType}`, payload);
  }
}

/**
 * Process Datadog webhook events
 */
async function processDatadogWebhook(eventType: string | null, payload: any): Promise<void> {
  switch (eventType) {
    case 'alert':
      if (payload.alert) {
        const alert = payload.alert;
        const error = new Error(alert.title || 'Datadog alert');
        error.name = 'DatadogAlert';
        
        await monitoringManager.captureError(error, {
          provider: 'datadog',
          level: mapDatadogPriority(alert.priority),
          tags: {
            alert_id: alert.id,
            metric: alert.metric,
            status: alert.status,
            environment: alert.tags?.env
          },
          extra: {
            query: alert.query,
            message: alert.message,
            url: alert.url
          }
        });
      }
      break;
    
    case 'metric':
      if (payload.series) {
        for (const series of payload.series) {
          await monitoringManager.captureMetric('datadog', {
            name: series.metric,
            value: series.points[0]?.[1] || 0,
            tags: series.tags,
            timestamp: new Date(series.points[0]?.[0] * 1000)
          });
        }
      }
      break;
    
    default:
      integrationLogger.info('datadog', `Unhandled Datadog webhook event: ${eventType}`, payload);
  }
}

/**
 * Process New Relic webhook events
 */
async function processNewRelicWebhook(eventType: string | null, payload: any): Promise<void> {
  switch (eventType) {
    case 'alert':
    case 'violation':
      if (payload.violation || payload.alert) {
        const violation = payload.violation || payload.alert;
        const error = new Error(violation.condition_name || 'New Relic alert');
        error.name = 'NewRelicAlert';
        
        await monitoringManager.captureError(error, {
          provider: 'newrelic',
          level: mapNewRelicSeverity(violation.severity),
          tags: {
            policy_name: violation.policy_name,
            condition_name: violation.condition_name,
            severity: violation.severity,
            state: violation.state
          },
          extra: {
            details: violation.details,
            runbook_url: violation.runbook_url,
            violation_url: violation.violation_url
          }
        });
      }
      break;
    
    case 'deployment':
      if (payload.deployment) {
        const deployment = payload.deployment;
        
        await monitoringManager.captureMetric('sentry', {
          name: 'deployment',
          value: 1,
          tags: {
            application: deployment.application_name,
            revision: deployment.revision,
            user: deployment.user
          }
        });
      }
      break;
    
    default:
      integrationLogger.info('sentry', `Unhandled webhook event: ${eventType}`, payload);
  }
}

/**
 * Process Bugsnag webhook events
 */
async function processBugsnagWebhook(eventType: string | null, payload: any): Promise<void> {
  switch (eventType) {
    case 'error':
      if (payload.error) {
        const bugsnagError = payload.error;
        const error = new Error(bugsnagError.exceptionClass || 'Bugsnag error');
        error.name = 'BugsnagError';
        error.message = bugsnagError.message || error.message;
        
        await monitoringManager.captureError(error, {
          provider: 'sentry',
          level: mapBugsnagSeverity(bugsnagError.severity),
          tags: {
            error_id: bugsnagError.id,
            project: payload.project?.name,
            release_stage: bugsnagError.releaseStage,
            app_version: bugsnagError.appVersion
          },
          extra: {
            url: bugsnagError.url,
            occurrences: bugsnagError.totalOccurrences,
            users: bugsnagError.usersAffected,
            first_seen: bugsnagError.firstReceived,
            last_seen: bugsnagError.lastReceived
          }
        });
      }
      break;
    
    default:
      integrationLogger.info('sentry', `Unhandled webhook event: ${eventType}`, payload);
  }
}

/**
 * Process Rollbar webhook events
 */
async function processRollbarWebhook(eventType: string | null, payload: any): Promise<void> {
  switch (eventType) {
    case 'new_item':
    case 'occurrence':
      if (payload.data?.item) {
        const item = payload.data.item;
        const error = new Error(item.title || 'Rollbar error');
        error.name = 'RollbarError';
        
        await monitoringManager.captureError(error, {
          provider: 'datadog',
          level: mapRollbarLevel(item.level),
          tags: {
            item_id: item.id,
            environment: item.environment,
            framework: item.framework,
            platform: item.platform
          },
          extra: {
            url: item.url,
            occurrences: item.total_occurrences,
            last_occurrence: item.last_occurrence_timestamp
          }
        });
      }
      break;
    
    default:
      integrationLogger.info('datadog', `Unhandled webhook event: ${eventType}`, payload);
  }
}

/**
 * Verify webhook signature
 */
async function verifyWebhookSignature(
  payload: any,
  signature: string,
  provider: IntegrationProvider
): Promise<boolean> {
  // In a real implementation, you would verify the signature using the provider's method
  // For now, we'll just return true if a signature is present
  return signature.length > 0;
}

/**
 * Map Sentry levels to our standard levels
 */
function mapSentryLevel(level: string): 'error' | 'warning' | 'info' | 'debug' {
  switch (level) {
    case 'fatal':
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'info';
    case 'debug':
      return 'debug';
    default:
      return 'error';
  }
}

/**
 * Map Datadog priority to our standard levels
 */
function mapDatadogPriority(priority: string): 'error' | 'warning' | 'info' | 'debug' {
  switch (priority?.toLowerCase()) {
    case 'p1':
    case 'critical':
      return 'error';
    case 'p2':
    case 'high':
      return 'error';
    case 'p3':
    case 'normal':
      return 'warning';
    case 'p4':
    case 'low':
      return 'info';
    default:
      return 'error';
  }
}

/**
 * Map New Relic severity to our standard levels
 */
function mapNewRelicSeverity(severity: string): 'error' | 'warning' | 'info' | 'debug' {
  switch (severity?.toLowerCase()) {
    case 'critical':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'info';
    default:
      return 'error';
  }
}

/**
 * Map Bugsnag severity to our standard levels
 */
function mapBugsnagSeverity(severity: string): 'error' | 'warning' | 'info' | 'debug' {
  switch (severity?.toLowerCase()) {
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'info';
    default:
      return 'error';
  }
}

/**
 * Map Rollbar level to our standard levels
 */
function mapRollbarLevel(level: string): 'error' | 'warning' | 'info' | 'debug' {
  switch (level?.toLowerCase()) {
    case 'critical':
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'info';
    case 'debug':
      return 'debug';
    default:
      return 'error';
  }
}