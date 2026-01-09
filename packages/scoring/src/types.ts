// Role-Based Scoring Types

export interface RoleDefinition {
  id: string;
  name: string;
  category: RoleCategory;
  description: string;

  // Technical Requirements
  requirements: {
    core: TechnicalRequirement[];
    advanced: TechnicalRequirement[];
    bonus: TechnicalRequirement[];
  };

  // Experience Expectations
  experienceExpectations: {
    junior: ExperienceExpectation;
    mid: ExperienceExpectation;
    senior: ExperienceExpectation;
    staff: ExperienceExpectation;
    principal: ExperienceExpectation;
  };

  // Scoring Weights
  scoringWeights: {
    technicalSkills: number; // 0-1, weight for technical proficiency
    codeQuality: number; // 0-1, weight for code quality
    experience: number; // 0-1, weight for experience level
    problemSolving: number; // 0-1, weight for algorithmic skills
    collaboration: number; // 0-1, weight for teamwork evidence
    innovation: number; // 0-1, weight for innovation/leadership
  };

  // Market Context
  marketData: {
    demandLevel: "low" | "medium" | "high" | "very_high";
    averageSalary: SalaryRange;
    growthProjection: "declining" | "stable" | "growing" | "high_growth";
    competitionLevel: "low" | "medium" | "high" | "very_high";
  };
}

export type RoleCategory =
  | "frontend"
  | "backend"
  | "fullstack"
  | "mobile"
  | "devops"
  | "data"
  | "security"
  | "qa"
  | "architecture"
  | "management";

export interface TechnicalRequirement {
  skill: string;
  type: "language" | "framework" | "tool" | "concept" | "practice";
  importance: "critical" | "important" | "nice_to_have";
  alternatives?: string[]; // Alternative technologies that satisfy this requirement
  minProficiency: "basic" | "intermediate" | "advanced" | "expert";
  description: string;
}

export interface ExperienceExpectation {
  yearsRange: [number, number];
  responsibilities: string[];
  projectComplexity: "simple" | "medium" | "complex" | "enterprise";
  leadershipExpected: boolean;
  mentorshipExpected: boolean;
  architecturalDecisions: boolean;
}

export interface SalaryRange {
  min: number;
  max: number;
  currency: string;
  location: string; // 'US', 'EU', 'Global', etc.
}

// Scoring Results
export interface RoleScore {
  roleId: string;
  roleName: string;
  overallScore: number; // 0-100
  fitLevel: "poor" | "fair" | "good" | "excellent" | "perfect";

  // Detailed Breakdown
  breakdown: {
    technicalSkills: ComponentScore;
    codeQuality: ComponentScore;
    experience: ComponentScore;
    problemSolving: ComponentScore;
    collaboration: ComponentScore;
    innovation: ComponentScore;
  };

  // Requirements Analysis
  requirementsFulfillment: {
    core: RequirementFulfillment;
    advanced: RequirementFulfillment;
    bonus: RequirementFulfillment;
  };

  // Insights
  strengths: string[];
  gaps: string[];
  recommendations: RoleRecommendation[];

  // Market Context
  marketFit: {
    demandAlignment: number; // 0-100
    salaryExpectation: SalaryRange;
    competitiveAdvantage: string[];
    marketRisks: string[];
  };

  // Confidence
  confidence: number; // 0-100, confidence in this assessment
  dataCompleteness: number; // 0-100, how complete the input data was
}

export interface ComponentScore {
  score: number; // 0-100
  weight: number; // Weight used in overall calculation
  evidence: string[];
  strengths: string[];
  improvements: string[];
}

export interface RequirementFulfillment {
  totalRequirements: number;
  fulfilled: number;
  partiallyFulfilled: number;
  missing: number;
  fulfillmentRate: number; // 0-100
  details: RequirementDetail[];
}

export interface RequirementDetail {
  requirement: string;
  status: "fulfilled" | "partially_fulfilled" | "missing";
  userProficiency?: "basic" | "intermediate" | "advanced" | "expert";
  requiredProficiency: "basic" | "intermediate" | "advanced" | "expert";
  evidence: string[];
  alternatives?: string[]; // If fulfilled through alternative tech
}

export interface RoleRecommendation {
  type:
    | "skill_gap"
    | "experience_gap"
    | "project_suggestion"
    | "certification"
    | "practice_improvement";
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  impact: string; // Expected impact on role fit
  timeEstimate: string;
  resources: string[];
  successMetrics: string[];
}

// Comprehensive Role Scoring Request/Response
export interface RoleScoringRequest {
  userId: string;
  snapshot: any; // UserDataSnapshot
  techAnalysis: any; // TechStackAnalysis
  llmAnalysis: any; // TechnicalAnalysisResponse
  targetRoles?: string[]; // Specific roles to analyze, or all if empty
  includeMarketData: boolean;
  analysisDepth: "basic" | "detailed" | "comprehensive";
}

export interface RoleScoringResponse {
  userId: string;
  analyzedAt: Date;

  // Role Scores (sorted by fit)
  roleScores: RoleScore[];

  // Overall Assessment
  primaryRole: string; // Best fitting role
  secondaryRoles: string[]; // Other good fits
  careerPath: CareerPathSuggestion[];

  // Market Analysis
  marketInsights: {
    bestOpportunities: string[]; // Roles with best market opportunities
    emergingRoles: string[]; // New roles user could transition to
    salaryPotential: SalaryRange; // Expected salary range for best fit
    demandTrends: string[];
  };

  // Meta Information
  analysisVersion: string;
  confidence: number;
  processingTime: number;
}

export interface CareerPathSuggestion {
  fromRole: string;
  toRole: string;
  timeframe: string;
  requiredSkills: string[];
  recommendedProjects: string[];
  salaryIncrease: string;
  marketDemand: "low" | "medium" | "high" | "very_high";
}

// Configuration
export interface ScoringConfig {
  // Global weights (can be overridden per role)
  globalWeights: {
    technicalSkills: number;
    codeQuality: number;
    experience: number;
    problemSolving: number;
    collaboration: number;
    innovation: number;
  };

  // Scoring parameters
  experienceBonus: number; // Bonus multiplier for experience match
  modernTechBonus: number; // Bonus for using modern technologies
  rareTechBonus: number; // Bonus for rare/valuable skills

  // Thresholds
  minScoreForRecommendation: number; // Minimum score to recommend a role
  excellentScoreThreshold: number; // Score threshold for "excellent" fit

  // Market data settings
  includeMarketData: boolean;
  salaryDataSource: "internal" | "external" | "hybrid";

  // Analysis settings
  maxRolesToAnalyze: number;
  includeEmergingRoles: boolean;
  includeNicheRoles: boolean;
}
