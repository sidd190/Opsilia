import axios, { AxiosInstance } from 'axios';
import { LLMProvider, LLMRequest, LLMResponse, LLMError, TokenUsage } from '../types';

export class GroqProvider {
  private client: AxiosInstance;
  private apiKey: string;
  private baseUrl = 'https://api.groq.com/openai/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000 // 30 second timeout (Groq is faster)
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
        provider: 'groq',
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

    // Groq pricing (per 1M tokens as of 2024)
    const pricing: Record<string, { input: number; output: number }> = {
      'llama3-8b-8192': { input: 0.05, output: 0.08 },
      'llama3-70b-8192': { input: 0.59, output: 0.79 },
      'mixtral-8x7b-32768': { input: 0.24, output: 0.24 },
      'gemma-7b-it': { input: 0.07, output: 0.07 },
      'gemma2-9b-it': { input: 0.20, output: 0.20 }
    };

    const modelPricing = pricing[model] || { input: 0.1, output: 0.1 }; // Default fallback
    
    // Convert to per 1K tokens (divide by 1000)
    const inputCost = (usage.prompt_tokens / 1000000) * modelPricing.input;
    const outputCost = (usage.completion_tokens / 1000000) * modelPricing.output;
    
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
          provider: 'groq'
        };
      }

      if (status === 402 || status === 403) {
        return {
          type: 'quota_exceeded',
          message: 'Quota exceeded or insufficient credits',
          provider: 'groq'
        };
      }

      if (status === 400) {
        return {
          type: 'invalid_request',
          message: data.error?.message || 'Invalid request',
          provider: 'groq'
        };
      }

      if (status >= 500) {
        return {
          type: 'model_unavailable',
          message: 'Groq service unavailable',
          provider: 'groq'
        };
      }
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return {
        type: 'network_error',
        message: 'Request timeout',
        provider: 'groq'
      };
    }

    return {
      type: 'network_error',
      message: error.message || 'Unknown error',
      provider: 'groq'
    };
  }

  getRecommendedModels(): string[] {
    return [
      'llama3-8b-8192',      // Fast, good for basic tasks
      'mixtral-8x7b-32768',  // Balanced performance
      'llama3-70b-8192',     // High quality analysis
      'gemma2-9b-it'         // Alternative option
    ];
  }

  getModelForTask(task: 'summary' | 'analysis' | 'recommendations'): string {
    const taskModels = {
      summary: 'llama3-8b-8192',        // Fast summarization
      analysis: 'llama3-70b-8192',      // Detailed analysis
      recommendations: 'mixtral-8x7b-32768'  // Structured recommendations
    };

    return taskModels[task];
  }
}