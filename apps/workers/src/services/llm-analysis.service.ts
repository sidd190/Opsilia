import { Injectable, Logger } from "@nestjs/common";

interface LLMAnalysisRequest {
  userId: string;
  userSnapshot: any;
  analysisDepth: "basic" | "detailed";
  includeMarketData: boolean;
}

interface LLMAnalysisResponse {
  technicalSummary: string;
  whyHireInsights: string[];
  uniqueDifferentiators: string[];
  skillAssessment: {
    strengths: string[];
    growthAreas: string[];
    technicalMaturity: "junior" | "mid" | "senior" | "staff";
  };
  projectAnalysis: {
    standoutProjects: string[];
    technicalComplexity: string;
    innovationLevel: string;
  };
  recruiterInsights: {
    hiringRecommendation: "strong_hire" | "hire" | "maybe" | "no_hire";
    detailedBackgroundCheck?: string;
    bestFitRoles: string[];
    redFlags: string[];
    greenFlags: string[];
    verificationNotes?: string[];
  };
  recruiterPacket?: {
    oneLineVerdict: string;
    decisionRationale: string;
    evidenceTable: Array<{
      claim: string;
      evidence: string;
      source: "github" | "leetcode" | "projects" | "profile";
      url?: string;
      confidence: number; // 0-100
    }>;
    recommendedInterviewFocus: string[];
    rejectReasons: string[];
  };
  leetcodeTopicAnalysis?: {
    strongTopics: Array<{
      topic: string;
      evidence: string;
      masteryLevel: "beginner" | "intermediate" | "advanced" | "expert";
      problemsSolved: string;
    }>;
    weakTopics: Array<{
      topic: string;
      gaps: string;
      impact: string;
      priority: "high" | "medium" | "low";
    }>;
    learningRoadmap: {
      nextToLearn?: Array<{
        topic: string;
        priority: "high" | "medium" | "low";
        reason: string;
        resources: string[];
        practiceProblems?: string[];
        estimatedTime?: string;
      }>;
      toRevisit?: Array<{
        topic: string;
        reason: string;
        resources: string[];
        practiceProblems?: string[];
        focusAreas?: string[];
      }>;
      criticalTopics?: Array<{
        topic: string;
        importance: string;
        resources: string[];
        roadmap?: string;
        timeline?: string;
      }>;
    };
  };
  recommendations?: Array<{
    title: string;
    description: string;
    priority: "high" | "medium" | "low";
    impact: string;
    timeEstimate: string;
    resources?: Array<{
      name: string;
      url: string;
      type: string;
      description?: string;
    }>;
    projectIdeas?: Array<{
      name: string;
      description: string;
      technologies: string[];
      difficulty: string;
      timeline: string;
      githubTemplate?: string;
      learningOutcomes?: string[];
    }>;
    successMetrics: string[];
    actionSteps?: string[];
  }>;
  careerPaths?: Array<{
    fromRole: string;
    toRole: string;
    timeframe: string;
    description?: string;
    requiredSkills: string[];
    skillGaps?: string[];
    learningResources?: Array<{
      name: string;
      url: string;
      type: string;
      description?: string;
    }>;
    projectSuggestions?: Array<{
      name: string;
      description: string;
      technologies: string[];
      difficulty: string;
    }>;
    certifications?: Array<{
      name: string;
      provider: string;
      url: string;
      importance: string;
    }>;
    marketDemand: "high" | "medium" | "low";
    // Salary intentionally omitted from UI/UX (kept optional only for backwards compat; do not populate).
    salaryRange?: string;
    jobMarket?: string;
    milestones?: Array<{
      milestone: string;
      timeline: string;
      successCriteria: string;
    }>;
  }>;
  confidence: number;
  processingTime: number;
}

@Injectable()
export class LLMAnalysisService {
  private readonly logger = new Logger(LLMAnalysisService.name);
  private readonly OPENROUTER_API_KEY: string | undefined;
  private readonly GROQ_API_KEY: string | undefined;
  private readonly API_ENDPOINT =
    "https://openrouter.ai/api/v1/chat/completions";
  private readonly GROQ_ENDPOINT =
    "https://api.groq.com/openai/v1/chat/completions";

