"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Header } from "@/components/dashboard/header";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";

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
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Header />
      {/* Email verification banner (only shows for unverified, non-dismissed users) */}
      <EmailVerificationBanner />
      <main className="flex-1 overflow-auto pb-16 lg:pb-0">{children}</main>
      <MobileBottomNav />
    </div>
  );
}
