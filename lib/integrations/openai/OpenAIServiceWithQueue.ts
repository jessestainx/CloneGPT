import { OpenAIService } from './OpenAIService';
import { OpenAIQueue } from './OpenAIQueue';
import type {
  IntegrationResponse,
  BaseIntegrationConfig,
  OpenAIConfig
} from '../base/types';
import type {
  OpenAIUsage,
  OpenAITextResponse,
  OpenAICodeResponse,
  OpenAIAnalysisResponse
} from './OpenAIService';

/**
 * OpenAI service with integrated queue management and rate limiting
 * Extends the base OpenAI service with queue functionality
 */
export class OpenAIServiceWithQueue extends OpenAIService {
  private queue: OpenAIQueue;
  private queueEnabled: boolean;

  constructor(provider: 'openai', config: OpenAIConfig & { 
    enableQueue?: boolean;
    queueConfig?: any;
  }) {
    super(provider, config);
    
    this.queueEnabled = config.enableQueue !== false; // Default to enabled
    this.queue = new OpenAIQueue(provider, config.queueConfig);
    
    this.setupQueueEventHandlers();
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    await super.initialize(config);
    
    if (this.queueEnabled) {
      console.log('🚦 OpenAI queue management enabled');
    }
  }

  public async shutdown(): Promise<void> {
    if (this.queue) {
      this.queue.shutdown();
    }
    
    await super.shutdown();
  }

  // Override methods to use queue when enabled

  public async generateText(
    prompt: string,
    options: {
      maxTokens?: number;
      temperature?: number;
      model?: string;
      priority?: number;
    } = {}
  ): Promise<IntegrationResponse<OpenAITextResponse>> {
    if (!this.queueEnabled) {
      return super.generateText(prompt, options);
    }

    const estimatedTokens = this.estimateTokens(prompt) + (options.maxTokens || this.defaultMaxTokens);
    
    return this.queue.enqueue(
      'generateText',
      [prompt, options],
      {
        priority: options.priority,
        estimatedTokens
      }
    ).then(async () => {
      // Execute the actual request
      return super.generateText(prompt, options);
    });
  }

  public async generateCode(
    prompt: string,
    language: string,
    options: {
      framework?: string;
      style?: string;
      maxTokens?: number;
      temperature?: number;
      priority?: number;
    } = {}
  ): Promise<IntegrationResponse<OpenAICodeResponse>> {
    if (!this.queueEnabled) {
      return super.generateCode(prompt, language, options);
    }

    const estimatedTokens = this.estimateTokens(prompt) + (options.maxTokens || this.defaultMaxTokens);
    
    return this.queue.enqueue(
      'generateCode',
      [prompt, language, options],
      {
        priority: options.priority,
        estimatedTokens
      }
    ).then(async () => {
      return super.generateCode(prompt, language, options);
    });
  }

  public async analyzeApplication(
    url: string,
    screenshots?: string[],
    options: {
      priority?: number;
    } = {}
  ): Promise<IntegrationResponse<OpenAIAnalysisResponse>> {
    if (!this.queueEnabled) {
      return super.analyzeApplication(url, screenshots);
    }

    // Analysis typically uses more tokens due to vision processing
    const estimatedTokens = 4000 + (screenshots?.length || 0) * 1000;
    
    return this.queue.enqueue(
      'analyzeApplication',
      [url, screenshots],
      {
        priority: options.priority || 3, // Higher priority for analysis
        estimatedTokens
      }
    ).then(async () => {
      return super.analyzeApplication(url, screenshots);
    });
  }

  public async generateBusinessPlan(
    analysis: OpenAIAnalysisResponse,
    options: {
      priority?: number;
    } = {}
  ): Promise<IntegrationResponse<{
    executiveSummary: string;
    marketStrategy: string;
    technicalPlan: string;
    financialProjections: string;
    timeline: string;
    usage: OpenAIUsage;
  }>> {
    if (!this.queueEnabled) {
      return super.generateBusinessPlan(analysis);
    }

    const estimatedTokens = 3000; // Business plans are typically long
    
    return this.queue.enqueue(
      'generateBusinessPlan',
      [analysis],
      {
        priority: options.priority,
        estimatedTokens
      }
    ).then(async () => {
      return super.generateBusinessPlan(analysis);
    });
  }

  public async optimizePrompt(
    prompt: string,
    task: string,
    options: {
      priority?: number;
    } = {}
  ): Promise<IntegrationResponse<{
    optimizedPrompt: string;
    improvements: string[];
    usage: OpenAIUsage;
  }>> {
    if (!this.queueEnabled) {
      return super.optimizePrompt(prompt, task);
    }

    const estimatedTokens = this.estimateTokens(prompt) + 1000;
    
    return this.queue.enqueue(
      'optimizePrompt',
      [prompt, task],
      {
        priority: options.priority,
        estimatedTokens
      }
    ).then(async () => {
      return super.optimizePrompt(prompt, task);
    });
  }

