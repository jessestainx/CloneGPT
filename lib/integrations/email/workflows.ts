import { getEmailService } from './service';
import { EmailResult, EmailPreferences } from './types';
import { getConfig } from '../../config';

export interface NotificationEvent {
  type: NotificationEventType;
  userId: string;
  email: string;
  data: Record<string, any>;
  timestamp: Date;
}

export type NotificationEventType = 
  | 'user.registered'
  | 'analysis.completed'
  | 'code.generated'
  | 'deployment.success'
  | 'deployment.failed'
  | 'subscription.created'
  | 'subscription.updated'
  | 'subscription.cancelled'
  | 'password.reset'
  | 'account.locked'
  | 'payment.failed'
  | 'trial.ending'
  | 'usage.limit.reached';

export interface NotificationWorkflow {
  eventType: NotificationEventType;
  templateId: string;
  delay?: number; // Delay in milliseconds
  conditions?: (event: NotificationEvent, preferences: EmailPreferences) => boolean;
  dataMapper: (event: NotificationEvent) => Record<string, any>;
  priority: 'low' | 'normal' | 'high' | 'urgent';
}

export class EmailNotificationWorkflows {
  private emailService = getEmailService();
  private workflows: Map<NotificationEventType, NotificationWorkflow[]> = new Map();
  private eventQueue: NotificationEvent[] = [];
  private processing = false;

  constructor() {
    this.setupWorkflows();
    this.startEventProcessor();
  }

  private setupWorkflows(): void {
    const workflows: NotificationWorkflow[] = [
      // User Registration
      {
        eventType: 'user.registered',
        templateId: 'welcome',
        priority: 'high',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.name || 'there',
          dashboardUrl: `${getConfig().app.url}/dashboard`,
          supportEmail: 'support@clonegpt.com',
        }),
      },

