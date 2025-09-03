import { AxiosRequestConfig } from 'axios';
import { HttpIntegration } from '../base/HttpIntegration';
import type {
  AIIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  OpenAIConfig
} from '../base/types';

export interface OpenAIUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface OpenAITextResponse {
  text: string;
  usage: OpenAIUsage;
  model: string;
  finishReason: string;
}

export interface OpenAICodeResponse {
  code: string;
  explanation?: string;
  files?: Array<{
    path: string;
    content: string;
  }>;
  usage: OpenAIUsage;
}

export interface OpenAIAnalysisResponse {
  score: number;
  features: string[];
  techStack: string[];
  recommendations: string[];
  marketAnalysis?: {
    targetAudience: string[];
    competitors: string[];
    marketSize: string;
    opportunities: string[];
  };
  usage: OpenAIUsage;
}

/**
 * OpenAI integration service
 * Provides AI-powered text generation, code generation, and application analysis
 */
export class OpenAIService extends HttpIntegration implements AIIntegration {
  private apiKey: string;
  private organization?: string;
  private defaultModel: string;
  private defaultMaxTokens: number;
  private defaultTemperature: number;

  constructor(provider: 'openai', config: OpenAIConfig) {
    super(provider, config);
    
    this.apiKey = config.apiKey;
    this.organization = config.organization;
    this.defaultModel = config.model || 'gpt-4-turbo-preview';
    this.defaultMaxTokens = config.maxTokens || 4000;
    this.defaultTemperature = config.temperature || 0.7;
  }

  protected getDefaultBaseUrl(): string {
    return 'https://api.openai.com/v1';
  }

