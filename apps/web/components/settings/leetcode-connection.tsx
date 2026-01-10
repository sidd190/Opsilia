"use client";

import { useState } from "react";
import { Button, useToast, Input, Label } from "@repo/ui";
import { CheckCircledIcon, CrossCircledIcon } from "@radix-ui/react-icons";
import { authStorage } from "@/lib/utils/auth-storage";

interface LeetCodeConnectionProps {
  user: any;
  syncStatus: any;
  onUpdate: () => void;
}

export function LeetCodeConnection({
  user,
  syncStatus,
  onUpdate,
}: LeetCodeConnectionProps) {
  const { toast } = useToast();
  const [leetcodeUsername, setLeetcodeUsername] = useState(
    user?.leetcodeUsername || "",
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleConnect = async () => {
    if (!leetcodeUsername.trim()) {
      toast({
        title: "Error",
        description: "Please enter a LeetCode username",
        variant: "error",
      });
      return;
    }

    setIsConnecting(true);
    try {
      // Update user's LeetCode username
      const accessToken = authStorage.getAccessToken();
      if (!accessToken) {
        throw new Error("Not authenticated. Please log in again.");
      }

      const updateResponse = await fetch("/api/user/leetcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          leetcodeUsername: leetcodeUsername.trim(),
        }),
      });

      if (!updateResponse.ok) {
        const errorData = await updateResponse.json();
        throw new Error(
          errorData.message || "Failed to update LeetCode username",
        );
      }

      // Trigger LeetCode sync
      const syncResponse = await fetch("/api/sync/leetcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!syncResponse.ok) {
        const errorData = await syncResponse.json();
        throw new Error(errorData.message || "Failed to sync LeetCode data");
      }

      toast({
        title: "Success",
        description: "LeetCode account connected and sync started!",
      });

      // Refresh user data
      onUpdate();
    } catch (error: any) {
      console.error("LeetCode connection error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to connect LeetCode account",
        variant: "error",
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      const accessToken = authStorage.getAccessToken();
      if (!accessToken) {
        throw new Error("Not authenticated. Please log in again.");
      }

      const response = await fetch("/api/user/leetcode", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.message || "Failed to disconnect LeetCode account",
        );
      }

      toast({
        title: "Success",
        description: "LeetCode account disconnected",
      });

      setLeetcodeUsername("");
      onUpdate();
    } catch (error: any) {
      console.error("LeetCode disconnection error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to disconnect LeetCode account",
        variant: "error",
      });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const isConnected =
    syncStatus?.leetcode?.connected || !!user?.leetcodeUsername;

  return (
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
            isConnected
              ? "bg-[#00AA00]/10 text-[#00AA00] text-xs font-medium px-2 py-0.5 rounded"
              : "bg-red-500/10 text-red-400 text-xs font-medium px-2 py-0.5 rounded"
          }
        >
          {isConnected ? "Connected" : "Not Connected"}
        </span>
      </div>
      <p className="text-xs text-foreground/70 ml-9">
        Connect your LeetCode account to sync problem-solving stats for
        hireability analysis.
      </p>

      <div className="space-y-3 ml-9">
        {!isConnected ? (
          <div className="space-y-3">
            <div className="flex items-start gap-3 flex-1">
              <CrossCircledIcon className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
              <div className="space-y-3 flex-1">
                <div>
                  <p className="text-foreground font-medium">Not Connected</p>
                  <p className="text-sm text-foreground/70">
                    Enter your LeetCode username to connect and sync your
                    problem-solving stats.
                  </p>
                </div>

                <div className="space-y-2 max-w-md">
                  <Label htmlFor="leetcode-username">LeetCode Username</Label>
                  <div className="flex gap-2">
                    <Input
                      id="leetcode-username"
                      placeholder="Enter your LeetCode username"
                      value={leetcodeUsername}
                      onChange={(e) => setLeetcodeUsername(e.target.value)}
                      disabled={isConnecting}
                      className="flex-1"
                    />
                    <Button
                      onClick={handleConnect}
                      disabled={isConnecting || !leetcodeUsername.trim()}
                      className="bg-[#00AA00] text-white hover:bg-[#00CC00] flex-shrink-0"
                    >
                      {isConnecting ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Connecting...
                        </>
                      ) : (
                        "Connect"
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    We'll fetch your public LeetCode profile and problem-solving
                    statistics.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 flex-1">
                <CheckCircledIcon className="h-5 w-5 text-[#00AA00] mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-foreground font-medium">Connected</p>
                  <p className="text-sm text-foreground/70">
                    Username:{" "}
                    <span className="font-mono">{user?.leetcodeUsername}</span>
                  </p>
                </div>
              </div>

              <Button
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                variant="outline"
                className="flex-shrink-0"
              >
                {isDisconnecting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                    Disconnecting...
                  </>
                ) : (
                  "Disconnect"
                )}
              </Button>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-medium text-foreground">
                Connected Features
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
                  <span>Hireability analysis</span>
                </div>
                {syncStatus?.leetcode?.tier === "premium" && (
                  <>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                      <span>Recent submissions</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircledIcon className="h-4 w-4 text-[#00AA00] flex-shrink-0" />
                      <span>Premium analytics</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
