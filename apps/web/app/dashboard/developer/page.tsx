"use client";

import { useAuth } from "@/contexts/auth-context";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { WelcomeSection } from "@/components/dashboard/welcome-section";
import { HireabilityScore } from "@/components/dashboard/hireability-score";
import { StrengthsWeaknessesCard } from "@/components/dashboard/strengths-weaknesses-card";
import { NotificationsCard } from "@/components/dashboard/notifications-card";
import { InlineSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

// Connection Banner Component
function ConnectionBanner({ syncStatus }: { syncStatus: any }) {
  const needsConnection =
    !syncStatus?.github?.connected || !syncStatus?.leetcode?.connected;

  if (!needsConnection) return null;

  const missingPlatforms = [];
  if (!syncStatus?.github?.connected) missingPlatforms.push("GitHub");
  if (!syncStatus?.leetcode?.connected) missingPlatforms.push("LeetCode");

  return (
    <Card className="bg-blue-900/20 border-blue-500/30 mb-4">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <p className="text-foreground font-medium">
                Connect {missingPlatforms.join(" and ")} for syncing your
                developer profile
              </p>
              <p className="text-blue-200 text-sm">
                Get detailed analytics and track your coding progress
              </p>
            </div>
          </div>
          <a
            href="/dashboard/developer/settings/account"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-foreground rounded-lg text-sm font-medium transition-colors"
          >
            Connect Now
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DeveloperDashboard() {
  const { user } = useAuth();
  const { overview, isLoading: dashboardLoading } = useDashboardData();
  const { syncStatus, isLoading: syncLoading } = useSyncStatus();

  // Smart loading logic: Only show loading on initial load, not on background updates
  const isInitialLoad =
    (dashboardLoading && !overview) || (syncLoading && !syncStatus);

  if (isInitialLoad) {
    return (
      <>
        <TopLoadingBar isLoading={dashboardLoading || syncLoading} />
        <div className="px-0 py-0">
          <div className="w-full">
            <div className="animate-pulse">
              {/* Mobile skeleton */}
              <div className="block lg:hidden px-4 py-4 space-y-4">
                <div className="h-24 lg:h-32 bg-muted rounded-lg"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="h-32 bg-muted rounded-lg"></div>
                  <div className="h-32 bg-muted rounded-lg"></div>
                </div>
                <div className="h-48 bg-muted rounded-lg"></div>
              </div>

              {/* Desktop skeleton */}
              <div className="hidden lg:grid lg:grid-cols-[265px_1fr_280px] gap-0">
                <div className="bg-card border-r border-border p-4 lg:p-6">
                  <div className="space-y-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-10 bg-muted rounded-lg"></div>
                    ))}
                  </div>
                </div>
                <div className="px-6 lg:px-8 py-6 lg:py-8 space-y-6">
                  <div className="h-32 bg-muted rounded-lg"></div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="h-32 bg-muted rounded-lg"></div>
                    <div className="h-32 bg-muted rounded-lg"></div>
                  </div>
                  <div className="h-64 bg-muted rounded-lg"></div>
                </div>
                <div className="border-l border-border p-4 lg:p-6 space-y-6">
                  <div className="h-48 bg-muted rounded-lg"></div>
                  <div className="h-32 bg-muted rounded-lg"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const userName = user?.name || overview?.user.name || "Developer";
  const hireabilityScore = overview?.scores.hireability || 0;

  // Use real GitHub stats from sync status - with proper mapping
  const githubStats = {
    commits: syncStatus?.github?.stats?.totalCommits || 0,
    prs: syncStatus?.github?.stats?.totalPRs || 0,
    issues: syncStatus?.github?.stats?.totalIssues || 0,
  };

  // Use real LeetCode stats from sync status - with proper mapping
  const leetcodeStats = {
    easy: syncStatus?.leetcode?.stats?.easySolved || 0,
    medium: syncStatus?.leetcode?.stats?.mediumSolved || 0,
    hard: syncStatus?.leetcode?.stats?.hardSolved || 0,
  };

  return (
    <>
      <TopLoadingBar isLoading={false} />
      {/* Mobile Layout */}
      <div className="block lg:hidden px-4 py-4 space-y-4">
        <ConnectionBanner syncStatus={syncStatus} />

        <WelcomeSection
          userName={userName}
          githubStats={githubStats}
          leetcodeStats={leetcodeStats}
          syncStatus={syncStatus}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <HireabilityScore score={hireabilityScore} areasToImprove={[]} />
          <StrengthsWeaknessesCard
            title="Top Strengths / Growth Areas"
            onRunAnalysis={() =>
              (window.location.href = "/dashboard/developer/hireability")
            }
          />
        </div>

        <NotificationsCard />
      </div>

      {/* Desktop Layout - With inline sidebar */}
      <div className="hidden lg:grid lg:grid-cols-[265px_1fr_280px] gap-0 lg:h-full">
        {/* Left Sidebar - Navigation */}
        <div className="lg:overflow-y-auto">
          <InlineSidebar />
        </div>

        {/* Main Content */}
        <div className="px-6 lg:px-8 py-6 lg:py-8 lg:overflow-y-auto">
          <ConnectionBanner syncStatus={syncStatus} />

          <WelcomeSection
            userName={userName}
            githubStats={githubStats}
            leetcodeStats={leetcodeStats}
            syncStatus={syncStatus}
          />

          <div className="mt-6">
            <NotificationsCard />
          </div>
        </div>

        {/* Right Sidebar - Hireability & Strengths */}
        <div className="border-l border-border lg:overflow-y-auto">
          <div className="p-4 lg:p-6 space-y-6 sticky top-0">
            <HireabilityScore score={hireabilityScore} areasToImprove={[]} />
            <StrengthsWeaknessesCard
              title="Top Strengths / Growth Areas"
              onRunAnalysis={() =>
                (window.location.href = "/dashboard/developer/hireability")
              }
            />
          </div>
        </div>
      </div>
    </>
  );
}
