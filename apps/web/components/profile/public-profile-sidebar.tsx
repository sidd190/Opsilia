"use client";

import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui";
import { PublicProfile } from "@/lib/api/profile";
import { LeaderboardCard } from "./leaderboard-card";

type PublicProfileSidebarProps = {
  profile: PublicProfile;
  showEditButton?: boolean; // Only show if viewing own profile
};

/**
 * Public profile sidebar component for viewing any user's profile.
 * Similar to ProfileSidebar but without edit functionality and email.
 * Designed for public profile views (e.g., opsilia.com/username).
 */
export function PublicProfileSidebar({
  profile,
  showEditButton = false,
}: PublicProfileSidebarProps) {
  const displayName = profile.name || "Anonymous";
  const displayUsername = profile.username || "";
  const displayPronouns = profile.pronouns || "";
  const displayBio = profile.bio || "";
  const displayAvatar = profile.avatar || "";
  const displayTwitter = profile.twitter || "";
  const displayLinkedin = profile.linkedin || "";
  const displayWebsite = profile.website || "";
  const displayLocation = profile.location || "";
  const displayGithub = profile.githubUsername || "";
  const displayLeetcode = profile.leetcodeUsername || "";

  return (
    <aside className="w-full max-w-sm mx-auto space-y-4">
      {/* Avatar + primary info */}
      <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-4">
        <Avatar className="w-20 h-20 sm:w-28 sm:h-28 md:w-48 md:h-48 lg:w-64 lg:h-64 border-2 border-border/70">
          <AvatarImage src={displayAvatar} alt={displayName} />
          <AvatarFallback className="bg-[#00AA00] text-white text-5xl">
            {displayName.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1 text-left sm:text-center">
          <h1 className="text-lg sm:text-2xl font-semibold text-foreground dark:text-white break-words">
            {displayName}
          </h1>
          {(displayUsername || displayPronouns) && (
            <div className="text-sm sm:text-base text-foreground/70 break-words">
              {displayUsername && <span>@{displayUsername}</span>}
              {displayPronouns && (
                <span>
                  {displayUsername ? ` · ${displayPronouns}` : displayPronouns}
                </span>
              )}
            </div>
          )}
          {profile.developerProfile && profile.developerProfile.title && (
            <p className="text-sm sm:text-base text-foreground/70 mt-1">
              {profile.developerProfile.title}
            </p>
          )}
        </div>
      </div>

      {/* Bio */}
      {displayBio && (
        <p className="text-sm text-foreground dark:text-white break-words">
          {displayBio}
        </p>
      )}

      {/* Edit button - only show if viewing own profile */}
      {showEditButton && (
        <div>
          <Link
            href="/dashboard/developer/settings/public-profile"
            className="w-full inline-block text-center border border-border bg-muted text-foreground hover:bg-muted/80 shadow-none focus-visible:ring-0 px-4 py-2 rounded-md transition-colors"
          >
            Edit profile
          </Link>
        </div>
      )}

      {/* Location */}
      {displayLocation && (
        <div className="flex items-center gap-2 break-words text-sm text-foreground dark:text-white">
          <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </span>
          <span>{displayLocation}</span>
        </div>
      )}

      {/* Contact / social links */}
      <div className="space-y-2 text-sm text-foreground dark:text-white">
        {displayGithub && (
          <div className="flex items-center gap-2 break-words">
            <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </span>
            <Link
              href={`https://github.com/${displayGithub}`}
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              {displayGithub}
            </Link>
          </div>
        )}

        {displayLeetcode && (
          <div className="flex items-center gap-2 break-words">
            <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
              <svg
                className="w-4 h-4"
                fill="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a1.04 1.04 0 0 0-.646.36 1.03 1.03 0 0 0-.293.708v5.975a1.03 1.03 0 0 0 .293.708 1.04 1.04 0 0 0 .646.36l4.756.442c.202.018.404.018.606 0l4.756-.442a1.04 1.04 0 0 0 .646-.36 1.03 1.03 0 0 0 .293-.708V11.72a1.03 1.03 0 0 0-.293-.708 1.04 1.04 0 0 0-.646-.36l-4.756-.442a1.374 1.374 0 0 0-.606 0L5.407 10.35l3.854-4.126a1.374 1.374 0 0 0 .438-.961V1.374A1.374 1.374 0 0 0 13.483 0zM10.5 5.25a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75v-1.5zM10.5 12a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75V12zM10.5 18.75a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75v-1.5z" />
              </svg>
            </span>
            <Link
              href={`https://leetcode.com/${displayLeetcode}`}
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              {displayLeetcode}
            </Link>
          </div>
        )}

        {displayTwitter && (
          <div className="flex items-center gap-2 break-words">
            <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </span>
            <Link
              href={
                displayTwitter.startsWith("http")
                  ? displayTwitter
                  : `https://x.com/${displayTwitter.replace("@", "")}`
              }
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              {(() => {
                const raw = displayTwitter.trim();
                try {
                  if (raw.startsWith("http")) {
                    const url = new URL(raw);
                    const segments = url.pathname.split("/").filter(Boolean);
                    const handle = segments[0] ?? "";
                    return handle ? `@${handle}` : raw;
                  }
                } catch {
                  // fall through to default handling
                }
                const handle = raw.replace(/^@/, "");
                return handle ? `@${handle}` : raw;
              })()}
            </Link>
          </div>
        )}

        {displayLinkedin && (
          <div className="flex items-center gap-2 break-words">
            <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M4.98 3.5C4.98 4.88 3.88 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1 4.98 2.12 4.98 3.5zM.22 8.11h4.56V23H.22zM8.54 8.11h4.37v2.03h.06c.61-1.16 2.1-2.38 4.32-2.38 4.62 0 5.47 3.04 5.47 6.99V23h-4.56v-7.07c0-1.69-.03-3.87-2.36-3.87-2.36 0-2.72 1.85-2.72 3.75V23H8.54z" />
              </svg>
            </span>
            <Link
              href={
                displayLinkedin.startsWith("http")
                  ? displayLinkedin
                  : `https://linkedin.com/in/${displayLinkedin}`
              }
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              {(() => {
                const raw = displayLinkedin.trim();
                if (raw.startsWith("http")) {
                  return raw.replace(/^https?:\/\/(www\.)?/, "");
                }
                return raw;
              })()}
            </Link>
          </div>
        )}

        {displayWebsite && (
          <div className="flex items-center gap-2 break-words">
            <span className="w-4 h-4 flex items-center justify-center text-foreground/70">
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4.5c-4.142 0-7.5 3.134-7.5 7s3.358 7 7.5 7 7.5-3.134 7.5-7-3.358-7-7.5-7z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5.25 9h13.5M5.25 15h13.5M12 4.5c1.875 2.25 3 4.667 3 7s-1.125 4.75-3 7m0-14c-1.875 2.25-3 4.667-3 7s1.125 4.75 3 7"
                />
              </svg>
            </span>
            <Link
              href={
                displayWebsite.startsWith("http")
                  ? displayWebsite
                  : `https://${displayWebsite}`
              }
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              {displayWebsite.replace(/^https?:\/\//, "")}
            </Link>
          </div>
        )}
      </div>

      {/* Leaderboard Card */}
      {profile.id && profile.username && (
        <LeaderboardCard
          userId={profile.id}
          username={profile.username}
          profileData={profile.developerProfile}
        />
      )}
    </aside>
  );
}
