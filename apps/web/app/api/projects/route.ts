import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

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

    // Extract user ID from JWT token
    const token = authHeader.replace("Bearer ", "");
    let userId: string;

    try {
      const decoded = jwt.decode(token) as any;
      userId = decoded?.sub;

      if (!userId) {
        return NextResponse.json({ error: "Invalid token" }, { status: 401 });
      }
    } catch (error) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    // Call the backend API with userId filter
    const response = await fetch(
      `${API_BASE_URL}/api/projects?userId=${userId}&limit=100`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    const data = await response.json();

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Projects API error:", error);
    return NextResponse.json(
      { error: "Failed to get projects" },
      { status: 500 },
    );
  }
}
