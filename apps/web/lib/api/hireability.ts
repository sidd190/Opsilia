import { apiClient } from "./client";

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

export interface HireabilityStatus {
  userId: string;
  status: "not_analyzed" | "analyzing" | "completed" | "failed" | "expired";
  lastAnalyzedAt?: Date;
  nextAnalysisAt?: Date;
  analysisCount: number;
  lastError?: any;
  dataFreshness: {
    github: Date | null;
    leetcode: Date | null;
    projects: Date | null;
  };
}

export const hireabilityApi = {
  async getHireabilityReport(options?: {
    targetRole?: string;
    includeMarketData?: boolean;
  }): Promise<HireabilityAnalysisResponse> {
    const params = new URLSearchParams();
    if (options?.targetRole) params.append("targetRole", options.targetRole);
    if (options?.includeMarketData) params.append("includeMarketData", "true");

    const response = await apiClient.get<HireabilityAnalysisResponse>(
      `/hireability/report?${params}`,
    );
    return response.data;
  },

  async getHireabilityStatus(): Promise<HireabilityStatus> {
    const response = await apiClient.get<HireabilityStatus>(
      "/hireability/status",
    );
    return response.data;
  },

  async triggerAnalysis(options?: {
    targetRoles?: string[];
    forceRefresh?: boolean;
    analysisDepth?: "basic" | "detailed" | "comprehensive";
    includeMarketData?: boolean;
  }): Promise<{ message: string; analysisId?: string }> {
    const response = await apiClient.post(
      "/hireability/analyze",
      options || {},
    );
    return response.data;
  },

  async getHireabilityScore(): Promise<{ score: number; lastUpdated: Date }> {
    const response = await apiClient.get("/hireability/score");
    return response.data;
  },
};
