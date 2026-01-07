"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { Button, useToast, Input, Label } from "@repo/ui";
import { CheckCircledIcon, CrossCircledIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { usernameApi } from "@/lib/api/username";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

export default function AccountSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { syncStatus } = useSyncStatus();
  const { toast } = useToast();
  const [customUsername, setCustomUsername] = useState("");
  const [isSettingUsername, setIsSettingUsername] = useState(false);

  // Derive username status from user object (no API call needed - username is immutable)
  const username = user?.username || null;
  const canSet = !username; // Can set if no username exists
  const isImmutable = !!username; // Immutable if username exists

  if (!user || !syncStatus) {
    return (
      <>
        <TopLoadingBar isLoading={true} />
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
      </>
    );
  }

  return (
    <>
      <TopLoadingBar isLoading={isSettingUsername} />
      <div className="space-y-6 w-full">
        <header className="pb-3 border-b border-border">
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1">
            Account
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your platform connections and account settings.
          </p>
        </header>

        {/* Username Section */}
        <div className="space-y-4 pb-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-4">
              {username ? "Your Username" : "Set Your Username"}
            </h3>

            {/* Username already set */}
            {username && (
              <div className="space-y-4">
                <div className="p-4 border border-border rounded-lg bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base font-medium">Username</Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your profile URL: opsilia.com/{username}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-mono font-semibold text-foreground">
                        {username}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Once set, your username cannot be changed. This is a permanent
                  choice.
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/${username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[#00AA00] hover:text-[#00CC00] hover:underline"
                  >
                    View your public profile →
                  </Link>
                </div>
              </div>
            )}

            {/* Username not set yet - only show if username is truly not set */}
            {!username && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Choose a username for your public profile URL. This will be
                  used for your profile at{" "}
                  <span className="font-mono text-foreground">
                    opsilia.com/username
                  </span>
                </p>

                {!user.emailVerified && (
                  <div className="flex items-start gap-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                    <svg
                      className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                        Email verification required
                      </p>
                      <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-0.5">
                        Please verify your email address before setting a
                        username.
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 border border-border rounded-lg bg-muted/30 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    {user.githubUsername && user.githubId && (
                      <Button
                        type="button"
                        variant="outline"
                        className="border-border hover:bg-muted"
                        disabled={isSettingUsername || !user.emailVerified}
                        onClick={async () => {
                          setIsSettingUsername(true);
                          try {
                            const result = await usernameApi.setUsername(
                              undefined,
                              "github",
                            );
                            await refreshUser();
                            toast({
                              title: "Username set",
                              description: `Your username is now: ${result.username}`,
                            });
                          } catch (error: any) {
                            const errorMessage =
                              error.response?.data?.message ||
                              error.message ||
                              "Failed to set username";
                            toast({
                              title: "Error",
                              description: errorMessage,
                              variant: "error",
                            });

                            // If username is already set, refresh user to get updated data
                            if (
                              error.response?.status === 400 &&
                              errorMessage.includes("cannot be changed")
                            ) {
                              await refreshUser();
                            }
                          } finally {
                            setIsSettingUsername(false);
                          }
                        }}
                      >
                        Use GitHub Username ({user.githubUsername})
                      </Button>
                    )}

                    <div className="flex-1 flex flex-col gap-2">
                      <Input
                        placeholder="Enter custom username"
                        value={customUsername}
                        onChange={(e) => setCustomUsername(e.target.value)}
                        disabled={isSettingUsername || !user.emailVerified}
                        className="disabled:opacity-50"
                      />
                      <Button
                        type="button"
                        className="bg-[#00AA00] text-white hover:bg-[#00CC00] disabled:opacity-50"
                        disabled={
                          isSettingUsername ||
                          !customUsername.trim() ||
                          !user.emailVerified
                        }
                        onClick={async () => {
                          if (!customUsername.trim()) {
                            toast({
                              title: "Error",
                              description: "Please enter a username",
                              variant: "error",
                            });
                            return;
                          }

                          setIsSettingUsername(true);
                          try {
                            // Check availability first
                            const availability =
                              await usernameApi.checkAvailability(
                                customUsername.trim(),
                              );

                            if (!availability.available) {
                              if (availability.error) {
                                toast({
                                  title: "Invalid username",
                                  description: availability.error,
                                  variant: "error",
                                });
                              } else if (availability.suggestions) {
                                toast({
                                  title: "Username taken",
                                  description: `Try: ${availability.suggestions.join(", ")}`,
                                  variant: "error",
                                });
                              } else {
                                toast({
                                  title: "Username unavailable",
                                  description: "This username is already taken",
                                  variant: "error",
                                });
                              }
                              return;
                            }

                            const result = await usernameApi.setUsername(
                              customUsername.trim(),
                              "custom",
                            );
                            setCustomUsername("");
                            await refreshUser();
                            toast({
                              title: "Username set",
                              description: `Your username is now: ${result.username}`,
                            });
                          } catch (error: any) {
                            const errorMessage =
                              error.response?.data?.message ||
                              error.message ||
                              "Failed to set username";
                            toast({
                              title: "Error",
                              description: errorMessage,
                              variant: "error",
                            });

                            // If username is already set, refresh user to get updated data
                            if (
                              error.response?.status === 400 &&
                              errorMessage.includes("cannot be changed")
                            ) {
                              await refreshUser();
                            }
                          } finally {
                            setIsSettingUsername(false);
                          }
                        }}
                      >
                        Set Custom Username
                      </Button>
                    </div>
                  </div>

                  <div className="pt-3 mt-3">
                    <div className="flex items-start gap-2">
                      <svg
                        className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0"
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
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Your username is permanent and cannot be changed once
                        set. Choose carefully.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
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
