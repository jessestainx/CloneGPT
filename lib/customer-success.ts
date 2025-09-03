import { emailService } from './email'
import { logger } from './logger'
import { prisma } from './database'

interface OnboardingStep {
  id: string
  title: string
  description: string
  completed: boolean
  order: number
}

interface SupportTicket {
  id: string
  userId: string
  subject: string
  status: 'open' | 'in-progress' | 'resolved' | 'closed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  messages: Array<{
    from: string
    message: string
    timestamp: string
  }>
}

interface UserHealth {
  score: number
  factors: {
    usage: number
    engagement: number
    satisfaction: number
    support: number
  }
  risk: 'low' | 'medium' | 'high'
  recommendations: string[]
}

class CustomerSuccessService {
  private tickets: Map<string, SupportTicket> = new Map()

  async createOnboardingFlow(userId: string): Promise<OnboardingStep[]> {
    const steps: OnboardingStep[] = [
      {
        id: 'welcome',
        title: 'Welcome to CloneGPT',
        description: 'Get familiar with the platform',
        completed: false,
        order: 1
      },
      {
        id: 'first-analysis',
        title: 'Run Your First Analysis',
        description: 'Analyze your first app to see the power of AI',
        completed: false,
        order: 2
      },
      {
        id: 'generate-code',
        title: 'Generate Code',
        description: 'Create your first MVP with our code generator',
        completed: false,
        order: 3
      },
      {
        id: 'deploy-app',
        title: 'Deploy Your App',
        description: 'Deploy automatically to Vercel',
        completed: false,
        order: 4
      },
      {
        id: 'explore-features',
        title: 'Explore Advanced Features',
        description: 'Discover market intelligence and enterprise features',
        completed: false,
        order: 5
      }
    ]

    logger.info('Onboarding flow created', { userId, steps: steps.length })
    return steps
  }

  async updateOnboardingProgress(userId: string, stepId: string): Promise<void> {
    try {
      // In production, update user progress in database
      logger.info('Onboarding step completed', { userId, stepId })

      // Send congratulations email
      if (stepId === 'deploy-app') {
        await emailService.sendEmail(
          'user@example.com', // Would get from user record
          emailService.getDeploymentSuccessTemplate(),
          {
            name: 'User',
            appName: 'MyApp',
            deployUrl: 'https://myapp.vercel.app',
            repoUrl: 'https://github.com/user/myapp'
          }
        )
      }
    } catch (error) {
      logger.error('Onboarding update failed', { userId, stepId, error })
    }
  }

  async createSupportTicket(
    userId: string,
    subject: string,
    message: string,
    priority: SupportTicket['priority'] = 'medium'
  ): Promise<string> {
    const ticketId = `ticket_${Date.now()}`
    
    const ticket: SupportTicket = {
      id: ticketId,
      userId,
      subject,
      status: 'open',
      priority,
      messages: [{
        from: userId,
        message,
        timestamp: new Date().toISOString()
      }]
    }

    this.tickets.set(ticketId, ticket)
    
    // Auto-assign based on priority
    if (priority === 'urgent') {
      await this.escalateTicket(ticketId)
    }

    logger.info('Support ticket created', { ticketId, userId, priority })
    return ticketId
  }

  async respondToTicket(ticketId: string, response: string, fromSupport = true): Promise<void> {
    const ticket = this.tickets.get(ticketId)
    if (!ticket) {
      throw new Error('Ticket not found')
    }

    ticket.messages.push({
      from: fromSupport ? 'support' : ticket.userId,
      message: response,
      timestamp: new Date().toISOString()
    })

    ticket.status = 'in-progress'
    this.tickets.set(ticketId, ticket)

    logger.info('Ticket response added', { ticketId, fromSupport })
  }

