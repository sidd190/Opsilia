"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProjectList } from "@/components/projects/project-list";
import { Button, Card, CardContent } from "@repo/ui";
import { GitHubLogoIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import dynamic from "next/dynamic";

// Code split heavy components
const ProjectForm = dynamic(
  () =>
    import("@/components/projects/project-form").then((mod) => ({
      default: mod.ProjectForm,
    })),
  {
    loading: () => <div className="text-white">Loading form...</div>,
  },
);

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
import { type Project } from "@repo/types";
import { isGitHubConnected } from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";

export default function DeveloperProjectsPage() {
  const { user } = useAuth();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  const handleCreateProject = () => {
    setSelectedProject(null);
    setShowCreateForm(true);
  };

  const handleEditProject = (project: Project) => {
    setSelectedProject(project);
    setShowEditForm(true);
  };

  const handleViewProject = () => {
    // Navigation is handled in ProjectCard component
  };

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
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* GitHub Status Banner */}
        {!isConnected && (
          <Card className="bg-blue-500/10 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <InfoCircledIcon className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h3 className="text-blue-400 font-semibold mb-1">
                    {GITHUB_CONSTANTS.TOAST.NOT_CONNECTED.title}
                  </h3>
                  <p className="text-gray-300 text-sm mb-3">
                    Connect your GitHub account to import repositories, sync
                    project data, and showcase your work automatically.
                  </p>
                  <Button
                    onClick={() => router.push(GITHUB_CONSTANTS.PROFILE_ROUTE)}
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
            onCreateProject={handleCreateProject}
            onEditProject={handleEditProject}
            onViewProject={handleViewProject}
            onBulkImportFromGitHub={handleBulkImportFromGitHub}
          />
        </ErrorBoundary>

        {/* Dialogs */}
        <ProjectForm
          open={showCreateForm}
          onOpenChange={setShowCreateForm}
          mode="create"
        />

        <ProjectForm
          open={showEditForm}
          onOpenChange={setShowEditForm}
          project={selectedProject}
          mode="edit"
        />

        <BulkImportDialogue
          open={showBulkImport}
          onOpenChange={setShowBulkImport}
        />
      </div>
    </div>
  );
}
