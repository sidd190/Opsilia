import { Test, TestingModule } from "@nestjs/testing";
import { UsernameValidationService } from "./username-validation.service";

describe("UsernameValidationService", () => {
  let service: UsernameValidationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsernameValidationService],
    }).compile();

    service = module.get<UsernameValidationService>(UsernameValidationService);
  });

  describe("validateUsername", () => {
    it("should validate valid usernames", () => {
      const validUsernames = [
        "john",
        "johndoe",
        "john_doe",
        "john-doe",
        "john123",
        "johndoe123",
        "a1b2c3",
        "user_name",
        "user-name",
      ];

      validUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(true);
        expect(result.error).toBeUndefined();
      });
    });

    it("should reject usernames that are too short", () => {
      const shortUsernames = ["ab", "a", ""];

      shortUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("at least 3 characters");
      });
    });

    it("should reject usernames that are too long", () => {
      const longUsername = "a".repeat(21);
      const result = service.validateUsername(longUsername);

      expect(result.valid).toBe(false);
      expect(result.error).toContain("no more than 20 characters");
    });

    it("should reject usernames with invalid characters", () => {
      const invalidUsernames = [
        "john@doe",
        "john.doe",
        "john doe",
        "john!doe",
        "john#doe",
      ];

      invalidUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain(
          "lowercase letters, numbers, hyphens, and underscores",
        );
      });
    });

    it("should accept uppercase usernames (converted to lowercase)", () => {
      // The service converts to lowercase, so uppercase is valid
      const uppercaseUsernames = ["JOHN", "JohnDoe", "JOHNDOE123"];

      uppercaseUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(true);
      });
    });

    it("should reject reserved words", () => {
      const reservedWords = [
        "admin",
        "api",
        "dashboard",
        "settings",
        "login",
        "signup",
        "opsilia",
      ];

      reservedWords.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("reserved");
      });
    });

    it("should reject usernames starting with hyphen or underscore", () => {
      const invalidUsernames = ["-username", "_username", "-user", "_user"];

      invalidUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("start or end");
      });
    });

    it("should reject usernames ending with hyphen or underscore", () => {
      const invalidUsernames = ["username-", "username_", "user-", "user_"];

      invalidUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("start or end");
      });
    });

    it("should reject usernames with consecutive special characters", () => {
      const invalidUsernames = [
        "user--name",
        "user__name",
        "user---name",
        "user___name",
      ];

      invalidUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("consecutive");
      });
    });

    it("should reject usernames starting or ending with special characters", () => {
      // These are caught by start/end restriction, not consecutive
      const invalidUsernames = ["user--", "--user", "user__", "__user"];

      invalidUsernames.forEach((username) => {
        const result = service.validateUsername(username);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("start or end");
      });
    });
  });

  describe("generateSuggestions", () => {
    it("should generate suggestions for taken username", () => {
      const takenUsername = "johndoe";
      const suggestions = service.generateSuggestions(takenUsername);

      expect(suggestions).toHaveLength(3);
      expect(suggestions[0]).toBe("johndoe1");
      expect(suggestions[1]).toBe("johndoe2");
      expect(suggestions[2]).toMatch(/^johndoe\d+$/);
    });

    it("should generate lowercase suggestions", () => {
      const takenUsername = "JohnDoe";
      const suggestions = service.generateSuggestions(takenUsername);

      suggestions.forEach((suggestion) => {
        expect(suggestion).toBe(suggestion.toLowerCase());
      });
    });
  });
});
