import { notFound } from "next/navigation";
import { Metadata } from "next";
import { profileApi } from "@/lib/api/profile";
import { PublicProfileClient } from "@/components/profile/public-profile-client";

interface PageProps {
  params: Promise<{
    username: string;
  }>;
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;

  // Validate username parameter
  if (!username) {
    notFound();
  }

  // Use client component with React Query hooks for client-side caching
  return <PublicProfileClient username={username} />;
}

// Generate metadata for SEO
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;

  // Validate username parameter
  if (!username) {
    return {
      title: "Profile Not Found | Opsilia",
      description: "The requested profile could not be found on Opsilia.",
    };
  }

  try {
    const profile = await profileApi.getPublicProfileByUsername(username);

    if (!profile) {
      return {
        title: "Profile Not Found | Opsilia",
        description: "The requested profile could not be found on Opsilia.",
      };
    }

    return {
      title: `${profile.name || profile.username} | Opsilia`,
      description:
        profile.bio ||
        `View ${profile.name || profile.username}'s profile on Opsilia`,
      openGraph: {
        type: "profile",
        title: profile.name || profile.username,
        description:
          profile.bio ||
          `View ${profile.name || profile.username}'s developer profile`,
        images: profile.avatar ? [profile.avatar] : [],
        url: `https://opsilia.com/${profile.username}`,
      },
      twitter: {
        card: "summary",
        title: profile.name || profile.username,
        description: profile.bio || undefined,
        images: profile.avatar ? [profile.avatar] : [],
      },
    };
  } catch {
    return {
      title: "Profile Not Found | Opsilia",
      description: "The requested profile could not be found on Opsilia.",
    };
  }
}

// Enable static generation for better performance
// Note: Using no-store in the API call to avoid caching deleted users
export const revalidate = 60; // Revalidate every minute (reduced from 1 hour)