  constructor() {
    // Trim whitespace and remove quotes if present (dotenv handles quotes, but extra safety)
    this.OPENROUTER_API_KEY =
      process.env.OPENROUTER_API_KEY?.trim().replace(/^["']|["']$/g, "") ||
      undefined;
    this.GROQ_API_KEY =
      process.env.GROQ_API_KEY?.trim().replace(/^["']|["']$/g, "") || undefined;

    if (!this.OPENROUTER_API_KEY && !this.GROQ_API_KEY) {
      this.logger.warn(
        "No LLM API keys configured - LLM analysis will be disabled",
      );
    } else {
      this.logger.log("LLM API keys configured", {
        hasGroqKey: !!this.GROQ_API_KEY,
        hasOpenRouterKey: !!this.OPENROUTER_API_KEY,
        groqKeyLength: this.GROQ_API_KEY?.length || 0,
        openRouterKeyLength: this.OPENROUTER_API_KEY?.length || 0,
        groqKeyPrefix: this.GROQ_API_KEY?.substring(0, 8) || "none",
        openRouterKeyPrefix: this.OPENROUTER_API_KEY?.substring(0, 8) || "none",
      });
    }
  }

  /**
   * Perform comprehensive LLM-powered analysis of user data
   */
  async analyzeUserProfile(
    request: LLMAnalysisRequest,
  ): Promise<LLMAnalysisResponse> {
    const startTime = Date.now();

    this.logger.log(`Starting LLM analysis for user ${request.userId}`, {
      analysisDepth: request.analysisDepth,
      includeMarketData: request.includeMarketData,
      projectCount: request.userSnapshot.projects?.length || 0,
      hasGroqKey: !!this.GROQ_API_KEY,
      hasOpenRouterKey: !!this.OPENROUTER_API_KEY,
    });

    // Create comprehensive analysis prompt
    const analysisPrompt = this.createAnalysisPrompt(request);

    // Get LLM response (with fallback if API keys are missing)
    let llmResponse: string;
    try {
      llmResponse = await this.callLLMAPI(
        analysisPrompt,
        request.analysisDepth,
      );
    } catch (error: any) {
      const errorMessage = error?.message || String(error);
      const isRateLimit =
        errorMessage?.includes("rate limit") || error?.status === 429;

      if (isRateLimit) {
        this.logger.error(
          `⚠️ LLM API rate limited for user ${request.userId}`,
          {
            error: errorMessage,
            status: error?.status,
            willUseFallback: true,
            note: "Using quantitative-only analysis due to rate limits",
          },
        );
      } else {
        this.logger.warn(
          `⚠️ LLM API call failed for user ${request.userId}, using fallback analysis:`,
          {
            error: errorMessage,
            status: error?.status,
            stack: error?.stack,
          },
        );
      }

      // Return fallback analysis if LLM fails (including rate limits)
      // This ensures the job completes even when APIs are rate limited
      this.logger.log(
        ` Creating fallback (quantitative-only) analysis for user ${request.userId}`,
      );
      const fallbackAnalysis = this.createFallbackAnalysis(
        request,
        Date.now() - startTime,
      );
      this.logger.log(` Fallback analysis created successfully`, {
        confidence: fallbackAnalysis.confidence,
        hasRecommendations: !!fallbackAnalysis.recommendations?.length,
      });
      return fallbackAnalysis;
    }

    // Parse and structure the response
    let structuredAnalysis: Omit<LLMAnalysisResponse, "processingTime">;
    try {
      structuredAnalysis = this.parseAnalysisResponse(llmResponse);
    } catch (error) {
      this.logger.warn(
        `Failed to parse LLM response for user ${request.userId}, using fallback:`,
        error,
      );
      // Return fallback analysis if parsing fails
      return this.createFallbackAnalysis(request, Date.now() - startTime);
    }

    const processingTime = Date.now() - startTime;

    this.logger.log(`LLM analysis completed for user ${request.userId}`, {
      processingTime,
      confidence: structuredAnalysis.confidence,
      hiringRecommendation:
        structuredAnalysis.recruiterInsights.hiringRecommendation,
    });

    return {
      ...structuredAnalysis,
      processingTime,
    };
  }

  /**
   * Create comprehensive analysis prompt with real user data
   */
  private createAnalysisPrompt(request: LLMAnalysisRequest): string {
    const { userSnapshot, analysisDepth, includeMarketData } = request;

    const prompt = `You are a senior technical recruiter and engineering manager with 15+ years of experience evaluating software engineers. Analyze this developer's profile comprehensively and provide detailed insights for hiring decisions.

## DEVELOPER PROFILE DATA

### Basic Information
- Experience Level: ${userSnapshot.computedMetrics?.experienceLevel || "Unknown"}
- Primary Tech Stack: ${userSnapshot.computedMetrics?.primaryTechStack?.join(", ") || "Not specified"}
- Activity Level: ${userSnapshot.computedMetrics?.activityLevel || "Unknown"}
- Target Roles: ${userSnapshot.profile?.targetRoles?.join(", ") || "Not specified"}

### GitHub Profile
- Username: ${userSnapshot.github?.username || "Not connected"}
- Total Commits: ${userSnapshot.github?.stats?.totalCommits || 0}
- Public Repositories: ${userSnapshot.github?.stats?.publicRepos || 0}
- Pull Requests: ${userSnapshot.github?.stats?.totalPRs || 0}
- Code Reviews: ${userSnapshot.github?.stats?.totalReviews || 0}
- Issues Created: ${userSnapshot.github?.stats?.totalIssues || 0}
- Stars Received: ${userSnapshot.github?.stats?.totalStars || 0}
- Followers: ${userSnapshot.github?.stats?.followers || 0}
- Top Languages: ${userSnapshot.github?.languages?.map((l: any) => `${l.name} (${l.percentage}%)`).join(", ") || "None"}

### Recent GitHub Activity
${this.formatRecentGitHubActivity(userSnapshot.github?.recentActivity || [])}

### LeetCode Profile
- Username: ${userSnapshot.leetcode?.username || "Not connected"}
- Total Problems Solved: ${userSnapshot.leetcode?.stats?.totalSolved || 0}
- Easy: ${userSnapshot.leetcode?.stats?.easySolved || 0}
- Medium: ${userSnapshot.leetcode?.stats?.mediumSolved || 0}
- Hard: ${userSnapshot.leetcode?.stats?.hardSolved || 0}
- Acceptance Rate: ${userSnapshot.leetcode?.stats?.acceptanceRate || 0}%
- Contest Ranking: ${userSnapshot.leetcode?.stats?.ranking || "Not ranked"}

### Recent LeetCode Submissions
${this.formatRecentLeetCodeSubmissions(userSnapshot.leetcode?.recentSubmissions || [])}

### LeetCode Topic Breakdown
${this.formatLeetCodeTopics(userSnapshot.leetcode?.skillStats || [])}

### PROJECT PORTFOLIO ANALYSIS
${this.formatProjectsForAnalysis(userSnapshot.projects || [])}

### SKILLS & TECHNOLOGIES
Declared Skills: ${userSnapshot.profile?.skills?.join(", ") || "None specified"}
Technologies from Projects: ${this.extractAllTechnologies(userSnapshot.projects || []).join(", ")}

### ACTIVITY SUMMARY
- Total Activities: ${userSnapshot.activitySummary?.totalActivities || 0}
- Last Active: ${userSnapshot.activitySummary?.lastActiveDate || "Unknown"}
- GitHub Activities: ${userSnapshot.activitySummary?.platformBreakdown?.github || 0}
- LeetCode Activities: ${userSnapshot.activitySummary?.platformBreakdown?.leetcode || 0}
- Average Weekly Activity: ${userSnapshot.activitySummary?.averageActivityPerWeek || 0}

## ANALYSIS REQUIREMENTS

Provide a comprehensive analysis in the following JSON format:

{
  "recruiterPacket": {
    "oneLineVerdict": "One sentence verdict a recruiter can paste into the ATS (e.g., 'Strong hire for mid-level full-stack roles; evidence: consistent GitHub activity + production-grade project portfolio + steady LeetCode progression.')",
    "decisionRationale": "A concise but specific 8-12 bullet-equivalent paragraph (not actual bullets) explaining the hire/no-hire decision using evidence from the provided data only. Must reference concrete metrics, project names, and URLs when present.",
    "evidenceTable": [
      {
        "claim": "A concrete claim about the candidate (e.g., 'Demonstrates consistent engineering execution')",
        "evidence": "Specific evidence from provided data (commit volume, repo structure, README quality signals, PR/review counts, LeetCode topic stats, etc.)",
        "source": "github|leetcode|projects|profile",
        "url": "If available, include a relevant GitHub repo URL or LeetCode/portfolio link from the provided data",
        "confidence": 0
      }
    ],
    "recommendedInterviewFocus": [
      "Concrete interview topics tailored to this candidate (e.g., 'System design around the X project: caching, queues, DB schema choices')"
    ],
    "rejectReasons": [
      "If recommending maybe/no_hire, list specific reasons (else empty array)"
    ]
  },

  "technicalSummary": "A detailed 3-4 paragraph technical assessment of this developer's capabilities, experience level, and technical maturity. Be specific about their strengths and areas for improvement.",
  
  "whyHireInsights": [
    "Specific reason 1 why this developer would be valuable to hire",
    "Specific reason 2 based on their unique skills or projects",
    "Specific reason 3 highlighting their potential impact"
  ],
  
  "uniqueDifferentiators": [
    "What makes this developer stand out from typical candidates at their level",
    "Unique technology combinations or project approaches they've used",
    "Evidence of innovation, learning agility, or technical leadership"
  ],
  
  "skillAssessment": {
    "strengths": [
      "Primary technical strength with evidence",
      "Secondary strength with specific examples",
      "Soft skill or approach that stands out"
    ],
    "growthAreas": [
      "Area for improvement with actionable advice",
      "Skill gap that could be addressed with training",
      "Experience area that needs development"
    ],
    "technicalMaturity": "junior|mid|senior|staff"
  },
  
  "projectAnalysis": {
    "standoutProjects": [
      "Project name and why it's impressive",
      "Another notable project with technical highlights"
    ],
    "technicalComplexity": "Assessment of overall project complexity and sophistication",
    "innovationLevel": "How innovative or creative their project approaches are"
  },
  
  "recruiterInsights": {
    "hiringRecommendation": "strong_hire|hire|maybe|no_hire",
    "detailedBackgroundCheck": "A comprehensive, verbose 6-8 paragraph detailed background check analysis that a recruiter would perform. This MUST be extremely detailed and save recruiters significant time. Include: (1) Technical Verification: Verify all technical claims with specific evidence from GitHub commits, code quality, repository structure, and actual code samples. Reference specific repositories, commit patterns, and code review participation. (2) Problem-Solving Assessment: Analyze LeetCode submission patterns, difficulty progression, acceptance rates, and topic mastery. Identify strengths and weaknesses in algorithmic thinking. (3) Project Authenticity: Evaluate project complexity, architecture decisions, technology choices, documentation quality, and real-world applicability. Check if projects are production-ready or just tutorials. (4) Collaboration Evidence: Assess pull request participation, code review quality, issue management, and open source contributions. (5) Professional Maturity: Evaluate communication skills from READMEs, commit messages, documentation quality, and project organization. (6) Growth Trajectory: Analyze learning curve, skill progression over time, and adaptability to new technologies. (7) Risk Assessment: Identify any red flags, inconsistencies, or areas of concern. (8) Hiring Confidence: Provide a final assessment with specific reasons why this candidate should or shouldn't be hired, with concrete evidence. Write this as if you're a senior technical recruiter doing a thorough pre-screening that will be shared with hiring managers.",
    "bestFitRoles": [
      "Most suitable role based on their profile with specific reasoning",
      "Alternative role that would be a good fit with explanation"
    ],
    "redFlags": [
      "Any concerns or potential issues (be honest, include if none)"
    ],
    "greenFlags": [
      "Strong positive indicators for hiring with evidence",
      "Evidence of growth potential or exceptional ability",
      "Unique strengths that stand out"
    ],
    "verificationNotes": [
      "Specific verifiable claims (e.g., 'X commits in Y repos verified on GitHub at [repo URLs]')",
      "Projects that demonstrate claimed skills with GitHub links",
      "LeetCode problems that show problem-solving ability with problem IDs/names",
      "Code quality evidence from specific files or commits",
      "Collaboration evidence from PR reviews or contributions"
    ]
  },
  
  "leetcodeTopicAnalysis": {
    "strongTopics": [
      {
        "topic": "Topic name (e.g., 'Dynamic Programming', 'Graph Algorithms')",
        "evidence": "Specific evidence (e.g., 'Solved 15 medium/hard DP problems with 85% acceptance rate')",
        "masteryLevel": "beginner|intermediate|advanced|expert",
        "problemsSolved": "Number of problems solved in this topic"
      }
    ],
    "weakTopics": [
      {
        "topic": "Topic name",
        "gaps": "Specific gaps identified (e.g., 'Struggles with graph traversal, only 2/10 problems solved')",
        "impact": "Why this matters for their career",
        "priority": "high|medium|low"
      }
    ],
    "learningRoadmap": {
      "nextToLearn": [
        {
          "topic": "Topic name (e.g., 'Advanced Graph Algorithms')",
          "priority": "high|medium|low",
          "reason": "Detailed explanation of why this is important for their skill level and career goals",
          "resources": [
            "https://leetcode.com/explore/learn/card/graph/",
            "https://www.geeksforgeeks.org/graph-data-structure-and-algorithms/",
            "https://neetcode.io/practice (specific section URL)"
          ],
          "practiceProblems": [
            "LeetCode problem #123 (Medium)",
            "LeetCode problem #456 (Hard)"
          ],
          "estimatedTime": "Time to master (e.g., '2-3 weeks with daily practice')"
        }
      ],
      "toRevisit": [
        {
          "topic": "Topic name",
          "reason": "Why they need to revisit (e.g., 'Low acceptance rate suggests incomplete understanding')",
          "resources": [
            "https://leetcode.com/tag/[topic-name]/",
            "https://neetcode.io/practice (specific section)"
          ],
          "practiceProblems": [
            "Specific problem numbers to practice"
          ],
          "focusAreas": [
            "Specific subtopics to focus on"
          ]
        }
      ],
      "criticalTopics": [
        {
          "topic": "Topic name",
          "importance": "Why this is critical for their career path and target roles",
          "resources": [
            "https://comprehensive-learning-resource.com",
            "https://practice-platform.com/topic"
          ],
          "roadmap": "Step-by-step learning path",
          "timeline": "When to complete this (e.g., 'Within next 2 months')"
        }
      ]
    }
  },
  
  "recommendations": [
    {
      "title": "Specific, actionable recommendation with clear outcome",
      "description": "Detailed 2-3 sentence explanation of what to do and why it matters",
      "priority": "high|medium|low",
      "impact": "Expected impact on hireability (e.g., 'Will increase hireability score by 10-15 points and make candidate competitive for senior roles')",
      "timeEstimate": "Realistic time estimate (e.g., '2-3 weeks', '1 month', '3-6 months')",
      "resources": [
        {
          "name": "Resource name (e.g., 'Full Stack Open - Modern Web Development')",
          "url": "https://fullstackopen.com/en/",
          "type": "course|article|tutorial|documentation|book|video|roadmap",
          "description": "Why this resource is recommended"
        },
        {
          "name": "Another specific resource",
          "url": "https://actual-resource-url.com",
          "type": "course|article|tutorial|documentation|book|video|roadmap",
          "description": "What you'll learn from this"
        }
      ],
      "projectIdeas": [
        {
          "name": "Specific project name (e.g., 'Real-time Collaborative Code Editor')",
          "description": "Detailed description of what to build, why it's valuable, and what skills it demonstrates",
          "technologies": ["React", "Node.js", "WebSockets", "TypeScript", "PostgreSQL"],
          "difficulty": "beginner|intermediate|advanced",
          "timeline": "Realistic timeline (e.g., '4-6 weeks part-time')",
          "githubTemplate": "Optional: GitHub template or starter repo URL",
          "learningOutcomes": [
            "What skills/technologies you'll learn",
            "What problems you'll solve"
          ]
        }
      ],
      "successMetrics": [
        "Specific, measurable success criteria (e.g., 'Complete 5 LeetCode problems in this topic with 80%+ acceptance rate')",
        "Another measurable metric"
      ],
      "actionSteps": [
        "Step 1: Specific action to take",
        "Step 2: Next action",
        "Step 3: Final action"
      ]
    }
  ],
  
  "careerPaths": [
    {
      "fromRole": "Current assessed role (e.g., 'Mid-level Full Stack Developer')",
      "toRole": "Target role (e.g., 'Senior Software Engineer', 'Tech Lead', 'DevOps Engineer', 'ML Engineer')",
      "timeframe": "Realistic timeframe (e.g., '12-18 months', '6-9 months')",
      "description": "Detailed 2-3 paragraph explanation of why this path makes sense based on their current skills, interests, and market trends. Include why this progression is natural and achievable.",
      "requiredSkills": [
        "Specific skill 1 (e.g., 'System Design')",
        "Specific skill 2 (e.g., 'Kubernetes')",
        "Specific skill 3 (e.g., 'Microservices Architecture')"
      ],
      "skillGaps": [
        "Skills they need to acquire",
        "Skills they need to strengthen"
      ],
      "learningResources": [
        {
          "name": "Resource name (e.g., 'Roadmap.sh - Backend Developer Roadmap')",
          "url": "https://roadmap.sh/backend",
          "type": "course|roadmap|book|article|video|certification",
          "description": "What this resource covers and why it's valuable"
        },
        {
          "name": "Another specific resource",
          "url": "https://actual-url.com",
          "type": "course|roadmap|book|article|video|certification",
          "description": "Learning outcomes"
        }
      ],
      "projectSuggestions": [
        {
          "name": "Project name",
          "description": "What to build and why it's relevant",
          "technologies": ["Tech stack"],
          "difficulty": "beginner|intermediate|advanced"
        }
      ],
      "certifications": [
        {
          "name": "Certification name (e.g., 'AWS Certified Solutions Architect')",
          "provider": "Provider (e.g., 'AWS')",
          "url": "https://certification-url.com",
          "importance": "Why this certification matters for this path"
        }
      ],
      "marketDemand": "high|medium|low",
      "salaryRange": "Expected salary range (e.g., '$120k-$160k')",
      "jobMarket": "Brief assessment of job market for this role",
      "milestones": [
        {
          "milestone": "Milestone 1 (e.g., 'Complete system design course')",
          "timeline": "When to achieve (e.g., 'Month 3')",
          "successCriteria": "How to measure completion"
        }
      ]
    }
  ],
  
  "confidence": 85
}

## CRITICAL ANALYSIS GUIDELINES

1. **Be Extremely Specific**: Reference actual projects by name, specific technologies, exact metrics, repository URLs, and concrete examples. Never use vague statements like "good at coding" - instead say "demonstrates strong React skills through 15+ production components in [repo name] with TypeScript, hooks, and context API."

2. **Be Honest and Realistic**: Provide truthful assessment - don't oversell or undersell. If someone is junior, say so. If they have gaps, identify them clearly. Recruiters need accurate information.

3. **Evidence-Based Analysis**: Every claim must be backed by evidence from their GitHub commits, LeetCode submissions, project code, or README content. Cite specific examples.

4. **Recruiter-Focused Background Check**: The detailedBackgroundCheck section should be written as if you're a senior technical recruiter doing a thorough pre-screening. Include:
   - Specific code quality observations from actual repositories
   - Verification of technical claims with evidence
   - Assessment of collaboration through PRs and reviews
   - Evaluation of professional maturity from documentation and project organization
   - Risk assessment with specific concerns (if any)
   - Final hiring recommendation with detailed justification

5. **Actionable Recommendations**: Every recommendation must include:
   - Real, working URLs to learning resources (courses, tutorials, documentation, roadmaps)
   - Specific project ideas with tech stacks and timelines
   - Measurable success criteria
   - Clear action steps

6. **LeetCode Topic Analysis**: Analyze their actual LeetCode data to identify:
   - Topics they've mastered (with problem counts and acceptance rates)
   - Topics they struggle with (with specific gaps)
   - Learning roadmap with real LeetCode problem numbers and learning resource URLs
   - Critical topics for their career path

7. **Multiple Career Paths**: Provide at least 3-4 different career progression paths, each with:
   - Real learning resource URLs (roadmaps, courses, books)
   - Specific project suggestions
   - Relevant certifications with provider links
   - Market demand assessment
   - Realistic timelines and milestones

8. **Resource Quality**: Only include real, accessible resources. Prefer:
   - Official documentation (MDN, React docs, etc.)
   - Well-known learning platforms (freeCodeCamp, The Odin Project, Roadmap.sh)
   - Popular courses (Coursera, Udemy, edX)
   - LeetCode problem links
   - GitHub repositories and templates
   - Industry-standard roadmaps

9. **Uniqueness**: Identify what makes this developer different from typical candidates at their level. What unique combinations of skills, projects, or approaches do they have?

10. **Value for Both Developer and Recruiter**: 
    - For developers: Provide actionable steps to improve hireability
    - For recruiters: Save time by providing thorough pre-screening analysis

${
  analysisDepth === "detailed"
    ? `
## DETAILED ANALYSIS REQUIREMENTS
- Analyze README content for technical writing ability
- Assess architectural thinking from project structure
- Evaluate problem-solving approach from LeetCode patterns
- Consider technology choices and their appropriateness
- Look for evidence of best practices (testing, documentation, CI/CD)
`
    : ""
}

## LEETCODE TOPIC ANALYSIS - DETAILED REQUIREMENTS
You MUST analyze their actual LeetCode data (skillStats, recentSubmissions, problem counts by difficulty) to provide:

1. **Strong Topics**: Identify topics where they have:
   - High problem count (e.g., "Solved 25+ problems")
   - Good acceptance rate (e.g., "85% acceptance rate")
   - Progression to harder problems
   - Include mastery level assessment

2. **Weak Topics**: Identify topics where they:
   - Have low problem count
   - Low acceptance rate
   - Avoid or struggle with
   - Need improvement for their career goals

3. **Learning Roadmap**: For each topic in the roadmap, provide:
   - **nextToLearn**: Topics they haven't tackled yet but should, with:
     - Priority level (high/medium/low) based on career relevance
     - Detailed reason why it's important
     - Real learning resource URLs (LeetCode explore sections, NeetCode, GeeksforGeeks, etc.)
     - Specific practice problem numbers/names
     - Estimated time to master
   
   - **toRevisit**: Topics they've attempted but need reinforcement, with:
     - Specific reason why (e.g., "Only 40% acceptance rate suggests incomplete understanding")
     - Focus areas within the topic
     - Practice problems to work on
     - Learning resources for review
   
   - **criticalTopics**: Topics essential for their career path, with:
     - Why it's critical
     - Step-by-step learning roadmap
     - Comprehensive resource URLs
     - Timeline for completion

4. **Topic-Specific Analysis**: For each topic, reference their actual problem-solving patterns, difficulty progression, and acceptance rates from the data provided.

## RECOMMENDATIONS REQUIREMENTS - MUST BE HIGHLY ACTIONABLE
Each recommendation MUST include:

1. **Clear Title**: Specific, outcome-focused (e.g., "Master System Design for Senior Roles")

2. **Detailed Description**: 2-3 sentences explaining what to do and why it matters for their hireability

3. **Priority**: Based on impact on hireability and career goals

4. **Impact Statement**: Quantifiable expected impact (e.g., "Will increase hireability score by 10-15 points")

5. **Real Resources**: Provide 3-5 actual, working URLs to:
   - Courses (Coursera, Udemy, freeCodeCamp, The Odin Project)
   - Documentation (MDN, official docs, React docs, etc.)
   - Tutorials (specific tutorial URLs)
   - Roadmaps (roadmap.sh, GitHub roadmaps)
   - Books (with purchase/reading links)
   - Videos (YouTube playlists, course videos)
   - Tools (practice platforms, IDEs, etc.)
   
   Each resource must have:
   - Name
   - Working URL
   - Type (course/article/tutorial/documentation/book/video/roadmap)
   - Description of what they'll learn

6. **Project Ideas**: 2-3 specific project suggestions with:
   - Project name
   - Detailed description of what to build and why
   - Complete tech stack list
   - Difficulty level
   - Realistic timeline
   - Optional: GitHub template/starter repo URL
   - Learning outcomes

7. **Success Metrics**: 3-5 specific, measurable criteria (e.g., "Complete 10 LeetCode problems in this topic with 80%+ acceptance rate")

8. **Action Steps**: Step-by-step guide (3-5 steps) to get started

9. **Time Estimate**: Realistic time commitment (e.g., "2-3 weeks part-time", "1 month full-time")

## CAREER PATH REQUIREMENTS - MULTIPLE DIVERSE PATHS
You MUST provide at least 3-4 different career progression paths. Each path must be:

1. **Diverse Options**: Include different directions such as:
   - Technical progression (Junior → Mid → Senior → Staff/Principal)
   - Specialization paths (Full Stack → Frontend Specialist / Backend Specialist / DevOps)
   - Domain shifts (Web Dev → Mobile Dev → ML Engineer → Data Engineer)
   - Leadership paths (Developer → Tech Lead → Engineering Manager)
   - Different industries or company types

2. **Current to Target Role**: Clear assessment of:
   - Their current role level
   - Target role
   - Why this progression makes sense

3. **Required Skills**: List specific skills needed, including:
   - Technical skills
   - Soft skills
   - Domain knowledge
   - Tools and technologies

4. **Skill Gaps**: Identify what they need to learn or strengthen

5. **Learning Resources**: Provide 5-8 real, working URLs to:
   - Roadmaps (roadmap.sh is excellent)
   - Courses (platform-specific URLs)
   - Documentation (official docs)
   - Books (with purchase links)
   - Articles and tutorials
   - Certifications (with provider links)
   
   Each resource must include name, URL, type, and description.

6. **Project Suggestions**: 2-3 specific projects with:
   - Project name
   - Description
   - Technologies
   - Difficulty level

7. **Certifications**: List relevant certifications with:
   - Certification name
   - Provider (AWS, Google, Microsoft, etc.)
   - URL to certification page
   - Why it matters for this path

8. **Market Information**:
   - Market demand (high/medium/low)
   - Job market assessment
   - Salary range (realistic based on location/experience)
   - Growth potential

9. **Milestones**: Provide 4-6 milestones with:
   - What to achieve
   - Timeline
   - Success criteria

10. **Realistic Timeframe**: Based on their current level and the gap to target role

11. **Description**: 2-3 paragraph explanation of why this path fits them, considering their current skills, interests (if evident), and market trends.

**CRITICAL**: All URLs must be real and accessible. Test that resources exist. Prefer well-known, reputable sources.

## FINAL INSTRUCTIONS

1. **Quality Over Quantity**: Every recommendation, resource, and insight must be high-quality and actionable. Don't fill with generic advice.

2. **Real URLs Only**: All resource URLs must be real, accessible links. Test mentally that they would work. Prefer:
   - Official documentation (react.dev, nodejs.org, python.org/docs)
   - Well-known platforms (freeCodeCamp.org, roadmap.sh, leetcode.com)
   - Reputable courses (Coursera, Udemy, edX)
   - Industry-standard resources

3. **Specificity**: Be extremely specific. Instead of "learn React", say "Complete the React documentation tutorial on hooks and context API, then build a project using React Router and state management."

4. **Evidence-Based**: Every claim must reference actual data from their profile (specific repos, commit counts, problem IDs, etc.).

5. **No Fluff Rule**: Avoid vague phrasing like "solid developer", "good skills", "nice projects". Replace with concrete observations tied to evidence and impact.

6. **Recruiter Packet Must Be Usable**: The "recruiterPacket" section must be immediately usable by a recruiter:
   - "oneLineVerdict" must be ATS-ready
   - "evidenceTable" must contain at least 8 entries when sufficient data exists
   - Every entry must include a measurable evidence snippet and a realistic confidence value (0-100)
   - Use URLs from the provided project list when possible (do not invent links)

5. **Recruiter Value**: The detailedBackgroundCheck should be so thorough that a recruiter could use it directly in a hiring decision without additional research.

6. **Developer Value**: Recommendations and career paths should be so detailed that a developer could follow them step-by-step to improve their hireability.

7. **Completeness**: Ensure all sections are fully populated. Don't leave arrays empty or fields vague.

8. **JSON Format**: Respond ONLY with valid JSON. No markdown, no explanations outside the JSON structure. The JSON must be parseable.

Now analyze this developer's profile and provide the comprehensive analysis in the exact JSON format specified above.`;

    return prompt;
  }

  /**
   * Format projects for LLM analysis with README content
   */
  private formatProjectsForAnalysis(projects: any[]): string {
    if (!projects || projects.length === 0) {
      return "No projects found in portfolio.";
    }

    return projects
      .map((project, index) => {
        const readmeAnalysis = project.readmeAnalysis;

        return `
### Project ${index + 1}: ${project.name}
- **Description**: ${project.description || "No description provided"}
- **Technologies**: ${project.technologies?.join(", ") || "Not specified"}
- **Languages**: ${project.languages?.join(", ") || "Not specified"}
- **Complexity**: ${project.complexity}
- **Stars**: ${project.stars || 0}
- **Has Demo**: ${project.hasDemo ? "Yes" : "No"}
- **GitHub URL**: ${project.githubUrl || "Not provided"}

${
  project.readmeContent
    ? `
**README Analysis**:
- Word Count: ${readmeAnalysis?.wordCount || "Unknown"}
- Documentation Quality: ${readmeAnalysis?.documentationQuality || 0}/100
- Technical Depth: ${readmeAnalysis?.technicalDepth || 0} technical concepts
- Code Examples: ${readmeAnalysis?.codeExamples || 0}
- Setup Complexity: ${readmeAnalysis?.setupComplexity || "Unknown"}
- Has Installation Instructions: ${readmeAnalysis?.hasInstallationInstructions ? "Yes" : "No"}
- Has API Documentation: ${readmeAnalysis?.hasApiDocumentation ? "Yes" : "No"}
- Has Testing Instructions: ${readmeAnalysis?.hasTestingInstructions ? "Yes" : "No"}
- Unique Technologies: ${readmeAnalysis?.uniqueTechnologies?.join(", ") || "None detected"}

**README Content Sample** (first 500 chars):
${project.readmeContent.substring(0, 500)}${project.readmeContent.length > 500 ? "..." : ""}
`
    : "**README**: Not available"
}
`;
      })
      .join("\n");
  }

  /**
   * Extract all technologies from projects
   */
  private extractAllTechnologies(projects: any[]): string[] {
    const allTech = new Set<string>();

    projects.forEach((project) => {
      (project.technologies || []).forEach((tech: string) => allTech.add(tech));
      (project.languages || []).forEach((lang: string) => allTech.add(lang));
      (project.readmeAnalysis?.uniqueTechnologies || []).forEach(
        (tech: string) => allTech.add(tech),
      );
    });

    return Array.from(allTech);
  }

  /**
   * Format recent GitHub activity for LLM analysis
   */
  private formatRecentGitHubActivity(activities: any[]): string {
    if (!activities || activities.length === 0) {
      return "No recent GitHub activity available.";
    }

    const recentActivities = activities.slice(0, 10); // Last 10 activities

    return recentActivities
      .map((activity, index) => {
        const date = activity.timestamp
          ? new Date(activity.timestamp).toLocaleDateString()
          : "Unknown date";
        return `${index + 1}. [${activity.type || "activity"}] ${activity.title || activity.message || "Activity"} - ${date}${activity.repository ? ` (${activity.repository})` : ""}`;
      })
      .join("\n");
  }

  /**
   * Format recent LeetCode submissions for LLM analysis
   */
  private formatRecentLeetCodeSubmissions(submissions: any[]): string {
    if (!submissions || submissions.length === 0) {
      return "No recent LeetCode submissions available.";
    }

    const recentSubmissions = submissions.slice(0, 10); // Last 10 submissions

    return recentSubmissions
      .map((submission, index) => {
        const date = submission.timestamp
          ? new Date(submission.timestamp).toLocaleDateString()
          : "Unknown date";
        return `${index + 1}. ${submission.title || "Problem"} (${submission.difficulty || "Unknown"}) - ${submission.status || "Unknown status"} - ${date}${submission.language ? ` [${submission.language}]` : ""}`;
      })
      .join("\n");
  }

  /**
   * Format LeetCode topics/skill stats for analysis
   */
  private formatLeetCodeTopics(skillStats: any[]): string {
    if (!skillStats || skillStats.length === 0) {
      return "No LeetCode topic data available.";
    }

    return skillStats
      .map((skill, index) => {
        return `${index + 1}. **${skill.category || skill.name || "Unknown Topic"}**: ${skill.problemsSolved || 0} problems solved`;
      })
      .join("\n");
  }

  /**
   * Call LLM API with retry logic and proper fallback
   */
  private async callLLMAPI(
    prompt: string,
    analysisDepth: string,
  ): Promise<string> {
    const maxRetries = 2;
    let lastError: Error | null = null;

    // Try Groq first (primary) if available
    if (this.GROQ_API_KEY) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await this.callGroq(prompt, analysisDepth);
        } catch (error) {
          lastError = error as Error;
          this.logger.warn(`Groq API attempt ${attempt} failed:`, error);

          if (attempt < maxRetries) {
            await this.sleep(1000 * attempt); // Exponential backoff
          }
        }
      }

      // If Groq failed, try OpenRouter as fallback
      if (this.OPENROUTER_API_KEY) {
        this.logger.log("Groq failed, falling back to OpenRouter API");
        try {
          return await this.callOpenRouter(prompt, analysisDepth);
        } catch (openRouterError) {
          this.logger.error(
            "OpenRouter fallback also failed:",
            openRouterError,
          );
          throw openRouterError;
        }
      }
    }

    // If no Groq key, try OpenRouter directly
    if (this.OPENROUTER_API_KEY) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await this.callOpenRouter(prompt, analysisDepth);
        } catch (error) {
          lastError = error as Error;
          this.logger.warn(`OpenRouter API attempt ${attempt} failed:`, error);

          if (attempt < maxRetries) {
            await this.sleep(1000 * attempt); // Exponential backoff
          }
        }
      }
    }

    throw (
      lastError || new Error("No LLM API keys configured or all APIs failed")
    );
  }

  /**
   * Call OpenRouter API
   */
  private async callOpenRouter(
    prompt: string,
    analysisDepth: string,
  ): Promise<string> {
    if (!this.OPENROUTER_API_KEY) {
      throw new Error("OPENROUTER_API_KEY is not configured");
    }

    // Always use the best model for detailed analysis to ensure high-quality, comprehensive responses
    const model = "anthropic/claude-3.5-sonnet";

    // Lower temperature for more consistent, detailed responses
    const temperature = 0.7;

    this.logger.log(`Calling OpenRouter API with model ${model}`, {
      hasKey: !!this.OPENROUTER_API_KEY,
      keyLength: this.OPENROUTER_API_KEY.length,
      keyPrefix: this.OPENROUTER_API_KEY.substring(0, 8),
    });

    const response = await fetch(this.API_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://opsilia.com",
        "X-Title": "Opsilia Hireability Analysis",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        // Use conservative max_tokens to stay within credit limits
        // OpenRouter free tier may have limited credits, so we use 2000 tokens
        // If you need more, add credits at https://openrouter.ai/settings/credits
        max_tokens: 2000,
        temperature,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      const errorDetails = {
        status: response.status,
        statusText: response.statusText,
        errorText,
        hasKey: !!this.OPENROUTER_API_KEY,
        keyLength: this.OPENROUTER_API_KEY?.length,
        keyPrefix: this.OPENROUTER_API_KEY?.substring(0, 8),
      };

      // Log with explicit error message that includes all details
      console.error(" OpenRouter API request failed:", {
        status: response.status,
        statusText: response.statusText,
        errorText,
        errorDetails,
      });
      this.logger.error(
        ` OpenRouter API request failed: ${response.status} ${response.statusText}`,
      );
      this.logger.error(
        "OpenRouter API error details:",
        JSON.stringify(errorDetails, null, 2),
      );
      this.logger.error("OpenRouter API error text:", errorText);

      if (response.status === 429) {
        const error = new Error(
          "LLM API rate limit exceeded. Please try again in a few minutes.",
        );
        this.logger.error("Rate limit hit on OpenRouter API");
        throw error;
      }
      if (response.status === 401) {
        const error = new Error(
          `OpenRouter API authentication failed. Check your OPENROUTER_API_KEY. Status: ${response.status}. Error: ${errorText}`,
        );
        this.logger.error(
          "OpenRouter API authentication failed - check API key",
        );
        throw error;
      }
      if (response.status === 402) {
        // Payment required - insufficient credits
        const errorJson = JSON.parse(errorText).error;
        const error = new Error(
          `OpenRouter API insufficient credits: ${errorJson?.message || errorText}. Please add credits at https://openrouter.ai/settings/credits`,
        );
        this.logger.error(
          "OpenRouter API insufficient credits - need to add credits",
        );
        throw error;
      }
      const error = new Error(
        `OpenRouter API error: ${response.status} ${response.statusText} - ${errorText}`,
      );
      throw error;
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || "";
  }

  /**
   * Call Groq API as fallback
   */
  private async callGroq(
    prompt: string,
    analysisDepth: string,
  ): Promise<string> {
    if (!this.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not configured");
    }

    // Use the latest available model (llama-3.1-70b-versatile was decommissioned)
    const model = "llama-3.3-70b-versatile";

    // Lower temperature for more consistent, detailed responses
    const temperature = 0.7;

    this.logger.log(`Calling Groq API with model ${model}`, {
      hasKey: !!this.GROQ_API_KEY,
      keyLength: this.GROQ_API_KEY.length,
      keyPrefix: this.GROQ_API_KEY.substring(0, 8),
    });

    const response = await fetch(this.GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        // Increased max_tokens for comprehensive responses (Groq supports up to 8192)
        max_tokens: 8000,
        temperature,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      const errorDetails = {
        status: response.status,
        statusText: response.statusText,
        errorText,
        hasKey: !!this.GROQ_API_KEY,
        keyLength: this.GROQ_API_KEY?.length,
        keyPrefix: this.GROQ_API_KEY?.substring(0, 8),
      };

      // Log with explicit error message that includes all details
      console.error(" Groq API request failed:", {
        status: response.status,
        statusText: response.statusText,
        errorText,
        errorDetails,
      });
      this.logger.error(
        ` Groq API request failed: ${response.status} ${response.statusText}`,
      );
      this.logger.error(
        "Groq API error details:",
        JSON.stringify(errorDetails, null, 2),
      );
      this.logger.error("Groq API error text:", errorText);

      if (response.status === 429) {
        const error = new Error(
          "LLM API rate limit exceeded. Please try again in a few minutes.",
        );
        this.logger.error("Rate limit hit on Groq API");
        throw error;
      }
      if (response.status === 401) {
        const error = new Error(
          `Groq API authentication failed. Check your GROQ_API_KEY. Status: ${response.status}. Error: ${errorText}`,
        );
        this.logger.error("Groq API authentication failed - check API key");
        throw error;
      }
      if (response.status === 400) {
        // Check if it's a model decommissioned error
        const errorJson = JSON.parse(errorText).error;
        if (errorJson?.code === "model_decommissioned") {
          const error = new Error(
            `Groq model decommissioned: ${errorJson.message}. Please update the model name in the code.`,
          );
          this.logger.error(
            "Groq model decommissioned - need to update model name",
          );
          throw error;
        }
      }
      const error = new Error(
        `Groq API error: ${response.status} ${response.statusText} - ${errorText}`,
      );
      throw error;
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || "";
  }

  /**
   * Parse LLM response into structured format
   */
  private parseAnalysisResponse(
    llmResponse: string,
  ): Omit<LLMAnalysisResponse, "processingTime"> {
    try {
      // Try to extract JSON from the response
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in LLM response");
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate required fields
      if (
        !parsed.technicalSummary ||
        !parsed.skillAssessment ||
        !parsed.recruiterInsights
      ) {
        throw new Error("Missing required fields in LLM response");
      }

      return {
        recruiterPacket: parsed.recruiterPacket
          ? {
              oneLineVerdict: parsed.recruiterPacket.oneLineVerdict || "",
              decisionRationale: parsed.recruiterPacket.decisionRationale || "",
              evidenceTable: Array.isArray(parsed.recruiterPacket.evidenceTable)
                ? parsed.recruiterPacket.evidenceTable
                : [],
              recommendedInterviewFocus: Array.isArray(
                parsed.recruiterPacket.recommendedInterviewFocus,
              )
                ? parsed.recruiterPacket.recommendedInterviewFocus
                : [],
              rejectReasons: Array.isArray(parsed.recruiterPacket.rejectReasons)
                ? parsed.recruiterPacket.rejectReasons
                : [],
            }
          : undefined,
        technicalSummary: parsed.technicalSummary,
        whyHireInsights: parsed.whyHireInsights || [],
        uniqueDifferentiators: parsed.uniqueDifferentiators || [],
        skillAssessment: {
          strengths: parsed.skillAssessment.strengths || [],
          growthAreas: parsed.skillAssessment.growthAreas || [],
          technicalMaturity: parsed.skillAssessment.technicalMaturity || "mid",
        },
        projectAnalysis: {
          standoutProjects: parsed.projectAnalysis?.standoutProjects || [],
          technicalComplexity:
            parsed.projectAnalysis?.technicalComplexity ||
            "Moderate complexity",
          innovationLevel:
            parsed.projectAnalysis?.innovationLevel || "Standard approaches",
        },
        recruiterInsights: {
          hiringRecommendation:
            parsed.recruiterInsights.hiringRecommendation || "maybe",
          detailedBackgroundCheck:
            parsed.recruiterInsights.detailedBackgroundCheck,
          bestFitRoles: parsed.recruiterInsights.bestFitRoles || [
            "Software Engineer",
          ],
          redFlags: parsed.recruiterInsights.redFlags || [],
          greenFlags: parsed.recruiterInsights.greenFlags || [],
          verificationNotes: parsed.recruiterInsights.verificationNotes || [],
        },
        leetcodeTopicAnalysis: parsed.leetcodeTopicAnalysis
          ? {
              strongTopics: Array.isArray(
                parsed.leetcodeTopicAnalysis.strongTopics,
              )
                ? parsed.leetcodeTopicAnalysis.strongTopics.map((t: any) =>
                    typeof t === "string"
                      ? {
                          topic: t,
                          evidence: "",
                          masteryLevel: "intermediate",
                          problemsSolved: "",
                        }
                      : t,
                  )
                : [],
              weakTopics: Array.isArray(parsed.leetcodeTopicAnalysis.weakTopics)
                ? parsed.leetcodeTopicAnalysis.weakTopics.map((t: any) =>
                    typeof t === "string"
                      ? { topic: t, gaps: "", impact: "", priority: "medium" }
                      : t,
                  )
                : [],
              learningRoadmap: parsed.leetcodeTopicAnalysis.learningRoadmap || {
                nextToLearn: [],
                toRevisit: [],
                criticalTopics: [],
              },
            }
          : undefined,
        recommendations: parsed.recommendations || [],
        careerPaths: parsed.careerPaths || [],
        confidence: Math.min(100, Math.max(0, parsed.confidence || 70)),
      };
    } catch (error) {
      this.logger.error("Failed to parse LLM response:", error);
      throw new Error("Invalid LLM response format");
    }
  }

  /**
   * Create fallback analysis when LLM fails
   */
  private createFallbackAnalysis(
    request: LLMAnalysisRequest,
    processingTime: number,
  ): LLMAnalysisResponse {
    const { userSnapshot } = request;

    return {
      technicalSummary: `This developer shows ${userSnapshot.computedMetrics?.experienceLevel || "developing"} level capabilities with experience in ${userSnapshot.computedMetrics?.primaryTechStack?.join(", ") || "various technologies"}. Based on their GitHub activity (${userSnapshot.github?.stats?.totalCommits || 0} commits) and project portfolio (${userSnapshot.projects?.length || 0} projects), they demonstrate practical software development skills. Their LeetCode performance (${userSnapshot.leetcode?.stats?.totalSolved || 0} problems solved) indicates ${userSnapshot.leetcode?.stats?.totalSolved > 100 ? "strong" : "developing"} algorithmic problem-solving abilities.`,

      whyHireInsights: [
        `Demonstrates practical experience with ${userSnapshot.computedMetrics?.primaryTechStack?.slice(0, 3).join(", ") || "modern technologies"}`,
        `Shows consistent development activity with ${userSnapshot.github?.stats?.totalCommits || 0} commits`,
        `Has built ${userSnapshot.projects?.length || 0} projects showcasing end-to-end development skills`,
      ],

      uniqueDifferentiators: [
        "Maintains an active development profile with regular contributions",
        "Balances practical project work with algorithmic problem-solving",
        "Shows commitment to continuous learning and skill development",
      ],

      skillAssessment: {
        strengths: [
          `Proficient in ${userSnapshot.computedMetrics?.primaryTechStack?.[0] || "software development"}`,
          "Demonstrates project completion and delivery capabilities",
          "Active in the developer community",
        ],
        growthAreas: [
          "Could benefit from more complex project challenges",
          "Opportunity to expand into leadership or mentoring roles",
          "Consider contributing to open source projects",
        ],
        technicalMaturity:
          userSnapshot.computedMetrics?.experienceLevel || "mid",
      },

      projectAnalysis: {
        standoutProjects: userSnapshot.projects
          ?.slice(0, 2)
          .map(
            (p: any) =>
              `${p.name}: ${p.description || "Demonstrates practical development skills"}`,
          ) || ["Portfolio shows practical development experience"],
        technicalComplexity:
          "Projects demonstrate solid understanding of software development principles",
        innovationLevel:
          "Shows standard industry practices with room for more innovative approaches",
      },

      recruiterInsights: {
        hiringRecommendation:
          userSnapshot.computedMetrics?.experienceLevel === "senior"
            ? "hire"
            : "maybe",
        detailedBackgroundCheck: `Based on quantitative analysis: This developer demonstrates ${userSnapshot.computedMetrics?.experienceLevel || "developing"} level capabilities with ${userSnapshot.github?.stats?.totalCommits || 0} GitHub commits across ${userSnapshot.github?.stats?.publicRepos || 0} repositories, indicating consistent development activity. Their portfolio includes ${userSnapshot.projects?.length || 0} projects showcasing practical software development skills. LeetCode activity shows ${userSnapshot.leetcode?.stats?.totalSolved || 0} problems solved with ${userSnapshot.leetcode?.stats?.acceptanceRate || 0}% acceptance rate. Note: Detailed qualitative analysis unavailable due to API rate limits. Quantitative metrics suggest ${userSnapshot.computedMetrics?.experienceLevel === "senior" ? "strong" : "moderate"} technical competency.`,
        bestFitRoles: this.suggestRoles(userSnapshot),
        redFlags: [],
        greenFlags: [
          "Active development profile with regular contributions",
          "Consistent learning and growth demonstrated through activity",
          "Practical project experience across multiple technologies",
        ],
        verificationNotes: [
          `GitHub activity can be verified: ${userSnapshot.github?.stats?.totalCommits || 0} commits in ${userSnapshot.github?.stats?.publicRepos || 0} repositories`,
          `LeetCode profile shows ${userSnapshot.leetcode?.stats?.totalSolved || 0} problems solved`,
          `Portfolio includes ${userSnapshot.projects?.length || 0} projects demonstrating practical skills`,
        ],
      },
      leetcodeTopicAnalysis: {
        strongTopics:
          userSnapshot.leetcode?.skillStats?.slice(0, 3).map((s: any) => ({
            topic: s.category || s.name || "Unknown",
            evidence: `${s.problemsSolved || 0} problems solved`,
            masteryLevel:
              (s.problemsSolved || 0) > 10 ? "intermediate" : "beginner",
            problemsSolved: String(s.problemsSolved || 0),
          })) || [],
        weakTopics: [],
        learningRoadmap: {
          nextToLearn: [],
          toRevisit: [],
          criticalTopics: [],
        },
      },
      recommendations: [
        {
          title: "Complete Full LLM Analysis",
          description:
            "A detailed AI-powered analysis with personalized recommendations is temporarily unavailable due to API rate limits. Please try again later for comprehensive insights.",
          priority: "low",
          impact:
            "Will provide detailed career guidance and personalized recommendations",
          timeEstimate: "Try again in a few hours",
          resources: [],
          successMetrics: [
            "Successfully complete analysis with full LLM insights",
          ],
        },
      ],
      careerPaths: [],

      confidence: 60, // Lower confidence for fallback analysis
      processingTime,
    };
  }

  private estimateSalaryRange(userSnapshot: any): string {
    const experience = userSnapshot.computedMetrics?.experienceLevel;
    const projectCount = userSnapshot.projects?.length || 0;
    const commits = userSnapshot.github?.stats?.totalCommits || 0;

    if (experience === "senior" || (projectCount >= 5 && commits >= 1000)) {
      return "$120,000 - $180,000";
    } else if (experience === "mid" || (projectCount >= 3 && commits >= 500)) {
      return "$80,000 - $120,000";
    } else {
      return "$60,000 - $90,000";
    }
  }

  private suggestRoles(userSnapshot: any): string[] {
    const techStack = userSnapshot.computedMetrics?.primaryTechStack || [];
    const roles = ["Software Engineer"];

    if (
      techStack.some((tech: string) =>
        ["react", "vue", "angular"].includes(tech.toLowerCase()),
      )
    ) {
      roles.push("Frontend Developer");
    }

    if (
      techStack.some((tech: string) =>
        ["nodejs", "python", "java", "go"].includes(tech.toLowerCase()),
      )
    ) {
      roles.push("Backend Developer");
    }

    if (techStack.length >= 5) {
      roles.push("Full-Stack Developer");
    }

    return roles.slice(0, 3);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
