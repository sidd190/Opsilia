"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";
import { CheckCircle, XCircle, AlertCircle } from "lucide-react";

interface EligibilityCheck {
  isEligible: boolean;
  hasGithubOAuth: boolean;
  hasLeetcodePremium: boolean;
  analysesUsedThisMonth: number;
  analysesRemaining: number;
  reason?: string;
}

interface ProjectsData {
  count: number;
  hasProjects: boolean;
}

interface HireabilityRequirementsProps {
  eligibility: EligibilityCheck | null;
  projects: ProjectsData | null;
}

export function HireabilityRequirements({
  eligibility,
  projects,
}: HireabilityRequirementsProps) {
  const requirements = [
    {
      id: "github",
      title: "GitHub Connection",
      description:
        "Connect your GitHub account to analyze your code contributions and repositories",
      status: eligibility?.hasGithubOAuth ? "completed" : "required",
      action: eligibility?.hasGithubOAuth ? null : "Connect GitHub",
      href: eligibility?.hasGithubOAuth
        ? null
        : "/dashboard/developer/settings",
    },
    {
      id: "leetcode",
      title: "LeetCode Premium",
      description:
        "LeetCode Premium provides detailed problem-solving analytics for better assessment",
      status: eligibility?.hasLeetcodePremium ? "completed" : "recommended",
      action: eligibility?.hasLeetcodePremium ? null : "Upgrade to Premium",
      href: eligibility?.hasLeetcodePremium
        ? null
        : "https://leetcode.com/premium/",
    },
    {
      id: "projects",
      title: "Projects Portfolio",
      description: `You have ${projects?.count || 0} projects. We recommend at least 2-3 projects for precise analysis`,
      status: projects?.hasProjects ? "completed" : "required",
      action: projects?.hasProjects ? null : "Add Projects",
      href: projects?.hasProjects ? null : "/dashboard/developer/projects",
    },
    {
      id: "analyses",
      title: "Monthly Analyses",
      description: `${eligibility?.analysesRemaining || 0} analyses remaining this month`,
      status:
        (eligibility?.analysesRemaining || 0) > 0 ? "completed" : "blocked",
      action: null,
      href: null,
    },
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case "required":
        return <XCircle className="h-5 w-5 text-red-500" />;
      case "recommended":
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
      case "blocked":
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "completed":
        return "Completed";
      case "required":
        return "Required";
      case "recommended":
        return "Recommended";
      case "blocked":
        return "Unavailable";
      default:
        return "Unknown";
    }
  };

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>Analysis Requirements</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {requirements.map((requirement) => (
            <div
              key={requirement.id}
              className="flex items-start gap-3 p-3 rounded-lg border"
            >
              <div className="flex-shrink-0 mt-0.5">
                {getStatusIcon(requirement.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-foreground">
                    {requirement.title}
                  </h4>
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      requirement.status === "completed"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                        : requirement.status === "required" ||
                            requirement.status === "blocked"
                          ? "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                          : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400"
                    }`}
                  >
                    {getStatusText(requirement.status)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {requirement.description}
                </p>
                {requirement.action && requirement.href && (
                  <a
                    href={requirement.href}
                    target={
                      requirement.href.startsWith("http") ? "_blank" : "_self"
                    }
                    rel={
                      requirement.href.startsWith("http")
                        ? "noopener noreferrer"
                        : undefined
                    }
                    className="inline-flex items-center text-xs text-primary hover:text-primary/80 mt-2"
                  >
                    {requirement.action}
                    <svg
                      className="ml-1 h-3 w-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-6 p-4 bg-muted/30 rounded-lg">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              {eligibility?.isEligible && projects?.hasProjects ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <AlertCircle className="h-5 w-5 text-yellow-500" />
              )}
            </div>
            <div>
              <h4 className="text-sm font-medium text-foreground">
                {eligibility?.isEligible && projects?.hasProjects
                  ? "Ready for Analysis"
                  : "Setup Required"}
              </h4>
              <p className="text-sm text-muted-foreground mt-1">
                {eligibility?.isEligible && projects?.hasProjects
                  ? "All requirements met. You can start your hireability analysis."
                  : "Please complete the required steps above to unlock detailed hireability analysis."}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
