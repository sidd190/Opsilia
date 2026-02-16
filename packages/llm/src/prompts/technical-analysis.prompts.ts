import { PromptTemplate } from "../types";

export const TECHNICAL_ANALYSIS_PROMPTS: Record<string, PromptTemplate> = {
  TECHNICAL_SUMMARY: {
    id: "technical_summary",
    name: "Technical Summary Generation",
    description:
      "Generate a comprehensive technical summary from developer data",
    systemPrompt: `You are a senior technical interviewer and software architect with 15+ years of experience evaluating developers across all technology stacks. Your role is to analyze developer profiles and provide accurate, evidence-based technical assessments.

Key principles:
- Base all assessments on concrete evidence from the provided data
- Be objective and avoid speculation
- Focus on technical depth, breadth, and modern practices
- Consider the context of project complexity and scope
- Identify both strengths and areas for improvement`,
    userPromptTemplate: `Analyze this developer's technical profile and provide a comprehensive summary:

## Developer Profile
**Experience Level**: {{experienceLevel}}
**Primary Tech Stack**: {{primaryTechStack}}
**Activity Level**: {{activityLevel}}

## GitHub Statistics
- **Total Commits**: {{githubCommits}}
- **Pull Requests**: {{githubPRs}}
- **Issues Created**: {{githubIssues}}
- **Code Reviews**: {{githubReviews}}
- **Top Languages**: {{githubLanguages}}
- **Notable Repositories**: {{topRepos}}

## LeetCode Performance
- **Problems Solved**: {{leetcodeSolved}} (Easy: {{leetcodeEasy}}, Medium: {{leetcodeMedium}}, Hard: {{leetcodeHard}})
- **Acceptance Rate**: {{leetcodeAcceptance}}%
- **Skill Categories**: {{leetcodeSkills}}

## Projects Portfolio
{{#each projects}}
**{{name}}** ({{complexity}} complexity)
- Technologies: {{technologies}}
- Languages: {{languages}}
- Has Documentation: {{hasReadme}}
- Has Demo: {{hasDemo}}
- Description: {{description}}

{{/each}}

## Technology Analysis
**Detected Technologies**: {{detectedTechnologies}}
**Modern Practices**: {{modernPractices}}
**Architecture Patterns**: {{architecturePatterns}}

Please provide a technical summary that includes:
1. **Overall Technical Level** (Junior/Mid/Senior/Staff/Principal)
2. **Core Strengths** (3-4 key technical strengths with evidence)
3. **Technical Breadth vs Depth** assessment
4. **Code Quality Indicators** based on available evidence
5. **Problem-Solving Ability** assessment
6. **Collaboration and Communication** evidence
7. **Areas for Growth** (2-3 specific areas with actionable suggestions)

Format your response as a structured analysis with clear sections and bullet points. Be specific and cite evidence from the data provided.`,
    expectedOutputFormat: "text",
    temperature: 0.3,
    maxTokens: 1500,
    variables: [
      {
        name: "experienceLevel",
        type: "string",
        required: true,
        description: "Computed experience level",
      },
      {
        name: "primaryTechStack",
        type: "array",
        required: true,
        description: "Primary technologies used",
      },
      {
        name: "activityLevel",
        type: "string",
        required: true,
        description: "Activity level assessment",
      },
      {
        name: "githubCommits",
        type: "number",
        required: true,
        description: "Total GitHub commits",
      },
      {
        name: "githubPRs",
        type: "number",
        required: true,
        description: "Total pull requests",
      },
      {
        name: "githubIssues",
        type: "number",
        required: true,
        description: "Total issues created",
      },
      {
        name: "githubReviews",
        type: "number",
        required: true,
        description: "Total code reviews",
      },
      {
        name: "githubLanguages",
        type: "array",
        required: true,
        description: "Top programming languages",
      },
      {
        name: "topRepos",
        type: "array",
        required: true,
        description: "Notable repositories",
      },
      {
        name: "leetcodeSolved",
        type: "number",
        required: true,
        description: "Total LeetCode problems solved",
      },
      {
        name: "leetcodeEasy",
        type: "number",
        required: true,
        description: "Easy problems solved",
      },
      {
        name: "leetcodeMedium",
        type: "number",
        required: true,
        description: "Medium problems solved",
      },
      {
        name: "leetcodeHard",
        type: "number",
        required: true,
        description: "Hard problems solved",
      },
      {
        name: "leetcodeAcceptance",
        type: "number",
        required: true,
        description: "Acceptance rate percentage",
      },
      {
        name: "leetcodeSkills",
        type: "array",
        required: true,
        description: "LeetCode skill categories",
      },
      {
        name: "projects",
        type: "array",
        required: true,
        description: "Portfolio projects",
      },
      {
        name: "detectedTechnologies",
        type: "array",
        required: true,
        description: "All detected technologies",
      },
      {
        name: "modernPractices",
        type: "array",
        required: true,
        description: "Modern development practices",
      },
      {
        name: "architecturePatterns",
        type: "array",
        required: true,
        description: "Architecture patterns used",
      },
    ],
  },

  CODE_QUALITY_ANALYSIS: {
    id: "code_quality_analysis",
    name: "Code Quality Assessment",
    description: "Analyze code quality indicators and development practices",
    systemPrompt: `You are a code quality expert and technical lead specializing in software engineering best practices. Analyze the provided developer data to assess code quality, development practices, and technical maturity.

Focus on:
- Testing practices and coverage indicators
- Documentation quality and completeness
- Code organization and architecture patterns
- Modern development practices adoption
- Security and performance considerations
- Maintainability indicators`,
    userPromptTemplate: `Assess the code quality and development practices for this developer:

## Project Portfolio
{{#each projects}}
**{{name}}** ({{sourceType}}, {{complexity}} complexity)
- Technologies: {{technologies}}
- Has README: {{hasReadme}}
- Has Demo: {{hasDemo}}
- Stars: {{stars}}
- Description: {{description}}

{{/each}}

## Technology Stack Analysis
**Languages**: {{languages}}
**Frameworks**: {{frameworks}}
**Tools**: {{tools}}
**Databases**: {{databases}}

## Modern Practices Detected
{{#each modernPractices}}
- **{{practice}}** ({{category}}): {{adoptionLevel}} adoption
  Evidence: {{evidence}}
{{/each}}

## Architecture Patterns
{{#each architecturePatterns}}
- **{{pattern}}** ({{type}}): {{complexity}} complexity
  Evidence: {{evidence}}
{{/each}}

## GitHub Activity Indicators
- **Code Reviews Performed**: {{codeReviews}}
- **Issues Created/Discussed**: {{issues}}
- **Pull Request Activity**: {{pullRequests}}
- **Contribution Consistency**: {{activityLevel}}

Provide a detailed code quality assessment with scores (0-100) for:

1. **Architecture & Design** - Code organization, design patterns, separation of concerns
2. **Testing Practices** - Unit tests, integration tests, test coverage indicators
3. **Documentation** - README quality, code comments, API documentation
4. **Maintainability** - Code readability, naming conventions, refactoring evidence
5. **Performance Awareness** - Optimization practices, efficient algorithms
6. **Security Practices** - Security considerations, vulnerability awareness
7. **Modern Practices** - CI/CD, version control, dependency management
8. **Collaboration** - Code review participation, issue discussion quality

For each aspect, provide:
- Numerical score (0-100)
- Evidence from the data
- Specific strengths
- Areas for improvement
- Recommendations for growth

Format as JSON with this structure:
{
  "overallScore": number,
  "aspects": {
    "architecture": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] },
    "testing": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] },
    "documentation": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] },
    "maintainability": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] },
    "performance": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] },
    "security": { "score": number, "level": "poor|fair|good|excellent", "evidence": [], "improvements": [] }
  },
  "modernPractices": [],
  "recommendations": []
}`,
    expectedOutputFormat: "json",
    temperature: 0.2,
    maxTokens: 2000,
    variables: [
      {
        name: "projects",
        type: "array",
        required: true,
        description: "Portfolio projects with details",
      },
      {
        name: "languages",
        type: "array",
        required: true,
        description: "Programming languages used",
      },
      {
        name: "frameworks",
        type: "array",
        required: true,
        description: "Frameworks and libraries",
      },
      {
        name: "tools",
        type: "array",
        required: true,
        description: "Development tools",
      },
      {
        name: "databases",
        type: "array",
        required: true,
        description: "Database technologies",
      },
      {
        name: "modernPractices",
        type: "array",
        required: true,
        description: "Detected modern practices",
      },
      {
        name: "architecturePatterns",
        type: "array",
        required: true,
        description: "Architecture patterns",
      },
      {
        name: "codeReviews",
        type: "number",
        required: true,
        description: "Code reviews performed",
      },
      {
        name: "issues",
        type: "number",
        required: true,
        description: "Issues created/discussed",
      },
      {
        name: "pullRequests",
        type: "number",
        required: true,
        description: "Pull requests created",
      },
      {
        name: "activityLevel",
        type: "string",
        required: true,
        description: "Activity consistency level",
      },
    ],
  },

  EXPERIENCE_ASSESSMENT: {
    id: "experience_assessment",
    name: "Experience Level Assessment",
    description:
      "Assess developer experience level and career progression indicators",
    systemPrompt: `You are a senior engineering manager and technical recruiter with expertise in evaluating developer experience levels across different career stages. Analyze the provided data to assess experience level, leadership potential, and career progression indicators.

Experience Level Definitions:
- **Junior (0-2 years)**: Learning fundamentals, working on guided tasks, basic project contributions
- **Mid-level (2-5 years)**: Independent feature development, some mentoring, moderate project complexity
- **Senior (5-8 years)**: System design, technical leadership, complex project ownership, mentoring others
- **Staff (8-12 years)**: Cross-team impact, architectural decisions, technical strategy, significant mentoring
- **Principal (12+ years)**: Organization-wide impact, technology vision, industry expertise, thought leadership

Focus on concrete evidence rather than assumptions.`,
    userPromptTemplate: `Assess the experience level and career progression indicators for this developer:

## Profile Information
- **Self-reported Experience**: {{selfReportedExperience}} years
- **Account Age**: {{accountAge}} years
- **Activity Level**: {{activityLevel}}
- **Primary Domain**: {{primaryDomain}}

## Technical Contributions
- **Total Projects**: {{totalProjects}}
- **Complex Projects**: {{complexProjects}}
- **GitHub Commits**: {{totalCommits}}
- **Pull Requests**: {{totalPRs}}
- **Code Reviews**: {{codeReviews}}
- **Issues Created**: {{issuesCreated}}

## Project Portfolio Analysis
{{#each projects}}
**{{name}}** ({{complexity}} complexity, {{stars}} stars)
- Technologies: {{technologies}}
- Has Documentation: {{hasReadme}}
- Has Demo: {{hasDemo}}
- Source: {{sourceType}}
{{/each}}

## Technical Depth Indicators
- **Technology Breadth**: {{technologyCount}} different technologies
- **Modern Practices**: {{modernPracticesCount}} practices adopted
- **Architecture Patterns**: {{architecturePatternsCount}} patterns used

## Collaboration Indicators
- **Code Review Participation**: {{codeReviews}} reviews
- **Community Engagement**: {{issuesCreated}} issues, {{pullRequests}} PRs
- **Documentation Contributions**: {{documentationProjects}} projects with docs

Provide a comprehensive experience assessment:

{
  "experienceLevel": "junior|mid|senior|staff|principal",
  "yearsEstimate": number,
  "confidence": number,
  "indicators": {
    "projectComplexity": number,
    "leadershipEvidence": number,
    "mentorshipEvidence": number,
    "innovationEvidence": number,
    "technicalBreadth": number,
    "collaborationSkills": number
  },
  "strengths": [],
  "growthAreas": [],
  "careerProgression": "string describing career trajectory",
  "readinessForNextLevel": number,
  "recommendations": [
    {
      "category": "skill|project|leadership|visibility",
      "priority": "high|medium|low",
      "description": "specific recommendation",
      "timeframe": "estimated time to achieve",
      "impact": "expected career impact"
    }
  ]
}`,
    expectedOutputFormat: "json",
    temperature: 0.25,
    maxTokens: 1800,
    variables: [
      {
        name: "selfReportedExperience",
        type: "number",
        required: false,
        description: "Self-reported years of experience",
      },
      {
        name: "accountAge",
        type: "number",
        required: true,
        description: "Years since account creation",
      },
      {
        name: "activityLevel",
        type: "string",
        required: true,
        description: "Activity level assessment",
      },
      {
        name: "primaryDomain",
        type: "string",
        required: true,
        description: "Primary technical domain",
      },
      {
        name: "totalProjects",
        type: "number",
        required: true,
        description: "Total number of projects",
      },
      {
        name: "complexProjects",
        type: "number",
        required: true,
        description: "Number of complex projects",
      },
      {
        name: "totalCommits",
        type: "number",
        required: true,
        description: "Total GitHub commits",
      },
      {
        name: "totalPRs",
        type: "number",
        required: true,
        description: "Total pull requests",
      },
      {
        name: "codeReviews",
        type: "number",
        required: true,
        description: "Code reviews performed",
      },
      {
        name: "issuesCreated",
        type: "number",
        required: true,
        description: "Issues created",
      },
      {
        name: "projects",
        type: "array",
        required: true,
        description: "Project portfolio",
      },
      {
        name: "technologyCount",
        type: "number",
        required: true,
        description: "Number of technologies used",
      },
      {
        name: "modernPracticesCount",
        type: "number",
        required: true,
        description: "Modern practices adopted",
      },
      {
        name: "architecturePatternsCount",
        type: "number",
        required: true,
        description: "Architecture patterns used",
      },
      {
        name: "documentationProjects",
        type: "number",
        required: true,
        description: "Projects with documentation",
      },
      {
        name: "pullRequests",
        type: "number",
        required: true,
        description: "Pull requests created",
      },
    ],
  },

  RECOMMENDATIONS_GENERATOR: {
    id: "recommendations_generator",
    name: "Career Recommendations Generator",
    description: "Generate personalized career development recommendations",
    systemPrompt: `You are a senior technical career coach and engineering manager specializing in developer career growth. Generate specific, actionable recommendations based on the developer's current skills, experience level, and career goals.

Recommendation Categories:
- **Skills**: Technical skills to learn or improve
- **Projects**: Specific project ideas to build
- **Practices**: Development practices to adopt
- **Certifications**: Relevant certifications to pursue
- **Leadership**: Leadership and soft skill development
- **Visibility**: Ways to increase professional visibility

Make recommendations:
- Specific and actionable
- Appropriate for the developer's current level
- Aligned with market demands
- Include estimated time investment
- Provide concrete next steps`,
    userPromptTemplate: `Generate personalized career development recommendations for this developer:

## Current Profile
- **Experience Level**: {{experienceLevel}}
- **Primary Domain**: {{primaryDomain}}
- **Target Roles**: {{targetRoles}}
- **Overall Technical Level**: {{overallLevel}}

## Current Strengths
{{#each strengths}}
- {{this}}
{{/each}}

## Areas for Improvement
{{#each weaknesses}}
- {{this}}
{{/each}}

## Technology Stack
- **Strong in**: {{strongTechnologies}}
- **Learning**: {{emergingTechnologies}}
- **Missing**: {{missingTechnologies}}

## Code Quality Assessment
- **Overall Score**: {{codeQualityScore}}/100
- **Testing Practices**: {{testingScore}}/100
- **Documentation**: {{documentationScore}}/100
- **Architecture**: {{architectureScore}}/100

## Market Context
- **Target Role Requirements**: {{roleRequirements}}
- **Market Demand**: {{marketDemand}}
- **Salary Range**: {{salaryRange}}

Generate comprehensive recommendations:

{
  "priorityRecommendations": [
    {
      "category": "skill|project|practice|certification|leadership|visibility",
      "priority": "high|medium|low",
      "title": "Clear, actionable title",
      "description": "Detailed description with specific steps",
      "timeEstimate": "Realistic time estimate",
      "resources": ["Specific learning resources"],
      "impact": "Expected career impact",
      "successMetrics": ["How to measure progress"]
    }
  ],
  "skillGapAnalysis": {
    "criticalGaps": [],
    "niceToHave": [],
    "emergingTrends": []
  },
  "projectIdeas": [
    {
      "title": "Project name",
      "description": "What to build and why",
      "technologies": ["Technologies to use"],
      "complexity": "simple|medium|complex",
      "timeEstimate": "Estimated time",
      "learningGoals": ["What skills this develops"]
    }
  ],
  "careerPath": {
    "nextLevel": "What's the next career level",
    "timeframe": "Realistic timeframe to reach it",
    "keyMilestones": ["Major milestones to achieve"],
    "alternativePaths": ["Other career directions to consider"]
  },
  "marketInsights": {
    "demandTrends": "Current market demand for their skills",
    "salaryGrowthPotential": "Potential salary growth",
    "competitiveAdvantages": ["Their unique strengths"],
    "marketRisks": ["Skills that might become less relevant"]
  }
}`,
    expectedOutputFormat: "json",
    temperature: 0.4,
    maxTokens: 2500,
    variables: [
      {
        name: "experienceLevel",
        type: "string",
        required: true,
        description: "Current experience level",
      },
      {
        name: "primaryDomain",
        type: "string",
        required: true,
        description: "Primary technical domain",
      },
      {
        name: "targetRoles",
        type: "array",
        required: false,
        description: "Target job roles",
      },
      {
        name: "overallLevel",
        type: "string",
        required: true,
        description: "Overall technical assessment",
      },
      {
        name: "strengths",
        type: "array",
        required: true,
        description: "Current strengths",
      },
      {
        name: "weaknesses",
        type: "array",
        required: true,
        description: "Areas for improvement",
      },
      {
        name: "strongTechnologies",
        type: "array",
        required: true,
        description: "Technologies they excel in",
      },
      {
        name: "emergingTechnologies",
        type: "array",
        required: true,
        description: "Technologies they are learning",
      },
      {
        name: "missingTechnologies",
        type: "array",
        required: true,
        description: "Technologies they should learn",
      },
      {
        name: "codeQualityScore",
        type: "number",
        required: true,
        description: "Overall code quality score",
      },
      {
        name: "testingScore",
        type: "number",
        required: true,
        description: "Testing practices score",
      },
      {
        name: "documentationScore",
        type: "number",
        required: true,
        description: "Documentation score",
      },
      {
        name: "architectureScore",
        type: "number",
        required: true,
        description: "Architecture score",
      },
      {
        name: "roleRequirements",
        type: "array",
        required: false,
        description: "Target role requirements",
      },
      {
        name: "marketDemand",
        type: "string",
        required: false,
        description: "Market demand assessment",
      },
      {
        name: "salaryRange",
        type: "string",
        required: false,
        description: "Expected salary range",
      },
    ],
  },
};

export function getPromptTemplate(
  templateId: string,
): PromptTemplate | undefined {
  return TECHNICAL_ANALYSIS_PROMPTS[templateId];
}

export function getAllPromptTemplates(): PromptTemplate[] {
  return Object.values(TECHNICAL_ANALYSIS_PROMPTS);
}
