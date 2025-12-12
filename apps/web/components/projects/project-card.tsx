"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui";
import {
  ExternalLinkIcon,
  GitHubLogoIcon,
  StarIcon,
  DotsHorizontalIcon,
  Pencil1Icon,
  TrashIcon,
  EyeOpenIcon,
} from "@radix-ui/react-icons";
import { type Project } from "@repo/types";
import { useAuth } from "@/contexts/auth-context";
import { useDeleteProject } from "@/lib/hooks/use-projects";

interface ProjectCardProps {
  project: Project;
  onEdit?: (project: Project) => void;
  onView?: (project: Project) => void;
}

export function ProjectCard({ project, onEdit }: ProjectCardProps) {
  const { user } = useAuth();
  const router = useRouter();
  const deleteProject = useDeleteProject();
  const [isDeleting, setIsDeleting] = useState(false);

  const isOwner = user?.id === project.userId;
  const hasLiveDemo = !!project.url;
  const hasRepository = !!project.repoUrl;
  const isGitHubProject = project.sourceType === "github";

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this project?")) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteProject.mutateAsync(project.id);
    } finally {
      setIsDeleting(false);
    }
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

  return (
    <Card className="group hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300 border-gray-800 bg-gray-900/80 backdrop-blur-sm hover:border-gray-700 h-full flex flex-col">
      <CardHeader className="pb-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2 mb-3">
              <h3
                className="font-semibold text-white text-lg leading-tight line-clamp-2 flex-1 cursor-pointer hover:text-blue-400 transition-colors"
                onClick={() =>
                  router.push(`/dashboard/developer/projects/${project.id}`)
                }
              >
                {project.name}
              </h3>
              <div className="flex flex-col gap-1 flex-shrink-0">
                {project.featured && (
                  <Badge
                    variant="secondary"
                    className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 text-xs"
                  >
                    Featured
                  </Badge>
                )}
                <Badge className={`${getStatusColor(project.status)} text-xs`}>
                  {project.status}
                </Badge>
              </div>
            </div>

            {project.description && (
              <p className="text-white text-sm line-clamp-3 mb-4 leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          {isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="opacity-60 group-hover:opacity-100 transition-opacity text-white hover:bg-white hover:text-black"
                >
                  <DotsHorizontalIcon className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="bg-gray-900 border-gray-800"
              >
                <DropdownMenuItem
                  onClick={() =>
                    router.push(`/dashboard/developer/projects/${project.id}`)
                  }
                  className="text-white hover:bg-gray-800"
                >
                  <EyeOpenIcon className="h-4 w-4 mr-2" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onEdit?.(project)}
                  className="text-white hover:bg-gray-800"
                >
                  <Pencil1Icon className="h-4 w-4 mr-2" />
                  Edit Project
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="text-red-400 focus:text-red-300 hover:bg-gray-800"
                >
                  <TrashIcon className="h-4 w-4 mr-2" />
                  Delete Project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Tech Stack */}
        {project.languages.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {project.languages.slice(0, 3).map((lang) => (
              <Badge
                key={lang}
                variant="outline"
                className="text-xs bg-blue-500/20 text-blue-200 border-blue-500/30 px-2 py-1"
              >
                {lang}
              </Badge>
            ))}
            {project.languages.length > 3 && (
              <Badge
                variant="outline"
                className="text-xs text-white border-gray-600 px-2 py-1"
              >
                +{project.languages.length - 3}
              </Badge>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-0 flex-1 flex flex-col">
        {/* GitHub Stats */}
        {isGitHubProject && (project.stars > 0 || project.forks > 0) && (
          <div className="flex items-center gap-4 text-sm text-gray-200 mb-4 p-3 bg-gray-800/50 rounded-lg">
            {project.stars > 0 && (
              <div className="flex items-center gap-1.5">
                <StarIcon className="h-4 w-4 text-yellow-400" />
                <span className="font-medium">{project.stars}</span>
              </div>
            )}
            {project.forks > 0 && (
              <div className="flex items-center gap-1.5">
                <svg
                  className="h-4 w-4"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                >
                  <path
                    fillRule="evenodd"
                    d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"
                  />
                </svg>
                <span className="font-medium">{project.forks}</span>
              </div>
            )}
          </div>
        )}

        {/* Project Meta */}
        <div className="text-sm space-y-2 mt-auto">
          <div className="flex items-center gap-2">
            <span className="text-gray-300">By</span>
            <span className="text-white font-medium">
              {project.user?.name || project.user?.email}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-300">Created</span>
            <span className="text-gray-100">
              {formatDistanceToNow(new Date(project.createdAt), {
                addSuffix: true,
              })}
            </span>
          </div>
          {project.lastCommit && (
            <div className="flex items-center gap-2">
              <span className="text-gray-300">Last commit</span>
              <span className="text-gray-100">
                {formatDistanceToNow(new Date(project.lastCommit), {
                  addSuffix: true,
                })}
              </span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-4 mt-auto flex-shrink-0">
        <div className="flex gap-2 w-full">
          {hasLiveDemo && (
            <a
              href={project.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1"
            >
              <Button size="sm" className="w-full flex items-center gap-2">
                <ExternalLinkIcon className="h-4 w-4" />
                Live Demo
              </Button>
            </a>
          )}

          {hasRepository && (
            <a
              href={project.repoUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1"
            >
              <Button
                variant={hasLiveDemo ? "outline" : "primary"}
                size="sm"
                className={`w-full flex items-center gap-2 ${hasLiveDemo ? "text-white border-white hover:bg-white hover:text-black" : ""}`}
              >
                <GitHubLogoIcon className="h-4 w-4" />
                {isGitHubProject ? "GitHub" : "Repository"}
              </Button>
            </a>
          )}

          {!hasLiveDemo && !hasRepository && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 text-white border-white hover:bg-white hover:text-black"
              onClick={() =>
                router.push(`/dashboard/developer/projects/${project.id}`)
              }
            >
              <EyeOpenIcon className="h-4 w-4 mr-2" />
              View Details
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
