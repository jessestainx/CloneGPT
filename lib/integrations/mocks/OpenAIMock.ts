import { BaseIntegration } from '../base/BaseIntegration';
import type {
  AIIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  MockIntegration
} from '../base/types';
import type {
  OpenAIUsage,
  OpenAITextResponse,
  OpenAICodeResponse,
  OpenAIAnalysisResponse
} from '../openai/OpenAIService';

/**
 * Mock OpenAI service for development and testing
 * Provides realistic responses without making actual API calls
 */
export class OpenAIMock extends BaseIntegration implements AIIntegration, MockIntegration {
  private mockResponses = new Map<string, any>();
  private mockErrors = new Map<string, Error>();
  private mockDelay = 500; // Default delay in ms
  private randomErrorRate = 0; // 0-1, probability of random errors
  private requestCount = 0;

  constructor(provider: 'openai', config: BaseIntegrationConfig) {
    super(provider, config);
    this.setupDefaultMockResponses();
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('mock');
    console.log('🎭 OpenAI mock service initialized');
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    // Mock always validates successfully
    return { valid: true, errors: [] };
  }

  protected async performHealthCheck(): Promise<void> {
    // Mock health check always passes
    await this.delay(100);
  }

  // Mock Interface Implementation

  public setMockResponse(operation: string, response: any): void {
    this.mockResponses.set(operation, response);
  }

  public setMockError(operation: string, error: Error): void {
    this.mockErrors.set(operation, error);
  }

  public setMockDelay(delay: number): void {
    this.mockDelay = delay;
  }

  public enableRandomErrors(rate: number): void {
    this.randomErrorRate = Math.max(0, Math.min(1, rate));
  }

  public resetMocks(): void {
    this.mockResponses.clear();
    this.mockErrors.clear();
    this.mockDelay = 500;
    this.randomErrorRate = 0;
    this.requestCount = 0;
    this.setupDefaultMockResponses();
  }

  // AI Integration Interface Implementation

  public async generateText(
    prompt: string,
    options: {
      maxTokens?: number;
      temperature?: number;
      model?: string;
    } = {}
  ): Promise<IntegrationResponse<OpenAITextResponse>> {
    return this.executeMockOperation('generateText', async () => {
      const mockResponse = this.mockResponses.get('generateText') || this.getDefaultTextResponse(prompt, options);
      
      return {
        text: mockResponse.text,
        usage: this.generateMockUsage(prompt, mockResponse.text),
        model: options.model || 'gpt-4-turbo-preview',
        finishReason: 'stop'
      };
    }, { prompt: prompt.substring(0, 100), ...options });
  }

  public async generateCode(
    prompt: string,
    language: string,
    options: {
      framework?: string;
      style?: string;
      maxTokens?: number;
      temperature?: number;
    } = {}
  ): Promise<IntegrationResponse<OpenAICodeResponse>> {
    return this.executeMockOperation('generateCode', async () => {
      const mockResponse = this.mockResponses.get('generateCode') || 
        this.getDefaultCodeResponse(prompt, language, options);
      
      return {
        code: mockResponse.code,
        explanation: mockResponse.explanation,
        files: mockResponse.files || [],
        usage: this.generateMockUsage(prompt, mockResponse.code)
      };
    }, { prompt: prompt.substring(0, 100), language, ...options });
  }

  public async analyzeApplication(
    url: string,
    screenshots?: string[]
  ): Promise<IntegrationResponse<OpenAIAnalysisResponse>> {
    return this.executeMockOperation('analyzeApplication', async () => {
      const mockResponse = this.mockResponses.get('analyzeApplication') || 
        this.getDefaultAnalysisResponse(url, screenshots);
      
      return {
        score: mockResponse.score,
        features: mockResponse.features,
        techStack: mockResponse.techStack,
        recommendations: mockResponse.recommendations,
        marketAnalysis: mockResponse.marketAnalysis,
        usage: this.generateMockUsage(url, JSON.stringify(mockResponse))
      };
    }, { url, screenshotCount: screenshots?.length || 0 });
  }

