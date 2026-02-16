/**
 * Helper functions for hireability scoring calculations
 * Extracted from legacy hireability-worker.ts for reusability
 */

export function calculateGitHubScore(github: any): number {
  if (!github.stats) return 0;

  const stats = github.stats;
  let score = 0;

  // Commit activity (0-30 points)
  score += Math.min(30, (stats.totalCommits || 0) / 100);

  // Repository quality (0-20 points)
  score += Math.min(20, (stats.publicRepos || 0) * 2);

  // Community engagement (0-25 points)
  score += Math.min(15, (stats.totalPRs || 0) / 5);
  score += Math.min(10, (stats.totalReviews || 0) / 10);

  // Recognition (0-25 points)
  score += Math.min(15, (stats.totalStars || 0) / 10);
  score += Math.min(10, (stats.followers || 0) / 5);

  return Math.min(100, score);
}

export function calculateLeetCodeScore(leetcode: any): number {
  if (!leetcode.stats) return 0;

  const stats = leetcode.stats;
  let score = 0;

  // Problem solving volume (0-40 points)
  score += Math.min(25, (stats.totalSolved || 0) / 10);
  score += Math.min(15, (stats.hardSolved || 0) * 2);

  // Problem solving quality (0-30 points)
  score += Math.min(30, (stats.acceptanceRate || 0) * 0.3);

  // Competitive performance (0-30 points)
  if (stats.ranking && stats.ranking < 100000) {
    score += Math.min(30, 30 - stats.ranking / 3333);
  }

  return Math.min(100, score);
}

export function calculateProjectScore(projects: any[]): number {
  if (!projects.length) return 0;

  let score = 0;

  projects.forEach((project) => {
    let projectScore = 0;

    // Base score for having a project
    projectScore += 10;

    // Complexity bonus
    if (project.complexity === "complex") projectScore += 15;
    else if (project.complexity === "medium") projectScore += 8;
    else projectScore += 3;

    // Documentation quality (README analysis)
    if (project.readmeAnalysis) {
      projectScore += Math.min(
        10,
        project.readmeAnalysis.documentationQuality / 10,
      );
      projectScore += Math.min(5, project.readmeAnalysis.technicalDepth);
      projectScore += Math.min(5, project.readmeAnalysis.codeExamples);
    }

    // Technology diversity
    const techCount =
      (project.technologies?.length || 0) + (project.languages?.length || 0);
    projectScore += Math.min(8, techCount);

    // External validation
    if (project.stars > 0) projectScore += Math.min(5, project.stars / 2);
    if (project.hasDemo) projectScore += 5;
    if (project.githubUrl) projectScore += 3;

    score += Math.min(50, projectScore);
  });

  return Math.min(100, (score / Math.max(1, projects.length)) * 2);
}

export function calculateExperienceScore(
  profile: any,
  computedMetrics: any,
): number {
  let score = 0;

  // Years of experience
  if (profile.experience) {
    score += Math.min(40, profile.experience * 8);
  }

  // Skill breadth
  if (profile.skills) {
    score += Math.min(25, profile.skills.length * 2);
  }

  // Experience level assessment
  const experienceLevel = computedMetrics?.experienceLevel;
  if (experienceLevel === "senior") score += 25;
  else if (experienceLevel === "mid") score += 15;
  else if (experienceLevel === "junior") score += 5;

  // Target roles clarity
  if (profile.targetRoles?.length > 0) {
    score += 10;
  }

  return Math.min(100, score);
}

export function calculateCollaborationScore(
  github: any,
  activitySummary: any,
): number {
  let score = 0;

  if (github.stats) {
    // Code reviews indicate collaboration
    score += Math.min(40, (github.stats.totalReviews || 0) / 5);

    // Pull requests show contribution to others' work
    score += Math.min(30, (github.stats.totalPRs || 0) / 3);

    // Issues show community engagement
    score += Math.min(20, (github.stats.totalIssues || 0) / 2);
  }

  // Activity consistency
  if (activitySummary) {
    score += Math.min(10, activitySummary.averageActivityPerWeek || 0);
  }

  return Math.min(100, score);
}

