"use client";

import { useAuth } from "@/contexts/auth-context";
import { ProfileSidebar } from "@/components/profile/profile-sidebar";

export default function DeveloperProfilePage() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="max-w-7xl mx-auto flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
        <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
          <ProfileSidebar />
        </aside>

        <main className="flex-1 min-w-0">
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold text-foreground dark:text-white mb-2">
                Profile
              </h1>
              <p className="text-muted-foreground dark:text-gray-400">
                View your public profile
              </p>
            </div>
            {/* Additional profile content can be added here */}
          </div>
        </main>
      </div>
    </div>
  );
}
