"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectFeedApi } from "@/lib/api/project-feed";
import { Card, Button } from "@repo/ui";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

export default function MyFeedProjectsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: projects, isLoading } = useQuery({
    queryKey: ["my-projects"],
    queryFn: () => projectFeedApi.getMyProjects(),
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (projectId: string) => projectFeedApi.deleteProject(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-projects"] });
      setDeletingId(null);
    },
    onError: (error: any) => {
      console.error("Failed to delete project:", error);
      alert(error.response?.data?.message || "Failed to delete project");
      setDeletingId(null);
    },
  });

  const handleDelete = (projectId: string, projectTitle: string) => {
    if (
      confirm(
        `Are you sure you want to delete "${projectTitle}"? This action cannot be undone.`,
      )
    ) {
      deleteMutation.mutate(projectId);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">My Feed Projects</h1>
        </div>
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">My Feed Projects</h1>
        <Button
          onClick={() =>
            router.push("/dashboard/developer/project-feed/submit")
          }
        >
          Submit New Project
        </Button>
      </div>

      {!projects || projects.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-gray-400 mb-4">
            You haven't submitted any projects to the weekly feed yet.
          </p>
          <Button
            onClick={() =>
              router.push("/dashboard/developer/project-feed/submit")
            }
          >
            Submit Your First Project
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4">
          {projects.map((project: any) => (
            <Card key={project.id} className="p-4 bg-[#1a1a1a] border-gray-800">
              <div className="flex justify-between items-start">
                <div className="flex gap-4 flex-1">
                  {project.logoUrl && (
                    <img
                      src={project.logoUrl}
                      alt={project.title}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold mb-1">
                      {project.title}
                    </h3>
                    {project.tagline && (
                      <p className="text-gray-400 text-sm mb-2">
                        {project.tagline}
                      </p>
                    )}
                    <p className="text-gray-500 text-sm">
                      Week {project.weekNumber}, {project.weekYear} •{" "}
                      {project.upvotesCount} votes
                      {project.weeklyRank && ` • Rank #${project.weeklyRank}`}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      router.push(
                        `/${project.user.username}/feed/${project.slug}`,
                      )
                    }
                  >
                    View
                  </Button>
                  <Button
                    onClick={() =>
                      router.push(
                        `/dashboard/developer/feed-projects/${project.id}/edit`,
                      )
                    }
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleDelete(project.id, project.title)}
                    disabled={deleteMutation.isPending}
                    className="text-red-500 hover:text-red-600 border-red-500/50 hover:border-red-600"
                  >
                    {deleteMutation.isPending && deletingId === project.id
                      ? "Deleting..."
                      : "Delete"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