export function calculateCodeQualityScore(
  projects: any[],
  github: any,
): number {
  let score = 0;

  // README quality indicates attention to detail
  const readmeScores = projects
    .filter((p) => p.readmeAnalysis)
    .map((p) => p.readmeAnalysis.documentationQuality);

  if (readmeScores.length > 0) {
    const avgReadmeQuality =
      readmeScores.reduce((sum, score) => sum + score, 0) / readmeScores.length;
    score += Math.min(40, avgReadmeQuality * 0.4);
  }

  // Code review participation
  if (github.stats?.totalReviews) {
    score += Math.min(30, github.stats.totalReviews / 5);
  }

  // Testing evidence
  const hasTestingEvidence = projects.some(
    (p) =>
      p.readmeAnalysis?.hasTestingInstructions ||
      p.technologies?.some((tech: string) =>
        tech.toLowerCase().includes("test"),
      ),
  );
  if (hasTestingEvidence) score += 15;

  // Documentation evidence
  const hasGoodDocs = projects.some(
    (p) =>
      p.readmeAnalysis?.hasApiDocumentation ||
      p.readmeAnalysis?.documentationQuality > 70,
  );
  if (hasGoodDocs) score += 15;

  return Math.min(100, score);
}

export function calculateTechnicalDiversityScore(userSnapshot: any): number {
  const allTechnologies = new Set<string>();

  // From GitHub languages
  userSnapshot.github?.languages?.forEach((lang: any) => {
    allTechnologies.add(lang.name);
  });

  // From projects
  userSnapshot.projects?.forEach((project: any) => {
    project.technologies?.forEach((tech: string) => allTechnologies.add(tech));
    project.languages?.forEach((lang: string) => allTechnologies.add(lang));
    project.readmeAnalysis?.uniqueTechnologies?.forEach((tech: string) =>
      allTechnologies.add(tech),
    );
  });

  // From profile skills
  userSnapshot.profile?.skills?.forEach((skill: string) =>
    allTechnologies.add(skill),
  );

  const uniqueCount = allTechnologies.size;

  // Score based on technology diversity
  let score = Math.min(60, uniqueCount * 3);

  // Bonus for modern/in-demand technologies
  const modernTech = [
    "TypeScript",
    "React",
    "Node.js",
    "Python",
    "Go",
    "Rust",
    "Kubernetes",
    "Docker",
    "AWS",
  ];
  const modernCount = modernTech.filter((tech) =>
    Array.from(allTechnologies).some((userTech) =>
      userTech.toLowerCase().includes(tech.toLowerCase()),
    ),
  ).length;

  score += Math.min(40, modernCount * 5);

  return Math.min(100, score);
}

export function calculateRecentPerformanceScore(userSnapshot: any): number {
  let score = 50; // Base score

  const activityLevel = userSnapshot.computedMetrics?.activityLevel;
  if (activityLevel === "very-high") score += 30;
  else if (activityLevel === "high") score += 20;
  else if (activityLevel === "medium") score += 10;

  const recentSubmissions = userSnapshot.leetcode?.recentSubmissions || [];
  if (recentSubmissions.length > 0) {
    score += Math.min(20, recentSubmissions.length * 2);
  }

  return Math.min(100, score);
}

export function calculateLeadershipScore(
  github: any,
  projects: any[],
  profile: any,
): number {
  let score = 0;

  if (github.stats?.totalReviews > 50) {
    score += Math.min(30, github.stats.totalReviews / 10);
  }

  const complexProjects = projects.filter(
    (p) => p.complexity === "complex",
  ).length;
  score += Math.min(25, complexProjects * 8);

  const wellDocumentedProjects = projects.filter(
    (p) => p.readmeAnalysis?.documentationQuality > 80,
  ).length;
  score += Math.min(20, wellDocumentedProjects * 10);

  if (profile.experience >= 5) score += 15;
  else if (profile.experience >= 3) score += 10;

  if (github.stats?.followers > 10) {
    score += Math.min(10, github.stats.followers / 2);
  }

  return Math.min(100, score);
}

export function calculateDocumentationScore(projects: any[]): number {
  if (!projects.length) return 0;

  const documentedProjects = projects.filter((p) => p.readmeAnalysis);
  if (!documentedProjects.length) return 0;

  const avgQuality =
    documentedProjects.reduce(
      (sum, p) => sum + p.readmeAnalysis.documentationQuality,
      0,
    ) / documentedProjects.length;

  const hasComprehensiveDocs = documentedProjects.some(
    (p) =>
      p.readmeAnalysis.hasInstallationInstructions &&
      p.readmeAnalysis.hasApiDocumentation &&
      p.readmeAnalysis.codeExamples > 2,
  );

  let score = avgQuality;
  if (hasComprehensiveDocs) score += 10;

  return Math.min(100, score);
}

