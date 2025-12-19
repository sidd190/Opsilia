"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Button,
  Checkbox,
  Badge,
  Spinner,
  useToast,
  Card,
  CardContent,
} from "@repo/ui";
import { GitHubLogoIcon } from "@radix-ui/react-icons";
import { githubApi } from "../../lib/api/github";
import { useBulkImportFromGitHub } from "../../lib/hooks/use-projects";
import { useAuth } from "@/contexts/auth-context";
import {
  isGitHubConnected,
  isGitHubConnectionError,
  extractErrorMessage,
} from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";

interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  url: string;
}

interface BulkImportDialogueProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkImportDialogue({
  open,
  onOpenChange,
}: BulkImportDialogueProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedRepos, setSelectedRepos] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const { toast } = useToast();

  // Check if GitHub is connected
  const isConnected = isGitHubConnected(user);

  const {
    data: reposData,
    isLoading,
    error: reposError,
  } = useQuery({
    queryKey: ["github-repos", page],
    queryFn: () => githubApi.getRepositories({ page, per_page: 20 }),
    enabled: open && isConnected,
  });

  const bulkImportMutation = useBulkImportFromGitHub();

  const handleRepoToggle = (repoId: number) => {
    const newSelected = new Set(selectedRepos);
    if (newSelected.has(repoId)) {
      newSelected.delete(repoId);
    } else {
      newSelected.add(repoId);
    }
    setSelectedRepos(newSelected);
  };

  const handleSelectAll = () => {
    if (!reposData?.repos) return;

    const allRepoIds = new Set(
      reposData.repos.map((repo: GitHubRepoItem) => repo.id),
    );
    setSelectedRepos(allRepoIds);
  };

  const handleDeselectAll = () => {
    setSelectedRepos(new Set());
  };

  const handleImport = async () => {
    if (!isConnected) {
      toast({
        ...GITHUB_CONSTANTS.TOAST.NOT_CONNECTED,
        variant: "error",
      });
      onOpenChange(false);
      router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
      return;
    }

    if (!reposData?.repos || selectedRepos.size === 0) return;

    const repositoriesToImport = reposData.repos
      .filter((repo: GitHubRepoItem) => selectedRepos.has(repo.id))
      .map((repo: GitHubRepoItem) => ({
        repositoryId: repo.id,
        repositoryName: repo.name,
        owner: repo.fullName.split("/")[0] || "",
        customName: repo.name,
        customDescription: repo.description || undefined,
        importReadme: true,
      }));

    try {
      await bulkImportMutation.mutateAsync(repositoriesToImport);
      toast({
        title: "Import Started",
        description: `Importing ${selectedRepos.size} repositories...`,
      });
      onOpenChange(false);
      setSelectedRepos(new Set());
    } catch (error: unknown) {
      if (isGitHubConnectionError(error)) {
        toast({
          ...GITHUB_CONSTANTS.TOAST.NOT_CONNECTED,
          variant: "error",
        });
        onOpenChange(false);
        router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
      } else {
        toast({
          title: "Import Failed",
          description: extractErrorMessage(
            error,
            "Failed to start bulk import. Please try again.",
          ),
          variant: "error",
        });
      }
    }
  };

  const repos = reposData?.repos || [];
  const pagination = reposData?.pagination;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-4xl h-[80vh] overflow-hidden flex flex-col bg-gray-900 border-gray-800 p-0"
        style={{ display: "flex" }}
      >
        <DialogHeader className="flex-shrink-0 px-6 pt-6 pb-4">
          <DialogTitle className="text-white">Import from GitHub</DialogTitle>
          <DialogDescription className="text-gray-300">
            Select single/multiple repositories to import as projects. Only
            public, non-fork, non-archived repositories are shown.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-hidden flex flex-col px-6 min-h-0">
          {!isConnected ? (
            <div className="space-y-6">
              <Card className="bg-gray-800 border-gray-700">
                <CardContent className="pt-6">
                  <div className="text-center space-y-4">
                    <GitHubLogoIcon className="h-12 w-12 text-white mx-auto" />
                    <div>
                      <h3 className="text-white font-semibold mb-2">
                        {GITHUB_CONSTANTS.TOAST.CONNECTION_REQUIRED.title}
                      </h3>
                      <p className="text-white text-sm">
                        {GITHUB_CONSTANTS.TOAST.CONNECTION_REQUIRED.description}
                      </p>
                    </div>
                    <Button
                      onClick={() => {
                        onOpenChange(false);
                        router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
                      }}
                      className={`w-full ${GITHUB_CONSTANTS.BUTTON_CLASSES}`}
                    >
                      <GitHubLogoIcon className="h-4 w-4 mr-2" />
                      Connect GitHub Account
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner className="w-6 h-6" />
              <span className="ml-2 text-white">Loading repositories...</span>
            </div>
          ) : reposError ? (
            <div className="text-center py-8">
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-6">
                <h3 className="text-red-400 font-semibold mb-2">
                  Failed to Load Repositories
                </h3>
                <p className="text-gray-300 text-sm mb-4">
                  {isGitHubConnectionError(reposError)
                    ? "Your GitHub account appears to be disconnected. Please reconnect to continue."
                    : "Unable to fetch your GitHub repositories. This might be due to a connection issue or expired permissions."}
                </p>
                <div className="flex gap-2 justify-center">
                  <Button
                    onClick={() => {
                      onOpenChange(false);
                      router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
                    }}
                    className={GITHUB_CONSTANTS.BUTTON_CLASSES}
                  >
                    <GitHubLogoIcon className="h-4 w-4 mr-2" />
                    Reconnect GitHub
                  </Button>
                </div>
              </div>
            </div>
          ) : !reposData ? (
            <div className="text-center py-8 text-red-400">
              Failed to load repositories. Please try again.
            </div>
          ) : repos.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              No repositories found. Make sure your GitHub account is connected.
            </div>
          ) : (
            <div className="flex flex-col h-full min-h-0">
              <div className="flex items-center justify-between mb-4 flex-shrink-0">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={repos.length === 0}
                    className="text-white border-gray-600 hover:bg-gray-800"
                  >
                    Select All
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDeselectAll}
                    disabled={selectedRepos.size === 0}
                    className="text-white border-gray-600 hover:bg-gray-800"
                  >
                    Deselect All
                  </Button>
                </div>
                <div className="text-sm text-gray-300">
                  {selectedRepos.size} of {repos.length} selected
                </div>
              </div>

              <div
                className="flex-1 min-h-0 overflow-y-auto border border-gray-700 rounded-lg bg-gray-800/50"
                style={{ height: 0 }}
              >
                <div className="space-y-2 p-4">
                  {repos.map((repo: GitHubRepoItem) => (
                    <div
                      key={repo.id}
                      className="flex items-start gap-3 p-3 border border-gray-700 rounded-lg hover:bg-gray-800 bg-gray-900/50"
                    >
                      <Checkbox
                        checked={selectedRepos.has(repo.id)}
                        onCheckedChange={() => handleRepoToggle(repo.id)}
                        className="mt-1 border-gray-600"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-sm truncate text-white">
                            {repo.fullName}
                          </h4>
                          {repo.language && (
                            <Badge
                              variant="secondary"
                              className="text-xs bg-gray-700 text-gray-200 border-gray-600"
                            >
                              {repo.language}
                            </Badge>
                          )}
                        </div>
                        {repo.description && (
                          <p className="text-sm text-gray-300 line-clamp-2">
                            {repo.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                          <span>⭐ {repo.stars}</span>
                          <span>🍴 {repo.forks}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {pagination && pagination.total_pages > 1 && (
                <div className="flex items-center justify-between mt-4 flex-shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="text-white border-gray-600 hover:bg-gray-800"
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-gray-300">
                    Page {page} of {pagination.total_pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((p) => Math.min(pagination.total_pages, p + 1))
                    }
                    disabled={page === pagination.total_pages}
                    className="text-white border-gray-600 hover:bg-gray-800"
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-shrink-0 px-6 pb-6 pt-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="text-white border-gray-600 hover:bg-gray-800"
          >
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={selectedRepos.size === 0 || bulkImportMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {bulkImportMutation.isPending ? (
              <>
                <Spinner className="w-4 h-4 mr-2" />
                Importing...
              </>
            ) : (
              `Import ${selectedRepos.size} ${selectedRepos.size !== 1 ? "Repositories" : "Repository"}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
