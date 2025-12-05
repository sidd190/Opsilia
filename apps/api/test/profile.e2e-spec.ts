import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import * as request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

describe("ProfileController (e2e)", () => {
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
        email: "test-profile@test.com",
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
      where: { email: "test-profile@test.com" },
    });
    await app.close();
  });

  describe("GET /api/profile/me", () => {
    it("should return my profile", () => {
      return request(app.getHttpServer())
        .get("/api/profile/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("id");
          expect(res.body).toHaveProperty("userId", userId);
          expect(res.body.user).toHaveProperty("email");
          expect(res.body.skills).toEqual([]);
          expect(res.body.githubDataSource).toBe("none");
        });
    });

    it("should return 401 without token", () => {
      return request(app.getHttpServer()).get("/api/profile/me").expect(401);
    });
  });

  describe("POST /api/profile", () => {
    it("should update profile", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          title: "Full Stack Developer",
          experience: 3,
          skills: ["JavaScript", "TypeScript"],
          languages: ["JavaScript"],
          targetRoles: ["Full Stack Engineer"],
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.title).toBe("Full Stack Developer");
          expect(res.body.experience).toBe(3);
          expect(res.body.skills).toContain("JavaScript");
        });
    });

    it("should validate input", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          experience: -5, // Invalid
        })
        .expect(400);
    });
  });

  describe("PATCH /api/profile/target-roles", () => {
    it("should update target roles", () => {
      return request(app.getHttpServer())
        .patch("/api/profile/target-roles")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          targetRoles: ["Backend Engineer", "DevOps Engineer"],
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.targetRoles).toHaveLength(2);
        });
    });

    it("should handle empty target roles", () => {
      return request(app.getHttpServer())
        .patch("/api/profile/target-roles")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          targetRoles: [],
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.targetRoles).toEqual([]);
        });
    });
  });

  describe("GET /api/profile/:userId", () => {
    it("should get profile by userId", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/${userId}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("userId", userId);
          expect(res.body.user).toHaveProperty("email");
        });
    });

    it("should return 404 for non-existent profile", () => {
      return request(app.getHttpServer())
        .get("/api/profile/nonexistent-user-id")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(404);
    });

    it("should require authentication", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/${userId}`)
        .expect(401);
    });
  });

  describe("Profile Updates", () => {
    it("should update multiple fields at once", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          title: "Senior Full Stack Developer",
          experience: 5,
          skills: ["JavaScript", "TypeScript", "React", "Node.js"],
          languages: ["JavaScript", "TypeScript", "Python"],
          targetRoles: ["Tech Lead", "Engineering Manager"],
          bio: "Experienced developer with a passion for clean code",
          location: "San Francisco, CA",
          availability: "available",
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.title).toBe("Senior Full Stack Developer");
          expect(res.body.experience).toBe(5);
          expect(res.body.skills).toHaveLength(4);
          expect(res.body.bio).toBe(
            "Experienced developer with a passion for clean code",
          );
        });
    });

    it("should handle partial updates", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          bio: "Updated bio only",
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.bio).toBe("Updated bio only");
        });
    });

    it("should validate availability enum", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          availability: "invalid-status",
        })
        .expect(400);
    });

    it("should validate experience is non-negative", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          experience: -1,
        })
        .expect(400);
    });

    it("should validate skills array", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          skills: "not-an-array",
        })
        .expect(400);
    });
  });

  describe("Recruiter Profile Access", () => {
    let recruiterToken: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "test-recruiter-profile@test.com",
          password: "Test123!",
          name: "Test Recruiter",
          role: "EMPLOYER",
        });

      recruiterToken = response.body.accessToken;
    });

    afterAll(async () => {
      await prisma.user.deleteMany({
        where: { email: "test-recruiter-profile@test.com" },
      });
    });

    it("should not allow recruiters to create developer profiles", () => {
      return request(app.getHttpServer())
        .post("/api/profile")
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send({
          title: "Developer",
          skills: ["JavaScript"],
        })
        .expect(400);
    });

    it("should allow recruiters to view developer profiles", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/${userId}`)
        .set("Authorization", `Bearer ${recruiterToken}`)
        .expect(200);
    });
  });
});
