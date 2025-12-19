"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { profileApi } from "@/lib/api/profile";
import { WelcomeSection } from "@/components/dashboard/welcome-section";
import { HireabilityScore } from "@/components/dashboard/hireability-score";
import { StatsCard } from "@/components/dashboard/stats-card";
import { NotificationsCard } from "@/components/dashboard/notifications-card";

interface DashboardProfile {
  id: string;
  userId: string;
  title?: string;
  experience?: number;
  skills: string[];
  languages: string[];
  targetRoles: string[];
  availability?: string;
  portfolioUrl?: string;
  hireabilityScore: number;
  githubScore: number;
  leetcodeScore: number;
  combinedScore: number;
  areasToImprove?: string[];
  user: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
    bio?: string;
    location?: string;
    githubUsername?: string;
    leetcodeUsername?: string;
  };
}

export default function DeveloperDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DashboardProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await profileApi.getMyProfile();
      const dashboardProfile: DashboardProfile = {
        ...data,
        areasToImprove: [],
      };
      setProfile(dashboardProfile);
    } catch (error) {
      console.error("Failed to fetch profile", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="px-0 py-0">
        <div className="w-full">
          <div className="animate-pulse">
            <div className="block lg:hidden px-4 py-4 space-y-4">
              <div className="h-24 lg:h-32 bg-gray-800 rounded-lg"></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-32 bg-gray-800 rounded-lg"></div>
                <div className="h-32 bg-gray-800 rounded-lg"></div>
              </div>
              <div className="h-48 bg-gray-800 rounded-lg"></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-32 bg-gray-800 rounded-lg"></div>
                <div className="h-32 bg-gray-800 rounded-lg"></div>
              </div>
            </div>

            <div className="hidden lg:grid lg:grid-cols-[23%_3%_44%_3%_19%_8%] xl:grid-cols-[25%_2.5%_42.5%_2.5%_19.5%_8%] gap-0">
              <div className="bg-gray-900 border-r border-gray-800 p-4 lg:p-6 sticky top-0 min-h-[calc(100vh-80px)] h-full overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <div className="space-y-4">
                  <div className="bg-gray-800 border border-gray-700 rounded-md px-3 py-2">
                    <div className="h-4 bg-gray-700 rounded w-3/4 mx-auto"></div>
                  </div>
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-gray-800 rounded"></div>
                    ))}
                  </div>
                  <div className="bg-gray-800 border border-gray-700 rounded-md px-3 py-2">
                    <div className="h-4 bg-gray-700 rounded w-2/3 mx-auto"></div>
                  </div>
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-12 bg-gray-800 rounded"></div>
                    ))}
                  </div>
                </div>
              </div>

              <div></div>

              <div className="space-y-6 py-4 lg:py-8 -mt-8">
                <div className="h-32 bg-gray-800 rounded-lg"></div>
                <div className="h-64 bg-gray-800 rounded-lg"></div>
              </div>

              <div></div>

              <div className="space-y-6 pt-16 lg:pt-32 py-4 lg:py-8">
                <div className="h-48 bg-gray-800 rounded-lg"></div>
                <div className="h-32 bg-gray-800 rounded-lg"></div>
              </div>

              <div></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const userName = user?.name || profile?.user.name || "Developer";
  const hireabilityScore = profile?.hireabilityScore || 92;
  const areasToImprove = profile?.areasToImprove || [];

  const githubStats = {
    commits: 322,
    prs: 48,
    issues: 22,
  };

  const leetcodeStats = {
    easy: 46,
    medium: 55,
    hard: 55,
  };

  const topProjects = [
    { name: "E-commerce Platform", stars: 124, language: "React" },
    { name: "API Gateway", stars: 89, language: "Node.js" },
    { name: "ML Pipeline", stars: 67, language: "Python" },
  ];

  const topRepos = [
    { name: "awesome-react-hooks", stars: 2341, language: "JavaScript" },
    { name: "node-microservices", stars: 1876, language: "TypeScript" },
    { name: "python-ml-toolkit", stars: 1234, language: "Python" },
  ];

  const recentLCActivities = [
    { problem: "Two Sum", difficulty: "Easy", date: "2 hours ago" },
    { problem: "Valid Parentheses", difficulty: "Easy", date: "1 day ago" },
    { problem: "Merge Intervals", difficulty: "Medium", date: "2 days ago" },
  ];

  const strengthsWeaknesses = [
    { label: "Frontend Development", value: "95%", color: "#10b981" },
    { label: "Backend APIs", value: "88%", color: "#3b82f6" },
    { label: "System Design", value: "72%", color: "#f59e0b" },
    { label: "DevOps", value: "65%", color: "#ef4444" },
  ];

  return (
    <div className="px-0 py-0">
      <div className="w-full">
        <div className="block lg:hidden px-4 py-4 space-y-4">
          <WelcomeSection
            userName={userName}
            githubStats={githubStats}
            leetcodeStats={leetcodeStats}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <HireabilityScore
              score={hireabilityScore}
              areasToImprove={areasToImprove}
            />
            <StatsCard
              title="Top Strengths"
              items={strengthsWeaknesses.slice(0, 2)}
            />
          </div>

          <NotificationsCard />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <h3 className="text-white font-semibold text-sm mb-3">
                Top Projects
              </h3>
              <div className="space-y-2">
                {topProjects.slice(0, 3).map((project, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-1"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm truncate">
                        {project.name}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {project.language}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                      <svg
                        className="w-3 h-3"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      <span className="text-xs">{project.stars}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <h3 className="text-white font-semibold text-sm mb-3">
                Recent LC
              </h3>
              <div className="space-y-2">
                {recentLCActivities.slice(0, 3).map((activity, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-1"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm truncate">
                        {activity.problem}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {activity.date}
                      </div>
                    </div>
                    <div
                      className={`px-1 py-0.5 rounded text-xs ${
                        activity.difficulty === "Easy"
                          ? "bg-green-900 text-green-300"
                          : activity.difficulty === "Medium"
                            ? "bg-yellow-900 text-yellow-300"
                            : "bg-red-900 text-red-300"
                      }`}
                    >
                      {activity.difficulty.charAt(0)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="hidden lg:grid lg:grid-cols-[23%_3%_44%_3%_19%_8%] xl:grid-cols-[25%_2.5%_42.5%_2.5%_19.5%_8%] gap-0">
          <div className="bg-gray-900 border-r border-gray-800 p-4 lg:p-6 sticky top-0 min-h-[calc(100vh-80px)] h-full overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <div className="mb-4 lg:mb-6">
              <div className="bg-gray-800 border border-gray-700 rounded-md px-3 py-2 mb-3">
                <h3 className="text-white font-semibold text-xs lg:text-sm text-center">
                  Top Projects
                </h3>
              </div>
              <div className="space-y-2">
                {topProjects.map((project, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-2 border-b border-gray-800 last:border-b-0"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-medium text-sm truncate">
                        {project.name}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {project.language}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                      <svg
                        className="w-3 h-3"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      <span className="text-xs">{project.stars}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-4 lg:mb-6">
              <div className="bg-gray-800 border border-gray-700 rounded-md px-3 py-2 mb-3">
                <h3 className="text-white font-semibold text-xs lg:text-sm text-center">
                  Top Repos
                </h3>
              </div>
              <div className="space-y-2">
                {topRepos.map((repo, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-2 border-b border-gray-800 last:border-b-0"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-medium text-sm truncate">
                        {repo.name}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {repo.language}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                      <svg
                        className="w-3 h-3"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      <span className="text-xs">{repo.stars}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="bg-gray-800 border border-gray-700 rounded-md px-3 py-2 mb-3">
                <h3 className="text-white font-semibold text-xs lg:text-sm text-center">
                  Recent LC Activities
                </h3>
              </div>
              <div className="space-y-2">
                {recentLCActivities.map((activity, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-2 border-b border-gray-800 last:border-b-0"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-medium text-sm truncate">
                        {activity.problem}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {activity.date}
                      </div>
                    </div>
                    <div
                      className={`px-2 py-1 rounded text-xs font-medium ml-2 ${
                        activity.difficulty === "Easy"
                          ? "bg-green-900 text-green-300"
                          : activity.difficulty === "Medium"
                            ? "bg-yellow-900 text-yellow-300"
                            : "bg-red-900 text-red-300"
                      }`}
                    >
                      {activity.difficulty}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div></div>

          <div className="space-y-6 py-4 lg:py-8 -mt-8">
            <WelcomeSection
              userName={userName}
              githubStats={githubStats}
              leetcodeStats={leetcodeStats}
            />

            <NotificationsCard />
          </div>

          <div></div>

          <div className="space-y-4 lg:space-y-6 pt-16 lg:pt-32 py-4 lg:py-8">
            <HireabilityScore
              score={hireabilityScore}
              areasToImprove={areasToImprove}
            />

            <StatsCard
              title="Top Strengths / Weaknesses"
              items={strengthsWeaknesses}
            />
          </div>

          <div></div>
        </div>
      </div>
    </div>
  );
}
