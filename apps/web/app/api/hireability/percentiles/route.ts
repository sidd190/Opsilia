import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.API_URL || "http://localhost:3001";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json(
        { error: "Authorization header required" },
        { status: 401 },
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const language = searchParams.get("language");
    const technology = searchParams.get("technology");
    const minGitHubActivity = searchParams.get("minGitHubActivity");
    const minLeetCodeActivity = searchParams.get("minLeetCodeActivity");

    const queryParams = new URLSearchParams();
    if (language) queryParams.append("language", language);
    if (technology) queryParams.append("technology", technology);
    if (minGitHubActivity)
      queryParams.append("minGitHubActivity", minGitHubActivity);
    if (minLeetCodeActivity)
      queryParams.append("minLeetCodeActivity", minLeetCodeActivity);

    const response = await fetch(
      `${API_BASE_URL}/api/hireability/percentiles?${queryParams.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
      },
    );

    const data = await response.json();

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Percentiles API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch percentiles" },
      { status: 500 },
    );
  }
}
