"use client";

import { useAuth } from "@/contexts/auth-context";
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

  // Show loading state to prevent flash of wrong header
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  // Show dashboard header if user is logged in (regardless of whose profile they're viewing)
  if (user) {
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

  // Show landing header only when user is NOT logged in (for public profiles)
  return (
    <div className="min-h-screen flex flex-col" data-landing-header>
      <LandingHeader />
      <main className="flex-1">{children}</main>
    </div>
  );
}