  public async generateBusinessPlan(
    analysis: OpenAIAnalysisResponse
  ): Promise<IntegrationResponse<{
    executiveSummary: string;
    marketStrategy: string;
    technicalPlan: string;
    financialProjections: string;
    timeline: string;
    usage: OpenAIUsage;
  }>> {
    return this.executeMockOperation('generateBusinessPlan', async () => {
      const mockResponse = this.mockResponses.get('generateBusinessPlan') || 
        this.getDefaultBusinessPlanResponse(analysis);
      
      return {
        ...mockResponse,
        usage: this.generateMockUsage(JSON.stringify(analysis), JSON.stringify(mockResponse))
      };
    });
  }

  public async optimizePrompt(prompt: string, task: string): Promise<IntegrationResponse<{
    optimizedPrompt: string;
    improvements: string[];
    usage: OpenAIUsage;
  }>> {
    return this.executeMockOperation('optimizePrompt', async () => {
      const mockResponse = this.mockResponses.get('optimizePrompt') || 
        this.getDefaultPromptOptimizationResponse(prompt, task);
      
      return {
        ...mockResponse,
        usage: this.generateMockUsage(prompt, mockResponse.optimizedPrompt)
      };
    }, { task });
  }

  public async getAvailableModels(): Promise<IntegrationResponse<Array<{
    id: string;
    object: string;
    created: number;
    ownedBy: string;
  }>>> {
    return this.executeMockOperation('getAvailableModels', async () => {
      return [
        {
          id: 'gpt-4-turbo-preview',
          object: 'model',
          created: 1677610602,
          ownedBy: 'openai'
        },
        {
          id: 'gpt-4',
          object: 'model',
          created: 1677610602,
          ownedBy: 'openai'
        },
        {
          id: 'gpt-3.5-turbo',
          object: 'model',
          created: 1677610602,
          ownedBy: 'openai'
        }
      ];
    });
  }

  public calculateCost(usage: OpenAIUsage, model: string = 'gpt-4-turbo-preview'): number {
    // Same pricing calculation as real service
    const pricing: Record<string, { input: number; output: number }> = {
      'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-3.5-turbo': { input: 0.0015, output: 0.002 }
    };

    const modelPricing = pricing[model] || pricing['gpt-4-turbo-preview'];
    
    const inputCost = (usage.promptTokens / 1000) * modelPricing.input;
    const outputCost = (usage.completionTokens / 1000) * modelPricing.output;
    
    return inputCost + outputCost;
  }

  // Private helper methods

