import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";
import { RedisService } from "../src/redis/redis.service";

describe("Email Verification (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redisService: RedisService;

  /**
   * Helper function to retrieve verification token by userId
   * Prevents race conditions by filtering tokens for the specific user
   */
  const getVerificationTokenByUserId = async (
    userId: string,
  ): Promise<string | null> => {
    const redisClient = redisService.getClient();
    const keys = await redisClient.keys("email_verification:*");
    for (const key of keys) {
      const data = await redisClient.get(key);
      if (data) {
        try {
          const tokenData = JSON.parse(data);
          if (tokenData.userId === userId) {
            return key.replace("email_verification:", "");
          }
        } catch {
          // Skip invalid JSON
        }
      }
    }
    return null;
  };

  /**
   * Helper function to retrieve email change token by userId
   * Prevents race conditions by filtering tokens for the specific user
   */
  const getEmailChangeTokenByUserId = async (
    userId: string,
  ): Promise<string | null> => {
    const redisClient = redisService.getClient();
    const keys = await redisClient.keys("email_change:*");
    for (const key of keys) {
      const data = await redisClient.get(key);
      if (data) {
        try {
          const tokenData = JSON.parse(data);
          if (tokenData.userId === userId) {
            return key.replace("email_change:", "");
          }
        } catch {
          // Skip invalid JSON
        }
      }
    }
    return null;
  };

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
    redisService = app.get<RedisService>(RedisService);
  });

  afterAll(async () => {
    // Cleanup Redis keys to prevent test pollution
    const redisClient = redisService.getClient();
    const verificationKeys = await redisClient.keys("email_verification:*");
    const changeKeys = await redisClient.keys("email_change:*");
    if (verificationKeys.length > 0) {
      await redisClient.del(...verificationKeys);
    }
    if (changeKeys.length > 0) {
      await redisClient.del(...changeKeys);
    }

    // Cleanup test users
    await prisma.developerProfile.deleteMany({
      where: {
        user: {
          email: {
            contains: "e2e-verify",
          },
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: {
          contains: "e2e-verify",
        },
      },
    });
    await app.close();
  });

  describe("GET /api/auth/verify-email/:token", () => {
    let testUserEmail: string;
    let testUserId: string;
    let verificationToken: string;

    beforeAll(async () => {
      // Create user with unverified email
      testUserEmail = `e2e-verify-${Date.now()}@test.com`;
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: testUserEmail,
          password: "Test123!",
          name: "Verify Test User",
          role: "DEVELOPER",
        });

      testUserId = signupResponse.body.user.id;

      // Get verification token from Redis for this specific user
      // Prevents race conditions by filtering by userId
      verificationToken =
        (await getVerificationTokenByUserId(testUserId)) || "";
    });

    it("should verify email with valid token", async () => {
      if (!verificationToken) {
        // If no token found, create one manually for testing
        const redisClient = redisService.getClient();
        verificationToken = require("crypto").randomBytes(32).toString("hex");
        const tokenData = {
          userId: testUserId,
          email: testUserEmail,
          createdAt: new Date().toISOString(),
        };
        await redisClient.setex(
          `email_verification:${verificationToken}`,
          86400,
          JSON.stringify(tokenData),
        );
      }

      const response = await request(app.getHttpServer())
        .get(`/api/auth/verify-email/${verificationToken}`)
        .expect(200);

      expect(response.body).toHaveProperty("message");
      expect(response.body.message).toContain("verified");

      // Verify user email is now verified
      const user = await prisma.user.findUnique({
        where: { id: testUserId },
      });
      expect(user?.emailVerified).toBe(true);
    });

    it("should reject invalid token", async () => {
      await request(app.getHttpServer())
        .get("/api/auth/verify-email/invalid-token-12345")
        .expect(400);
    });

    it("should reject expired token", async () => {
      // Create an expired token (TTL = 0)
      const expiredToken = require("crypto").randomBytes(32).toString("hex");
      const redisClient = redisService.getClient();
      const tokenData = {
        userId: testUserId,
        email: testUserEmail,
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(), // 25 hours ago
      };
      await redisClient.setex(
        `email_verification:${expiredToken}`,
        0, // Already expired
        JSON.stringify(tokenData),
      );

      // Wait a moment for Redis to expire
      await new Promise((resolve) => setTimeout(resolve, 100));

      await request(app.getHttpServer())
        .get(`/api/auth/verify-email/${expiredToken}`)
        .expect(400);
    });

    it("should reject already verified email", async () => {
      // Create a new user and verify their email
      const newUserEmail = `e2e-verify-already-${Date.now()}@test.com`;
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: newUserEmail,
          password: "Test123!",
          name: "Already Verified User",
          role: "DEVELOPER",
        });

      const newUserId = signupResponse.body.user.id;

      // Manually verify the email
      await prisma.user.update({
        where: { id: newUserId },
        data: { emailVerified: true },
      });

      // Create token for already verified user
      const token = require("crypto").randomBytes(32).toString("hex");
      const redisClient = redisService.getClient();
      const tokenData = {
        userId: newUserId,
        email: newUserEmail,
        createdAt: new Date().toISOString(),
      };
      await redisClient.setex(
        `email_verification:${token}`,
        86400,
        JSON.stringify(tokenData),
      );

      await request(app.getHttpServer())
        .get(`/api/auth/verify-email/${token}`)
        .expect(400);
    });
  });

  describe("POST /api/auth/resend-verification", () => {
    let accessToken: string;
    let testUserEmail: string;
    let testUserId: string;

    beforeEach(async () => {
      // Create user with unverified email
      testUserEmail = `e2e-resend-${Date.now()}@test.com`;
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: testUserEmail,
          password: "Test123!",
          name: "Resend Test User",
          role: "DEVELOPER",
        });

      accessToken = signupResponse.body.accessToken;
      testUserId = signupResponse.body.user.id;

      // Ensure email is not verified
      await prisma.user.update({
        where: { id: testUserId },
        data: { emailVerified: false },
      });
    });

    it("should resend verification email", async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/resend-verification")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty("message");
      expect(response.body.message).toContain("sent");

      // Verify token was created in Redis for this specific user
      const token = await getVerificationTokenByUserId(testUserId);
      expect(token).not.toBeNull();
    });

    it("should reject resend for already verified email", async () => {
      // Verify the email
      await prisma.user.update({
        where: { id: testUserId },
        data: { emailVerified: true },
      });

      await request(app.getHttpServer())
        .post("/api/auth/resend-verification")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(400);
    });

    it("should reject resend without authentication", async () => {
      await request(app.getHttpServer())
        .post("/api/auth/resend-verification")
        .expect(401);
    });

    it("should rate limit resend requests", async () => {
      // Make 3 requests (should succeed)
      for (let i = 0; i < 3; i++) {
        await request(app.getHttpServer())
          .post("/api/auth/resend-verification")
          .set("Authorization", `Bearer ${accessToken}`)
          .expect(200);
      }

      // 4th request should be rate limited
      const response = await request(app.getHttpServer())
        .post("/api/auth/resend-verification")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(429);

      expect(response.body).toHaveProperty("code", "RATE_LIMIT_EXCEEDED");
    }, 15000);
  });

  describe("GET /api/auth/verification-status", () => {
    let accessToken: string;
    let verifiedAccessToken: string;

    beforeAll(async () => {
      // Create unverified user
      const unverifiedResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-status-unverified-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Unverified Status User",
          role: "DEVELOPER",
        });
      accessToken = unverifiedResponse.body.accessToken;

      // Create verified user
      const verifiedResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-status-verified-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Verified Status User",
          role: "DEVELOPER",
        });
      verifiedAccessToken = verifiedResponse.body.accessToken;

      // Manually verify the second user
      await prisma.user.update({
        where: { id: verifiedResponse.body.user.id },
        data: { emailVerified: true },
      });
    });

    it("should return verification status for unverified user", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/auth/verification-status")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty("emailVerified", false);
      expect(response.body).toHaveProperty("email");
      expect(response.body).toHaveProperty("canResend", true);
    });

    it("should return verification status for verified user", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/auth/verification-status")
        .set("Authorization", `Bearer ${verifiedAccessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty("emailVerified", true);
      expect(response.body).toHaveProperty("canResend", false);
    });

    it("should reject request without authentication", async () => {
      await request(app.getHttpServer())
        .get("/api/auth/verification-status")
        .expect(401);
    });
  });

  describe("POST /api/auth/change-email", () => {
    let accessToken: string;
    let testUserId: string;

    beforeEach(async () => {
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-change-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Change Email User",
          role: "DEVELOPER",
        });

      accessToken = signupResponse.body.accessToken;
      testUserId = signupResponse.body.user.id;
    });

    it("should initiate email change", async () => {
      const newEmail = `e2e-change-new-${Date.now()}@test.com`;

      const response = await request(app.getHttpServer())
        .post("/api/auth/change-email")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ newEmail })
        .expect(200);

      expect(response.body).toHaveProperty("token");
      expect(response.body).toHaveProperty("message");

      // Verify email change token was created for this specific user
      const token = await getEmailChangeTokenByUserId(testUserId);
      expect(token).not.toBeNull();
    });

    it("should reject invalid email format", async () => {
      await request(app.getHttpServer())
        .post("/api/auth/change-email")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ newEmail: "invalid-email" })
        .expect(400);
    });

    it("should reject duplicate email", async () => {
      const existingEmail = `e2e-change-existing-${Date.now()}@test.com`;

      // Create another user with this email
      await request(app.getHttpServer()).post("/api/auth/signup").send({
        email: existingEmail,
        password: "Test123!",
        name: "Existing User",
        role: "DEVELOPER",
      });

      await request(app.getHttpServer())
        .post("/api/auth/change-email")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ newEmail: existingEmail })
        .expect(400);
    });

    it("should reject same email as current", async () => {
      const user = await prisma.user.findUnique({
        where: { id: testUserId },
      });

      await request(app.getHttpServer())
        .post("/api/auth/change-email")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ newEmail: user?.email })
        .expect(400);
    });

    it("should reject request without authentication", async () => {
      await request(app.getHttpServer())
        .post("/api/auth/change-email")
        .send({ newEmail: "new@test.com" })
        .expect(401);
    });
  });

  describe("POST /api/auth/confirm-email-change/:token", () => {
    let testUserId: string;
    let oldEmail: string;
    let newEmail: string;
    let changeToken: string;

    beforeEach(async () => {
      // Create user
      oldEmail = `e2e-confirm-old-${Date.now()}@test.com`;
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: oldEmail,
          password: "Test123!",
          name: "Confirm Change User",
          role: "DEVELOPER",
        });

      testUserId = signupResponse.body.user.id;
      newEmail = `e2e-confirm-new-${Date.now()}@test.com`;

      // Create email change token manually
      changeToken = require("crypto").randomBytes(32).toString("hex");
      const redisClient = redisService.getClient();
      const changeData = {
        userId: testUserId,
        oldEmail,
        newEmail,
        createdAt: Date.now(),
      };
      await redisClient.setex(
        `email_change:${changeToken}`,
        86400,
        JSON.stringify(changeData),
      );
    });

    it("should confirm email change with valid token", async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/auth/confirm-email-change/${changeToken}`)
        .expect(200);

      expect(response.body).toHaveProperty("message");

      // Verify email was changed
      const user = await prisma.user.findUnique({
        where: { id: testUserId },
      });
      expect(user?.email).toBe(newEmail);
      expect(user?.emailVerified).toBe(true);
    });

    it("should reject invalid token", async () => {
      await request(app.getHttpServer())
        .post("/api/auth/confirm-email-change/invalid-token-12345")
        .expect(400);
    });

    it("should reject expired token", async () => {
      // Create expired token
      const expiredToken = require("crypto").randomBytes(32).toString("hex");
      const redisClient = redisService.getClient();
      const changeData = {
        userId: testUserId,
        oldEmail,
        newEmail: `e2e-expired-${Date.now()}@test.com`,
        createdAt: Date.now() - 25 * 60 * 60 * 1000, // 25 hours ago
      };
      await redisClient.setex(
        `email_change:${expiredToken}`,
        0, // Already expired
        JSON.stringify(changeData),
      );

      await new Promise((resolve) => setTimeout(resolve, 100));

      await request(app.getHttpServer())
        .post(`/api/auth/confirm-email-change/${expiredToken}`)
        .expect(400);
    });
  });

  describe("Rate Limiting", () => {
    let accessToken: string;

    beforeEach(async () => {
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: `e2e-rate-limit-${Date.now()}@test.com`,
          password: "Test123!",
          name: "Rate Limit User",
          role: "DEVELOPER",
        });
      accessToken = signupResponse.body.accessToken;

      // Ensure email is not verified
      await prisma.user.update({
        where: { id: signupResponse.body.user.id },
        data: { emailVerified: false },
      });
    });

    it("should rate limit verification attempts by IP", async () => {
      const testUserId = (await prisma.user.findFirst({
        where: { email: { contains: "e2e-rate-limit" } },
      }))!.id;

      // Create valid tokens for the test user
      const tokens: string[] = [];
      for (let i = 0; i < 11; i++) {
        const token = require("crypto").randomBytes(32).toString("hex");
        const redisClient = redisService.getClient();
        const tokenData = {
          userId: testUserId,
          email: `e2e-rate-limit-${Date.now()}@test.com`,
          createdAt: new Date().toISOString(),
        };
        await redisClient.setex(
          `email_verification:${token}`,
          86400,
          JSON.stringify(tokenData),
        );
        tokens.push(token);
      }

      // Make requests until rate limit is hit
      // Rate limit is 10 attempts per hour per IP
      let rateLimited = false;
      for (let i = 0; i < 11; i++) {
        const response = await request(app.getHttpServer()).get(
          `/api/auth/verify-email/${tokens[i]}`,
        );

        if (response.status === 429) {
          rateLimited = true;
          expect(response.body).toHaveProperty("code", "RATE_LIMIT_EXCEEDED");
          break;
        }
      }

      // Verify rate limiting actually occurred
      expect(rateLimited).toBe(true);
    }, 20000);
  });

  describe("Complete Email Verification Flow", () => {
    it("should complete full verification flow: signup → resend → verify", async () => {
      const testEmail = `e2e-flow-${Date.now()}@test.com`;

      // 1. Signup
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: testEmail,
          password: "Test123!",
          name: "Flow Test User",
          role: "DEVELOPER",
        })
        .expect(201);

      const accessToken = signupResponse.body.accessToken;
      const userId = signupResponse.body.user.id;

      // Verify email is not verified
      expect(signupResponse.body.user.emailVerified).toBe(false);

      // 2. Check verification status
      const statusResponse = await request(app.getHttpServer())
        .get("/api/auth/verification-status")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(statusResponse.body.emailVerified).toBe(false);
      expect(statusResponse.body.canResend).toBe(true);

      // 3. Resend verification email
      await request(app.getHttpServer())
        .post("/api/auth/resend-verification")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      // 4. Get token from Redis for this specific user and verify
      const token = await getVerificationTokenByUserId(userId);
      expect(token).not.toBeNull();

      // 5. Verify email
      await request(app.getHttpServer())
        .get(`/api/auth/verify-email/${token}`)
        .expect(200);

      // 6. Verify email is now verified
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });
      expect(user?.emailVerified).toBe(true);

      // 7. Check verification status again
      const finalStatusResponse = await request(app.getHttpServer())
        .get("/api/auth/verification-status")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(finalStatusResponse.body.emailVerified).toBe(true);
      expect(finalStatusResponse.body.canResend).toBe(false);
    }, 30000);
  });
});
