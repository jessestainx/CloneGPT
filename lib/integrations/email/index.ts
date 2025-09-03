// Main exports for email integration
export * from './types';
export * from './service';
export * from './templates';
export * from './workflows';
export * from './preferences';
export * from './analytics';
export * from './dev-tools';
export * from './error-handling';
export * from './circuit-breaker';

// Provider exports
export { ResendProvider } from './providers/resend';
export { SendGridProvider } from './providers/sendgrid';
export { MockEmailProvider } from './providers/mock';

// Service exports
export { getEmailService, emailService } from './service';
export { getNotificationWorkflows, notificationWorkflows } from './workflows';
export { getEmailPreferencesManager, emailPreferencesManager } from './preferences';
export { getEmailAnalyticsService, emailAnalyticsService } from './analytics';
export { getEmailDevTools, emailDevTools } from './dev-tools';
export { getEmailErrorHandler, emailErrorHandler } from './error-handling';

// Template exports
export { getTemplate, getAllTemplates, getTemplatesByCategory } from './templates';

// Utility exports
export { withCircuitBreaker } from './circuit-breaker';