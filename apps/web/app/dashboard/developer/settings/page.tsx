"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DeveloperSettingsPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to public profile settings by default
    router.replace("/dashboard/developer/settings/public-profile");
  }, [router]);

  return null;
}
