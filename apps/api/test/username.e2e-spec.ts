import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

describe("UsernameController (e2e)", () => {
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
        email: "test-username@test.com",
        password: "Test123!",
        name: "Test User",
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
      where: { email: "test-username@test.com" },
    });
    await app.close();
  });

  describe("POST /api/users/username", () => {
    it("should set custom username", () => {
      return request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "testuser123",
          source: "custom",
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.username).toBe("testuser123");
          expect(res.body.source).toBe("custom");
        });
    });

    it("should set GitHub username if available", async () => {
      // Update user to have GitHub username
      await prisma.user.update({
        where: { id: userId },
        data: { githubUsername: "githubuser" },
      });

      // Create another user for this test
      const signupResponse2 = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "test-github-username@test.com",
          password: "Test123!",
          name: "Test User 2",
          role: "DEVELOPER",
        });

      const token2 = signupResponse2.body.accessToken;
      const userId2 = signupResponse2.body.user.id;

      await prisma.user.update({
        where: { id: userId2 },
        data: { githubUsername: "githubuser2" },
      });

      return request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${token2}`)
        .send({
          source: "github",
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.username).toBe("githubuser2");
          expect(res.body.source).toBe("github");
        })
        .finally(async () => {
          // Cleanup
          await prisma.user.deleteMany({
            where: { email: "test-github-username@test.com" },
          });
        });
    });

    it("should reject reserved words", () => {
      return request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "admin",
          source: "custom",
        })
        .expect(400);
    });

    it("should reject invalid username format", () => {
      return request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "invalid@username",
          source: "custom",
        })
        .expect(400);
    });

    it("should enforce immutability - reject second attempt", async () => {
      // First, set a username
      await request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "immutableuser",
          source: "custom",
        });

      // Try to change it
      return request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "newusername",
          source: "custom",
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain("cannot be changed");
        });
    });

    it("should return 401 without token", () => {
      return request(app.getHttpServer())
        .post("/api/users/username")
        .send({
          username: "testuser",
          source: "custom",
        })
        .expect(401);
    });
  });

  describe("GET /api/users/username/check", () => {
    it("should return available for unused username", () => {
      return request(app.getHttpServer())
        .get("/api/users/username/check")
        .query({ username: "availableuser" })
        .expect(200)
        .expect((res) => {
          expect(res.body.available).toBe(true);
          expect(res.body.username).toBe("availableuser");
        });
    });

    it("should return unavailable for taken username", async () => {
      // First, set a username
      await request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: "takenuser",
          source: "custom",
        });

      return request(app.getHttpServer())
        .get("/api/users/username/check")
        .query({ username: "takenuser" })
        .expect(200)
        .expect((res) => {
          expect(res.body.available).toBe(false);
          expect(res.body.suggestions).toBeDefined();
          expect(Array.isArray(res.body.suggestions)).toBe(true);
        });
    });

    it("should reject reserved words", () => {
      return request(app.getHttpServer())
        .get("/api/users/username/check")
        .query({ username: "dashboard" })
        .expect(200)
        .expect((res) => {
          expect(res.body.available).toBe(false);
          expect(res.body.error).toContain("reserved");
        });
    });

    it("should validate username format", () => {
      return request(app.getHttpServer())
        .get("/api/users/username/check")
        .query({ username: "ab" }) // Too short
        .expect(200)
        .expect((res) => {
          expect(res.body.available).toBe(false);
          expect(res.body.error).toContain("at least 3 characters");
        });
    });
  });

  describe("GET /api/users/username/status", () => {
    it("should return username status", () => {
      return request(app.getHttpServer())
        .get("/api/users/username/status")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("username");
          expect(res.body).toHaveProperty("canSet");
          expect(res.body).toHaveProperty("isImmutable");
          expect(res.body).toHaveProperty("githubUsername");
        });
    });

    it("should return 401 without token", () => {
      return request(app.getHttpServer())
        .get("/api/users/username/status")
        .expect(401);
    });
  });
});
