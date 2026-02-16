import { UserDataSnapshot } from "@repo/core";
import { TechStackAnalysis } from "@repo/analysis";
import {
  LLMRequest,
  LLMResponse,
  TechnicalAnalysisRequest,
  TechnicalAnalysisResponse,
  LLMError,
  CostTracker,
} from "./types";
import { OpenRouterProvider } from "./providers/openrouter.provider";
import { GroqProvider } from "./providers/groq.provider";
import { getPromptTemplate } from "./prompts/technical-analysis.prompts";

export class LLMService {
  private openRouterProvider?: OpenRouterProvider;
  private groqProvider?: GroqProvider;
  private primaryProvider: "openrouter" | "groq";
  private costTracking: Map<string, CostTracker> = new Map();

  constructor() {
    // Initialize providers based on available API keys
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;

    if (openRouterKey) {
      this.openRouterProvider = new OpenRouterProvider(openRouterKey);
      this.primaryProvider = "openrouter";
    }

    if (groqKey) {
      this.groqProvider = new GroqProvider(groqKey);
      if (!this.primaryProvider) {
        this.primaryProvider = "groq";
      }
    }

    if (!this.openRouterProvider && !this.groqProvider) {
      throw new Error(
        "No LLM provider API keys configured. Set OPENROUTER_API_KEY or GROQ_API_KEY",
      );
    }

    console.log(
      `LLM Service initialized with primary provider: ${this.primaryProvider}`,
    );
  }

