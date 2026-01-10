import axios, { AxiosInstance } from 'axios';
import { LLMProvider, LLMRequest, LLMResponse, LLMError, TokenUsage } from '../types';

export class OpenRouterProvider {
  private client: AxiosInstance;
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:3000',
        'X-Title': 'Opsilia Hireability Analysis'
      },
      timeout: 60000 // 60 second timeout
    });
  }

  async generateCompletion(request: LLMRequest): Promise<LLMResponse> {
    const startTime = Date.now();

    try {
      const payload = {
        model: request.model,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
        ...(request.responseFormat === 'json' && {
          response_format: { type: 'json_object' }
        })
      };

      const response = await this.client.post('/chat/completions', payload);
      const endTime = Date.now();

      const usage: TokenUsage = {
        promptTokens: response.data.usage?.prompt_tokens || 0,
        completionTokens: response.data.usage?.completion_tokens || 0,
        totalTokens: response.data.usage?.total_tokens || 0,
        estimatedCost: this.calculateCost(response.data.usage, request.model)
      };

      return {
        content: response.data.choices[0]?.message?.content || '',
        usage,
        model: request.model,
        provider: 'openrouter',
        responseTime: endTime - startTime,
        cached: false
      };

    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async listModels(): Promise<any[]> {
    try {
      const response = await this.client.get('/models');
      return response.data.data || [];
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  private calculateCost(usage: any, model: string): number {
    if (!usage) return 0;

    // Model-specific pricing (per 1K tokens)
    const pricing: Record<string, { input: number; output: number }> = {
      'anthropic/claude-3-haiku': { input: 0.00025, output: 0.00125 },
      'anthropic/claude-3-sonnet': { input: 0.003, output: 0.015 },
      'anthropic/claude-3-opus': { input: 0.015, output: 0.075 },
      'openai/gpt-4o-mini': { input: 0.00015, output: 0.0006 },
      'openai/gpt-4o': { input: 0.005, output: 0.015 },
      'meta-llama/llama-3.1-8b-instruct:free': { input: 0, output: 0 },
      'meta-llama/llama-3.1-70b-instruct': { input: 0.0009, output: 0.0009 },
      'google/gemini-pro': { input: 0.000125, output: 0.000375 }
    };

    const modelPricing = pricing[model] || { input: 0.001, output: 0.002 }; // Default fallback
    
    const inputCost = (usage.prompt_tokens / 1000) * modelPricing.input;
    const outputCost = (usage.completion_tokens / 1000) * modelPricing.output;
    
    return inputCost + outputCost;
  }

  private handleError(error: any): LLMError {
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 429) {
        return {
          type: 'rate_limit',
          message: 'Rate limit exceeded',
          retryAfter: parseInt(error.response.headers['retry-after']) || 60,
          provider: 'openrouter'
        };
      }

      if (status === 402) {
        return {
          type: 'quota_exceeded',
          message: 'Quota exceeded or insufficient credits',
          provider: 'openrouter'
        };
      }

      if (status === 400) {
        return {
          type: 'invalid_request',
          message: data.error?.message || 'Invalid request',
          provider: 'openrouter'
        };
      }

      if (status >= 500) {
        return {
          type: 'model_unavailable',
          message: 'OpenRouter service unavailable',
          provider: 'openrouter'
        };
      }
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return {
        type: 'network_error',
        message: 'Request timeout',
        provider: 'openrouter'
      };
    }

    return {
      type: 'network_error',
      message: error.message || 'Unknown error',
      provider: 'openrouter'
    };
  }

  getRecommendedModels(): string[] {
    return [
      'anthropic/claude-3-haiku',      // Fast, cheap, good for basic analysis
      'openai/gpt-4o-mini',            // Balanced performance/cost
      'anthropic/claude-3-sonnet',     // High quality analysis
      'meta-llama/llama-3.1-8b-instruct:free', // Free tier option
    ];
  }

  getModelForTask(task: 'summary' | 'analysis' | 'recommendations'): string {
    const taskModels = {
      summary: 'anthropic/claude-3-haiku',        // Fast summarization
      analysis: 'anthropic/claude-3-sonnet',     // Detailed analysis
      recommendations: 'openai/gpt-4o-mini'      // Structured recommendations
    };

    return taskModels[task];
  }
}