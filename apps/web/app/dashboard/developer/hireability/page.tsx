"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button, Card, CardContent } from "@repo/ui";
import { toast } from "sonner";
import { authStorage } from "@/lib/utils/auth-storage";
import { HireabilityAnalysis } from "@/components/hireability/hireability-analysis";
import { HireabilityRequirements } from "@/components/hireability/hireability-requirements";
import { InlineSidebar } from "@/components/dashboard/sidebar";

interface EligibilityCheck {
  isEligible: boolean;
  hasGithubOAuth: boolean;
  hasLeetcodePremium: boolean;
  analysesUsedThisMonth: number;
  analysesRemaining: number;
  monthlyLimit?: number; // Total monthly limit
  reason?: string;
  nextResetDate: string;
}

interface ProjectsData {
  count: number;
  hasProjects: boolean;
}

export default function HireabilityPage() {
  const { user } = useAuth();
  const [eligibility, setEligibility] = useState<EligibilityCheck | null>(null);
  const [projects, setProjects] = useState<ProjectsData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [analysisRequestTime, setAnalysisRequestTime] = useState<number | null>(
    null,
  );

  // Check eligibility and projects on component mount
  useEffect(() => {
    if (user) {
      checkEligibilityAndProjects();
    }
  }, [user]);

  const checkEligibilityAndProjects = async () => {
    try {
      setLoading(true);

      // Check eligibility from API
      const accessToken = authStorage.getAccessToken();
      if (!accessToken) {
        throw new Error("Not authenticated");
      }

      const eligibilityResponse = await fetch("/api/hireability/eligibility", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (eligibilityResponse.ok) {
        const eligibilityData = await eligibilityResponse.json();
        setEligibility(eligibilityData);
      } else {
        // Fallback to user-based checks if API fails
        const hasGithubOAuth = !!(user?.githubId || user?.githubUsername);
        setEligibility({
          isEligible: hasGithubOAuth,
          hasGithubOAuth,
          hasLeetcodePremium: false,
          analysesUsedThisMonth: 0,
          analysesRemaining: 3,
          nextResetDate: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        });
      }

      // Check projects count
      const projectsResponse = await fetch("/api/projects", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      console.log("Projects API response:", {
        status: projectsResponse.status,
        ok: projectsResponse.ok,
        hasToken: !!accessToken,
      });

      if (projectsResponse.ok) {
        const projectsData = await projectsResponse.json();
        console.log("Projects data:", projectsData);

        // Handle both array response and paginated response
        const projects = Array.isArray(projectsData)
          ? projectsData
          : projectsData.data || [];

        setProjects({
          count: projects.length || 0,
          hasProjects: (projects.length || 0) >= 2,
        });
      } else {
        console.error("Projects API failed:", await projectsResponse.text());
        // Mock projects data for now
        setProjects({
          count: 0,
          hasProjects: false,
        });
      }

      // Don't auto-load previous analysis - user must click "View Previous Analysis" button
    } catch (error) {
      console.error("Error checking eligibility:", error);

      // Fallback to user-based checks
      const hasGithubOAuth = !!(user?.githubId || user?.githubUsername);
      const accessToken = authStorage.getAccessToken();

      setEligibility({
        isEligible: hasGithubOAuth,
        hasGithubOAuth,
        hasLeetcodePremium: false,
        analysesUsedThisMonth: 0,
        analysesRemaining: 3,
        nextResetDate: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      });

      setProjects({
        count: 0,
        hasProjects: false,
      });

      toast.error("Failed to check analysis requirements");
    } finally {
      setLoading(false);
    }
  };

  const triggerAnalysis = async () => {
    if (!eligibility?.isEligible) {
      // Show specific error messages
      if (!eligibility?.hasGithubOAuth) {
        toast.error(
          "Please connect your GitHub account to analyze your profile",
        );
        return;
      }
      if (!eligibility?.hasLeetcodePremium) {
        toast.error("Please upgrade to LeetCode Premium for precise analysis");
        return;
      }
      if (eligibility?.analysesRemaining <= 0) {
        toast.error("You have used all your analyses for this month");
        return;
      }
    }

    if (!projects?.hasProjects) {
      toast.error(
        "Please import/create at least 2-3 projects for precise analysis",
      );
      return;
    }

    try {
      setIsAnalyzing(true);
      setAnalysisResult(null); // Clear previous results
      const requestTimestamp = Date.now();
      setAnalysisRequestTime(requestTimestamp); // Store when we requested the analysis
      toast.info(
        "Starting hireability analysis... This may take 30-60 seconds.",
      );

      const accessToken = authStorage.getAccessToken();
      if (!accessToken) {
        throw new Error("Not authenticated. Please log in again.");
      }

      const response = await fetch("/api/hireability/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          analysisDepth: "detailed",
          includeMarketData: true,
        }),
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ message: "Analysis failed" }));

        // Handle rate limit errors specifically
        if (response.status === 429) {
          const retryAfter = errorData.retryAfter || 3600; // Default to 1 hour
          const retryMinutes = Math.ceil(retryAfter / 60);
          throw new Error(
            `Rate limit exceeded. You've reached the maximum number of analyses. Please try again in ${retryMinutes} minute${retryMinutes > 1 ? "s" : ""}.`,
          );
        }

        throw new Error(
          errorData.message || errorData.error || "Analysis failed",
        );
      }

      const result = await response.json();
      console.log("Analysis queued:", result);
      toast.success(`Analysis queued! Job ID: ${result.jobId || "N/A"}`);

      // Clear any existing results immediately
      setAnalysisResult(null);

      // Poll for results
      pollForResults();
    } catch (error: any) {
      console.error("Analysis error:", error);
      toast.error(error.message || "Failed to start analysis");
      setIsAnalyzing(false);
    }
  };

  const pollForResults = async () => {
    const maxAttempts = 60; // 60 attempts = 5 minutes (analysis can take time with LLM)
    let attempts = 0;

    const poll = async () => {
      try {
        attempts++;
        const accessToken = authStorage.getAccessToken();
        if (!accessToken) {
          setIsAnalyzing(false);
          toast.error("Authentication expired. Please log in again.");
          return;
        }

        const response = await fetch("/api/hireability/report", {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (response.ok) {
          const data = await response.json();

          console.log(`Polling attempt ${attempts}:`, {
            hasAnalysis: data.hasAnalysis,
            isProcessing: data.isProcessing,
            hasAnalyzedAt: !!data.analyzedAt,
            hasOverallScore: data.overallScore !== undefined,
            message: data.message,
            overallScore: data.overallScore,
          });

          // If there's an active job processing, don't show old results
          if (data.isProcessing === true && data.hasAnalysis === false) {
            // Still processing, continue polling
            console.log(
              `Polling attempt ${attempts}: ${data.message || "Analysis in progress..."}`,
            );
            if (attempts % 10 === 0) {
              toast.info(
                data.message || "Analysis in progress... Please wait.",
              );
            }
          } else if (
            data &&
            data.hasAnalysis === false &&
            data.message &&
            !data.isProcessing
          ) {
            // No analysis yet, continue polling
            console.log(`Polling attempt ${attempts}: ${data.message}`);
          } else if (
            data &&
            (data.analyzedAt || data.overallScore !== undefined || data.userId)
          ) {
            // We have a result - check if it's new
            const analyzedTimestamp = data.analyzedAt
              ? new Date(data.analyzedAt).getTime()
              : Date.now();
            const isNewResult =
              !analysisRequestTime || analyzedTimestamp >= analysisRequestTime;

            // If there's a job processing but we have a result, check if it's new
            if (
              data.isProcessing === true &&
              analysisRequestTime &&
              analyzedTimestamp < analysisRequestTime
            ) {
              // There's a new job but this is an old result - wait
              console.log(
                `Polling attempt ${attempts}: New analysis in progress, waiting for updated results...`,
              );
            } else if (!isNewResult && analysisRequestTime) {
              // This is an old result, continue polling
              console.log(
                `Polling attempt ${attempts}: Received old result, waiting for new analysis...`,
                {
                  analyzedTimestamp,
                  requestTime: analysisRequestTime,
                  diff: analyzedTimestamp - analysisRequestTime,
                },
              );
              if (attempts % 10 === 0) {
                toast.info("Waiting for new analysis to complete...");
              }
            } else {
              // Analysis is complete and it's a new result!
              console.log(" Analysis completed!", {
                hasAnalyzedAt: !!data.analyzedAt,
                hasOverallScore: data.overallScore !== undefined,
                hasUserId: !!data.userId,
                overallScore: data.overallScore,
                isProcessing: data.isProcessing,
                analyzedAt: data.analyzedAt,
                requestTime: analysisRequestTime,
                analyzedTime: analyzedTimestamp,
              });
              setAnalysisResult(data);
              setIsAnalyzing(false);
              setAnalysisRequestTime(null); // Clear request time
              toast.success("Analysis completed successfully!");
              // Refresh eligibility to update remaining analyses
              checkEligibilityAndProjects();
              return;
            }
          } else {
            // Unexpected response format
            console.log(
              `Polling attempt ${attempts}: Unexpected response format`,
              data,
            );
          }
        } else if (response.status === 404) {
          // No analysis yet, continue polling
          console.log(
            `Polling attempt ${attempts}: No analysis found yet (404)`,
          );
        } else {
          const errorText = await response.text();
          console.error("Polling error:", response.status, errorText);
        }

        if (attempts < maxAttempts) {
          // Show progress every 10 attempts
          if (attempts % 10 === 0) {
            toast.info(`Analysis in progress... (${attempts * 5}s elapsed)`);
          }
          setTimeout(poll, 5000); // Poll every 5 seconds
        } else {
          setIsAnalyzing(false);
          toast.error(
            "Analysis is taking longer than expected. Please check back later or refresh the page.",
          );
        }
      } catch (error) {
        console.error("Polling error:", error);
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setIsAnalyzing(false);
          toast.error("Failed to get analysis results. Please try again.");
        }
      }
    };

    // Start polling after a short delay to give the job time to start
    setTimeout(poll, 3000);
  };

  if (loading) {
    return (
      <div className="hidden lg:grid lg:grid-cols-[265px_1fr] gap-0">
        <InlineSidebar />
        <main className="p-6 lg:p-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="hidden lg:grid lg:grid-cols-[265px_1fr] gap-0">
      <InlineSidebar />
      <main className="p-6 lg:p-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Increase Your Hireability
          </h1>
          <p className="text-muted-foreground">
            Get AI-powered insights on your technical profile and discover how
            to improve your hiring potential.
          </p>
        </div>

        {/* Analysis Status */}
        {eligibility && (
          <div className="mb-6 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">
                  {eligibility.analysesRemaining} analysis remaining this month
                  out of {eligibility.monthlyLimit || 3}
                </p>
                <p className="text-xs text-muted-foreground">
                  Resets on{" "}
                  {new Date(eligibility.nextResetDate).toLocaleDateString()}
                </p>
              </div>
              {eligibility.analysesRemaining > 0 && (
                <div className="text-xs text-green-600 font-medium">
                  ✓ Available
                </div>
              )}
              {eligibility.analysesRemaining === 0 && (
                <div className="text-xs text-yellow-600 font-medium">
                  ⚠ Limit reached
                </div>
              )}
            </div>
          </div>
        )}

        {/* Requirements Check */}
        <HireabilityRequirements
          eligibility={eligibility}
          projects={projects}
        />

        {/* Analysis Buttons */}
        <div className="mb-8 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              onClick={triggerAnalysis}
              disabled={
                isAnalyzing ||
                !eligibility?.isEligible ||
                !projects?.hasProjects ||
                (eligibility?.analysesRemaining !== undefined &&
                  eligibility.analysesRemaining <= 0)
              }
              size="lg"
              className="min-w-[220px]"
            >
              {isAnalyzing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Analyzing...
                </>
              ) : (
                "Start New Analysis"
              )}
            </Button>
            <Button
              onClick={async () => {
                try {
                  const accessToken = authStorage.getAccessToken();
                  if (!accessToken) {
                    toast.error("Not authenticated. Please log in again.");
                    return;
                  }

                  const reportResponse = await fetch(
                    "/api/hireability/report",
                    {
                      headers: {
                        Authorization: `Bearer ${accessToken}`,
                      },
                    },
                  );

                  if (reportResponse.ok) {
                    const reportData = await reportResponse.json();
                    // Check if we have a valid analysis
                    if (
                      reportData &&
                      reportData.analyzedAt &&
                      reportData.hasAnalysis !== false
                    ) {
                      setAnalysisResult(reportData);
                      toast.success("Previous analysis loaded!");
                    } else {
                      toast.info(
                        "No previous analysis found. Please run a new analysis.",
                      );
                      setAnalysisResult(null);
                    }
                  } else {
                    throw new Error("Failed to load previous analysis");
                  }
                } catch (error: any) {
                  console.error("Error loading previous analysis:", error);
                  toast.error(
                    error.message || "Failed to load previous analysis",
                  );
                }
              }}
              variant="outline"
              size="lg"
              className="min-w-[220px]"
              disabled={isAnalyzing}
            >
              View Previous Analysis
            </Button>
          </div>
          {isAnalyzing && (
            <p className="text-sm text-muted-foreground">
              Creating snapshot, calculating scores, and generating AI
              insights...
            </p>
          )}
        </div>

        {/* Analysis Results */}
        {analysisResult && analysisResult.overallScore !== undefined && (
          <div className="mt-8">
            <HireabilityAnalysis analysis={analysisResult} />
          </div>
        )}

        {/* Loading State */}
        {isAnalyzing && (
          <Card className="mt-8">
            <CardContent className="py-12">
              <div className="flex flex-col items-center justify-center space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                <div className="text-center">
                  <p className="text-lg font-medium text-foreground">
                    Analyzing Your Profile
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Creating snapshot, calculating scores, and generating AI
                    insights...
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    This may take 30-60 seconds
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
