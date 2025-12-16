import { ProjectDetail } from "@/components/projects/project-detail";

interface ProjectPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params;

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto">
        <ProjectDetail projectId={id} />
      </div>
    </div>
  );
}
