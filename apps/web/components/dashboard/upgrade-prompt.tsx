"use client";

import { Card, CardContent, Button } from "@repo/ui";

interface UpgradePromptProps {
  platform: "github" | "leetcode";
  onUpgrade?: () => void;
}

export function UpgradePrompt({ platform, onUpgrade }: UpgradePromptProps) {
  const handleUpgrade = () => {
    if (onUpgrade) {
      onUpgrade();
    } else {
      window.location.href = "/dashboard/developer/settings/account";
    }
  };

  const platformConfig = {
    github: {
      name: "GitHub",
      color: "blue",
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
        </svg>
      ),
      benefits: [
        "Detailed commit analysis",
        "Private repository access",
        "Real-time activity tracking",
        "Advanced code metrics",
      ],
    },
    leetcode: {
      name: "LeetCode",
      color: "orange",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M13.483 0a1.374 1.374 0 0 0 -0.961 0.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0 -1.209 2.104 5.35 5.35 0 0 0 -0.125 0.513 5.527 5.527 0 0 0 0.062 2.362 5.83 5.83 0 0 0 0.349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193 0.039 0.038c2.248 2.165 5.852 2.133 8.063 -0.074l2.396 -2.392c0.54 -0.54 0.54 -1.414 0.003 -1.955a1.378 1.378 0 0 0 -1.951 -0.003l-2.396 2.392a3.021 3.021 0 0 1 -4.205 0.038l-0.02 -0.019 -4.276 -4.193c-0.652 -0.64 -0.972 -1.469 -0.948 -2.263a2.68 2.68 0 0 1 0.066 -0.523 2.545 2.545 0 0 1 0.619 -1.164L9.13 8.114c1.058 -1.134 3.204 -1.27 4.43 -0.278l3.501 2.831c0.593 0.48 1.461 0.387 1.94 -0.207a1.384 1.384 0 0 0 -0.207 -1.943l-3.5 -2.831c-0.8 -0.647 -1.766 -1.045 -2.774 -1.202l2.015 -2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0 -1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38 -1.382 1.38 1.38 0 0 0 -1.38 -1.382z" />
        </svg>
      ),
      benefits: [
        "Contest performance tracking",
        "Detailed solution analysis",
        "Progress visualization",
        "Skill assessment",
      ],
    },
  };

  const config = platformConfig[platform];
  const colorClasses = {
    blue: {
      bg: "bg-blue-900/20",
      border: "border-blue-500/30",
      icon: "text-blue-400",
      button: "bg-blue-600 hover:bg-blue-700",
    },
    orange: {
      bg: "bg-orange-900/20",
      border: "border-orange-500/30",
      icon: "text-orange-400",
      button: "bg-orange-600 hover:bg-orange-700",
    },
  };

  const colors = colorClasses[config.color as keyof typeof colorClasses];

  return (
    <Card className={`${colors.bg} ${colors.border} mb-4`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center ${colors.icon}`}
            >
              {config.icon}
            </div>
            <div className="flex-1">
              <h3 className="text-white font-semibold mb-1">
                Upgrade {config.name} to Premium
              </h3>
              <p className="text-gray-300 text-sm mb-3">
                Get detailed insights and advanced analytics
              </p>
              <ul className="space-y-1">
                {config.benefits.map((benefit, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-2 text-xs text-gray-400"
                  >
                    <svg
                      className="w-3 h-3 text-green-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Button
            size="sm"
            onClick={handleUpgrade}
            className={`${colors.button} text-white`}
          >
            Upgrade
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
