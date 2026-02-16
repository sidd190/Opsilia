"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ProjectDetailView from "@/components/project-feed/project-detail-view";
import { projectFeedApi } from "@/lib/api/project-feed";

export default function ProjectDetailPage() {
  const params = useParams();
  const username = params.username as string;
  const slug = params.slug as string;

  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function fetchProject() {
      try {
        setLoading(true);
        // This uses apiClient which includes credentials automatically
        const data = await projectFeedApi.getProjectBySlug(username, slug);
        setProject(data);
      } catch (err) {
        console.error("Failed to fetch project:", err);
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    if (username && slug) {
      fetchProject();
    }
  }, [username, slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-muted-foreground">Loading project...</div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Project Not Found</h1>
          <p className="text-muted-foreground">
            The project you're looking for doesn't exist.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ProjectDetailView
      project={project}
      prevProject={project.prevProject || null}
      nextProject={project.nextProject || null}
    />
  );
}
