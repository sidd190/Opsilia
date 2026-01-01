import { Metadata } from "next";
import { PublicProjectsClient } from "@/components/projects/public-projects-client";

interface PageProps {
  params: Promise<{
    username: string;
  }>;
  searchParams: Promise<{
    page?: string;
  }>;
}

export default async function PublicProjectsPage({
  params,
  searchParams,
}: PageProps) {
  const { username } = await params;
  const { page } = await searchParams;
  const parsedPage = parseInt(page || "1", 10);
  const currentPage = isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  if (!username) {
    return null;
  }

  // Use client component with React Query hooks for client-side caching
  return <PublicProjectsClient username={username} currentPage={currentPage} />;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;

  return {
    title: `Projects by ${username} | Opsilia`,
    description: `View all public projects by ${username} on Opsilia`,
  };
}

