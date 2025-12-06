import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import * as request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

describe("GitHubController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  let userId: string;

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

    // Create test user and get token
    const signupResponse = await request(app.getHttpServer())
      .post("/api/auth/signup")
      .send({
        email: "test-github@test.com",
        password: "Test123!",
        name: "Test GitHub User",
        role: "DEVELOPER",
      });

    accessToken = signupResponse.body.accessToken;
    userId = signupResponse.body.user.id;
  });

  afterAll(async () => {
    // Cleanup
    await prisma.developerProfile.deleteMany({
      where: { userId },
    });
    await prisma.user.deleteMany({
      where: { email: "test-github@test.com" },
    });
    await app.close();
  });

  describe("GET /api/github/repos", () => {
    it("should return 400 if GitHub not connected", () => {
      return request(app.getHttpServer())
        .get("/api/github/repos")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain("GitHub not connected");
        });
    });

    it("should reject request without token", () => {
      return request(app.getHttpServer()).get("/api/github/repos").expect(401);
    });

    it("should reject request with invalid token", () => {
      return request(app.getHttpServer())
        .get("/api/github/repos")
        .set("Authorization", "Bearer invalid-token")
        .expect(401);
    });

    it("should accept valid query parameters without validation errors", async () => {
      // First, add a GitHub token to the user (mock token for testing)
      await prisma.user.update({
        where: { id: userId },
        data: {
          githubToken: "ghp_test_token_12345", // Mock token
        },
      });

      // Test that query parameters are accepted without validation errors (400)
      // Note: Will return 401 (invalid token) or 200 (if token works), but not 400
      const response = await request(app.getHttpServer())
        .get("/api/github/repos?page=1&per_page=10&sort=updated")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect((res) => {
          // Should not be 400 (validation error) - parameters are accepted
          expect(res.status).not.toBe(400);
          // Will be 401 (invalid token) or 200 (if token works)
          expect([200, 401]).toContain(res.status);
        });

      // Cleanup
      await prisma.user.update({
        where: { id: userId },
        data: {
          githubToken: null,
        },
      });
    });
  });
});
