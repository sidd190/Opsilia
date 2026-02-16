import { UserDataSnapshot } from "@repo/core";
import {
  TechStackAnalysis,
  TechProficiency,
  TechCategory,
  ModernPractice,
  ArchitecturePattern,
  AnalysisConfig,
  UsagePattern,
} from "./types";
import { TECH_DEFINITIONS, getTechDefinition } from "./tech-definitions";

export class TechAnalyzerService {
  private readonly defaultConfig: AnalysisConfig = {
    includeDeprecated: false,
    modernityThreshold: 70,
    evidenceThreshold: 10,
    maxTechnologiesPerCategory: 10,
    analysisDepth: "detailed",
  };

  /**
   * Analyzes a user's tech stack from their data snapshot
   */
  async analyzeTechStack(
    snapshot: UserDataSnapshot,
    config: Partial<AnalysisConfig> = {},
  ): Promise<TechStackAnalysis> {
    const analysisConfig = { ...this.defaultConfig, ...config };
    const startTime = Date.now();

    try {
      console.log(`🔍 Analyzing tech stack for user ${snapshot.userId}...`);

      // Extract technologies from different data sources
      const detectedTechs = await this.detectTechnologies(snapshot);

      // Analyze proficiency levels
      const techProficiencies = await this.analyzeProficiencies(
        detectedTechs,
        snapshot,
      );

      // Categorize technologies
      const categorizedTechs = this.categorizeTechnologies(techProficiencies);

      // Detect modern practices and patterns
      const modernPractices = this.detectModernPractices(snapshot);
      const architecturePatterns = this.detectArchitecturePatterns(snapshot);

      // Assess overall proficiency and domain
      const overallAssessment = this.assessOverallProficiency(
        categorizedTechs,
        snapshot,
      );

      // Calculate confidence metrics
      const confidence = this.calculateConfidenceMetrics(
        snapshot,
        techProficiencies,
      );

      const analysis: TechStackAnalysis = {
        userId: snapshot.userId,
        analyzedAt: new Date(),

        // Core Technologies
        languages: techProficiencies.filter((t) => t.category === "language"),
        frameworks: techProficiencies.filter((t) => t.category === "framework"),
        libraries: techProficiencies.filter((t) => t.category === "library"),
        tools: techProficiencies.filter((t) => t.category === "tool"),
        databases: techProficiencies.filter((t) => t.category === "database"),

        // Categorized by Domain
        frontend: categorizedTechs.frontend,
        backend: categorizedTechs.backend,
        mobile: categorizedTechs.mobile,
        devops: categorizedTechs.devops,
        dataScience: categorizedTechs.dataScience,

        // Experience Indicators
        modernPractices,
        architecturePatterns,

        // Assessment
        overallLevel: overallAssessment.level,
        primaryDomain: overallAssessment.domain,

        // Confidence
        dataQuality: confidence.dataQuality,
        analysisConfidence: confidence.analysisConfidence,
      };

      const processingTime = Date.now() - startTime;
      console.log(`✅ Tech stack analysis completed in ${processingTime}ms`);
      console.log(`   Primary Domain: ${analysis.primaryDomain}`);
      console.log(`   Overall Level: ${analysis.overallLevel}`);
      console.log(`   Technologies Found: ${techProficiencies.length}`);

      return analysis;
    } catch (error) {
      console.error(
        `❌ Tech stack analysis failed for user ${snapshot.userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Detect technologies from various data sources in the snapshot
   */
  private async detectTechnologies(
    snapshot: UserDataSnapshot,
  ): Promise<Map<string, number>> {
    const techScores = new Map<string, number>();

    // Analyze GitHub languages
    if (snapshot.github.languages) {
      snapshot.github.languages.forEach((lang) => {
        const score = (lang.percentage / 100) * 50; // Max 50 points from languages
        this.addTechScore(techScores, lang.name, score);
      });
    }

    // Analyze project technologies
    snapshot.projects.forEach((project) => {
      // Technologies explicitly listed
      project.technologies.forEach((tech) => {
        this.addTechScore(techScores, tech, 20); // 20 points per project mention
      });

      // Languages used
      project.languages.forEach((lang) => {
        this.addTechScore(techScores, lang, 15); // 15 points per project language
      });

      // Infer technologies from project names and descriptions
      const inferredTechs = this.inferTechnologiesFromText(
        `${project.name} ${project.description || ""}`,
      );
      inferredTechs.forEach((tech) => {
        this.addTechScore(techScores, tech, 10); // 10 points for inferred tech
      });
    });

    // Analyze GitHub repository data
    if (snapshot.github.topRepos) {
      snapshot.github.topRepos.forEach((repo) => {
        // Language from repo
        if (repo.language) {
          this.addTechScore(techScores, repo.language, 8);
        }

        // Infer from repo name
        const inferredTechs = this.inferTechnologiesFromText(repo.name);
        inferredTechs.forEach((tech) => {
          this.addTechScore(techScores, tech, 5);
        });
      });
    }

    return techScores;
  }

  /**
   * Analyze proficiency levels for detected technologies
   */
  private async analyzeProficiencies(
    detectedTechs: Map<string, number>,
    snapshot: UserDataSnapshot,
  ): Promise<TechProficiency[]> {
    const proficiencies: TechProficiency[] = [];

    for (const [techName, evidenceScore] of detectedTechs.entries()) {
      const techDef = getTechDefinition(techName);
      if (!techDef) continue;

      // Calculate proficiency level based on evidence and usage patterns
      const proficiencyLevel = this.calculateProficiencyLevel(
        evidenceScore,
        snapshot,
        techName,
      );
      const usagePatterns = this.analyzeUsagePatterns(techName, snapshot);

      // Determine first and last seen dates
      const { firstSeen, lastSeen } = this.calculateUsageDates(
        techName,
        snapshot,
      );

      // Count projects using this technology
      const projectCount = this.countProjectsUsingTech(techName, snapshot);

      proficiencies.push({
        name: techDef.name,
        category: techDef.category,
        proficiencyLevel,
        evidenceScore: Math.min(100, evidenceScore),
        usagePatterns,
        firstSeen,
        lastSeen,
        projectCount,
        linesOfCode: this.estimateLinesOfCode(techName, snapshot),
      });
    }

    // Sort by evidence score and return top technologies
    return proficiencies
      .filter((p) => p.evidenceScore >= this.defaultConfig.evidenceThreshold)
      .sort((a, b) => b.evidenceScore - a.evidenceScore)
      .slice(0, 50); // Limit to top 50 technologies
  }

  /**
   * Categorize technologies by domain
   */
  private categorizeTechnologies(proficiencies: TechProficiency[]): {
    frontend: TechCategory;
    backend: TechCategory;
    mobile: TechCategory;
    devops: TechCategory;
    dataScience: TechCategory;
  } {
    const domains = [
      "frontend",
      "backend",
      "mobile",
      "devops",
      "dataScience",
    ] as const;
    const result = {} as any;

    domains.forEach((domain) => {
      const domainTechs = proficiencies.filter((p) => {
        const techDef = getTechDefinition(p.name);
        return (
          techDef?.domain === domain ||
          (domain === "dataScience" && techDef?.domain === "data")
        );
      });

      result[domain] = {
        technologies: domainTechs.map((t) => t.name),
        proficiencyScore: this.calculateDomainProficiency(domainTechs),
        modernityScore: this.calculateModernityScore(domainTechs),
        completenessScore: this.calculateCompletenessScore(domainTechs, domain),
        evidenceCount: domainTechs.reduce((sum, t) => sum + t.evidenceScore, 0),
      };
    });

    return result;
  }

  /**
   * Detect modern development practices
   */
  private detectModernPractices(snapshot: UserDataSnapshot): ModernPractice[] {
    const practices: ModernPractice[] = [];

    // Testing practices
    const testingEvidence = this.findTestingEvidence(snapshot);
    if (testingEvidence.length > 0) {
      practices.push({
        practice: "Automated Testing",
        category: "testing",
        evidence: testingEvidence,
        adoptionLevel: this.assessAdoptionLevel(
          testingEvidence.length,
          "testing",
        ),
      });
    }

    // CI/CD practices
    const cicdEvidence = this.findCICDEvidence(snapshot);
    if (cicdEvidence.length > 0) {
      practices.push({
        practice: "CI/CD Pipeline",
        category: "ci_cd",
        evidence: cicdEvidence,
        adoptionLevel: this.assessAdoptionLevel(cicdEvidence.length, "ci_cd"),
      });
    }

    // Documentation practices
    const docEvidence = this.findDocumentationEvidence(snapshot);
    if (docEvidence.length > 0) {
      practices.push({
        practice: "Documentation",
        category: "documentation",
        evidence: docEvidence,
        adoptionLevel: this.assessAdoptionLevel(
          docEvidence.length,
          "documentation",
        ),
      });
    }

    // TypeScript adoption
    const tsEvidence = this.findTypeScriptEvidence(snapshot);
    if (tsEvidence.length > 0) {
      practices.push({
        practice: "Type Safety (TypeScript)",
        category: "architecture",
        evidence: tsEvidence,
        adoptionLevel: this.assessAdoptionLevel(
          tsEvidence.length,
          "typescript",
        ),
      });
    }

    return practices;
  }

  /**
   * Detect architecture patterns
   */
  private detectArchitecturePatterns(
    snapshot: UserDataSnapshot,
  ): ArchitecturePattern[] {
    const patterns: ArchitecturePattern[] = [];

    // Microservices pattern
    const microservicesEvidence = this.findMicroservicesEvidence(snapshot);
    if (microservicesEvidence.length > 0) {
      patterns.push({
        pattern: "Microservices Architecture",
        type: "architectural_pattern",
        complexity: "complex",
        evidence: microservicesEvidence,
      });
    }

    // Component-based architecture (React/Vue)
    const componentEvidence = this.findComponentArchitectureEvidence(snapshot);
    if (componentEvidence.length > 0) {
      patterns.push({
        pattern: "Component-Based Architecture",
        type: "architectural_pattern",
        complexity: "medium",
        evidence: componentEvidence,
      });
    }

    // RESTful API design
    const restEvidence = this.findRESTEvidence(snapshot);
    if (restEvidence.length > 0) {
      patterns.push({
        pattern: "RESTful API Design",
        type: "integration_pattern",
        complexity: "simple",
        evidence: restEvidence,
      });
    }

    return patterns;
  }

  /**
   * Assess overall proficiency and primary domain
   */
  private assessOverallProficiency(
    categorizedTechs: any,
    snapshot: UserDataSnapshot,
  ): {
    level: "beginner" | "intermediate" | "advanced" | "expert";
    domain: string;
  } {
    // Calculate domain scores
    const domainScores = {
      frontend: categorizedTechs.frontend.proficiencyScore,
      backend: categorizedTechs.backend.proficiencyScore,
      mobile: categorizedTechs.mobile.proficiencyScore,
      devops: categorizedTechs.devops.proficiencyScore,
      data: categorizedTechs.dataScience.proficiencyScore,
    };

    // Find primary domain
    const primaryDomain = Object.entries(domainScores).sort(
      ([, a], [, b]) => b - a,
    )[0][0];

    // Determine if fullstack
    const isFullstack = domainScores.frontend > 60 && domainScores.backend > 60;
    const finalDomain = isFullstack ? "fullstack" : primaryDomain;

    // Calculate overall level
    const maxScore = Math.max(...Object.values(domainScores));
    const projectComplexity = snapshot.projects.filter(
      (p) => p.complexity === "complex",
    ).length;
    const totalProjects = snapshot.projects.length;
    const activityLevel = snapshot.computedMetrics.activityLevel;

    let level: "beginner" | "intermediate" | "advanced" | "expert";

    if (
      maxScore >= 85 &&
      projectComplexity >= 3 &&
      activityLevel === "very-high"
    ) {
      level = "expert";
    } else if (maxScore >= 70 && projectComplexity >= 2 && totalProjects >= 5) {
      level = "advanced";
    } else if (maxScore >= 50 && totalProjects >= 2) {
      level = "intermediate";
    } else {
      level = "beginner";
    }

    return { level, domain: finalDomain };
  }

  // Helper methods

  private addTechScore(
    techScores: Map<string, number>,
    techName: string,
    score: number,
  ): void {
    const currentScore = techScores.get(techName) || 0;
    techScores.set(techName, currentScore + score);
  }

  private inferTechnologiesFromText(text: string): string[] {
    const inferredTechs: string[] = [];
    const lowerText = text.toLowerCase();

    TECH_DEFINITIONS.forEach((tech) => {
      const patterns = [
        tech.name.toLowerCase(),
        ...tech.aliases.map((a) => a.toLowerCase()),
      ];

      patterns.forEach((pattern) => {
        if (lowerText.includes(pattern)) {
          inferredTechs.push(tech.name);
        }
      });
    });

    return [...new Set(inferredTechs)]; // Remove duplicates
  }

  private calculateProficiencyLevel(
    evidenceScore: number,
    snapshot: UserDataSnapshot,
    techName: string,
  ): "basic" | "intermediate" | "advanced" | "expert" {
    const projectsUsingTech = this.countProjectsUsingTech(techName, snapshot);
    const complexProjectsUsingTech = snapshot.projects.filter(
      (p) =>
        (p.technologies.includes(techName) || p.languages.includes(techName)) &&
        p.complexity === "complex",
    ).length;

    if (evidenceScore >= 80 && complexProjectsUsingTech >= 2) return "expert";
    if (evidenceScore >= 60 && projectsUsingTech >= 3) return "advanced";
    if (evidenceScore >= 30 && projectsUsingTech >= 1) return "intermediate";
    return "basic";
  }

  private analyzeUsagePatterns(
    techName: string,
    snapshot: UserDataSnapshot,
  ): UsagePattern[] {
    const patterns: UsagePattern[] = [];

    // This would be enhanced with actual code analysis
    // For now, return basic patterns based on project complexity
    const projectsUsingTech = snapshot.projects.filter(
      (p) =>
        p.technologies.includes(techName) || p.languages.includes(techName),
    );

    if (projectsUsingTech.some((p) => p.complexity === "complex")) {
      patterns.push({
        pattern: "Complex Implementation",
        description: `Advanced usage of ${techName} in complex projects`,
        complexity: "advanced",
        examples: projectsUsingTech
          .filter((p) => p.complexity === "complex")
          .map((p) => p.name),
      });
    }

    return patterns;
  }

  private calculateUsageDates(
    techName: string,
    snapshot: UserDataSnapshot,
  ): { firstSeen: Date; lastSeen: Date } {
    // This would be enhanced with actual git history analysis
    // For now, use project creation dates as approximation
    const relevantProjects = snapshot.projects.filter(
      (p) =>
        p.technologies.includes(techName) || p.languages.includes(techName),
    );

    const now = new Date();
    return {
      firstSeen: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000), // 1 year ago default
      lastSeen: now,
    };
  }

  private countProjectsUsingTech(
    techName: string,
    snapshot: UserDataSnapshot,
  ): number {
    return snapshot.projects.filter(
      (p) =>
        p.technologies.includes(techName) || p.languages.includes(techName),
    ).length;
  }

  private estimateLinesOfCode(
    techName: string,
    snapshot: UserDataSnapshot,
  ): number | undefined {
    // This would be enhanced with actual code analysis
    // For now, return undefined as we don't have this data
    return undefined;
  }

  private calculateDomainProficiency(techs: TechProficiency[]): number {
    if (techs.length === 0) return 0;

    const avgEvidence =
      techs.reduce((sum, t) => sum + t.evidenceScore, 0) / techs.length;
    const proficiencyBonus =
      techs.filter(
        (t) =>
          t.proficiencyLevel === "advanced" || t.proficiencyLevel === "expert",
      ).length * 10;

    return Math.min(100, avgEvidence + proficiencyBonus);
  }

  private calculateModernityScore(techs: TechProficiency[]): number {
    if (techs.length === 0) return 0;

    const modernityScores = techs.map((t) => {
      const techDef = getTechDefinition(t.name);
      return techDef?.modernityScore || 50;
    });

    return (
      modernityScores.reduce((sum, score) => sum + score, 0) /
      modernityScores.length
    );
  }

  private calculateCompletenessScore(
    techs: TechProficiency[],
    domain: string,
  ): number {
    // Define what constitutes a "complete" skill set for each domain
    const requiredSkillsByDomain = {
      frontend: ["language", "framework", "tool"], // JS/TS, React/Vue/Angular, Testing
      backend: ["language", "framework", "database"], // Python/Node/Java, Framework, DB
      mobile: ["language", "framework"], // Swift/Kotlin/React Native, Framework
      devops: ["tool"], // Docker, K8s, Cloud
      dataScience: ["language", "library"], // Python/R, ML libraries
    };

    const requiredCategories =
      requiredSkillsByDomain[domain as keyof typeof requiredSkillsByDomain] ||
      [];
    const presentCategories = [...new Set(techs.map((t) => t.category))];
    const completeness =
      (presentCategories.filter((cat) => requiredCategories.includes(cat))
        .length /
        requiredCategories.length) *
      100;

    return Math.min(100, completeness);
  }

  private calculateConfidenceMetrics(
    snapshot: UserDataSnapshot,
    proficiencies: TechProficiency[],
  ): { dataQuality: number; analysisConfidence: number } {
    // Data quality based on available information
    let dataQuality = 0;
    if (snapshot.github.username && snapshot.github.stats.totalCommits > 0)
      dataQuality += 40;
    if (snapshot.leetcode.username && snapshot.leetcode.stats.totalSolved > 0)
      dataQuality += 20;
    if (snapshot.projects.length > 0) dataQuality += 30;
    if (snapshot.activitySummary.totalActivities > 0) dataQuality += 10;

    // Analysis confidence based on evidence strength
    const avgEvidenceScore =
      proficiencies.length > 0
        ? proficiencies.reduce((sum, p) => sum + p.evidenceScore, 0) /
          proficiencies.length
        : 0;

    const analysisConfidence = Math.min(
      100,
      (avgEvidenceScore + dataQuality) / 2,
    );

    return { dataQuality, analysisConfidence };
  }

  // Evidence detection methods
  private findTestingEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];
    const testKeywords = [
      "test",
      "spec",
      "jest",
      "mocha",
      "cypress",
      "testing",
      "vitest",
    ];

    snapshot.projects.forEach((project) => {
      testKeywords.forEach((keyword) => {
        if (
          project.technologies.some((tech) =>
            tech.toLowerCase().includes(keyword),
          ) ||
          project.name.toLowerCase().includes(keyword)
        ) {
          evidence.push(`Testing in project: ${project.name}`);
        }
      });
    });

    return [...new Set(evidence)];
  }

  private findCICDEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];
    const cicdKeywords = [
      "github-actions",
      "ci",
      "cd",
      "pipeline",
      "deploy",
      "docker",
    ];

    snapshot.projects.forEach((project) => {
      cicdKeywords.forEach((keyword) => {
        if (
          project.technologies.some((tech) =>
            tech.toLowerCase().includes(keyword),
          )
        ) {
          evidence.push(`CI/CD in project: ${project.name}`);
        }
      });
    });

    return [...new Set(evidence)];
  }

  private findDocumentationEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];

    const projectsWithReadme = snapshot.projects.filter((p) => p.hasReadme);
    projectsWithReadme.forEach((project) => {
      evidence.push(`Documentation in project: ${project.name}`);
    });

    return evidence;
  }

  private findTypeScriptEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];

    if (snapshot.github.languages.some((lang) => lang.name === "TypeScript")) {
      evidence.push("TypeScript usage in GitHub repositories");
    }

    snapshot.projects.forEach((project) => {
      if (
        project.languages.includes("TypeScript") ||
        project.technologies.some((tech) =>
          tech.toLowerCase().includes("typescript"),
        )
      ) {
        evidence.push(`TypeScript in project: ${project.name}`);
      }
    });

    return [...new Set(evidence)];
  }

  private findMicroservicesEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];
    const microservicesKeywords = [
      "microservice",
      "docker",
      "kubernetes",
      "api-gateway",
      "service-mesh",
    ];

    snapshot.projects.forEach((project) => {
      microservicesKeywords.forEach((keyword) => {
        if (
          project.technologies.some((tech) =>
            tech.toLowerCase().includes(keyword),
          ) ||
          project.name.toLowerCase().includes(keyword)
        ) {
          evidence.push(`Microservices pattern in project: ${project.name}`);
        }
      });
    });

    return [...new Set(evidence)];
  }

  private findComponentArchitectureEvidence(
    snapshot: UserDataSnapshot,
  ): string[] {
    const evidence: string[] = [];
    const componentFrameworks = ["react", "vue", "angular"];

    snapshot.projects.forEach((project) => {
      componentFrameworks.forEach((framework) => {
        if (
          project.technologies.some((tech) =>
            tech.toLowerCase().includes(framework),
          )
        ) {
          evidence.push(`Component architecture in project: ${project.name}`);
        }
      });
    });

    return [...new Set(evidence)];
  }

  private findRESTEvidence(snapshot: UserDataSnapshot): string[] {
    const evidence: string[] = [];
    const restKeywords = ["api", "rest", "express", "fastapi", "django-rest"];

    snapshot.projects.forEach((project) => {
      restKeywords.forEach((keyword) => {
        if (
          project.technologies.some((tech) =>
            tech.toLowerCase().includes(keyword),
          ) ||
          project.name.toLowerCase().includes("api")
        ) {
          evidence.push(`REST API in project: ${project.name}`);
        }
      });
    });

    return [...new Set(evidence)];
  }

  private assessAdoptionLevel(
    evidenceCount: number,
    category: string,
  ): "basic" | "intermediate" | "advanced" {
    if (evidenceCount >= 3) return "advanced";
    if (evidenceCount >= 2) return "intermediate";
    return "basic";
  }
}
