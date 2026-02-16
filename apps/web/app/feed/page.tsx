import { redirect } from "next/navigation";
import { getCurrentWeek } from "@repo/utils";

export default async function FeedRedirectPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  try {
    // Fetch current week feed to get the year and week from backend
    const response = await fetch(
      `${apiUrl}/api/opsilia-project-feed/feed/current?page=1`,
      {
        cache: "no-store",
      },
    );

    if (response.ok) {
      const data = await response.json();
      // Extract year and week from the first project (if any)
      if (data.projects && data.projects.length > 0) {
        const { weekYear, weekNumber } = data.projects[0];
        redirect(`/feed/${weekYear}/week/${weekNumber}`);
      }
    }
  } catch (error) {
    console.error("Failed to fetch current week from API:", error);
  }

  // Fallback: calculate current week using ISO 8601 standard
  const { year, week } = getCurrentWeek();
  redirect(`/feed/${year}/week/${week}`);
}
