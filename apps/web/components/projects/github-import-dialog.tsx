"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Input,
  Label,
  Checkbox,
  Separator,
  Card,
  CardContent,
} from "@repo/ui";
import { GitHubLogoIcon, CrossCircledIcon } from "@radix-ui/react-icons";
import { useImportFromGitHub } from "@/lib/hooks/use-projects";
import { useGitHubRepositories } from "@/lib/hooks/use-github";
import { useAuth } from "@/contexts/auth-context";
import { type GitHubRepository } from "@/lib/api/github";

interface GitHubImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GitHubImportDialog({
  open,
  onOpenChange,
}: GitHubImportDialogProps) {
  const { user } = useAuth();
  const router = useRouter();

  const [selectedRepo, setSelectedRepo] = useState<GitHubRepository | null>(
    null,
  );
  const [customName, setCustomName] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [importReadme, setImportReadme] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const importFromGitHub = useImportFromGitHub();

  // Check if GitHub is connected
  const isGitHubConnected = !!user?.githubId || !!user?.githubUsername;

  // Use TanStack Query for GitHub repositories - only if connected
  const {
    data: repositoriesResponse,
    isLoading: isLoadingRepos,
    error: reposError,
    refetch: refetchRepositories,
  } = useGitHubRepositories(
    {
      page: 1,
      per_page: 50,
      sort: "updated",
    },
    {
      enabled: isGitHubConnected, // Only fetch if GitHub is connected
    },
  );

  const repositories = repositoriesResponse?.repos || [];

  const handleImport = async () => {
    if (!selectedRepo) return;

    setIsSubmitting(true);
    try {
      await importFromGitHub.mutateAsync({
        repositoryId: selectedRepo.id,
        repositoryName: selectedRepo.name,
        owner: selectedRepo.fullName.split("/")[0] || "",
        customName: customName || undefined,
        customDescription: customDescription || undefined,
        importReadme: importReadme,
      });

      handleClose();
    } catch {
      // Error handling is done in the mutation hook
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setSelectedRepo(null);
    setCustomName("");
    setCustomDescription("");
    setImportReadme(true);
  };

  // Add error boundary protection
  if (!user) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-800">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <GitHubLogoIcon className="h-5 w-5" />
            Import from GitHub
          </DialogTitle>
        </DialogHeader>

        {!isGitHubConnected ? (
          <div className="space-y-6">
            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <GitHubLogoIcon className="h-12 w-12 text-white mx-auto" />
                  <div>
                    <h3 className="text-white font-semibold mb-2">
                      Connect your GitHub account
                    </h3>
                    <p className="text-white text-sm">
                      To import repositories from GitHub, you need to connect
                      your GitHub account first.
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      onOpenChange(false);
                      router.push("/dashboard/developer/profile");
                    }}
                    className="w-full bg-[#238636] hover:bg-[#2ea043] text-white"
                  >
                    <GitHubLogoIcon className="h-4 w-4 mr-2" />
                    Connect GitHub Account
                  </Button>
                </div>
              </CardContent>
            </Card>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-white border-white hover:bg-white hover:text-black"
              >
                Cancel
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Repository Selection */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">
                  Select Repository
                </h3>
                <Button
                  type="button"
                  onClick={() => refetchRepositories()}
                  disabled={isLoadingRepos}
                  variant="outline"
                  size="sm"
                  className="text-white border-white hover:bg-white hover:text-black"
                >
                  {isLoadingRepos ? "Loading..." : "Refresh"}
                </Button>
              </div>

              {reposError ? (
                <div className="text-center py-8">
                  <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-6">
                    <CrossCircledIcon className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <h3 className="text-red-400 font-semibold mb-2">
                      Failed to Load Repositories
                    </h3>
                    <p className="text-gray-300 text-sm mb-4">
                      {reposError.message?.includes("GitHub not connected")
                        ? "Your GitHub account appears to be disconnected. Please reconnect to continue."
                        : "Unable to fetch your GitHub repositories. This might be due to a connection issue or expired permissions."}
                    </p>
                    <div className="flex gap-2 justify-center">
                      <Button
                        onClick={() => {
                          onOpenChange(false);
                          router.push("/dashboard/developer/profile");
                        }}
                        className="bg-[#238636] hover:bg-[#2ea043] text-white"
                      >
                        <GitHubLogoIcon className="h-4 w-4 mr-2" />
                        Reconnect GitHub
                      </Button>
                      <Button
                        onClick={() => refetchRepositories()}
                        variant="outline"
                        className="text-white border-white hover:bg-white hover:text-black"
                      >
                        Try Again
                      </Button>
                    </div>
                  </div>
                </div>
              ) : isLoadingRepos ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-gray-800 border border-gray-700 rounded-lg p-4 animate-pulse"
                    >
                      <div className="h-4 bg-gray-700 rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-gray-700 rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : Array.isArray(repositories) && repositories.length > 0 ? (
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {Array.isArray(repositories)
                    ? repositories.map((repo) => (
                        <div
                          key={repo.id}
                          onClick={() => setSelectedRepo(repo)}
                          className={`cursor-pointer border rounded-lg p-4 transition-colors ${
                            selectedRepo?.id === repo.id
                              ? "bg-blue-500/20 border-blue-500"
                              : "bg-gray-800 border-gray-700 hover:border-gray-600"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="text-white font-medium">
                                {repo.name}
                              </h4>
                              <p className="text-gray-300 text-sm mt-1 line-clamp-2">
                                {repo.description || "No description"}
                              </p>
                              <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                                {repo.language && (
                                  <span className="flex items-center gap-1">
                                    <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                                    {repo.language}
                                  </span>
                                )}
                                <span>⭐ {repo.stars}</span>
                                <span>🍴 {repo.forks}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    : null}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-400">
                  No repositories found
                </div>
              )}
            </div>

            {selectedRepo && (
              <>
                <Separator className="bg-gray-700" />

                {/* Customization Options */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-white">
                    Import Options
                  </h3>

                  <div>
                    <Label htmlFor="customName" className="text-white">
                      Custom Project Name (Optional)
                    </Label>
                    <Input
                      id="customName"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder={selectedRepo.name}
                      className="bg-gray-800 border-gray-700 text-white"
                    />
                    <p className="text-white text-xs mt-1">
                      Leave empty to use repository name: {selectedRepo.name}
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="customDescription" className="text-white">
                      Custom Description (Optional)
                    </Label>
                    <Input
                      id="customDescription"
                      value={customDescription}
                      onChange={(e) => setCustomDescription(e.target.value)}
                      placeholder={selectedRepo.description || "No description"}
                      className="bg-gray-800 border-gray-700 text-white"
                    />
                    <p className="text-white text-xs mt-1">
                      Leave empty to use repository description
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="importReadme"
                      checked={importReadme}
                      onCheckedChange={(checked) =>
                        setImportReadme(checked === true)
                      }
                      className="border-gray-600"
                    />
                    <Label
                      htmlFor="importReadme"
                      className="text-white text-sm"
                    >
                      Import README content
                    </Label>
                  </div>
                </div>
              </>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
                className="text-white border-white hover:bg-white hover:text-black"
              >
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={isSubmitting || !selectedRepo}
              >
                {isSubmitting ? "Importing..." : "Import Project"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