  async calculateUserHealth(userId: string): Promise<UserHealth> {
    try {
      // Mock health calculation - in production would analyze real user data
      const usage = Math.random() * 100
      const engagement = Math.random() * 100
      const satisfaction = Math.random() * 100
      const support = Math.random() * 100

      const score = (usage + engagement + satisfaction + support) / 4
      
      const risk = score > 70 ? 'low' : score > 40 ? 'medium' : 'high'
      
      const recommendations = []
      if (usage < 50) recommendations.push('Increase platform usage')
      if (engagement < 50) recommendations.push('Improve feature adoption')
      if (satisfaction < 50) recommendations.push('Address satisfaction concerns')
      if (support < 50) recommendations.push('Provide proactive support')

      const health: UserHealth = {
        score: Math.round(score),
        factors: { usage, engagement, satisfaction, support },
        risk,
        recommendations
      }

      logger.info('User health calculated', { userId, score: health.score, risk })
      return health
    } catch (error) {
      logger.error('User health calculation failed', { userId, error })
      throw error
    }
  }

  async generateHelpDocumentation(): Promise<Record<string, string>> {
    const docs = {
      'getting-started': `# Getting Started with CloneGPT

## Quick Start Guide

1. **Sign Up**: Create your account
2. **First Analysis**: Enter any app URL
3. **Review Results**: Check the AI analysis
4. **Generate Code**: Create your MVP
5. **Deploy**: Launch your app

## Tips for Success

- Start with simple apps for your first analysis
- Review the pain points carefully
- Use the generated code as a starting point
- Deploy early and iterate quickly`,

      'analysis-guide': `# How to Analyze Apps

## Best Practices

- Choose apps with clear value propositions
- Look for apps with high pricing
- Focus on apps with user complaints
- Consider market size and competition

## Understanding Results

- **Score**: 0-10 opportunity rating
- **Pain Points**: User frustrations to address
- **Opportunities**: Areas for improvement
- **Market Size**: Total addressable market`,

      'code-generation': `# Code Generation Guide

## Supported Frameworks

- **Next.js**: Full-stack React applications
- **React**: Single-page applications
- **Vue.js**: Progressive web applications

## Architecture Patterns

- **MVC**: Model-View-Controller
- **Clean**: Clean Architecture
- **Microservices**: Distributed systems

## Customization Options

- Testing suites
- Custom styling
- Database schemas
- API integrations`,

      'deployment': `# Deployment Guide

## Automatic Deployment

CloneGPT automatically:
1. Creates GitHub repository
2. Uploads generated code
3. Configures Vercel deployment
4. Sets up custom domain (optional)

## Manual Deployment

You can also deploy manually:
1. Download generated code
2. Push to your own repository
3. Deploy to your preferred platform

## Post-Deployment

- Monitor performance
- Collect user feedback
- Iterate based on data`
    }

    logger.info('Help documentation generated', { sections: Object.keys(docs).length })
    return docs
  }

  async trackUserFeedback(userId: string, rating: number, comment?: string): Promise<void> {
    const feedback = {
      userId,
      rating,
      comment: comment || '',
      timestamp: new Date().toISOString(),
      source: 'app'
    }

    // In production, save to database
    logger.info('User feedback tracked', feedback)

    // Auto-create support ticket for low ratings
    if (rating <= 2) {
      await this.createSupportTicket(
        userId,
        'Low satisfaction rating',
        `User gave rating: ${rating}. Comment: ${comment || 'No comment'}`,
        'high'
      )
    }
  }

  private async escalateTicket(ticketId: string): Promise<void> {
    const ticket = this.tickets.get(ticketId)
    if (ticket) {
      ticket.priority = 'urgent'
      this.tickets.set(ticketId, ticket)
      
      // Notify support team
      logger.warn('Ticket escalated', { ticketId, priority: 'urgent' })
    }
  }

  getSuccessMetrics(): any {
    const tickets = Array.from(this.tickets.values())
    
    return {
      onboarding: {
        completionRate: 0.75,
        averageTime: '2.5 days',
        dropOffPoints: ['generate-code', 'deploy-app']
      },
      support: {
        totalTickets: tickets.length,
        openTickets: tickets.filter(t => t.status === 'open').length,
        averageResponseTime: '2.3 hours',
        satisfactionScore: 4.2
      },
      health: {
        healthyUsers: 0.85,
        atRiskUsers: 0.12,
        churnRisk: 0.03
      }
    }
  }
}

export const customerSuccess = new CustomerSuccessService()