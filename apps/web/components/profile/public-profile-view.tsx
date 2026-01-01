"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { PublicProfile } from "@/lib/api/profile";
import { PublicProfileSidebar } from "./public-profile-sidebar";
import { ProfileProjectCard } from "@/components/projects/profile-project-card";
import { type Project } from "@repo/types";

interface PublicProfileViewProps {
  profile: PublicProfile;
  projects: Project[];
  totalProjects: number;
  projectsError?: Error | unknown;
}

export function PublicProfileView({
  profile,
  projects,
  totalProjects,
  projectsError,
}: PublicProfileViewProps) {
  const { user } = useAuth();
  const isOwnProfile = user?.id === profile.id;

  return (
    <div className="min-h-screen bg-background">
      <div className="p-4 sm:p-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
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

              {/* Projects */}
              <section className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-foreground">
                    Projects
                  </h2>
                  {totalProjects > projects.length && (
                    <Link
                      href={`/${profile.username}/projects`}
                      className="text-sm text-[#00AA00] hover:underline"
                    >
                      View all ({totalProjects})
                    </Link>
                  )}
                </div>
                {projectsError ? (
                  <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                    <p className="text-sm text-destructive">
                      {projectsError instanceof Error
                        ? projectsError.message
                        : "Failed to load projects. Please try again later."}
                    </p>
                  </div>
                ) : projects.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.map((project) => (
                      <ProfileProjectCard
                        key={project.id}
                        project={project}
                        username={profile.username}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No projects yet</p>
                )}
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
