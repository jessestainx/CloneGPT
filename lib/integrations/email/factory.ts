import { config } from '../../config';
import { EmailMockService } from './mock';
import { ResendService } from './resend';
import { SendGridService } from './sendgrid';
import { EmailService } from './types';

export class EmailServiceFactory {
  public static create(): EmailService {
    const provider = config.email.provider;
    const apiKey = config.email.apiKey;
    const fromEmail = config.email.fromEmail;

    // If no API key or using mock provider, return mock service
    if (!apiKey || apiKey === 'mock' || provider === 'mock') {
      return new EmailMockService();
    }

    switch (provider) {
      case 'resend':
        return new ResendService(apiKey, fromEmail);
      
      case 'sendgrid':
        return new SendGridService(apiKey, fromEmail);
      
      default:
        console.warn(`Unknown email provider: ${provider}, falling back to mock service`);
        return new EmailMockService();
    }
  }

  public static createMock(): EmailService {
    return new EmailMockService();
  }

  public static createResend(apiKey: string, fromEmail: string): EmailService {
    return new ResendService(apiKey, fromEmail);
  }

  public static createSendGrid(apiKey: string, fromEmail: string): EmailService {
    return new SendGridService(apiKey, fromEmail);
  }
}

// Export singleton instance
export const EmailService = EmailServiceFactory;