export function calculateArchitecturalMaturityScore(projects: any[]): number {
  if (!projects.length) return 0;

  let score = 0;

  projects.forEach((project) => {
    if (project.readmeAnalysis) {
      score += Math.min(15, project.readmeAnalysis.architecturalMaturity || 0);
      score += Math.min(10, project.readmeAnalysis.technicalDepth || 0);

      if (project.readmeAnalysis.setupComplexity === "complex") {
        score += 10;
      } else if (project.readmeAnalysis.setupComplexity === "medium") {
        score += 5;
      }
    }

    const advancedTech = [
      "microservices",
      "kubernetes",
      "docker",
      "graphql",
      "grpc",
    ];
    const hasAdvancedTech = project.technologies?.some((tech: string) =>
      advancedTech.some((advanced) => tech.toLowerCase().includes(advanced)),
    );
    if (hasAdvancedTech) score += 8;
  });

  return Math.min(100, (score / Math.max(1, projects.length)) * 2);
}

export function calculateLearningTrajectoryScore(userSnapshot: any): number {
  let score = 50; // Base score

  const techCount = calculateTechnicalDiversityScore(userSnapshot);
  score += Math.min(25, techCount / 4);

  const activityLevel = userSnapshot.computedMetrics?.activityLevel;
  if (activityLevel === "very-high") score += 15;
  else if (activityLevel === "high") score += 10;
  else if (activityLevel === "medium") score += 5;

  const modernTechCount =
    userSnapshot.computedMetrics?.primaryTechStack?.filter((tech: string) =>
      [
        "TypeScript",
        "React",
        "Next.js",
        "Node.js",
        "Python",
        "Go",
        "Rust",
      ].includes(tech),
    ).length || 0;
  score += Math.min(10, modernTechCount * 2);

  return Math.min(100, score);
}

export function determineExperienceLevel(
  overallScore: number,
  userSnapshot: any,
): "junior" | "mid" | "senior" | "staff" | "principal" {
  const experience = userSnapshot.profile?.experience || 0;
  const projectCount = userSnapshot.projects?.length || 0;
  const commits = userSnapshot.github?.stats?.totalCommits || 0;

  if (
    overallScore >= 90 &&
    experience >= 8 &&
    projectCount >= 5 &&
    commits >= 2000
  )
    return "staff";
  if (
    overallScore >= 85 &&
    experience >= 6 &&
    projectCount >= 4 &&
    commits >= 1500
  )
    return "senior";
  if (
    overallScore >= 65 &&
    experience >= 3 &&
    projectCount >= 2 &&
    commits >= 500
  )
    return "mid";
  if (overallScore >= 95 && experience >= 12 && commits >= 5000)
    return "principal";

  return "junior";
}

export function calculateQuantitativeConfidence(userSnapshot: any): number {
  let confidence = 60; // Base confidence

  if (userSnapshot.github?.username) confidence += 10;
  if (userSnapshot.leetcode?.username) confidence += 10;
  if (userSnapshot.projects?.length >= 2) confidence += 10;
  if (userSnapshot.profile?.skills?.length >= 5) confidence += 5;
  if (userSnapshot.profile?.experience > 0) confidence += 5;

  return Math.min(95, confidence);
}

export function calculateDataCompleteness(userSnapshot: any): number {
  let completeness = 0;

  // GitHub data (30 points)
  if (userSnapshot.github?.username) completeness += 15;
  if (userSnapshot.github?.stats?.totalCommits > 0) completeness += 15;

  // LeetCode data (20 points)
  if (userSnapshot.leetcode?.username) completeness += 10;
  if (userSnapshot.leetcode?.stats?.totalSolved > 0) completeness += 10;

  // Profile data (30 points)
  if (userSnapshot.profile?.name) completeness += 5;
  if (userSnapshot.profile?.experience > 0) completeness += 10;
  if (userSnapshot.profile?.skills?.length >= 3) completeness += 10;
  if (userSnapshot.profile?.targetRoles?.length > 0) completeness += 5;

  // Projects data (20 points)
  if (userSnapshot.projects?.length >= 1) completeness += 10;
  if (userSnapshot.projects?.some((p: any) => p.readmeContent))
    completeness += 10;

  return Math.min(100, completeness);
}
