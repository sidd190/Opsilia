"use client";

import { useState } from "react";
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
import { githubApi } from "../../lib/api/github";
import { useBulkImportFromGitHub } from "../../lib/hooks/use-projects";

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
  const [selectedRepos, setSelectedRepos] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const { toast } = useToast();

  const { data: reposData, isLoading } = useQuery({
    queryKey: ["github-repos", page],
    queryFn: () => githubApi.getRepositories({ page, per_page: 20 }),
    enabled: open,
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
    } catch {
      toast({
        title: "Import Failed",
        description: "Failed to start bulk import. Please try again.",
        variant: "error",
      });
    }
  };

  const repos = reposData?.repos || [];
  const pagination = reposData?.pagination;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col bg-gray-900 border-gray-800">
        <DialogHeader>
          <DialogTitle className="text-white">
            Bulk Import from GitHub
          </DialogTitle>
          <DialogDescription className="text-gray-300">
            Select multiple repositories to import as projects. Only public,
            non-fork, non-archived repositories are shown.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner className="w-6 h-6" />
              <span className="ml-2 text-white">Loading repositories...</span>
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
            <>
              <div className="flex items-center justify-between mb-4">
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

              <div className="flex-1 overflow-y-auto border border-gray-700 rounded-lg bg-gray-800/50">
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
                <div className="flex items-center justify-between mt-4">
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
            </>
          )}
        </div>

        <DialogFooter>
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
              `Import ${selectedRepos.size} Repository${selectedRepos.size !== 1 ? "ies" : ""}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
