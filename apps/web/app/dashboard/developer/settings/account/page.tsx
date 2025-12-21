"use client";

import { useAuth } from "@/contexts/auth-context";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { PlatformConnectionModal } from "@/components/platform-connection/platform-connection-modal";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "@repo/ui";
import {
  CheckCircledIcon,
  CrossCircledIcon,
} from "@radix-ui/react-icons";
import { useState } from "react";

export default function AccountSettingsPage() {
  const { user } = useAuth();
  const { syncStatus } = useSyncStatus();
  const [showConnectionModal, setShowConnectionModal] = useState<"github" | "leetcode" | null>(null);

  if (!user || !syncStatus) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-white mb-1">Account</h2>
          <p className="text-gray-400 text-sm">
            Manage your platform connections and account settings.
          </p>
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-48 bg-gray-800 rounded-lg"></div>
          <div className="h-48 bg-gray-800 rounded-lg"></div>
        </div>
      </div>
    );
  }

  const getLastSyncText = (lastSynced: Date | null) => {
    if (!lastSynced) return "Never synced";
    
    const now = new Date();
    const diff = now.getTime() - new Date(lastSynced).getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-white mb-1">Account</h2>
          <p className="text-gray-400 text-sm">
            Manage your platform connections and account settings.
          </p>
        </div>

        {/* GitHub Integration Card */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <div className="w-5 h-5 bg-gray-900 rounded-full flex items-center justify-center">
                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
              </div>
              GitHub Integration
              <Badge
                variant={syncStatus.github.connected ? "default" : "secondary"}
                className={
                  syncStatus.github.connected
                    ? "bg-green-500/10 text-green-400"
                    : "bg-red-500/10 text-red-400"
                }
              >
                {syncStatus.github.connected ? "Connected" : "Not Connected"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {syncStatus.github.connected ? (
                  <>
                    <CheckCircledIcon className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="text-white font-medium">Connected</p>
                      <p className="text-gray-400 text-sm">
                        @{syncStatus.github.username} • {getLastSyncText(syncStatus.github.lastSynced)}
                      </p>
                      <p className="text-xs text-gray-500">
                        Score: {syncStatus.github.score} • Tier: {syncStatus.github.tier}
                        {syncStatus.github.hasToken && " • OAuth Connected"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <CrossCircledIcon className="h-5 w-5 text-red-500" />
                    <div>
                      <p className="text-white font-medium">Not Connected</p>
                      <p className="text-gray-400 text-sm">
                        Connect your GitHub account to sync repositories and contributions.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setShowConnectionModal("github")}
                  variant={syncStatus.github.connected ? "outline" : "primary"}
                  className={syncStatus.github.connected ? "text-red-400 border-red-400 hover:bg-red-400 hover:text-white" : ""}
                >
                  {syncStatus.github.connected ? "Manage" : "Connect"}
                </Button>
              </div>
            </div>

            {syncStatus.github.connected && (
              <div className="bg-gray-800 rounded-lg p-4">
                <h4 className="text-white font-medium mb-2">
                  Connected Features ({syncStatus.github.tier})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Profile & basic stats
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Commit & PR counts
                  </div>
                  {syncStatus.github.tier === "premium" && (
                    <>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Top repositories
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Language breakdown
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Private repositories
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Detailed metadata
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* LeetCode Integration Card */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <div className="w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center">
                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z"/>
                </svg>
              </div>
              LeetCode Integration
              <Badge
                variant={syncStatus.leetcode.connected ? "default" : "secondary"}
                className={
                  syncStatus.leetcode.connected
                    ? "bg-green-500/10 text-green-400"
                    : "bg-red-500/10 text-red-400"
                }
              >
                {syncStatus.leetcode.connected ? "Connected" : "Not Connected"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {syncStatus.leetcode.connected ? (
                  <>
                    <CheckCircledIcon className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="text-white font-medium">Connected</p>
                      <p className="text-gray-400 text-sm">
                        @{syncStatus.leetcode.username} • {getLastSyncText(syncStatus.leetcode.lastSynced)}
                      </p>
                      <p className="text-xs text-gray-500">
                        Score: {syncStatus.leetcode.score} • Tier: {syncStatus.leetcode.tier}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <CrossCircledIcon className="h-5 w-5 text-red-500" />
                    <div>
                      <p className="text-white font-medium">Not Connected</p>
                      <p className="text-gray-400 text-sm">
                        Connect your LeetCode account to sync problem-solving stats.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setShowConnectionModal("leetcode")}
                  variant={syncStatus.leetcode.connected ? "outline" : "primary"}
                  className={syncStatus.leetcode.connected ? "text-red-400 border-red-400 hover:bg-red-400 hover:text-white" : ""}
                >
                  {syncStatus.leetcode.connected ? "Manage" : "Connect"}
                </Button>
              </div>
            </div>

            {syncStatus.leetcode.connected && (
              <div className="bg-gray-800 rounded-lg p-4">
                <h4 className="text-white font-medium mb-2">
                  Connected Features ({syncStatus.leetcode.tier})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Profile & ranking
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Problem statistics
                  </div>
                  {syncStatus.leetcode.tier === "premium" && (
                    <>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Recent submissions
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Badges & achievements
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Skill breakdown
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <CheckCircledIcon className="h-4 w-4 text-green-500" />
                        Contest ratings
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Platform Connection Modals */}
      <PlatformConnectionModal
        isOpen={showConnectionModal === "github"}
        onClose={() => setShowConnectionModal(null)}
        platform="github"
        onSuccess={() => setShowConnectionModal(null)}
      />
      
      <PlatformConnectionModal
        isOpen={showConnectionModal === "leetcode"}
        onClose={() => setShowConnectionModal(null)}
        platform="leetcode"
        onSuccess={() => setShowConnectionModal(null)}
      />
    </>
  );
}
