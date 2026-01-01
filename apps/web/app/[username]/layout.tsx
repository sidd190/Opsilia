"use client";

import { useAuth } from "@/contexts/auth-context";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Header } from "@/components/dashboard/header";
import { LandingHeader } from "@/components/landing/header";
import { SidebarProvider } from "@/contexts/sidebar-context";
import { Sidebar } from "@/components/dashboard/sidebar";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";

export default function UsernameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const params = useParams();
  const username = params?.username as string;

  // Check if user is viewing their own profile (from auth context)
  const isOwnProfile = useMemo(
    () =>
      !isLoading &&
      user &&
      username &&
      user.username?.toLowerCase() === username.toLowerCase(),
    [user, username, isLoading],
  );

  // Show dashboard header if logged in and viewing own profile
  // Script in root layout hides landing header immediately if it's user's profile
  if (isOwnProfile) {
    return (
      <SidebarProvider>
        <div className="min-h-screen bg-background relative">
          <div className="flex flex-col min-h-screen">
            <Header />
            <EmailVerificationBanner />
            <main className="flex-1 overflow-auto">{children}</main>
          </div>
          <Sidebar />
        </div>
      </SidebarProvider>
    );
  }

  // Show landing header for public profiles (not logged in or viewing someone else's profile)
  // Script in root layout hides this immediately if it's user's own profile
  return (
    <div className="min-h-screen flex flex-col" data-landing-header>
      <LandingHeader />
      <main className="flex-1">{children}</main>
    </div>
  );
}
