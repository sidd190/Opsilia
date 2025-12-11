import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

describe("AuthController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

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
  });

  afterAll(async () => {
    // Cleanup test users
    await prisma.developerProfile.deleteMany({
      where: {
        user: {
          email: {
            contains: "e2e-test",
          },
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: {
          contains: "e2e-test",
        },
      },
    });
    await app.close();
  });

  describe("POST /api/auth/signup", () => {
    it("should register a new developer", () => {
      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-dev@test.com",
          password: "Test123!",
          name: "E2E Test Developer",
          role: "DEVELOPER",
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty("accessToken");
          expect(res.body).toHaveProperty("refreshToken");
          expect(res.body.user).toHaveProperty(
            "email",
            "e2e-test-dev@test.com",
          );
          expect(res.body.user).toHaveProperty("role", "DEVELOPER");
        });
    });

    it("should register a new recruiter", () => {
      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-recruiter@test.com",
          password: "Test123!",
          name: "E2E Test Recruiter",
          role: "EMPLOYER",
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.user).toHaveProperty("role", "EMPLOYER");
        });
    });

    it("should reject duplicate email", async () => {
      await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-duplicate@test.com",
          password: "Test123!",
          name: "First User",
          role: "DEVELOPER",
        })
        .expect(201);

      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-duplicate@test.com",
          password: "Test123!",
          name: "Second User",
          role: "DEVELOPER",
        })
        .expect(409);
    });

    it("should validate email format", () => {
      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "invalid-email",
          password: "Test123!",
          name: "Test User",
          role: "DEVELOPER",
        })
        .expect(400);
    });

    it("should validate password strength", () => {
      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-weak@test.com",
          password: "weak",
          name: "Test User",
          role: "DEVELOPER",
        })
        .expect(400);
    });

    it("should require all fields", () => {
      return request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-incomplete@test.com",
        })
        .expect(400);
    });
  });

  describe("POST /api/auth/login", () => {
    let testUserEmail: string;
    let testUserPassword: string;

    beforeAll(async () => {
      testUserEmail = "e2e-test-login@test.com";
      testUserPassword = "Test123!";

      await request(app.getHttpServer()).post("/api/auth/signup").send({
        email: testUserEmail,
        password: testUserPassword,
        name: "Login Test User",
        role: "DEVELOPER",
      });
    });

    it("should login with correct credentials", () => {
      return request(app.getHttpServer())
        .post("/api/auth/login")
        .send({
          email: testUserEmail,
          password: testUserPassword,
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("accessToken");
          expect(res.body).toHaveProperty("refreshToken");
          expect(res.body.user).toHaveProperty("email", testUserEmail);
        });
    });

    it("should reject wrong password", () => {
      return request(app.getHttpServer())
        .post("/api/auth/login")
        .send({
          email: testUserEmail,
          password: "WrongPassword123!",
        })
        .expect(401);
    });

    it("should reject non-existent user", () => {
      return request(app.getHttpServer())
        .post("/api/auth/login")
        .send({
          email: "nonexistent@test.com",
          password: "Test123!",
        })
        .expect(401);
    });

    it("should validate email format", () => {
      return request(app.getHttpServer())
        .post("/api/auth/login")
        .send({
          email: "invalid-email",
          password: "Test123!",
        })
        .expect(400);
    });
  });

  describe("POST /api/auth/refresh", () => {
    let refreshToken: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-refresh@test.com",
          password: "Test123!",
          name: "Refresh Test User",
          role: "DEVELOPER",
        });

      refreshToken = response.body.refreshToken;
    });

    it("should refresh access token with valid refresh token", () => {
      return request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({
          refreshToken,
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("accessToken");
          expect(res.body).toHaveProperty("refreshToken");
          expect(res.body.user).toHaveProperty("email");
        });
    });

    it("should rotate refresh token on refresh", async () => {
      // Create a fresh user to ensure test isolation
      const setupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-test-rotation-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Rotation Test User",
          role: "DEVELOPER",
        });

      const initialRefreshToken = setupResponse.body.refreshToken;

      const firstResponse = await request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({ refreshToken: initialRefreshToken })
        .expect(200);

      const newRefreshToken = firstResponse.body.refreshToken;

      // Old refresh token should be invalid
      await request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({ refreshToken: initialRefreshToken })
        .expect(401);

      // New refresh token should work
      await request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({ refreshToken: newRefreshToken })
        .expect(200);
    });

    it("should reject invalid refresh token", () => {
      return request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({
          refreshToken: "invalid-token",
        })
        .expect(401);
    });

    it("should reject missing refresh token", () => {
      return request(app.getHttpServer())
        .post("/api/auth/refresh")
        .send({})
        .expect(400);
    });
  });

  describe("GET /api/auth/me", () => {
    let accessToken: string;
    let userId: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "e2e-test-me@test.com",
          password: "Test123!",
          name: "Me Test User",
          role: "DEVELOPER",
        });

      accessToken = response.body.accessToken;
      userId = response.body.user.id;
    });

    it("should return current user with valid token", () => {
      return request(app.getHttpServer())
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("id", userId);
          expect(res.body).toHaveProperty("email", "e2e-test-me@test.com");
          expect(res.body).toHaveProperty("role", "DEVELOPER");
        });
    });

    it("should reject request without token", () => {
      return request(app.getHttpServer()).get("/api/auth/me").expect(401);
    });

    it("should reject request with invalid token", () => {
      return request(app.getHttpServer())
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid-token")
        .expect(401);
    });
  });

  describe("POST /api/auth/logout", () => {
    let accessToken: string;

    beforeEach(async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-test-logout-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Logout Test User",
          role: "DEVELOPER",
        });

      accessToken = response.body.accessToken;
    });

    it("should logout user", () => {
      return request(app.getHttpServer())
        .post("/api/auth/logout")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(204);
    });

    it("should reject logout without token", () => {
      return request(app.getHttpServer()).post("/api/auth/logout").expect(401);
    });
  });

  describe("Rate Limiting", () => {
    it("should rate limit signup requests", async () => {
      const requests = [];
      for (let i = 0; i < 6; i++) {
        requests.push(
          request(app.getHttpServer())
            .post("/api/auth/signup")
            .send({
              email: `rate-limit-${i}@test.com`,
              password: "Test123!",
              name: "Rate Limit Test",
              role: "DEVELOPER",
            }),
        );
      }

      const responses = await Promise.all(requests);
      const tooManyRequests = responses.filter((r) => r.status === 429);
      expect(tooManyRequests.length).toBeGreaterThan(0);
    }, 10000);
  });
});
