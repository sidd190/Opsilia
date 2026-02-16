// LLM Integration Types

export interface LLMProvider {
  name: "openrouter" | "groq";
  baseUrl: string;
  apiKey: string;
  models: LLMModel[];
  rateLimits: RateLimit;
}

export interface LLMModel {
  id: string;
  name: string;
  provider: string;
  contextLength: number;
  costPer1kTokens: {
    input: number;
    output: number;
  };
  capabilities: ModelCapability[];
  recommended: boolean;
}

export interface ModelCapability {
  type:
    | "code_analysis"
    | "technical_writing"
    | "structured_output"
    | "reasoning";
  score: number; // 0-100
}

export interface RateLimit {
  requestsPerMinute: number;
  tokensPerMinute: number;
  requestsPerDay: number;
}

export interface LLMRequest {
  model: string;
  messages: LLMMessage[];
  temperature: number;
  maxTokens: number;
  responseFormat?: "json" | "text";
  systemPrompt?: string;
}

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  usage: TokenUsage;
  model: string;
  provider: string;
  responseTime: number;
  cached: boolean;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

// Analysis-specific types
export interface TechnicalAnalysisRequest {
  userId: string;
  snapshot: any; // UserDataSnapshot
  techAnalysis: any; // TechStackAnalysis
  targetRole?: string;
  analysisDepth: "basic" | "detailed" | "comprehensive";
}

export interface TechnicalAnalysisResponse {
  userId: string;
  analyzedAt: Date;

  // Core Analysis
  technicalSummary: string;
  codeQualityAssessment: CodeQualityAnalysis;
  experienceAssessment: ExperienceAnalysis;

  // Insights
  strengths: string[];
  weaknesses: string[];
  recommendations: Recommendation[];

  // Confidence and metadata
  confidence: number; // 0-100
  analysisVersion: string;
  tokensUsed: number;
  processingTime: number;
}

export interface CodeQualityAnalysis {
  overallScore: number; // 0-100
  aspects: {
    architecture: QualityAspect;
    testing: QualityAspect;
    documentation: QualityAspect;
    maintainability: QualityAspect;
    performance: QualityAspect;
    security: QualityAspect;
  };
  evidence: string[];
  modernPractices: string[];
}

export interface QualityAspect {
  score: number; // 0-100
  level: "poor" | "fair" | "good" | "excellent";
  evidence: string[];
  improvements: string[];
}

export interface ExperienceAnalysis {
  level: "junior" | "mid" | "senior" | "staff" | "principal";
  yearsEstimate: number;
  indicators: {
    projectComplexity: number; // 0-100
    leadershipEvidence: number; // 0-100
    mentorshipEvidence: number; // 0-100
    innovationEvidence: number; // 0-100
  };
  careerProgression: string;
  readinessForNextLevel: number; // 0-100
}

export interface Recommendation {
  category: "skill" | "project" | "practice" | "certification";
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  timeEstimate: string;
  resources: string[];
  impact: string;
}

// Prompt Engineering Types
export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  userPromptTemplate: string;
  expectedOutputFormat: "json" | "text";
  temperature: number;
  maxTokens: number;
  variables: PromptVariable[];
}

export interface PromptVariable {
  name: string;
  type: "string" | "number" | "object" | "array";
  required: boolean;
  description: string;
  example?: any;
}

// Cost Management Types
export interface CostTracker {
  userId: string;
  date: string; // YYYY-MM-DD
  totalTokens: number;
  totalCost: number;
  requestCount: number;
  byModel: Record<
    string,
    {
      tokens: number;
      cost: number;
      requests: number;
    }
  >;
}

export interface CostLimits {
  dailyLimit: number;
  monthlyLimit: number;
  perUserDailyLimit: number;
  emergencyStopThreshold: number;
}

// Error Types
export interface LLMError {
  type:
    | "rate_limit"
    | "quota_exceeded"
    | "model_unavailable"
    | "invalid_request"
    | "network_error";
  message: string;
  retryAfter?: number;
  provider: string;
  model?: string;
}
