"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage, Button } from "@repo/ui";
import { useAuth } from "@/contexts/auth-context";

export type ProfileSidebarProps = {
  name?: string;
  username?: string;
  pronouns?: string;
  bio?: string;
  avatarUrl?: string;
  email?: string;
  twitter?: string;
  linkedin?: string;
  website?: string;
  showEditButton?: boolean;
  onEditProfileClick?: () => void;
};

/**
 * Reusable profile sidebar component inspired by the GitHub profile layout.
 * Can be used anywhere by either:
 * - Relying on the authenticated user from `useAuth`, or
 * - Passing explicit props to override the displayed data.
 */
export function ProfileSidebar({
  name,
  username,
  pronouns,
  bio,
  avatarUrl,
  email,
  twitter,
  linkedin,
  website,
  showEditButton = true,
  onEditProfileClick,
}: ProfileSidebarProps) {
  const { user } = useAuth();
  const router = useRouter();

  const displayName = name ?? user?.name ?? "User";
  const displayUsername = username ?? user?.githubUsername ?? user?.email ?? "";
  const displayPronouns = pronouns ?? user?.pronouns ?? "";
  const displayBio = bio ?? user?.bio ?? "";
  const displayAvatar = avatarUrl ?? user?.avatar ?? "";
  const displayEmail = email ?? user?.email ?? "";
  const displayTwitter = twitter ?? user?.twitter ?? "";
  const displayLinkedin = linkedin ?? user?.linkedin ?? "";
  const displayWebsite = website ?? user?.website ?? "";

  const handleEditClick = () => {
    if (onEditProfileClick) {
      onEditProfileClick();
      return;
    }

    router.push("/dashboard/developer/settings/public-profile");
  };

  return (
    <aside className="w-full max-w-sm mx-auto space-y-4">
      {/* Avatar + primary info */}
      <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-4">
        <button
          type="button"
          onClick={handleEditClick}
          className="rounded-full focus:outline-none"
          aria-label="Edit public profile picture"
          title="Change your avatar"
        >
          <Avatar className="w-20 h-20 sm:w-28 sm:h-28 md:w-48 md:h-48 lg:w-64 lg:h-64 border-2 border-border/70 cursor-pointer">
            <AvatarImage src={displayAvatar} alt={displayName} />
            <AvatarFallback className="bg-[#00AA00] text-white text-5xl">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </button>

        <div className="space-y-1 text-left sm:text-center">
          <h1 className="text-lg sm:text-2xl font-semibold text-foreground dark:text-white break-words">
            {displayName}
          </h1>
          {(displayUsername || displayPronouns) && (
            <div className="text-sm sm:text-base text-foreground/70 break-words">
              {displayUsername && <span>{displayUsername}</span>}
              {displayPronouns && (
                <span>
                  {displayUsername ? ` · ${displayPronouns}` : displayPronouns}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bio */}
      {displayBio && (
        <p className="text-sm text-foreground dark:text-white break-words">
          {displayBio}
        </p>
      )}

      {/* Edit button */}
      {showEditButton && (
        <div>
          <Button
            type="button"
            onClick={handleEditClick}
            className="w-full border border-border bg-muted text-foreground hover:bg-muted/80 shadow-none focus-visible:ring-0"
          >
            Edit profile
          </Button>
        </div>
      )}

      {/* Contact / social links */}
      <div className="space-y-2 text-sm text-foreground dark:text-white">
        {displayEmail && (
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
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </span>
            <a
              href={`mailto:${displayEmail}`}
              className="break-all text-foreground dark:text-white hover:text-[#58a6ff] hover:underline transition-colors"
            >
              {displayEmail}
            </a>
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
                  : // Note: Only /in/ (personal profile) pattern is supported.
                    // For company/school profiles, users should provide the full URL.
                    `https://linkedin.com/in/${displayLinkedin}`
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
    </aside>
  );
}

