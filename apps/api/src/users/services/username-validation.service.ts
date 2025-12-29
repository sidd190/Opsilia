import { Injectable } from "@nestjs/common";

@Injectable()
export class UsernameValidationService {
  private readonly RESERVED_WORDS = [
    "admin",
    "api",
    "www",
    "mail",
    "ftp",
    "localhost",
    "root",
    "administrator",
    "system",
    "opsilia",
    "about",
    "contact",
    "help",
    "support",
    "blog",
    "docs",
    "documentation",
    "status",
    "health",
    "dashboard",
    "settings",
    "profile",
    "login",
    "signup",
    "register",
    "logout",
    "auth",
    "oauth",
    "callback",
    "verify-email",
    "jobs",
    "projects",
    "notifications",
    "leaderboard",
  ];

  validateUsername(username: string): {
    valid: boolean;
    error?: string;
  } {
    const lower = username.toLowerCase();

    // Length check
    if (lower.length < 3) {
      return { valid: false, error: "Username must be at least 3 characters" };
    }
    if (lower.length > 20) {
      return {
        valid: false,
        error: "Username must be no more than 20 characters",
      };
    }

    // Pattern check (URL-safe only)
    if (!/^[a-z0-9_-]+$/.test(lower)) {
      return {
        valid: false,
        error:
          "Username can only contain lowercase letters, numbers, hyphens, and underscores",
      };
    }

    // Reserved words check
    if (this.RESERVED_WORDS.includes(lower)) {
      return {
        valid: false,
        error: "This username is reserved and cannot be used",
      };
    }

    // Cannot start/end with hyphen or underscore
    if (/^[-_]|[-_]$/.test(lower)) {
      return {
        valid: false,
        error: "Username cannot start or end with a hyphen or underscore",
      };
    }

    // Cannot have consecutive special characters
    if (/[-_]{2,}/.test(lower)) {
      return {
        valid: false,
        error: "Username cannot have consecutive hyphens or underscores",
      };
    }

    return { valid: true };
  }

  generateSuggestions(takenUsername: string): string[] {
    const suggestions: string[] = [];
    const base = takenUsername.toLowerCase();

    // Add numbers
    for (let i = 1; i <= 5; i++) {
      suggestions.push(`${base}${i}`);
    }

    // Add random suffix
    const random = Math.floor(Math.random() * 1000);
    suggestions.push(`${base}${random}`);

    return suggestions.slice(0, 3);
  }
}
