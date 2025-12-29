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
    if (!username) {
      return { valid: false, error: "Username is required" };
    }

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
    if (!takenUsername) {
      return [];
    }

    const suggestions: string[] = [];
    let base = takenUsername.toLowerCase();

    // Sanitize base: remove trailing special chars and trim to 18 chars max
    // (leaving room for at least 2-digit suffix)
    base = base.replace(/[-_]+$/, "").slice(0, 18);

    // Add numbers
    for (let i = 1; i <= 5; i++) {
      const suggestion = `${base}${i}`;
      const validation = this.validateUsername(suggestion);
      if (validation.valid) {
        suggestions.push(suggestion);
      }
      if (suggestions.length >= 3) break;
    }

    // Add random suffix if we don't have 3 suggestions yet
    let attempts = 0;
    const maxAttempts = 20; // Prevent infinite loop
    while (suggestions.length < 3 && attempts < maxAttempts) {
      attempts++;
      const random = Math.floor(Math.random() * 1000);
      const suggestion = `${base}${random}`;
      const validation = this.validateUsername(suggestion);
      if (validation.valid && !suggestions.includes(suggestion)) {
        suggestions.push(suggestion);
      }
    }

    return suggestions;
  }
}
