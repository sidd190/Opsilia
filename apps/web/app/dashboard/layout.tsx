"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Header } from "@/components/dashboard/header";
import { SidebarProvider } from "@/contexts/sidebar-context";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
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

  return (
    <SidebarProvider>
      <div className="min-h-screen bg-background relative">
        <div className="flex flex-col min-h-screen">
          <Header />
          {/* Email verification banner (only shows for unverified, non-dismissed users) */}
          <EmailVerificationBanner />
          <main className="flex-1 overflow-auto">{children}</main>
        </div>

        <Sidebar />
      </div>
    </SidebarProvider>
  );
}
