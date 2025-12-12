"use client";

import { useState, useMemo } from "react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@repo/ui";
import {
  MagnifyingGlassIcon,
  PlusIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";
import { ProjectCard } from "./project-card";
import { useProjects } from "@/lib/hooks/use-projects";
import { useAuth } from "@/contexts/auth-context";
import { type Project } from "@repo/types";

interface ProjectListProps {
  userId?: string;
  onCreateProject?: () => void;
  onEditProject?: (project: Project) => void;
  onViewProject?: (project: Project) => void;
  onImportFromGitHub?: () => void;
  onBulkImportFromGitHub?: () => void;
}

export function ProjectList({
  userId,
  onCreateProject,
  onEditProject,
  onViewProject,
  onImportFromGitHub,
  onBulkImportFromGitHub,
}: ProjectListProps) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("all");
  const [search, setSearch] = useState("");

  const limit = 12;
  const isOwnProjects = userId === user?.id;

  // Build query parameters
  const queryParams = useMemo(() => {
    const params: {
      page: number;
      limit: number;
      userId?: string;
      status?: string;
    } = { page, limit };
    if (userId) params.userId = userId;
    if (status !== "all") params.status = status;
    return params;
  }, [page, limit, userId, status]);

  const {
    data: projectsResponse,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useProjects(queryParams);

  // Client-side search filtering
  const filteredProjects = useMemo(() => {
    if (!projectsResponse?.data) return [];

    if (!search.trim()) return projectsResponse.data;

    const searchLower = search.toLowerCase();
    return projectsResponse.data.filter(
      (project) =>
        project.name.toLowerCase().includes(searchLower) ||
        project.description?.toLowerCase().includes(searchLower) ||
        project.languages.some((lang) =>
          lang.toLowerCase().includes(searchLower),
        ) ||
        project.technologies.some((tech) =>
          tech.toLowerCase().includes(searchLower),
        ),
    );
  }, [projectsResponse?.data, search]);

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    setPage(1); // Reset to first page when filtering
  };

  const handleNextPage = () => {
    if (projectsResponse?.meta && page < projectsResponse.meta.totalPages) {
      setPage(page + 1);
    }
  };

  const handlePrevPage = () => {
    if (page > 1) {
      setPage(page - 1);
    }
  };

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-400 text-lg mb-4">Failed to load projects</div>
        <p className="text-white mb-6">
          {error instanceof Error ? error.message : "Something went wrong"}
        </p>
        <Button
          onClick={() => refetch()}
          variant="outline"
          className="text-white border-white hover:bg-white hover:text-black"
        >
          <ReloadIcon className="h-4 w-4 mr-2" />
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-6 mb-8">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">
              {isOwnProjects ? "My Projects" : "Projects"}
            </h1>
            {projectsResponse?.meta && (
              <p className="text-white text-lg">
                {projectsResponse.meta.total} project
                {projectsResponse.meta.total !== 1 ? "s" : ""} found
              </p>
            )}
          </div>

          {isOwnProjects && (
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button
                onClick={onCreateProject}
                size="lg"
                className="flex items-center gap-2"
              >
                <PlusIcon className="h-5 w-5" />
                Create Project
              </Button>
              <div className="flex gap-2">
                <Button
                  onClick={onImportFromGitHub}
                  variant="outline"
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-black"
                >
                  <svg
                    className="h-4 w-4 mr-2"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                  </svg>
                  Import
                </Button>
                <Button
                  onClick={onBulkImportFromGitHub}
                  variant="outline"
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-black"
                >
                  <svg
                    className="h-4 w-4 mr-2"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                  </svg>
                  Bulk Import
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-white" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-gray-900 border-gray-700 text-white"
          />
        </div>

        <Select value={status} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-full sm:w-48 bg-gray-900 border-gray-700 text-white">
            <SelectValue
              placeholder="Filter by status"
              className="text-white"
            />
          </SelectTrigger>
          <SelectContent className="bg-gray-900 border-gray-700">
            <SelectItem value="all" className="text-white">
              All Status
            </SelectItem>
            <SelectItem value="ACTIVE" className="text-white">
              Active
            </SelectItem>
            <SelectItem value="COMPLETED" className="text-white">
              Completed
            </SelectItem>
            <SelectItem value="ARCHIVED" className="text-white">
              Archived
            </SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="shrink-0 text-white border-white hover:bg-white hover:text-black"
        >
          <ReloadIcon
            className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-gray-900 border border-gray-800 rounded-lg p-6"
            >
              <Skeleton className="h-6 w-3/4 mb-4 bg-gray-700" />
              <Skeleton className="h-4 w-full mb-2 bg-gray-700" />
              <Skeleton className="h-4 w-2/3 mb-4 bg-gray-700" />
              <div className="flex gap-2 mb-4">
                <Skeleton className="h-6 w-16 bg-gray-700" />
                <Skeleton className="h-6 w-20 bg-gray-700" />
              </div>
              <Skeleton className="h-9 w-full bg-gray-700" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredProjects.length === 0 && (
        <div className="text-center py-12">
          <div className="text-gray-200 text-lg mb-4">
            {search ? "No projects match your search" : "No projects found"}
          </div>
          <p className="text-gray-300 mb-6">
            {isOwnProjects
              ? "Start by creating your first project or importing from GitHub."
              : "Check back later for new projects."}
          </p>
          {isOwnProjects && !search && (
            <div className="flex gap-3 justify-center">
              <Button onClick={onCreateProject}>
                <PlusIcon className="h-4 w-4 mr-2" />
                Create Project
              </Button>
              <Button
                onClick={onImportFromGitHub}
                variant="outline"
                className="text-white border-white hover:bg-white hover:text-black"
              >
                Import from GitHub
              </Button>
              <Button
                onClick={onBulkImportFromGitHub}
                variant="outline"
                className="text-white border-white hover:bg-white hover:text-black"
              >
                Bulk Import
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Projects Grid */}
      {!isLoading && filteredProjects.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={onEditProject}
                onView={onViewProject}
              />
            ))}
          </div>

          {/* Pagination */}
          {projectsResponse?.meta && projectsResponse.meta.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-200">
                Page {projectsResponse.meta.page} of{" "}
                {projectsResponse.meta.totalPages} (
                {projectsResponse.meta.total} total)
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handlePrevPage}
                  disabled={page === 1 || isFetching}
                  className="text-white border-white hover:bg-white hover:text-black"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  onClick={handleNextPage}
                  disabled={
                    page >= projectsResponse.meta.totalPages || isFetching
                  }
                  className="text-white border-white hover:bg-white hover:text-black"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