  private async executeMockOperation<T>(
    operation: string,
    mockFunction: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<IntegrationResponse<T>> {
    this.requestCount++;

    // Check for mock error
    const mockError = this.mockErrors.get(operation);
    if (mockError) {
      throw mockError;
    }

    // Check for random error
    if (this.randomErrorRate > 0 && Math.random() < this.randomErrorRate) {
      throw new Error(`Mock random error for ${operation}`);
    }

    // Add mock delay
    await this.delay(this.mockDelay);

    const result = await mockFunction();

    return {
      success: true,
      data: result,
      metadata: {
        timestamp: new Date(),
        latency: this.mockDelay,
        cached: false
      }
    };
  }

  private setupDefaultMockResponses(): void {
    // Set up realistic default responses for each operation
    this.mockResponses.set('generateText', {
      text: 'This is a mock response from the OpenAI service. In a real implementation, this would be generated by GPT-4 based on your prompt.'
    });

    this.mockResponses.set('generateCode', {
      code: `// Mock generated code
function mockFunction() {
  console.log('This is mock generated code');
  return 'Mock implementation';
}

export default mockFunction;`,
      explanation: 'This is a mock code generation response. The actual service would generate real code based on your requirements.',
      files: [
        {
          path: 'src/mockFunction.js',
          content: `// Mock generated file
export function mockFunction() {
  return 'Mock implementation';
}`
        }
      ]
    });
  }

  private getDefaultTextResponse(prompt: string, options: any): any {
    const responses = [
      'This is a mock text generation response. The actual OpenAI service would generate contextually relevant content based on your prompt.',
      'Mock response: Your prompt has been processed and this is a simulated AI-generated response for development purposes.',
      'Development mode: This mock response simulates what OpenAI would return. The actual service would provide more sophisticated and contextual responses.',
      'Mock AI Response: In production, this would be a high-quality AI-generated response tailored to your specific prompt and requirements.'
    ];

    return {
      text: responses[this.requestCount % responses.length] + ` (Request #${this.requestCount})`
    };
  }

  private getDefaultCodeResponse(prompt: string, language: string, options: any): any {
    const codeTemplates: Record<string, string> = {
      javascript: `// Mock ${language} code generation
function mockGeneratedFunction() {
  // This is mock generated code for development
  console.log('Mock ${language} implementation');
  return { success: true, message: 'Mock response' };
}

export default mockGeneratedFunction;`,
      
      typescript: `// Mock ${language} code generation
interface MockResponse {
  success: boolean;
  message: string;
}

function mockGeneratedFunction(): MockResponse {
  // This is mock generated code for development
  console.log('Mock ${language} implementation');
  return { success: true, message: 'Mock response' };
}

export default mockGeneratedFunction;`,
      
      python: `# Mock ${language} code generation
def mock_generated_function():
    """This is mock generated code for development"""
    print('Mock ${language} implementation')
    return {'success': True, 'message': 'Mock response'}

if __name__ == '__main__':
    result = mock_generated_function()
    print(result)`,
      
      react: `// Mock React component generation
import React from 'react';

interface MockComponentProps {
  title?: string;
}

const MockComponent: React.FC<MockComponentProps> = ({ title = 'Mock Component' }) => {
  return (
    <div className="mock-component">
      <h1>{title}</h1>
      <p>This is a mock generated React component for development purposes.</p>
    </div>
  );
};

export default MockComponent;`
    };

    const code = codeTemplates[language.toLowerCase()] || codeTemplates.javascript;

    return {
      code,
      explanation: `This is a mock ${language} code generation response. The actual OpenAI service would generate production-ready code based on your specific requirements.`,
      files: [
        {
          path: `src/mockGenerated.${this.getFileExtension(language)}`,
          content: code
        }
      ]
    };
  }

  private getDefaultAnalysisResponse(url: string, screenshots?: string[]): any {
    const mockAnalyses = [
      {
        score: 85,
        features: [
          'User Authentication',
          'Dashboard Interface',
          'Data Visualization',
          'Real-time Updates',
          'Mobile Responsive Design',
          'Search Functionality'
        ],
        techStack: [
          'React',
          'Node.js',
          'PostgreSQL',
          'Express.js',
          'Tailwind CSS',
          'WebSocket'
        ],
        recommendations: [
          'Implement advanced caching for better performance',
          'Add comprehensive error handling',
          'Enhance mobile user experience',
          'Implement progressive web app features',
          'Add comprehensive analytics tracking',
          'Improve accessibility compliance'
        ],
        marketAnalysis: {
          targetAudience: [
            'Small to medium businesses',
            'Freelancers and consultants',
            'Startup companies',
            'Digital agencies'
          ],
          competitors: [
            'Similar SaaS platforms',
            'Enterprise solutions',
            'Open source alternatives'
          ],
          marketSize: 'Medium to Large ($100M - $1B TAM)',
          opportunities: [
            'Mobile-first approach',
            'AI-powered features',
            'Integration marketplace',
            'White-label solutions',
            'Industry-specific customizations'
          ]
        }
      },
      {
        score: 72,
        features: [
          'Content Management',
          'User Profiles',
          'Social Features',
          'Payment Processing',
          'Notification System'
        ],
        techStack: [
          'Vue.js',
          'Laravel',
          'MySQL',
          'Redis',
          'Bootstrap'
        ],
        recommendations: [
          'Modernize the user interface',
          'Implement microservices architecture',
          'Add real-time collaboration features',
          'Enhance security measures',
          'Optimize for SEO'
        ],
        marketAnalysis: {
          targetAudience: [
            'Content creators',
            'Marketing teams',
            'E-commerce businesses'
          ],
          competitors: [
            'WordPress',
            'Shopify',
            'Squarespace'
          ],
          marketSize: 'Large ($1B+ TAM)',
          opportunities: [
            'AI content generation',
            'Advanced analytics',
            'Multi-language support',
            'API-first approach'
          ]
        }
      }
    ];

    return mockAnalyses[this.requestCount % mockAnalyses.length];
  }

  private getDefaultBusinessPlanResponse(analysis: OpenAIAnalysisResponse): any {
    return {
      executiveSummary: `Mock Business Plan Executive Summary:
      
Based on the analysis of the target application (score: ${analysis.score}/100), we propose developing a competitive solution that addresses the identified market opportunities. The application demonstrates strong potential in the ${analysis.marketAnalysis?.marketSize || 'growing'} market segment.

Key Success Factors:
- Leverage modern technology stack for better performance
- Focus on user experience improvements
- Implement the recommended features: ${analysis.recommendations.slice(0, 3).join(', ')}
- Target the identified audience segments effectively

This mock business plan provides a framework for development and go-to-market strategy.`,

      marketStrategy: `Mock Market Strategy:
      
Target Market: ${analysis.marketAnalysis?.targetAudience?.join(', ') || 'General business users'}
Competitive Advantage: Enhanced features and modern technology stack
Go-to-Market: Freemium model with premium features
Marketing Channels: Digital marketing, content marketing, partnerships

Pricing Strategy:
- Free tier: Basic features
- Pro tier: $29/month - Advanced features
- Enterprise: $99/month - Full feature set with support

Market Entry: Start with MVP focusing on core features, then expand based on user feedback.`,

      technicalPlan: `Mock Technical Implementation Plan:
      
Technology Stack: ${analysis.techStack.join(', ')}
Architecture: Microservices with API-first approach
Development Phases:
1. MVP Development (3 months)
2. Beta Testing and Feedback (1 month)
3. Feature Enhancement (2 months)
4. Production Launch (1 month)

Key Technical Milestones:
- Core functionality implementation
- User authentication and security
- Payment processing integration
- Performance optimization
- Mobile responsiveness
- Testing and quality assurance`,

      financialProjections: `Mock Financial Projections (24 months):
      
Development Costs:
- Team: $150,000 (6 months)
- Infrastructure: $12,000/year
- Third-party services: $6,000/year
- Marketing: $50,000

Revenue Projections:
Year 1: $100,000 (500 users @ $200 average)
Year 2: $500,000 (2,000 users @ $250 average)

Break-even: Month 18
ROI: 150% by end of Year 2

This is a mock projection for development purposes.`,

      timeline: `Mock Development Timeline:
      
Phase 1 - Planning & Setup (Month 1)
- Requirements finalization
- Team assembly
- Infrastructure setup
- Design system creation

Phase 2 - Core Development (Months 2-4)
- Backend API development
- Frontend implementation
- Database design and setup
- Authentication system

Phase 3 - Feature Development (Months 5-6)
- Advanced features implementation
- Third-party integrations
- Payment processing
- Admin dashboard

Phase 4 - Testing & Launch (Month 7)
- Quality assurance testing
- Performance optimization
- Beta user testing
- Production deployment

This timeline is a mock estimate for development planning.`
    };
  }

  private getDefaultPromptOptimizationResponse(prompt: string, task: string): any {
    return {
      optimizedPrompt: `Optimized version of your prompt for ${task}:

${prompt}

[Mock optimization] - Added context, structure, and specific requirements to improve AI response quality. This mock optimization demonstrates how the actual service would enhance your prompts for better results.`,
      
      improvements: [
        'Added specific context and background information',
        'Structured the request with clear sections',
        'Included examples and expected output format',
        'Added constraints and quality requirements',
        'Improved clarity and removed ambiguity',
        'Enhanced task-specific instructions'
      ]
    };
  }

  private generateMockUsage(input: string, output: string): OpenAIUsage {
    // Generate realistic token counts based on text length
    const promptTokens = Math.ceil(input.length / 4); // Rough approximation
    const completionTokens = Math.ceil(output.length / 4);
    
    return {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens
    };
  }

  private getFileExtension(language: string): string {
    const extensions: Record<string, string> = {
      javascript: 'js',
      typescript: 'ts',
      python: 'py',
      java: 'java',
      csharp: 'cs',
      cpp: 'cpp',
      go: 'go',
      rust: 'rs',
      php: 'php',
      ruby: 'rb',
      react: 'tsx',
      vue: 'vue',
      angular: 'ts'
    };

    return extensions[language.toLowerCase()] || 'txt';
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default OpenAIMock;