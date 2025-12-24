"use client";

import { useAuth } from "@/contexts/auth-context";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { Button, useToast } from "@repo/ui";
import { CheckCircledIcon, CrossCircledIcon } from "@radix-ui/react-icons";
import Link from "next/link";

export default function AccountSettingsPage() {
  const { user } = useAuth();
  const { syncStatus } = useSyncStatus();
  const { toast } = useToast();

  if (!user || !syncStatus) {
    return (
      <div className="space-y-6 w-full">
        <header className="pb-3 border-b border-border">
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1">
            Account
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your platform connections and account settings.
          </p>
        </header>
        <div className="animate-pulse space-y-4">
          <div className="h-48 bg-muted rounded-lg"></div>
          <div className="h-48 bg-muted rounded-lg"></div>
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
      <div className="space-y-6 w-full">
        <header className="pb-3 border-b border-border">
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1">
            Account
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your platform connections and account settings.
          </p>
        </header>

        {/* Change Username Section */}
        <div className="space-y-4 pb-6 border-b border-border">
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Change username
            </h3>
            <div className="space-y-4">
              <p className="text-sm text-foreground/70">
                Changing your username can have{" "}
                <button
                  type="button"
                  className="text-blue-500 underline hover:text-blue-400"
                  onClick={() => {
                    // TODO: Show more info about side effects
                    toast({
                      title: "Username Change Effects",
                      description:
                        "Changing your username may affect profile URLs, mentions, and other references to your account.",
                    });
                  }}
                >
                  unintended side effects
                </button>
                .
              </p>
              <Button
                type="button"
                variant="outline"
                className="border-border hover:bg-muted"
                onClick={() => {
                  // TODO: Implement username change dialog
                  toast({
                    title: "Coming soon",
                    description:
                      "Username change functionality will be available soon.",
                  });
                }}
              >
                Change username
              </Button>
            </div>
          </div>
        </div>

        {/* LeetCode Integration */}
        <div className="space-y-4 pt-6 border-t border-border">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-foreground"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-foreground">
                LeetCode Integration
              </h3>
              <span
                className={
                  syncStatus.leetcode.connected
                    ? "bg-[#00AA00]/10 text-[#00AA00] text-xs font-medium px-2 py-0.5 rounded"
                    : "bg-red-500/10 text-red-400 text-xs font-medium px-2 py-0.5 rounded"
                }
              >
                {syncStatus.leetcode.connected ? "Connected" : "Not Connected"}
              </span>
            </div>
            <p className="text-xs text-foreground/70 ml-9">
              Connect your LeetCode account to sync problem-solving stats.
            </p>
          </div>

          <div className="space-y-3 ml-9">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 flex-1">
                {syncStatus.leetcode.connected ? (
                  <>
                    <CheckCircledIcon className="h-5 w-5 text-[#00AA00] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-foreground font-medium">Connected</p>
                    </div>
                  </>
                ) : (
                  <>
                    <CrossCircledIcon className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                    <div className="space-y-1">
                      <p className="text-foreground font-medium">
                        Not Connected
                      </p>
                      <p className="text-sm text-foreground/70">
                        Connect your LeetCode account to sync problem-solving
                        stats.
                      </p>
                    </div>
                  </>
                )}
              </div>

              {!syncStatus.leetcode.connected && (
                <Button
                  onClick={() => {
                    // TODO: Implement connection flow
                    console.log("Connect LeetCode");
                  }}
                  className="bg-[#00AA00] text-foreground hover:bg-[#00CC00] flex-shrink-0"
                >
                  Connect
                </Button>
              )}
            </div>

            {syncStatus.leetcode.connected && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-foreground">
                  Connected Features of LeetCode
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                    <span>Profile & ranking</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                    <span>Problem statistics</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                    <span>Submission history</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                    <span>LeetCode heatmap</span>
                  </div>
                  {syncStatus.leetcode.tier === "premium" && (
                    <>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                        <span>Recent submissions</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                        <span>Badges & achievements</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                        <span>Skill breakdown</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                        <span>Contest ratings</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Account Security Info */}
        <div className="flex items-start gap-3 pt-4">
          <div className="w-5 h-5 rounded-full border border-muted-foreground/30 flex items-center justify-center flex-shrink-0 mt-0.5">
            <svg
              className="w-3 h-3 text-muted-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <p className="text-sm text-foreground/70">
            Looking to manage account security settings? You can find them in
            the{" "}
            <Link
              href="/dashboard/developer/settings/password-authentication"
              className="text-blue-500 underline hover:text-blue-400"
            >
              Password and authentication page
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}
