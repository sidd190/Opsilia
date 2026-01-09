import { Metadata } from "next";
import { SearchResultsClient } from "@/components/search/search-results-client";
import { redirect } from "next/navigation";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    page?: string;
    per_page?: string;
  }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  const type = params.type || undefined;
  const page = parseInt(params.page || "1", 10);
  const perPage = parseInt(params.per_page || "20", 10);

  // Redirect if no query provided
  if (!query) {
    redirect("/");
  }

  // Validate and normalize type (default to "profiles" if not specified)
  const normalizedType =
    type === "profiles" || type === "projects" ? type : "profiles";

  // Validate page
  const normalizedPage = isNaN(page) || page < 1 ? 1 : page;

  // Validate per_page (1-100)
  const normalizedPerPage =
    isNaN(perPage) || perPage < 1 ? 20 : perPage > 100 ? 100 : perPage;

  return (
    <SearchResultsClient
      query={query}
      type={normalizedType}
      page={normalizedPage}
      perPage={normalizedPerPage}
    />
  );
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const query = params.q?.trim() || "";

  if (!query) {
    return {
      title: "Search | Opsilia",
      description: "Search profiles and projects on Opsilia",
    };
  }

  const title = `Search results for "${query}" | Opsilia`;

  return {
    title,
    description: `Search results for "${query}" on Opsilia`,
  };
}