  /**
   * Generate comprehensive technical analysis using multi-stage LLM pipeline
   */
  async generateTechnicalAnalysis(
    request: TechnicalAnalysisRequest,
  ): Promise<TechnicalAnalysisResponse> {
    const startTime = Date.now();
    console.log(`Starting technical analysis for user ${request.userId}...`);

    try {
      // Stage 1: Technical Summary
      console.log("Stage 1: Generating technical summary...");
      const technicalSummary = await this.generateTechnicalSummary(
        request.snapshot,
        request.techAnalysis,
      );

      // Stage 2: Code Quality Analysis
      console.log("Stage 2: Analyzing code quality...");
      const codeQualityAnalysis = await this.generateCodeQualityAnalysis(
        request.snapshot,
        request.techAnalysis,
      );

      // Stage 3: Experience Assessment
      console.log("Stage 3: Assessing experience level...");
      const experienceAssessment = await this.generateExperienceAssessment(
        request.snapshot,
        request.techAnalysis,
      );

      // Stage 4: Recommendations
      console.log("Stage 4: Generating recommendations...");
      const recommendations = await this.generateRecommendations(
        request.snapshot,
        request.techAnalysis,
        codeQualityAnalysis,
        experienceAssessment,
        request.targetRole,
      );

      const processingTime = Date.now() - startTime;
      const totalTokensUsed = this.calculateTotalTokens([
        technicalSummary,
        codeQualityAnalysis,
        experienceAssessment,
        recommendations,
      ]);

      const response: TechnicalAnalysisResponse = {
        userId: request.userId,
        analyzedAt: new Date(),

        technicalSummary: technicalSummary.content,
        codeQualityAssessment: this.parseCodeQualityResponse(
          codeQualityAnalysis.content,
        ),
        experienceAssessment: this.parseExperienceResponse(
          experienceAssessment.content,
        ),

        strengths: this.extractStrengths(technicalSummary.content),
        weaknesses: this.extractWeaknesses(technicalSummary.content),
        recommendations: this.parseRecommendationsResponse(
          recommendations.content,
        ),

        confidence: this.calculateAnalysisConfidence(
          request.snapshot,
          request.techAnalysis,
        ),
        analysisVersion: "1.0.0",
        tokensUsed: totalTokensUsed,
        processingTime,
      };

      console.log(
        `Technical analysis completed in ${processingTime}ms using ${totalTokensUsed} tokens`,
      );
      return response;
    } catch (error) {
      console.error(
        `Technical analysis failed for user ${request.userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Generate technical summary using LLM
   */
  private async generateTechnicalSummary(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Promise<LLMResponse> {
    const template = getPromptTemplate("TECHNICAL_SUMMARY");
    if (!template) throw new Error("Technical summary template not found");

    const variables = this.buildTechnicalSummaryVariables(
      snapshot,
      techAnalysis,
    );
    const prompt = this.interpolateTemplate(
      template.userPromptTemplate,
      variables,
    );

    const request: LLMRequest = {
      model: this.getModelForTask("summary"),
      messages: [
        { role: "system", content: template.systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: template.temperature,
      maxTokens: template.maxTokens,
      responseFormat: template.expectedOutputFormat as "json" | "text",
    };

    return await this.generateCompletion(request);
  }

  /**
   * Generate code quality analysis using LLM
   */
  private async generateCodeQualityAnalysis(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Promise<LLMResponse> {
    const template = getPromptTemplate("CODE_QUALITY_ANALYSIS");
    if (!template) throw new Error("Code quality analysis template not found");

    const variables = this.buildCodeQualityVariables(snapshot, techAnalysis);
    const prompt = this.interpolateTemplate(
      template.userPromptTemplate,
      variables,
    );

    const request: LLMRequest = {
      model: this.getModelForTask("analysis"),
      messages: [
        { role: "system", content: template.systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: template.temperature,
      maxTokens: template.maxTokens,
      responseFormat: template.expectedOutputFormat as "json" | "text",
    };

    return await this.generateCompletion(request);
  }

  /**
   * Generate experience assessment using LLM
   */
  private async generateExperienceAssessment(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Promise<LLMResponse> {
    const template = getPromptTemplate("EXPERIENCE_ASSESSMENT");
    if (!template) throw new Error("Experience assessment template not found");

    const variables = this.buildExperienceVariables(snapshot, techAnalysis);
    const prompt = this.interpolateTemplate(
      template.userPromptTemplate,
      variables,
    );

    const request: LLMRequest = {
      model: this.getModelForTask("analysis"),
      messages: [
        { role: "system", content: template.systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: template.temperature,
      maxTokens: template.maxTokens,
      responseFormat: template.expectedOutputFormat as "json" | "text",
    };

    return await this.generateCompletion(request);
  }

  /**
   * Generate personalized recommendations using LLM
   */
  private async generateRecommendations(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
    codeQuality: LLMResponse,
    experience: LLMResponse,
    targetRole?: string,
  ): Promise<LLMResponse> {
    const template = getPromptTemplate("RECOMMENDATIONS_GENERATOR");
    if (!template) throw new Error("Recommendations template not found");

    const variables = this.buildRecommendationsVariables(
      snapshot,
      techAnalysis,
      codeQuality,
      experience,
      targetRole,
    );
    const prompt = this.interpolateTemplate(
      template.userPromptTemplate,
      variables,
    );

    const request: LLMRequest = {
      model: this.getModelForTask("recommendations"),
      messages: [
        { role: "system", content: template.systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: template.temperature,
      maxTokens: template.maxTokens,
      responseFormat: template.expectedOutputFormat as "json" | "text",
    };

    return await this.generateCompletion(request);
  }

  /**
   * Generate completion with provider fallback
   */
  private async generateCompletion(request: LLMRequest): Promise<LLMResponse> {
    const providers = this.getAvailableProviders();
    let lastError: LLMError | null = null;

    for (const providerName of providers) {
      try {
        const provider =
          providerName === "openrouter"
            ? this.openRouterProvider
            : this.groqProvider;
        if (!provider) continue;

        const response = await provider.generateCompletion(request);

        // Track cost
        this.trackCost(response);

        return response;
      } catch (error: any) {
        lastError = error;
        console.warn(`Provider ${providerName} failed:`, error.message);

        // Don't retry on certain errors
        if (
          error.type === "invalid_request" ||
          error.type === "quota_exceeded"
        ) {
          break;
        }

        // Wait before trying next provider
        if (error.type === "rate_limit" && error.retryAfter) {
          await this.sleep(Math.min(error.retryAfter * 1000, 5000)); // Max 5 second wait
        }
      }
    }

    throw lastError || new Error("All LLM providers failed");
  }

  // Helper methods for building prompt variables
  private buildTechnicalSummaryVariables(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Record<string, any> {
    return {
      experienceLevel: snapshot.computedMetrics.experienceLevel,
      primaryTechStack: snapshot.computedMetrics.primaryTechStack,
      activityLevel: snapshot.computedMetrics.activityLevel,
      githubCommits: snapshot.github.stats.totalCommits,
      githubPRs: snapshot.github.stats.totalPRs,
      githubIssues: snapshot.github.stats.totalIssues,
      githubReviews: snapshot.github.stats.totalReviews,
      githubLanguages: snapshot.github.languages.map(
        (l) => `${l.name} (${l.percentage}%)`,
      ),
      topRepos: snapshot.github.topRepos.map(
        (r) => `${r.name} (${r.stars} stars, ${r.language})`,
      ),
      leetcodeSolved: snapshot.leetcode.stats.totalSolved,
      leetcodeEasy: snapshot.leetcode.stats.easySolved,
      leetcodeMedium: snapshot.leetcode.stats.mediumSolved,
      leetcodeHard: snapshot.leetcode.stats.hardSolved,
      leetcodeAcceptance: snapshot.leetcode.stats.acceptanceRate,
      leetcodeSkills:
        snapshot.leetcode.skillStats?.map(
          (s) => `${s.category} (${s.problemsSolved} problems)`,
        ) || [],
      projects: snapshot.projects,
      detectedTechnologies: [
        ...techAnalysis.languages.map(
          (l) => `${l.name} (${l.proficiencyLevel})`,
        ),
        ...techAnalysis.frameworks.map(
          (f) => `${f.name} (${f.proficiencyLevel})`,
        ),
        ...techAnalysis.tools.map((t) => `${t.name} (${t.proficiencyLevel})`),
      ],
      modernPractices: techAnalysis.modernPractices.map((p) => p.practice),
      architecturePatterns: techAnalysis.architecturePatterns.map(
        (p) => p.pattern,
      ),
    };
  }

  private buildCodeQualityVariables(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Record<string, any> {
    return {
      projects: snapshot.projects,
      languages: techAnalysis.languages.map((l) => l.name),
      frameworks: techAnalysis.frameworks.map((f) => f.name),
      tools: techAnalysis.tools.map((t) => t.name),
      databases: techAnalysis.databases.map((d) => d.name),
      modernPractices: techAnalysis.modernPractices,
      architecturePatterns: techAnalysis.architecturePatterns,
      codeReviews: snapshot.github.stats.totalReviews,
      issues: snapshot.github.stats.totalIssues,
      pullRequests: snapshot.github.stats.totalPRs,
      activityLevel: snapshot.computedMetrics.activityLevel,
    };
  }

  private buildExperienceVariables(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): Record<string, any> {
    const accountAge =
      (Date.now() - new Date(snapshot.timestamp).getTime()) /
      (365 * 24 * 60 * 60 * 1000);

    return {
      selfReportedExperience: snapshot.profile.experience,
      accountAge: Math.round(accountAge * 10) / 10,
      activityLevel: snapshot.computedMetrics.activityLevel,
      primaryDomain: techAnalysis.primaryDomain,
      totalProjects: snapshot.projects.length,
      complexProjects: snapshot.projects.filter(
        (p) => p.complexity === "complex",
      ).length,
      totalCommits: snapshot.github.stats.totalCommits,
      totalPRs: snapshot.github.stats.totalPRs,
      codeReviews: snapshot.github.stats.totalReviews,
      issuesCreated: snapshot.github.stats.totalIssues,
      projects: snapshot.projects,
      technologyCount:
        techAnalysis.languages.length +
        techAnalysis.frameworks.length +
        techAnalysis.tools.length,
      modernPracticesCount: techAnalysis.modernPractices.length,
      architecturePatternsCount: techAnalysis.architecturePatterns.length,
      documentationProjects: snapshot.projects.filter((p) => p.hasReadme)
        .length,
      pullRequests: snapshot.github.stats.totalPRs,
    };
  }

  private buildRecommendationsVariables(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
    codeQuality: LLMResponse,
    experience: LLMResponse,
    targetRole?: string,
  ): Record<string, any> {
    // Parse previous responses to extract data
    const codeQualityData = this.parseCodeQualityResponse(codeQuality.content);
    const experienceData = this.parseExperienceResponse(experience.content);

    return {
      experienceLevel:
        experienceData.experienceLevel ||
        snapshot.computedMetrics.experienceLevel,
      primaryDomain: techAnalysis.primaryDomain,
      targetRoles: snapshot.profile.targetRoles,
      overallLevel: techAnalysis.overallLevel,
      strengths: this.extractStrengths(codeQuality.content),
      weaknesses: this.extractWeaknesses(codeQuality.content),
      strongTechnologies: techAnalysis.languages
        .filter(
          (l) =>
            l.proficiencyLevel === "advanced" ||
            l.proficiencyLevel === "expert",
        )
        .map((l) => l.name),
      emergingTechnologies: techAnalysis.languages
        .filter((l) => l.proficiencyLevel === "intermediate")
        .map((l) => l.name),
      missingTechnologies: [], // Would be populated by role-specific analysis
      codeQualityScore: codeQualityData.overallScore || 70,
      testingScore: codeQualityData.aspects?.testing?.score || 60,
      documentationScore: codeQualityData.aspects?.documentation?.score || 65,
      architectureScore: codeQualityData.aspects?.architecture?.score || 70,
      roleRequirements: targetRole ? this.getRoleRequirements(targetRole) : [],
      marketDemand: "high", // Would be populated by market analysis
      salaryRange: this.estimateSalaryRange(
        techAnalysis.primaryDomain,
        experienceData.experienceLevel,
      ),
    };
  }

  // Utility methods
  private interpolateTemplate(
    template: string,
    variables: Record<string, any>,
  ): string {
    let result = template;

    // Handle simple variable substitution
    Object.entries(variables).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      const stringValue = Array.isArray(value)
        ? value.join(", ")
        : String(value);
      result = result.replace(new RegExp(placeholder, "g"), stringValue);
    });

    // Handle array iterations (simplified)
    result = result.replace(
      /{{#each (\w+)}}([\s\S]*?){{\/each}}/g,
      (match, arrayName, template) => {
        const array = variables[arrayName];
        if (!Array.isArray(array)) return "";

        return array
          .map((item) => {
            let itemTemplate = template;
            if (typeof item === "object") {
              Object.entries(item).forEach(([prop, val]) => {
                itemTemplate = itemTemplate.replace(
                  new RegExp(`{{${prop}}}`, "g"),
                  String(val),
                );
              });
            }
            return itemTemplate;
          })
          .join("");
      },
    );

    return result;
  }

  private getAvailableProviders(): ("openrouter" | "groq")[] {
    const providers: ("openrouter" | "groq")[] = [];

    // Primary provider first
    if (this.primaryProvider === "openrouter" && this.openRouterProvider) {
      providers.push("openrouter");
    } else if (this.primaryProvider === "groq" && this.groqProvider) {
      providers.push("groq");
    }

    // Fallback provider
    if (this.primaryProvider === "openrouter" && this.groqProvider) {
      providers.push("groq");
    } else if (this.primaryProvider === "groq" && this.openRouterProvider) {
      providers.push("openrouter");
    }

    return providers;
  }

  private getModelForTask(
    task: "summary" | "analysis" | "recommendations",
  ): string {
    if (this.primaryProvider === "openrouter" && this.openRouterProvider) {
      return this.openRouterProvider.getModelForTask(task);
    } else if (this.groqProvider) {
      return this.groqProvider.getModelForTask(task);
    }

    throw new Error("No available provider for task");
  }

  private trackCost(response: LLMResponse): void {
    const today = new Date().toISOString().split("T")[0];
    const key = `${today}-${response.provider}`;

    const existing = this.costTracking.get(key) || {
      userId: "system",
      date: today,
      totalTokens: 0,
      totalCost: 0,
      requestCount: 0,
      byModel: {},
    };

    existing.totalTokens += response.usage.totalTokens;
    existing.totalCost += response.usage.estimatedCost;
    existing.requestCount += 1;

    if (!existing.byModel[response.model]) {
      existing.byModel[response.model] = { tokens: 0, cost: 0, requests: 0 };
    }

    existing.byModel[response.model].tokens += response.usage.totalTokens;
    existing.byModel[response.model].cost += response.usage.estimatedCost;
    existing.byModel[response.model].requests += 1;

    this.costTracking.set(key, existing);
  }

  private calculateTotalTokens(responses: LLMResponse[]): number {
    return responses.reduce(
      (total, response) => total + response.usage.totalTokens,
      0,
    );
  }

  private calculateAnalysisConfidence(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): number {
    let confidence = 0;

    // Data completeness factors
    if (snapshot.github.stats.totalCommits > 0) confidence += 25;
    if (snapshot.leetcode.stats.totalSolved > 0) confidence += 20;
    if (snapshot.projects.length > 0) confidence += 25;
    if (techAnalysis.languages.length > 0) confidence += 15;
    if (techAnalysis.modernPractices.length > 0) confidence += 15;

    return Math.min(100, confidence);
  }

  // Response parsing methods
  private parseCodeQualityResponse(content: string): any {
    try {
      return JSON.parse(content);
    } catch {
      return { overallScore: 70, aspects: {} };
    }
  }

  private parseExperienceResponse(content: string): any {
    try {
      return JSON.parse(content);
    } catch {
      return { experienceLevel: "mid", yearsEstimate: 3 };
    }
  }

  private parseRecommendationsResponse(content: string): any[] {
    try {
      const parsed = JSON.parse(content);
      return parsed.priorityRecommendations || [];
    } catch {
      return [];
    }
  }

  private extractStrengths(content: string): string[] {
    // Simple extraction - would be enhanced with better parsing
    const strengthsMatch = content.match(
      /(?:strengths?|strong in)[\s\S]*?(?=\n\n|\n#|$)/i,
    );
    if (strengthsMatch) {
      return strengthsMatch[0]
        .split("\n")
        .filter(
          (line) => line.trim().startsWith("-") || line.trim().startsWith("•"),
        )
        .map((line) => line.replace(/^[-•]\s*/, "").trim())
        .filter((line) => line.length > 0)
        .slice(0, 5);
    }
    return [];
  }

  private extractWeaknesses(content: string): string[] {
    // Simple extraction - would be enhanced with better parsing
    const weaknessMatch = content.match(
      /(?:weakness|areas? for improvement|growth)[\s\S]*?(?=\n\n|\n#|$)/i,
    );
    if (weaknessMatch) {
      return weaknessMatch[0]
        .split("\n")
        .filter(
          (line) => line.trim().startsWith("-") || line.trim().startsWith("•"),
        )
        .map((line) => line.replace(/^[-•]\s*/, "").trim())
        .filter((line) => line.length > 0)
        .slice(0, 5);
    }
    return [];
  }

  private getRoleRequirements(role: string): string[] {
    const requirements: Record<string, string[]> = {
      frontend: [
        "React/Vue/Angular",
        "JavaScript/TypeScript",
        "CSS/HTML",
        "Testing",
        "Build Tools",
      ],
      backend: [
        "Server Language",
        "Databases",
        "APIs",
        "Authentication",
        "System Design",
      ],
      fullstack: [
        "Frontend Framework",
        "Backend Framework",
        "Database",
        "DevOps",
        "Testing",
      ],
      devops: [
        "Docker/Kubernetes",
        "CI/CD",
        "Cloud Platforms",
        "Monitoring",
        "Infrastructure as Code",
      ],
    };

    return requirements[role.toLowerCase()] || [];
  }

  private estimateSalaryRange(domain: string, experienceLevel: string): string {
    const ranges: Record<string, Record<string, string>> = {
      frontend: {
        junior: "$60k - $85k",
        mid: "$85k - $120k",
        senior: "$120k - $160k",
        staff: "$160k - $220k",
        principal: "$220k - $300k+",
      },
      backend: {
        junior: "$65k - $90k",
        mid: "$90k - $130k",
        senior: "$130k - $170k",
        staff: "$170k - $240k",
        principal: "$240k - $320k+",
      },
      fullstack: {
        junior: "$70k - $95k",
        mid: "$95k - $135k",
        senior: "$135k - $180k",
        staff: "$180k - $250k",
        principal: "$250k - $350k+",
      },
    };

    return ranges[domain]?.[experienceLevel] || "$80k - $120k";
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Public utility methods
  getCostSummary(): Record<string, CostTracker> {
    return Object.fromEntries(this.costTracking);
  }

  async healthCheck(): Promise<{ openrouter: boolean; groq: boolean }> {
    const results = { openrouter: false, groq: false };

    if (this.openRouterProvider) {
      try {
        await this.openRouterProvider.listModels();
        results.openrouter = true;
      } catch {
        // Health check failed
      }
    }

    if (this.groqProvider) {
      try {
        await this.groqProvider.listModels();
        results.groq = true;
      } catch {
        // Health check failed
      }
    }

    return results;
  }
}
