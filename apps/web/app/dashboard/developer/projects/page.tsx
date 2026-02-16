"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProjectList } from "@/components/projects/project-list";
import { Button, Card, CardContent } from "@repo/ui";
import { GitHubLogoIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import dynamic from "next/dynamic";

// Code split bulk import component
const BulkImportDialogue = dynamic(
  () =>
    import("@/components/projects/bulk-import-dialogue").then((mod) => ({
      default: mod.BulkImportDialogue,
    })),
  {
    loading: () => <div className="text-white">Loading bulk import...</div>,
  },
);

import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { useAuth } from "@/contexts/auth-context";
import { isGitHubConnected } from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";
import { InlineSidebar } from "@/components/dashboard/sidebar";

export default function DeveloperProjectsPage() {
  const { user } = useAuth();
  const [showBulkImport, setShowBulkImport] = useState(false);

  const handleBulkImportFromGitHub = () => {
    setShowBulkImport(true);
  };

  const router = useRouter();

  if (!user) {
    return null;
  }

  // GitHub connection check (after null guard)
  const isConnected = isGitHubConnected(user);

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
      <div className="hidden lg:block lg:overflow-y-auto">
        <InlineSidebar />
      </div>

      <main className="lg:overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* GitHub Status Banner */}
            {!isConnected && (
              <Card className="bg-blue-50 border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <InfoCircledIcon className="h-5 w-5 text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <h3 className="text-blue-600 dark:text-blue-400 font-semibold mb-1">
                        {GITHUB_CONSTANTS.TOAST.NOT_CONNECTED.title}
                      </h3>
                      <p className="text-foreground/80 dark:text-gray-300 text-sm mb-3">
                        Connect your GitHub account to import repositories, sync
                        project data, and showcase your work automatically.
                      </p>
                      <Button
                        onClick={() =>
                          router.push(GITHUB_CONSTANTS.PROFILE_ROUTE)
                        }
                        className={GITHUB_CONSTANTS.BUTTON_CLASSES}
                        size="sm"
                      >
                        <GitHubLogoIcon className="h-4 w-4 mr-2" />
                        Connect GitHub Account
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <ErrorBoundary>
              <ProjectList
                userId={user.id}
                onBulkImportFromGitHub={handleBulkImportFromGitHub}
              />
            </ErrorBoundary>

            {/* Bulk Import Dialog */}
            <BulkImportDialogue
              open={showBulkImport}
              onOpenChange={setShowBulkImport}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