      // Analysis Completed
      {
        eventType: 'analysis.completed',
        templateId: 'analysisComplete',
        priority: 'normal',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          appName: event.data.appName,
          score: event.data.score,
          category: event.data.category,
          timeToMarket: event.data.timeToMarket,
          analysisUrl: `${getConfig().app.url}/analysis/${event.data.analysisId}`,
          generateUrl: `${getConfig().app.url}/generate/${event.data.analysisId}`,
        }),
      },

      // Code Generated
      {
        eventType: 'code.generated',
        templateId: 'codeGenerated',
        priority: 'normal',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          appName: event.data.appName,
          framework: event.data.framework,
          repoUrl: event.data.repoUrl,
          deployUrl: event.data.deployUrl,
          downloadUrl: event.data.downloadUrl,
        }),
      },

      // Deployment Success
      {
        eventType: 'deployment.success',
        templateId: 'deploymentSuccess',
        priority: 'high',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          appName: event.data.appName,
          deployUrl: event.data.deployUrl,
          repoUrl: event.data.repoUrl,
          domain: event.data.domain,
          buildTime: event.data.buildTime,
        }),
      },

      // Deployment Failed
      {
        eventType: 'deployment.failed',
        templateId: 'deploymentFailed',
        priority: 'urgent',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          appName: event.data.appName,
          error: event.data.error,
          supportUrl: `${getConfig().app.url}/support`,
          repoUrl: event.data.repoUrl,
          retryUrl: `${getConfig().app.url}/deploy/${event.data.projectId}`,
        }),
      },

      // Subscription Created
      {
        eventType: 'subscription.created',
        templateId: 'subscriptionWelcome',
        priority: 'high',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          planName: event.data.planName,
          features: event.data.features || [],
          billingAmount: event.data.billingAmount,
          nextBillingDate: event.data.nextBillingDate,
          dashboardUrl: `${getConfig().app.url}/dashboard`,
        }),
      },

      // Password Reset
      {
        eventType: 'password.reset',
        templateId: 'passwordReset',
        priority: 'urgent',
        conditions: (event, preferences) => preferences.subscriptions.transactional,
        dataMapper: (event) => ({
          name: event.data.userName || 'there',
          resetUrl: event.data.resetUrl,
          expiresIn: event.data.expiresIn || '1 hour',
        }),
      },
    ];

    // Group workflows by event type
    workflows.forEach(workflow => {
      const existing = this.workflows.get(workflow.eventType) || [];
      existing.push(workflow);
      this.workflows.set(workflow.eventType, existing);
    });
  }

  async triggerNotification(event: NotificationEvent): Promise<void> {
    // Add event to queue for processing
    this.eventQueue.push(event);
    
    // Start processing if not already running
    if (!this.processing) {
      this.processEventQueue();
    }
  }

  private async processEventQueue(): Promise<void> {
    if (this.processing || this.eventQueue.length === 0) {
      return;
    }

    this.processing = true;

    try {
      while (this.eventQueue.length > 0) {
        const event = this.eventQueue.shift();
        if (event) {
          await this.processEvent(event);
        }
      }
    } catch (error) {
      console.error('Error processing email notification queue:', error);
    } finally {
      this.processing = false;
    }
  }

  private async processEvent(event: NotificationEvent): Promise<void> {
    const workflows = this.workflows.get(event.type);
    if (!workflows || workflows.length === 0) {
      console.log(`No workflows configured for event type: ${event.type}`);
      return;
    }

    // Get user email preferences
    const preferences = await this.getUserEmailPreferences(event.userId);
    
    // Process each workflow for this event type
    for (const workflow of workflows) {
      try {
        // Check if workflow conditions are met
        if (workflow.conditions && !workflow.conditions(event, preferences)) {
          console.log(`Workflow conditions not met for ${workflow.templateId}`);
          continue;
        }

        // Apply delay if specified
        if (workflow.delay && workflow.delay > 0) {
          await new Promise(resolve => setTimeout(resolve, workflow.delay));
        }

        // Map event data to template variables
        const templateVariables = workflow.dataMapper(event);

        // Send email
        const result = await this.emailService.sendEmail(
          workflow.templateId,
          { to: event.email },
          templateVariables
        );

        // Log result
        if (result.success) {
          console.log(`Email notification sent: ${workflow.templateId} to ${event.email}`);
          await this.logNotificationEvent(event, workflow, result);
        } else {
          console.error(`Failed to send email notification: ${workflow.templateId}`, result.error);
          await this.handleNotificationFailure(event, workflow, result);
        }
      } catch (error) {
        console.error(`Error processing workflow ${workflow.templateId}:`, error);
        await this.handleNotificationError(event, workflow, error);
      }
    }
  }

  private async getUserEmailPreferences(userId: string): Promise<EmailPreferences> {
    // In a real implementation, this would fetch from database
    // For now, return default preferences
    return {
      userId,
      email: '', // Will be filled from event
      subscriptions: {
        marketing: true,
        transactional: true,
        system: true,
      },
      frequency: 'immediate',
      unsubscribeToken: `unsubscribe-${userId}-${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private async logNotificationEvent(
    event: NotificationEvent,
    workflow: NotificationWorkflow,
    result: EmailResult
  ): Promise<void> {
    // In a real implementation, this would log to database or analytics service
    console.log('Notification event logged:', {
      eventType: event.type,
      userId: event.userId,
      templateId: workflow.templateId,
      messageId: result.messageId,
      provider: result.provider,
      timestamp: result.timestamp,
    });
  }

  private async handleNotificationFailure(
    event: NotificationEvent,
    workflow: NotificationWorkflow,
    result: EmailResult
  ): Promise<void> {
    // Implement retry logic for failed notifications
    if (workflow.priority === 'urgent' || workflow.priority === 'high') {
      // Retry urgent/high priority notifications
      setTimeout(() => {
        this.eventQueue.unshift(event); // Add back to front of queue
        this.processEventQueue();
      }, 5000); // Retry after 5 seconds
    }

    // Log failure for monitoring
    console.error('Notification failure:', {
      eventType: event.type,
      userId: event.userId,
      templateId: workflow.templateId,
      error: result.error,
      timestamp: new Date(),
    });
  }

  private async handleNotificationError(
    event: NotificationEvent,
    workflow: NotificationWorkflow,
    error: unknown
  ): Promise<void> {
    console.error('Notification error:', {
      eventType: event.type,
      userId: event.userId,
      templateId: workflow.templateId,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date(),
    });
  }

  private startEventProcessor(): void {
    // Process queue every 5 seconds
    setInterval(() => {
      if (!this.processing && this.eventQueue.length > 0) {
        this.processEventQueue();
      }
    }, 5000);
  }

  // Public methods for triggering specific notifications
  async notifyUserRegistered(userId: string, email: string, name: string): Promise<void> {
    await this.triggerNotification({
      type: 'user.registered',
      userId,
      email,
      data: { name },
      timestamp: new Date(),
    });
  }

  async notifyAnalysisCompleted(
    userId: string,
    email: string,
    analysisData: {
      userName: string;
      appName: string;
      score: number;
      category: string;
      timeToMarket: string;
      analysisId: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'analysis.completed',
      userId,
      email,
      data: analysisData,
      timestamp: new Date(),
    });
  }

  async notifyCodeGenerated(
    userId: string,
    email: string,
    codeData: {
      userName: string;
      appName: string;
      framework: string;
      repoUrl?: string;
      deployUrl?: string;
      downloadUrl?: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'code.generated',
      userId,
      email,
      data: codeData,
      timestamp: new Date(),
    });
  }

  async notifyDeploymentSuccess(
    userId: string,
    email: string,
    deploymentData: {
      userName: string;
      appName: string;
      deployUrl: string;
      repoUrl: string;
      domain?: string;
      buildTime?: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'deployment.success',
      userId,
      email,
      data: deploymentData,
      timestamp: new Date(),
    });
  }

  async notifyDeploymentFailed(
    userId: string,
    email: string,
    failureData: {
      userName: string;
      appName: string;
      error: string;
      repoUrl: string;
      projectId: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'deployment.failed',
      userId,
      email,
      data: failureData,
      timestamp: new Date(),
    });
  }

  async notifySubscriptionCreated(
    userId: string,
    email: string,
    subscriptionData: {
      userName: string;
      planName: string;
      features: string[];
      billingAmount: number;
      nextBillingDate: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'subscription.created',
      userId,
      email,
      data: subscriptionData,
      timestamp: new Date(),
    });
  }

  async notifyPasswordReset(
    userId: string,
    email: string,
    resetData: {
      userName: string;
      resetUrl: string;
      expiresIn?: string;
    }
  ): Promise<void> {
    await this.triggerNotification({
      type: 'password.reset',
      userId,
      email,
      data: resetData,
      timestamp: new Date(),
    });
  }

  // Analytics and monitoring
  getQueueStatus(): { pending: number; processing: boolean } {
    return {
      pending: this.eventQueue.length,
      processing: this.processing,
    };
  }

  getConfiguredWorkflows(): Array<{ eventType: string; templateId: string; priority: string }> {
    const workflows: Array<{ eventType: string; templateId: string; priority: string }> = [];
    
    this.workflows.forEach((workflowList, eventType) => {
      workflowList.forEach(workflow => {
        workflows.push({
          eventType,
          templateId: workflow.templateId,
          priority: workflow.priority,
        });
      });
    });

    return workflows;
  }
}

// Singleton instance
let notificationWorkflowsInstance: EmailNotificationWorkflows | null = null;

export function getNotificationWorkflows(): EmailNotificationWorkflows {
  if (!notificationWorkflowsInstance) {
    notificationWorkflowsInstance = new EmailNotificationWorkflows();
  }
  return notificationWorkflowsInstance;
}

// Export for convenience
export const notificationWorkflows = getNotificationWorkflows();