  // Queue management methods

  public enableQueue(): void {
    this.queueEnabled = true;
    console.log('🚦 OpenAI queue enabled');
  }

  public disableQueue(): void {
    this.queueEnabled = false;
    console.log('🚫 OpenAI queue disabled');
  }

  public isQueueEnabled(): boolean {
    return this.queueEnabled;
  }

  public getQueueStats(): any {
    return this.queue.getQueueStats();
  }

  public clearQueue(): void {
    this.queue.clearQueue();
  }

  public updateQueueConfig(config: any): void {
    this.queue.updateConfig(config);
  }

  // Batch processing methods

  public async processBatch(requests: Array<{
    operation: 'generateText' | 'generateCode' | 'analyzeApplication';
    args: any[];
    priority?: number;
  }>): Promise<Array<{
    success: boolean;
    data?: any;
    error?: string;
  }>> {
    const results: Array<{ success: boolean; data?: any; error?: string }> = [];
    
    // Process requests in parallel with queue management
    const promises = requests.map(async (request, index) => {
      try {
        let result;
        
        switch (request.operation) {
          case 'generateText':
            result = await this.generateText(request.args[0], {
              ...request.args[1],
              priority: request.priority
            });
            break;
          case 'generateCode':
            result = await this.generateCode(request.args[0], request.args[1], {
              ...request.args[2],
              priority: request.priority
            });
            break;
          case 'analyzeApplication':
            result = await this.analyzeApplication(request.args[0], request.args[1], {
              priority: request.priority
            });
            break;
          default:
            throw new Error(`Unknown operation: ${request.operation}`);
        }
        
        return { index, success: true, data: result };
      } catch (error) {
        return {
          index,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    });
    
    const batchResults = await Promise.allSettled(promises);
    
    // Sort results back to original order
    const sortedResults = new Array(requests.length);
    
    batchResults.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        sortedResults[result.value.index] = {
          success: result.value.success,
          data: result.value.data,
          error: result.value.error
        };
      } else {
        sortedResults[i] = {
          success: false,
          error: result.reason?.message || 'Batch processing failed'
        };
      }
    });
    
    return sortedResults;
  }

  // Priority constants for common operations
  public static readonly PRIORITY = {
    CRITICAL: 1,    // Critical operations (user-facing, real-time)
    HIGH: 2,        // High priority (analysis, important generations)
    NORMAL: 5,      // Normal priority (default)
    LOW: 8,         // Low priority (background tasks)
    BATCH: 10       // Batch operations
  } as const;

  // Utility methods

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters for English text
    return Math.ceil(text.length / 4);
  }

  private setupQueueEventHandlers(): void {
    this.queue.on('request-queued', (data) => {
      this.emit('request-queued', data);
    });

    this.queue.on('request-processing', (data) => {
      this.emit('request-processing', data);
    });

    this.queue.on('request-completed', (data) => {
      this.emit('request-completed', data);
    });

    this.queue.on('request-failed', (data) => {
      this.emit('request-failed', data);
    });

    this.queue.on('request-retry', (data) => {
      this.emit('request-retry', data);
    });

    this.queue.on('queue-cleared', (data) => {
      this.emit('queue-cleared', data);
    });

    this.queue.on('processing-error', (data) => {
      this.emit('queue-processing-error', data);
    });
  }

  // Rate limiting helpers

  public async waitForRateLimit(estimatedTokens: number = 1000): Promise<void> {
    const stats = this.getQueueStats();
    const waitTime = this.calculateWaitTime(stats.rateLimits, estimatedTokens);
    
    if (waitTime > 0) {
      console.log(`⏳ Waiting ${Math.ceil(waitTime / 1000)}s for rate limit...`);
      await this.delay(waitTime);
    }
  }

  private calculateWaitTime(rateLimits: any, estimatedTokens: number): number {
    // This would calculate the wait time based on current rate limit state
    // Implementation depends on the specific rate limit structure
    return 0;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Monitoring and metrics

  public getUsageMetrics(): {
    totalRequests: number;
    totalTokens: number;
    averageLatency: number;
    errorRate: number;
    queueStats: any;
  } {
    const queueStats = this.getQueueStats();
    const metrics = this.getMetrics();
    
    return {
      totalRequests: metrics.then(m => m.requestCount) as any,
      totalTokens: 0, // Would track from usage data
      averageLatency: metrics.then(m => m.averageLatency) as any,
      errorRate: metrics.then(m => (m.errorCount / Math.max(m.requestCount, 1)) * 100) as any,
      queueStats
    };
  }

  public getHealthWithQueue(): Promise<any> {
    return this.healthCheck().then(health => ({
      ...health,
      queue: {
        enabled: this.queueEnabled,
        stats: this.getQueueStats()
      }
    }));
  }
}

export default OpenAIServiceWithQueue;