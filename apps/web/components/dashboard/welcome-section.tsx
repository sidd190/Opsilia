"use client";

import { Card, CardContent } from "@repo/ui";

interface WelcomeSectionProps {
  userName: string;
  githubStats?: {
    commits: number;
    prs: number;
    issues: number;
  };
  leetcodeStats?: {
    easy: number;
    medium: number;
    hard: number;
  };
}

export function WelcomeSection({
  userName,
  githubStats,
  leetcodeStats,
}: WelcomeSectionProps) {
  return (
    <div className="space-y-4 lg:space-y-6 py-4 lg:py-[69px]">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-white mb-2">
          Welcome back, {userName}!
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
              </div>
              <span className="text-white font-medium">github</span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-white">
                  {githubStats?.commits || 322}
                </div>
                <div className="text-sm text-gray-400">com</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-white">
                  {githubStats?.prs || 48}
                </div>
                <div className="text-sm text-gray-400">PRs</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-white">
                  {githubStats?.issues || 22}
                </div>
                <div className="text-sm text-gray-400">issues</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">LC</span>
              </div>
              <span className="text-white font-medium">leetC</span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-400">
                  {leetcodeStats?.easy || 46}
                </div>
                <div className="text-sm text-gray-400">easy</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-400">
                  {leetcodeStats?.medium || 55}
                </div>
                <div className="text-sm text-gray-400">med</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-400">
                  {leetcodeStats?.hard || 55}
                </div>
                <div className="text-sm text-gray-400">hard</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
