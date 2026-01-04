"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Input } from "@repo/ui";
import { useSidebar } from "@/contexts/sidebar-context";
import { ProfileDropdown } from "./profile-dropdown";
import { SearchModal } from "./search-modal";

export function Header() {
  const { toggle } = useSidebar();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Remove border only on public profile page (/{username}) or public projects page (/{username}/projects)
  // Exclude routes like /search, /login, /signup, /dashboard that should have borders
  const isPublicProfilePage =
    pathname &&
    ((/^\/[^\/]+$/.test(pathname) &&
      !pathname.startsWith("/search") &&
      !pathname.startsWith("/login") &&
      !pathname.startsWith("/signup") &&
      !pathname.startsWith("/dashboard")) || // Exact match: /{username} (but not /search, /login, etc.)
      /^\/[^\/]+\/projects(\?.*)?$/.test(pathname)); // Match: /{username}/projects or /{username}/projects?page=1

  // Keyboard shortcut: press "/" to open search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only trigger if not typing in an input/textarea
      if (
        e.key === "/" &&
        !isSearchOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen]);

  return (
    <header
      className={`bg-[#f9fafb] dark:bg-[#010409] ${!isPublicProfilePage ? "border-b border-border" : ""} px-3 sm:px-4 md:px-6 py-3 sm:py-4 relative z-40`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center">
          <button
            onClick={toggle}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        </div>

        <div className="flex items-center space-x-3 sm:space-x-4">
          <div className="w-40 sm:w-56 md:w-64">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <Input
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClick={() => setIsSearchOpen(true)}
                onFocus={() => setIsSearchOpen(true)}
                className="pl-10 h-9 text-sm bg-background border-border text-foreground placeholder-muted-foreground focus:border-[#00AA00] focus:ring-[#00AA00]/20 cursor-pointer"
              />
            </div>
          </div>
          <button className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-5 5v-5zM4 19h6v-6H4v6zM16 3h5v5h-5V3zM4 3h6v6H4V3z"
              />
            </svg>
          </button>

          <Link
            href="/dashboard/notifications"
            className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted relative"
            aria-label="Notifications"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
          </Link>

          <ProfileDropdown />
        </div>
      </div>

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
    </header>
  );
}
