import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";
import { GitHubTokenService } from "../src/github/services/github-token.service";

describe("GitHub OAuth Flow (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let githubTokenService: GitHubTokenService;
  let userId: string;
  let _accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix("api");
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
    prisma = app.get<PrismaService>(PrismaService);
    githubTokenService = app.get<GitHubTokenService>(GitHubTokenService);

    // Create test user
    const signupResponse = await request(app.getHttpServer())
      .post("/api/auth/signup")
      .send({
        email: "e2e-github-oauth@test.com",
        password: "Test123!",
        name: "GitHub OAuth Test User",
        role: "DEVELOPER",
      });

    _accessToken = signupResponse.body.accessToken;
    userId = signupResponse.body.user.id;
  });

  afterAll(async () => {
    // Cleanup
    await prisma.developerProfile.deleteMany({
      where: { userId },
    });
    await prisma.user.deleteMany({
      where: { email: "e2e-github-oauth@test.com" },
    });
    await app.close();
  });

  describe("GitHubTokenService Integration", () => {
    const mockGitHubToken = "ghp_test_token_12345";

    afterEach(async () => {
      // Clean up token after each test to ensure isolation
      await githubTokenService.revokeToken(userId).catch(() => {
        // Ignore errors if token doesn't exist
      });
    });

    describe("storeToken", () => {
      it("should store GitHub token successfully", async () => {
        await githubTokenService.storeToken(userId, mockGitHubToken);

        const storedToken = await githubTokenService.getToken(userId);
        expect(storedToken).toBe(mockGitHubToken);
      });

      it("should throw BadRequestException for empty token", async () => {
        await expect(githubTokenService.storeToken(userId, "")).rejects.toThrow(
          "GitHub token cannot be empty",
        );
      });

      it("should throw BadRequestException for empty userId", async () => {
        await expect(
          githubTokenService.storeToken("", mockGitHubToken),
        ).rejects.toThrow("User ID cannot be empty");
      });
    });

    describe("getToken", () => {
      it("should retrieve stored token", async () => {
        await githubTokenService.storeToken(userId, mockGitHubToken);

        const token = await githubTokenService.getToken(userId);
        expect(token).toBe(mockGitHubToken);
      });

      it("should return null when no token exists", async () => {
        // Ensure no token exists
        await githubTokenService.revokeToken(userId);

        const token = await githubTokenService.getToken(userId);
        expect(token).toBeNull();
      });

      it("should throw BadRequestException for empty userId", async () => {
        await expect(githubTokenService.getToken("")).rejects.toThrow(
          "User ID cannot be empty",
        );
      });
    });

    describe("revokeToken", () => {
      it("should revoke token successfully", async () => {
        // First store a token
        await githubTokenService.storeToken(userId, mockGitHubToken);
        expect(await githubTokenService.getToken(userId)).toBe(mockGitHubToken);

        // Then revoke it
        await githubTokenService.revokeToken(userId);

        const token = await githubTokenService.getToken(userId);
        expect(token).toBeNull();
      });

      it("should throw BadRequestException for empty userId", async () => {
        await expect(githubTokenService.revokeToken("")).rejects.toThrow(
          "User ID cannot be empty",
        );
      });
    });

    describe("hasToken", () => {
      it("should return true when token exists", async () => {
        await githubTokenService.storeToken(userId, mockGitHubToken);

        const hasToken = await githubTokenService.hasToken(userId);
        expect(hasToken).toBe(true);
      });

      it("should return false when no token exists", async () => {
        await githubTokenService.revokeToken(userId);

        const hasToken = await githubTokenService.hasToken(userId);
        expect(hasToken).toBe(false);
      });
    });
  });

  describe("GET /api/auth/github", () => {
    it("should redirect to GitHub OAuth", () => {
      return request(app.getHttpServer())
        .get("/api/auth/github")
        .expect(302)
        .expect((res) => {
          expect(res.headers.location).toContain(
            "github.com/login/oauth/authorize",
          );
        });
    });
  });

  describe("GET /api/auth/github/callback", () => {
    it("should handle OAuth error (access_denied)", () => {
      return request(app.getHttpServer())
        .get("/api/auth/github/callback?error=access_denied")
        .expect(302)
        .expect((res) => {
          expect(res.headers.location).toContain("error=access_denied");
          expect(res.headers.location).toContain("message");
        });
    });

    it("should handle OAuth error (invalid_request)", () => {
      return request(app.getHttpServer())
        .get(
          "/api/auth/github/callback?error=invalid_request&error_description=Invalid%20code",
        )
        .expect(302)
        .expect((res) => {
          expect(res.headers.location).toContain("error=oauth_error");
        });
    });

    // Note: Full OAuth flow test would require mocking passport-github2
    // which is complex in e2e tests. These tests verify error handling.
  });
});
