// Hireability API Types

export interface HireabilityAnalysisRequest {
  userId: string;
  targetRoles?: string[];
  forceRefresh?: boolean;
  analysisDepth?: "basic" | "detailed" | "comprehensive";
  includeMarketData?: boolean;
}

export interface HireabilityAnalysisResponse {
  userId: string;
  analyzedAt: Date;

  // Overall Assessment
  overallScore: number; // 0-100
  primaryRole: string;
  secondaryRoles: string[];
  experienceLevel: "junior" | "mid" | "senior" | "staff" | "principal";

  // Detailed Analysis
  technicalSummary: string;
  strengths: string[];
  weaknesses: string[];

  // Role Scoring
  roleScores: RoleScoreResult[];

  // Recommendations
  recommendations: RecommendationResult[];

  // Market Insights
  marketInsights?: MarketInsightsResult;

  // Career Path
  careerPath: CareerPathResult[];

  // Metadata
  confidence: number; // 0-100
  dataCompleteness: number; // 0-100
  processingTime: number;
  analysisVersion: string;
  cached: boolean;
}

export interface RoleScoreResult {
  roleId: string;
  roleName: string;
  overallScore: number;
  fitLevel: "poor" | "fair" | "good" | "excellent" | "perfect";
  confidence: number;

  breakdown: {
    technicalSkills: number;
    codeQuality: number;
    experience: number;
    problemSolving: number;
    collaboration: number;
    innovation: number;
  };

  requirementsFulfillment: {
    core: { fulfilled: number; total: number; percentage: number };
    advanced: { fulfilled: number; total: number; percentage: number };
    bonus: { fulfilled: number; total: number; percentage: number };
  };

  strengths: string[];
  gaps: string[];
}

export interface RecommendationResult {
  id: string;
  type:
    | "skill_gap"
    | "experience_gap"
    | "project_suggestion"
    | "certification"
    | "practice_improvement";
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  impact: string;
  timeEstimate: string;
  resources: string[];
  successMetrics: string[];
  targetRole?: string;
}

export interface MarketInsightsResult {
  bestOpportunities: string[];
  emergingRoles: string[];
  salaryPotential: {
    min: number;
    max: number;
    currency: string;
    location: string;
  };
  demandTrends: string[];
  competitiveAdvantages: string[];
  marketRisks: string[];
}

export interface CareerPathResult {
  fromRole: string;
  toRole: string;
  timeframe: string;
  requiredSkills: string[];
  recommendedProjects: string[];
  salaryIncrease: string;
  marketDemand: "low" | "medium" | "high" | "very_high";
  difficulty: "easy" | "medium" | "hard";
}

// Error Types
export interface HireabilityError {
  code: string;
  message: string;
  details?: any;
  retryable: boolean;
}

// Cache Types
export interface HireabilityCacheEntry {
  userId: string;
  data: HireabilityAnalysisResponse;
  createdAt: Date;
  expiresAt: Date;
  version: string;
}

// Job Types for Worker Integration
export interface HireabilityAnalysisJob {
  userId: string;
  targetRoles?: string[];
  analysisDepth: "basic" | "detailed" | "comprehensive";
  includeMarketData: boolean;
  priority: "low" | "normal" | "high" | "urgent";
  requestId: string;
  triggeredBy: "api" | "scheduled" | "webhook";
}

export interface HireabilityJobResult {
  success: boolean;
  data?: HireabilityAnalysisResponse;
  error?: HireabilityError;
  processingTime: number;
  tokensUsed?: number;
  cost?: number;
}

// Configuration Types
export interface HireabilityConfig {
  // Cache settings
  cacheEnabled: boolean;
  cacheTTL: number; // seconds
  cachePrefix: string;

  // Analysis settings
  defaultAnalysisDepth: "basic" | "detailed" | "comprehensive";
  maxRolesToAnalyze: number;
  includeMarketDataByDefault: boolean;

  // LLM settings
  llmEnabled: boolean;
  llmProvider: "openrouter" | "groq" | "auto";
  maxTokensPerAnalysis: number;
  costLimitPerUser: number; // daily limit in USD

  // Performance settings
  timeoutMs: number;
  maxConcurrentAnalyses: number;
  retryAttempts: number;

  // Feature flags
  enableBenchmarking: boolean;
  enableCareerPath: boolean;
  enableMarketInsights: boolean;
  enableRecommendations: boolean;
}

// Status Types
export interface HireabilityStatus {
  userId: string;
  status: "not_analyzed" | "analyzing" | "completed" | "failed" | "expired";
  lastAnalyzedAt?: Date;
  nextAnalysisAt?: Date;
  analysisCount: number;
  lastError?: HireabilityError;
  dataFreshness: {
    github: Date | null;
    leetcode: Date | null;
    projects: Date | null;
  };
}
