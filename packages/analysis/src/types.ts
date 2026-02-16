// Tech Stack Analysis Types

export interface TechStackAnalysis {
  userId: string;
  analyzedAt: Date;

  // Core Technologies
  languages: TechProficiency[];
  frameworks: TechProficiency[];
  libraries: TechProficiency[];
  tools: TechProficiency[];
  databases: TechProficiency[];

  // Categorized by Domain
  frontend: TechCategory;
  backend: TechCategory;
  mobile: TechCategory;
  devops: TechCategory;
  dataScience: TechCategory;

  // Experience Indicators
  modernPractices: ModernPractice[];
  architecturePatterns: ArchitecturePattern[];

  // Proficiency Assessment
  overallLevel: "beginner" | "intermediate" | "advanced" | "expert";
  primaryDomain:
    | "frontend"
    | "backend"
    | "fullstack"
    | "mobile"
    | "devops"
    | "data"
    | "generalist";

  // Confidence Metrics
  dataQuality: number; // 0-100, based on amount of evidence
  analysisConfidence: number; // 0-100, confidence in the analysis
}

export interface TechProficiency {
  name: string;
  category: "language" | "framework" | "library" | "tool" | "database";
  proficiencyLevel: "basic" | "intermediate" | "advanced" | "expert";
  evidenceScore: number; // 0-100, strength of evidence
  usagePatterns: UsagePattern[];
  firstSeen: Date;
  lastSeen: Date;
  projectCount: number;
  linesOfCode?: number;
}

export interface TechCategory {
  technologies: string[];
  proficiencyScore: number; // 0-100
  modernityScore: number; // 0-100, how modern/current the tech stack is
  completenessScore: number; // 0-100, how complete the skill set is for this domain
  evidenceCount: number;
}

export interface UsagePattern {
  pattern: string;
  description: string;
  complexity: "basic" | "intermediate" | "advanced";
  examples: string[];
}

export interface ModernPractice {
  practice: string;
  category:
    | "testing"
    | "ci_cd"
    | "architecture"
    | "security"
    | "performance"
    | "documentation";
  evidence: string[];
  adoptionLevel: "basic" | "intermediate" | "advanced";
}

export interface ArchitecturePattern {
  pattern: string;
  type: "design_pattern" | "architectural_pattern" | "integration_pattern";
  complexity: "simple" | "medium" | "complex";
  evidence: string[];
}

// Technology Definitions and Rules
export interface TechDefinition {
  name: string;
  category: "language" | "framework" | "library" | "tool" | "database";
  domain: "frontend" | "backend" | "mobile" | "devops" | "data" | "general";
  aliases: string[];
  indicators: TechIndicator[];
  modernityScore: number; // 0-100, how modern/relevant this tech is
  learningCurve: "easy" | "medium" | "hard";
  marketDemand: "low" | "medium" | "high" | "very_high";
}

export interface TechIndicator {
  type:
    | "file_extension"
    | "package_name"
    | "import_statement"
    | "config_file"
    | "folder_structure";
  pattern: string;
  weight: number; // 1-10, importance of this indicator
  context?: string; // Additional context for matching
}

// Analysis Configuration
export interface AnalysisConfig {
  includeDeprecated: boolean;
  modernityThreshold: number; // Minimum modernity score to consider
  evidenceThreshold: number; // Minimum evidence score to include
  maxTechnologiesPerCategory: number;
  analysisDepth: "basic" | "detailed" | "comprehensive";
}
