"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@repo/ui";
import { cn } from "@repo/ui";
import { SearchModal } from "../dashboard/search-modal";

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
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setFocusedIndex(-1);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Focus management: return focus to button when closing
  useEffect(() => {
    if (!isOpen && buttonRef.current) {
      buttonRef.current.focus();
    }
  }, [isOpen]);

  // Focus first item when opening
  useEffect(() => {
    if (isOpen && itemRefs.current[0]) {
      setFocusedIndex(0);
      itemRefs.current[0]?.focus();
    }
  }, [isOpen]);

  // Keyboard navigation
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen) {
      // Open dropdown with Enter, Space, or Arrow Down
      if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "ArrowDown"
      ) {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        setIsOpen(false);
        setFocusedIndex(-1);
        buttonRef.current?.focus();
        break;
      case "ArrowDown":
        event.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev < items.length - 1 ? prev + 1 : 0;
          itemRefs.current[next]?.focus();
          return next;
        });
        break;
      case "ArrowUp":
        event.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev > 0 ? prev - 1 : items.length - 1;
          itemRefs.current[next]?.focus();
          return next;
        });
        break;
      case "Home":
        event.preventDefault();
        setFocusedIndex(0);
        itemRefs.current[0]?.focus();
        break;
      case "End":
        event.preventDefault();
        const lastIndex = items.length - 1;
        setFocusedIndex(lastIndex);
        itemRefs.current[lastIndex]?.focus();
        break;
    }
  };

  const handleItemClick = () => {
    setIsOpen(false);
    setFocusedIndex(-1);
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-controls={`${label.toLowerCase().replace(/\s+/g, "-")}-menu`}
        className={cn(
          "relative flex items-center gap-1 text-sm font-medium transition-colors pb-1",
          isActive
            ? "text-primary-500"
            : "text-foreground hover:text-primary-500",
        )}
      >
        <span>{label}</span>
        <svg
          className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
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
        <div
          ref={menuRef}
          id={`${label.toLowerCase().replace(/\s+/g, "-")}-menu`}
          role="menu"
          aria-label={label}
          className="absolute top-full left-0 mt-2 w-56 bg-card border border-border rounded-lg shadow-lg z-50 py-2"
        >
          {items.map((item, index) => (
            <Link
              key={index}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              href={item.href}
              onClick={handleItemClick}
              role="menuitem"
              tabIndex={focusedIndex === index ? 0 : -1}
              className="block px-4 py-2 text-sm text-foreground hover:bg-muted focus:bg-muted focus:outline-none transition-colors"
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
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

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

  // Determine if "For Developers" should be active based on current route
  const isDevActive =
    pathname?.startsWith("/projects") ||
    pathname?.startsWith("/jobs") ||
    pathname?.startsWith("/dashboard/developer") ||
    pathname === "/signup";

  return (
    <header
      data-landing-header
      className="w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center justify-between gap-6 lg:gap-12">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center space-x-3 group flex-shrink-0"
          >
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
              isActive={isDevActive}
            />
            <NavDropdown label="For Companies" items={companiesItems} />
            <NavDropdown label="Leaderboards" items={leaderboardsItems} />
            <NavDropdown label="Resources" items={resourcesItems} />
          </nav>

          {/* Right Side Actions */}
          <div className="flex items-center gap-4 sm:gap-5 flex-shrink-0">
            {/* Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
              aria-label="Search"
            >
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6"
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
            </button>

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

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
    </header>
  );
}
