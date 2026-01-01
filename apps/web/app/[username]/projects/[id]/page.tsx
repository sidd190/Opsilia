import { notFound } from "next/navigation";
import { Metadata } from "next";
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
          <PublicProjectDetail project={project} username={username} />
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
    console.error("Error fetching public project:", error);
    notFound();
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username, id } = await params;

  try {
    const project = await getPublicProjectByUsernameAndId(username, id);

    return {
      title: `${project.name} by ${username} | Opsilia`,
      description: project.description || `View ${project.name} on Opsilia`,
      openGraph: {
        title: project.name,
        description: project.description || "",
        type: "website",
        images:
          project.images && project.images.length > 0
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

