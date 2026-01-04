"use client";

import { useAuth } from "@/contexts/auth-context";
import { PublicProfile } from "@/lib/api/profile";
import { PublicProfileSidebar } from "./public-profile-sidebar";

interface PublicProfileViewProps {
  profile: PublicProfile;
}

export function PublicProfileView({ profile }: PublicProfileViewProps) {
  const { user } = useAuth();
  const isOwnProfile = user?.id === profile.id;

  return (
    <div className="p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
            {/* Sidebar - matches existing profile page layout */}
            <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
              <PublicProfileSidebar
                profile={profile}
                showEditButton={isOwnProfile}
              />
            </aside>

            {/* Main content */}
            <main className="flex-1 min-w-0">
              <div className="space-y-6">
              {/* Skills */}
              {profile.developerProfile &&
                profile.developerProfile.skills &&
                profile.developerProfile.skills.length > 0 && (
                  <div>
                    <h2 className="text-xl font-semibold text-foreground mb-3">
                      Skills
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {profile.developerProfile.skills.map((skill, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 rounded-full bg-muted text-foreground text-sm"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {/* Experience */}
              {profile.developerProfile &&
                profile.developerProfile.experience !== null &&
                profile.developerProfile.experience !== undefined && (
                  <div>
                    <h2 className="text-xl font-semibold text-foreground mb-3">
                      Experience
                    </h2>
                    <p className="text-foreground">
                      {profile.developerProfile.experience} years
                    </p>
                  </div>
                )}

              {/* Portfolio */}
              {profile.developerProfile?.portfolioUrl && (
                <div>
                  <h2 className="text-xl font-semibold text-foreground mb-3">
                    Portfolio
                  </h2>
                  <a
                    href={profile.developerProfile.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#00AA00] hover:underline"
                  >
                    View Portfolio
                  </a>
                </div>
              )}

              {/* Resume */}
              {profile.developerProfile?.resume && (
                <div>
                  <h2 className="text-xl font-semibold text-foreground mb-3">
                    Resume
                  </h2>
                  <a
                    href={profile.developerProfile.resume}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#00AA00] hover:underline"
                  >
                    View Resume
                  </a>
                </div>
              )}

              {/* Job Seeking Status */}
              {profile.developerProfile?.jobSeekingStatus && (
                <div>
                  <h2 className="text-xl font-semibold text-foreground mb-3">
                    Status
                  </h2>
                  <p className="text-foreground capitalize">
                    {profile.developerProfile.jobSeekingStatus
                      .replace(/_/g, " ")
                      .toLowerCase()}
                  </p>
                </div>
              )}
              </div>
            </main>
          </div>
        </div>
    </div>
  );
}
