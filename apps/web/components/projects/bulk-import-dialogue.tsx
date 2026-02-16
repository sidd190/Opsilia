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
} from "@repo/ui";
import { GitHubLogoIcon } from "@radix-ui/react-icons";
import { githubApi, type GitHubRepository } from "../../lib/api/github";
import { useBulkImportFromGitHub } from "../../lib/hooks/use-projects";
import { useAuth } from "@/contexts/auth-context";
import {
  isGitHubConnected,
  isGitHubConnectionError,
  extractErrorMessage,
} from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";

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

    // Only select repos that are not already imported
    const selectableRepoIds = new Set(
      reposData.repos
        .filter((repo: GitHubRepository) => !repo.isImported)
        .map((repo: GitHubRepository) => repo.id),
    );
    setSelectedRepos(selectableRepoIds);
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
      .filter((repo: GitHubRepository) => selectedRepos.has(repo.id))
      .map((repo: GitHubRepository) => ({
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
      <DialogContent className="max-w-3xl p-0 gap-0 max-h-[90vh] overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-foreground text-xl font-semibold mb-2">
            Import from GitHub
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Select repositories to import as projects. Only public, non-fork,
            non-archived repositories are shown.
          </DialogDescription>
        </div>

        <div
          className="overflow-y-auto px-6 py-4"
          style={{ maxHeight: "calc(90vh - 200px)" }}
        >
          {!isConnected ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center space-y-4 max-w-md">
                <div className="w-16 h-16 mx-auto rounded-full bg-muted/50 flex items-center justify-center">
                  <GitHubLogoIcon className="h-8 w-8 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="text-foreground font-semibold mb-2">
                    {GITHUB_CONSTANTS.TOAST.CONNECTION_REQUIRED.title}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {GITHUB_CONSTANTS.TOAST.CONNECTION_REQUIRED.description}
                  </p>
                </div>
                <Button
                  onClick={() => {
                    onOpenChange(false);
                    router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
                  }}
                  className="bg-[#00AA00] hover:bg-[#00CC00] text-foreground"
                >
                  <GitHubLogoIcon className="h-4 w-4 mr-2" />
                  Connect GitHub Account
                </Button>
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner className="w-6 h-6 text-muted-foreground" />
              <span className="ml-3 text-muted-foreground">
                Loading repositories...
              </span>
            </div>
          ) : reposError ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center space-y-4 max-w-md">
                <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-red-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-foreground font-semibold mb-2">
                    Failed to Load Repositories
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {isGitHubConnectionError(reposError)
                      ? "Your GitHub account appears to be disconnected. Please reconnect to continue."
                      : "Unable to fetch your GitHub repositories. This might be due to a connection issue or expired permissions."}
                  </p>
                </div>
                <Button
                  onClick={() => {
                    onOpenChange(false);
                    router.push(GITHUB_CONSTANTS.PROFILE_ROUTE);
                  }}
                  className="bg-[#00AA00] hover:bg-[#00CC00] text-foreground"
                >
                  <GitHubLogoIcon className="h-4 w-4 mr-2" />
                  Reconnect GitHub
                </Button>
              </div>
            </div>
          ) : repos.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center space-y-2">
                <p className="text-muted-foreground">
                  No repositories available to import.
                </p>
                <p className="text-muted-foreground text-sm">
                  All your repositories have been imported or don't meet the
                  import criteria.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={repos.length === 0}
                    className="h-8 text-xs"
                  >
                    Select All
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDeselectAll}
                    disabled={selectedRepos.size === 0}
                    className="h-8 text-xs"
                  >
                    Deselect All
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground">
                  {selectedRepos.size} of {repos.length} selected
                </div>
              </div>

              <div className="rounded-md border border-border divide-y divide-border">
                {repos.map((repo: GitHubRepository) => {
                  const isDisabled = repo.isImported;

                  return (
                    <div
                      key={repo.id}
                      className={`flex items-start gap-3 p-4 ${
                        isDisabled
                          ? "opacity-50 cursor-not-allowed bg-muted/20"
                          : "hover:bg-muted/50 cursor-pointer"
                      }`}
                      onClick={() => !isDisabled && handleRepoToggle(repo.id)}
                    >
                      <Checkbox
                        checked={selectedRepos.has(repo.id)}
                        onCheckedChange={() =>
                          !isDisabled && handleRepoToggle(repo.id)
                        }
                        disabled={isDisabled}
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h4 className="font-medium text-sm text-foreground truncate">
                            {repo.fullName}
                          </h4>
                          {repo.language && (
                            <Badge variant="secondary" className="text-xs h-5">
                              {repo.language}
                            </Badge>
                          )}
                          {repo.isImported && (
                            <Badge
                              variant="secondary"
                              className="text-xs h-5 bg-yellow-500/10 text-yellow-600 dark:text-yellow-500 border-yellow-500/20"
                            >
                              Already imported
                            </Badge>
                          )}
                        </div>
                        {repo.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                            {repo.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <svg
                              className="w-3 h-3"
                              fill="currentColor"
                              viewBox="0 0 16 16"
                            >
                              <path d="M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z" />
                            </svg>
                            {repo.stars}
                          </span>
                          <span className="flex items-center gap-1">
                            <svg
                              className="w-3 h-3"
                              fill="currentColor"
                              viewBox="0 0 16 16"
                            >
                              <path d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75v-.878a2.25 2.25 0 111.5 0v.878a2.25 2.25 0 01-2.25 2.25h-1.5v2.128a2.251 2.251 0 11-1.5 0V8.5h-1.5A2.25 2.25 0 013.5 6.25v-.878a2.25 2.25 0 111.5 0zM5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm6.75.75a.75.75 0 100-1.5.75.75 0 000 1.5zm-3 8.75a.75.75 0 100-1.5.75.75 0 000 1.5z" />
                            </svg>
                            {repo.forks}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {pagination && pagination.total_pages > 1 && (
                <div className="flex items-center justify-between pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="h-8 text-xs"
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Page {page} of {pagination.total_pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((p) => Math.min(pagination.total_pages, p + 1))
                    }
                    disabled={page === pagination.total_pages}
                    className="h-8 text-xs"
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 pb-6 pt-4 border-t border-border flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="text-foreground"
          >
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={selectedRepos.size === 0 || bulkImportMutation.isPending}
            className="bg-[#00AA00] hover:bg-[#00CC00] text-foreground disabled:opacity-50"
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
