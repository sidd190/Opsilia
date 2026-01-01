"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@repo/ui";

export default function DeveloperProfilePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      // Redirect to public profile if username exists
      if (user.username) {
        router.replace(`/${user.username}`);
      }
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Show message if username is not set
  if (!user.username) {
  return (
    <div className="p-4 sm:p-6">
        <div className="max-w-2xl mx-auto text-center border border-border p-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4">
            Set Your Username
              </h1>
          <p className="text-muted-foreground mb-6">
            Your public profile will be visible after you set your username.
              </p>
          <Link href="/dashboard/developer/settings/account">
            <Button className="bg-[#00AA00] hover:bg-[#00AA00]/90 text-white">
              Set Username
            </Button>
          </Link>
          </div>
      </div>
    );
  }

  // This should not render if username exists (redirect happens in useEffect)
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-foreground">Redirecting...</div>
    </div>
  );
}
