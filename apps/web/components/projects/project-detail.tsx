"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Button,
  Badge,
  Card,
  CardContent,
  CardHeader,
  Separator,
} from "@repo/ui";
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  GitHubLogoIcon,
  Pencil1Icon,
  StarIcon,
} from "@radix-ui/react-icons";
import { useProject, useDeleteProject } from "@/lib/hooks/use-projects";
import { ProjectForm } from "./project-form";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { useAuth } from "@/contexts/auth-context";

interface ProjectDetailProps {
  projectId: string;
}

export function ProjectDetail({ projectId }: ProjectDetailProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [showEditForm, setShowEditForm] = useState(false);

  const { data: project, isLoading, error } = useProject(projectId);
  const deleteProject = useDeleteProject();

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this project?")) {
      return;
    }

    try {
      await deleteProject.mutateAsync(projectId);
      router.push("/dashboard/developer/projects");
    } catch {
      // Error is handled by the mutation hook
    }
  };

  const handleEdit = () => {
    setShowEditForm(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return "bg-green-500/20 text-green-300 border-green-500/30";
      case "COMPLETED":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
      case "ARCHIVED":
        return "bg-gray-500/20 text-gray-300 border-gray-500/30";
      default:
        return "bg-gray-500/20 text-gray-300 border-gray-500/30";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-white">Loading project...</div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-400">Failed to load project</div>
          <Button
            onClick={() => router.push("/dashboard/developer/projects")}
            variant="outline"
            className="text-white border-white hover:bg-white hover:text-black"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-2" />
            Back to Projects
          </Button>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === project.userId;
  const hasLiveDemo = !!project.url;
  const hasRepository = !!project.repoUrl;
  const isGitHubProject = project.sourceType === "github";

  return (
    <ErrorBoundary>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button
            onClick={() => router.push("/dashboard/developer/projects")}
            variant="ghost"
            className="text-white hover:bg-gray-800"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-2" />
            Back to Projects
          </Button>

          {isOwner && (
            <div className="flex gap-2">
              <Button
                onClick={handleEdit}
                variant="outline"
                size="sm"
                className="text-white border-white hover:bg-white hover:text-black"
              >
                <Pencil1Icon className="h-4 w-4 mr-2" />
                Edit
              </Button>
              <Button
                onClick={handleDelete}
                variant="outline"
                size="sm"
                className="text-red-400 border-red-400 hover:bg-red-400 hover:text-white"
                disabled={deleteProject.isPending}
              >
                {deleteProject.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          )}
        </div>

        {/* Project Info */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-white">
                    {project.name}
                  </h1>
                  <Badge
                    className={`${getStatusColor(project.status)} text-sm`}
                  >
                    {project.status}
                  </Badge>
                  {project.featured && (
                    <Badge
                      variant="secondary"
                      className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                    >
                      Featured
                    </Badge>
                  )}
                </div>

                {project.description && (
                  <p className="text-gray-300 text-lg leading-relaxed max-w-4xl">
                    {project.description}
                  </p>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* GitHub Stats */}
            {isGitHubProject && (project.stars > 0 || project.forks > 0) && (
              <div className="flex items-center gap-6 p-4 bg-gray-800/50 rounded-lg">
                {project.stars > 0 && (
                  <div className="flex items-center gap-2">
                    <StarIcon className="h-5 w-5 text-yellow-400" />
                    <span className="text-white font-medium">
                      {project.stars}
                    </span>
                    <span className="text-gray-400">stars</span>
                  </div>
                )}
                {project.forks > 0 && (
                  <div className="flex items-center gap-2">
                    <svg
                      className="h-5 w-5 text-gray-400"
                      fill="currentColor"
                      viewBox="0 0 16 16"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"
                      />
                    </svg>
                    <span className="text-white font-medium">
                      {project.forks}
                    </span>
                    <span className="text-gray-400">forks</span>
                  </div>
                )}
              </div>
            )}

            {/* Tech Stack */}
            {project.languages.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-white">
                  Technologies
                </h3>
                <div className="flex flex-wrap gap-2">
                  {project.languages.map((lang) => (
                    <Badge
                      key={lang}
                      variant="outline"
                      className="bg-blue-500/20 text-blue-200 border-blue-500/30 px-3 py-1"
                    >
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <Separator className="bg-gray-700" />

            {/* Project Meta */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">Created by:</span>
                  <span className="text-white font-medium">
                    {project.user?.name || project.user?.email}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">Created:</span>
                  <span className="text-gray-200">
                    {formatDistanceToNow(new Date(project.createdAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
                {project.lastCommit && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">Last commit:</span>
                    <span className="text-gray-200">
                      {formatDistanceToNow(new Date(project.lastCommit), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {hasLiveDemo && (
                  <a
                    href={project.url!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button className="w-full flex items-center gap-2">
                      <ExternalLinkIcon className="h-4 w-4" />
                      View Live Demo
                    </Button>
                  </a>
                )}

                {hasRepository && (
                  <a
                    href={project.repoUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button
                      variant={hasLiveDemo ? "outline" : "primary"}
                      className={`w-full flex items-center gap-2 ${hasLiveDemo ? "text-white border-white hover:bg-white hover:text-black" : ""}`}
                    >
                      <GitHubLogoIcon className="h-4 w-4" />
                      {isGitHubProject ? "View on GitHub" : "View Repository"}
                    </Button>
                  </a>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Edit Form */}
        {showEditForm && (
          <ProjectForm
            open={showEditForm}
            onOpenChange={setShowEditForm}
            project={project}
            mode="edit"
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
