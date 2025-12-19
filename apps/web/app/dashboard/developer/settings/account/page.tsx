"use client";

import { useAuth } from "@/contexts/auth-context";
import { useConnectGitHub, useDisconnectGitHub } from "@/lib/hooks/use-github";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "@repo/ui";
import {
  GitHubLogoIcon,
  CheckCircledIcon,
  CrossCircledIcon,
} from "@radix-ui/react-icons";
import { isGitHubConnected as checkGitHubConnection } from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";

export default function AccountSettingsPage() {
  const { user } = useAuth();
  const connectGitHub = useConnectGitHub();
  const disconnectGitHub = useDisconnectGitHub();

  // GitHub connection status
  const isGitHubConnected = checkGitHubConnection(user);
  const isConnecting = connectGitHub.isPending;
  const isDisconnecting = disconnectGitHub.isPending;

  const handleConnectGitHub = () => {
    connectGitHub.mutate();
  };

  const handleDisconnectGitHub = () => {
    if (
      confirm(
        "Are you sure you want to disconnect your GitHub account? This will remove access to your repositories.",
      )
    ) {
      disconnectGitHub.mutate();
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-1">Account</h2>
        <p className="text-gray-400 text-sm">
          Manage account-related settings like security, sessions, and email
          preferences.
        </p>
      </div>

      {/* GitHub Integration Card */}
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <GitHubLogoIcon className="h-5 w-5" />
            GitHub Integration
            <Badge
              variant={isGitHubConnected ? "default" : "secondary"}
              className={
                isGitHubConnected
                  ? "bg-green-500/10 text-green-400"
                  : "bg-red-500/10 text-red-400"
              }
            >
              {isGitHubConnected ? "Connected" : "Not Connected"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isGitHubConnected ? (
                <>
                  <CheckCircledIcon className="h-5 w-5 text-green-500" />
                  <div>
                    <p className="text-white font-medium">Connected</p>
                    <p className="text-gray-400 text-sm">
                      {user?.githubUsername
                        ? `@${user.githubUsername}`
                        : "GitHub account connected"}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <CrossCircledIcon className="h-5 w-5 text-red-500" />
                  <div>
                    <p className="text-white font-medium">Not Connected</p>
                    <p className="text-gray-400 text-sm">
                      Connect your GitHub account to import repositories.
                    </p>
                  </div>
                </>
              )}
            </div>

            {isGitHubConnected ? (
              <Button
                onClick={handleDisconnectGitHub}
                variant="outline"
                disabled={isDisconnecting}
                className="text-red-400 border-red-400 hover:bg-red-400 hover:text-white"
              >
                {isDisconnecting ? "Disconnecting..." : "Disconnect"}
              </Button>
            ) : (
              <Button
                onClick={handleConnectGitHub}
                disabled={isConnecting}
                className={GITHUB_CONSTANTS.BUTTON_CLASSES}
              >
                <GitHubLogoIcon className="h-4 w-4 mr-2" />
                {isConnecting ? "Connecting..." : "Connect GitHub"}
              </Button>
            )}
          </div>

          {isGitHubConnected && (
            <div className="bg-gray-800 rounded-lg p-4">
              <h4 className="text-white font-medium mb-2">
                Connected Features
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <CheckCircledIcon className="h-4 w-4 text-green-500" />
                  Import repositories
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <CheckCircledIcon className="h-4 w-4 text-green-500" />
                  Sync project data
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <CheckCircledIcon className="h-4 w-4 text-green-500" />
                  Display repository stats
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <CheckCircledIcon className="h-4 w-4 text-green-500" />
                  Auto-update project info
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