  protected addAuthHeaders(config: AxiosRequestConfig): void {
    if (!config.headers) {
      config.headers = {};
    }
    
    config.headers['Authorization'] = `Bearer ${this.apiKey}`;
    
    if (this.organization) {
      config.headers['OpenAI-Organization'] = this.organization;
    }
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('disconnected');
    
    try {
      // Test the connection by making a simple API call
      await this.testConnection();
      
      this.setStatus('connected');
      console.log('✅ OpenAI service initialized successfully');
      
    } catch (error) {
      this.setStatus('error');
      console.error('❌ Failed to initialize OpenAI service:', error);
      throw error;
    }
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const errors: Array<{ field: string; message: string }> = [];
    const openaiConfig = config as OpenAIConfig;

    if (!openaiConfig.apiKey) {
      errors.push({ field: 'apiKey', message: 'OpenAI API key is required' });
    } else if (!openaiConfig.apiKey.startsWith('sk-')) {
      errors.push({ field: 'apiKey', message: 'Invalid OpenAI API key format' });
    }

    if (openaiConfig.maxTokens && (openaiConfig.maxTokens < 1 || openaiConfig.maxTokens > 128000)) {
      errors.push({ field: 'maxTokens', message: 'Max tokens must be between 1 and 128000' });
    }

    if (openaiConfig.temperature && (openaiConfig.temperature < 0 || openaiConfig.temperature > 2)) {
      errors.push({ field: 'temperature', message: 'Temperature must be between 0 and 2' });
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  protected async performHealthCheck(): Promise<void> {
    await this.testConnection();
  }

  private async testConnection(): Promise<void> {
    try {
      await this.get('/models');
    } catch (error: any) {
      if (error.response?.status === 401) {
        throw new Error('Invalid OpenAI API key');
      } else if (error.response?.status === 429) {
        throw new Error('OpenAI API rate limit exceeded');
      } else if (error.code === 'ENOTFOUND') {
        throw new Error('Cannot connect to OpenAI API');
      }
      throw error;
    }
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
    const {
      maxTokens = this.defaultMaxTokens,
      temperature = this.defaultTemperature,
      model = this.defaultModel
    } = options;

    return this.executeWithRetry(async () => {
      const response = await this.post('/chat/completions', {
        model,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: maxTokens,
        temperature,
        stream: false
      });

      const choice = response.choices[0];
      
      return {
        text: choice.message.content,
        usage: {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        },
        model: response.model,
        finishReason: choice.finish_reason
      };
    }, 'generateText', { prompt: prompt.substring(0, 100), model, maxTokens });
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
    const {
      framework,
      style = 'clean and modern',
      maxTokens = this.defaultMaxTokens,
      temperature = 0.3 // Lower temperature for more consistent code
    } = options;

    const systemPrompt = `You are an expert software developer. Generate high-quality, production-ready code in ${language}${framework ? ` using ${framework}` : ''}. 

Requirements:
- Write clean, readable, and well-documented code
- Follow best practices and conventions for ${language}
- Include proper error handling
- Add helpful comments
- Use ${style} coding style
- If generating multiple files, structure them properly

Respond with a JSON object containing:
{
  "code": "main code content",
  "explanation": "brief explanation of the code",
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "file content"
    }
  ]
}`;

    return this.executeWithRetry(async () => {
      const response = await this.post('/chat/completions', {
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: maxTokens,
        temperature,
        response_format: { type: 'json_object' }
      });

      const choice = response.choices[0];
      let parsedContent;
      
      try {
        parsedContent = JSON.parse(choice.message.content);
      } catch (error) {
        // Fallback if JSON parsing fails
        parsedContent = {
          code: choice.message.content,
          explanation: 'Generated code',
          files: []
        };
      }

      return {
        code: parsedContent.code || choice.message.content,
        explanation: parsedContent.explanation,
        files: parsedContent.files || [],
        usage: {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        }
      };
    }, 'generateCode', { language, framework, prompt: prompt.substring(0, 100) });
  }

  public async analyzeApplication(
    url: string,
    screenshots?: string[]
  ): Promise<IntegrationResponse<OpenAIAnalysisResponse>> {
    const systemPrompt = `You are an expert product analyst and software architect. Analyze the given application and provide a comprehensive assessment.

Analyze the application and respond with a JSON object containing:
{
  "score": 85,
  "features": ["list of key features"],
  "techStack": ["estimated technologies used"],
  "recommendations": ["improvement suggestions"],
  "marketAnalysis": {
    "targetAudience": ["user segments"],
    "competitors": ["similar products"],
    "marketSize": "market size estimate",
    "opportunities": ["market opportunities"]
  }
}

Provide scores from 0-100 based on:
- User experience and design quality
- Feature completeness and innovation
- Technical implementation quality
- Market potential and differentiation`;

    const userPrompt = `Please analyze this application:
URL: ${url}

${screenshots && screenshots.length > 0 ? 
  `I have ${screenshots.length} screenshot(s) of the application interface.` : 
  'Please analyze based on the URL and any publicly available information.'
}

Provide a detailed analysis including market potential, technical assessment, and recommendations for creating a similar or improved version.`;

    return this.executeWithRetry(async () => {
      const messages: any[] = [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: userPrompt
        }
      ];

      // Add screenshots if provided
      if (screenshots && screenshots.length > 0) {
        for (const screenshot of screenshots.slice(0, 4)) { // Limit to 4 screenshots
          messages.push({
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Here is a screenshot of the application:'
              },
              {
                type: 'image_url',
                image_url: {
                  url: screenshot,
                  detail: 'high'
                }
              }
            ]
          });
        }
      }

      const response = await this.post('/chat/completions', {
        model: 'gpt-4-vision-preview',
        messages,
        max_tokens: 4000,
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      const choice = response.choices[0];
      let parsedContent;
      
      try {
        parsedContent = JSON.parse(choice.message.content);
      } catch (error) {
        // Fallback analysis
        parsedContent = {
          score: 75,
          features: ['Web application', 'User interface', 'Interactive elements'],
          techStack: ['HTML', 'CSS', 'JavaScript'],
          recommendations: ['Improve user experience', 'Add mobile responsiveness', 'Enhance performance'],
          marketAnalysis: {
            targetAudience: ['General users'],
            competitors: ['Similar web applications'],
            marketSize: 'Medium',
            opportunities: ['Mobile optimization', 'Feature enhancement']
          }
        };
      }

      return {
        score: parsedContent.score || 75,
        features: parsedContent.features || [],
        techStack: parsedContent.techStack || [],
        recommendations: parsedContent.recommendations || [],
        marketAnalysis: parsedContent.marketAnalysis,
        usage: {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        }
      };
    }, 'analyzeApplication', { url, screenshotCount: screenshots?.length || 0 });
  }

  // Additional utility methods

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
    const prompt = `Based on this application analysis, create a comprehensive business plan for building a similar or improved product:

Analysis Results:
- Score: ${analysis.score}/100
- Features: ${analysis.features.join(', ')}
- Tech Stack: ${analysis.techStack.join(', ')}
- Recommendations: ${analysis.recommendations.join(', ')}
- Market Analysis: ${JSON.stringify(analysis.marketAnalysis, null, 2)}

Create a detailed business plan with:
1. Executive Summary
2. Market Strategy
3. Technical Implementation Plan
4. Financial Projections
5. Development Timeline

Format as JSON:
{
  "executiveSummary": "...",
  "marketStrategy": "...",
  "technicalPlan": "...",
  "financialProjections": "...",
  "timeline": "..."
}`;

    return this.executeWithRetry(async () => {
      const response = await this.post('/chat/completions', {
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content: 'You are a business strategy consultant and startup advisor. Create detailed, actionable business plans.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 4000,
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      const choice = response.choices[0];
      const parsedContent = JSON.parse(choice.message.content);

      return {
        executiveSummary: parsedContent.executiveSummary || '',
        marketStrategy: parsedContent.marketStrategy || '',
        technicalPlan: parsedContent.technicalPlan || '',
        financialProjections: parsedContent.financialProjections || '',
        timeline: parsedContent.timeline || '',
        usage: {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        }
      };
    }, 'generateBusinessPlan');
  }

  public async optimizePrompt(prompt: string, task: string): Promise<IntegrationResponse<{
    optimizedPrompt: string;
    improvements: string[];
    usage: OpenAIUsage;
  }>> {
    const systemPrompt = `You are an expert in prompt engineering. Optimize the given prompt for better AI performance.

Analyze the prompt and provide:
1. An optimized version that will produce better results
2. A list of improvements made

Consider:
- Clarity and specificity
- Context and examples
- Structure and formatting
- Task-specific requirements

Respond in JSON format:
{
  "optimizedPrompt": "improved prompt text",
  "improvements": ["list of improvements made"]
}`;

    return this.executeWithRetry(async () => {
      const response = await this.post('/chat/completions', {
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: `Task: ${task}\n\nOriginal Prompt: ${prompt}`
          }
        ],
        max_tokens: 2000,
        temperature: 0.3,
        response_format: { type: 'json_object' }
      });

      const choice = response.choices[0];
      const parsedContent = JSON.parse(choice.message.content);

      return {
        optimizedPrompt: parsedContent.optimizedPrompt || prompt,
        improvements: parsedContent.improvements || [],
        usage: {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        }
      };
    }, 'optimizePrompt', { task });
  }

  // Model and pricing information
  public async getAvailableModels(): Promise<IntegrationResponse<Array<{
    id: string;
    object: string;
    created: number;
    ownedBy: string;
  }>>> {
    return this.executeWithRetry(async () => {
      const response = await this.get('/models');
      return response.data;
    }, 'getAvailableModels');
  }

  public calculateCost(usage: OpenAIUsage, model: string = 'gpt-4-turbo-preview'): number {
    // Pricing as of 2024 (per 1K tokens)
    const pricing: Record<string, { input: number; output: number }> = {
      'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-3.5-turbo': { input: 0.0015, output: 0.002 },
      'gpt-3.5-turbo-16k': { input: 0.003, output: 0.004 }
    };

    const modelPricing = pricing[model] || pricing['gpt-4-turbo-preview'];
    
    const inputCost = (usage.promptTokens / 1000) * modelPricing.input;
    const outputCost = (usage.completionTokens / 1000) * modelPricing.output;
    
    return inputCost + outputCost;
  }
}

export default OpenAIService;