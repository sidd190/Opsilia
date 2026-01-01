"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Button } from "@repo/ui";
import { cn } from "@repo/ui";

interface DropdownItem {
  label: string;
  href: string;
  description?: string;
}

interface NavDropdownProps {
  label: string;
  items: DropdownItem[];
  isActive?: boolean;
}

function NavDropdown({ label, items, isActive = false }: NavDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div ref={dropdownRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative flex items-center gap-1 text-sm font-medium transition-colors pb-1",
          isActive
            ? "text-primary-500"
            : "text-foreground hover:text-primary-500"
        )}
      >
        <span>{label}</span>
        <svg
          className={cn(
            "w-4 h-4 transition-transform",
            isOpen && "rotate-180"
          )}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
        {isActive && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500" />
        )}
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-56 bg-card border border-border rounded-lg shadow-lg z-50 py-2">
          {items.map((item, index) => (
            <Link
              key={index}
              href={item.href}
              onClick={() => setIsOpen(false)}
              className="block px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
            >
              <div className="font-medium">{item.label}</div>
              {item.description && (
                <div className="text-xs text-muted-foreground mt-0.5">
                  {item.description}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function LandingHeader() {
  const developersItems: DropdownItem[] = [
    { label: "Explore Projects", href: "/projects" },
    { label: "Create Profile", href: "/signup" },
    { label: "Find Jobs", href: "/jobs" },
    { label: "Leaderboard", href: "/dashboard/developer/leaderboard" },
  ];

  const companiesItems: DropdownItem[] = [
    { label: "Post Jobs", href: "/jobs/post" },
    { label: "Find Talent", href: "/search/developers" },
    { label: "Company Dashboard", href: "/dashboard/recruiter" },
    { label: "Pricing", href: "/pricing" },
  ];

  const leaderboardsItems: DropdownItem[] = [
    { label: "Developer Rankings", href: "/dashboard/developer/leaderboard" },
    { label: "Top Projects", href: "/leaderboard/projects" },
    { label: "Contributions", href: "/leaderboard/contributions" },
  ];

  const resourcesItems: DropdownItem[] = [
    { label: "Documentation", href: "/docs" },
    { label: "Blog", href: "/blog" },
    { label: "Help Center", href: "/help" },
    { label: "API", href: "/api/docs" },
  ];

  return (
    <header data-landing-header className="w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center justify-between gap-6 lg:gap-12">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-3 group flex-shrink-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105">
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6 text-white"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="text-xl sm:text-2xl font-bold text-foreground">
              Opsilia
            </span>
          </Link>

          {/* Navigation Links - Center */}
          <nav className="hidden lg:flex items-center gap-8 flex-1 justify-center">
            <NavDropdown
              label="For Developers"
              items={developersItems}
              isActive={true}
            />
            <NavDropdown label="For Companies" items={companiesItems} />
            <NavDropdown label="Leaderboards" items={leaderboardsItems} />
            <NavDropdown label="Resources" items={resourcesItems} />
          </nav>

          {/* Right Side Actions */}
          <div className="flex items-center gap-4 sm:gap-5 flex-shrink-0">
            {/* Log In Dropdown */}
            <div className="hidden lg:block">
              <NavDropdown
                label="Log In"
                items={[
                  { label: "Developer Login", href: "/login" },
                  { label: "Recruiter Login", href: "/login?role=recruiter" },
                ]}
              />
            </div>

            {/* Mobile Log In */}
            <Link href="/login" className="lg:hidden">
              <Button variant="ghost" size="sm">
                Log In
              </Button>
            </Link>

            {/* Sign Up Buttons */}
            <div className="hidden lg:flex items-center gap-3">
              <Link href="/signup">
                <Button size="sm" variant="outline">
                  Developer Sign Up
                </Button>
              </Link>
              <Link href="/signup?role=recruiter">
                <Button size="sm" variant="outline">
                  Recruiter Sign Up
                </Button>
              </Link>
            </div>

            {/* Mobile Sign Up */}
            <Link href="/signup" className="lg:hidden">
              <Button size="sm">Sign Up</Button>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
