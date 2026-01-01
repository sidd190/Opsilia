import { notFound } from "next/navigation";
import { Metadata } from "next";
import { type Project } from "@repo/types";
import { getPublicProjectByUsernameAndId } from "@/lib/api/projects";
import { PublicProjectDetail } from "@/components/projects/public-project-detail";

interface PageProps {
  params: Promise<{
    username: string;
    id: string;
  }>;
}

export default async function PublicProjectPage({ params }: PageProps) {
  const { username, id } = await params;

  if (!username || !id) {
    notFound();
  }

  try {
    const project = await getPublicProjectByUsernameAndId(username, id);

    if (!project) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <PublicProjectDetail
            project={project as Project & {
              user?: {
                id: string;
                name: string | null;
                username: string | null;
                avatar: string | null;
              };
              readme?: string | null;
            }}
            username={username}
          />
        </div>
      </div>
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 404
    ) {
      notFound();
    }
    // For non-404 errors (server errors, network failures, etc.), throw to trigger error boundary
    console.error("Error fetching public project:", error);
    throw error;
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username, id } = await params;

  try {
    const project = await getPublicProjectByUsernameAndId(username, id);

    if (!project) {
      return {
        title: "Project Not Found | Opsilia",
      };
    }

    return {
      title: `${project.name} by ${username} | Opsilia`,
      description: project.description || `View ${project.name} on Opsilia`,
      openGraph: {
        title: project.name,
        description: project.description || "",
        type: "website",
        images:
          project.images && project.images.length > 0 && project.images[0]
            ? [{ url: project.images[0] }]
            : [],
      },
    };
  } catch {
    return {
      title: "Project Not Found | Opsilia",
    };
  }
}

