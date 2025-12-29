import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

describe("PublicProfileController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userId: string;
  let username: string;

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

    // Create test user with username
    const signupResponse = await request(app.getHttpServer())
      .post("/api/auth/signup")
      .send({
        email: "test-public-profile@test.com",
        password: "Test123!",
        name: "Public Test User",
        role: "DEVELOPER",
      });

    const accessToken = signupResponse.body.accessToken;
    userId = signupResponse.body.user.id;

    // Set username
    username = "publictestuser";
    await request(app.getHttpServer())
      .post("/api/users/username")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        username,
        source: "custom",
      });

    // Create public profile
    await prisma.developerProfile.upsert({
      where: { userId },
      create: {
        userId,
        title: "Full Stack Developer",
        experience: 5,
        skills: ["JavaScript", "TypeScript"],
        isPublicProfile: true,
        showResumePublicly: true,
        showJobSeekingStatus: true,
        resume: "https://example.com/resume.pdf",
        jobSeekingStatus: "ACTIVELY_LOOKING",
      },
      update: {
        title: "Full Stack Developer",
        experience: 5,
        skills: ["JavaScript", "TypeScript"],
        isPublicProfile: true,
        showResumePublicly: true,
        showJobSeekingStatus: true,
        resume: "https://example.com/resume.pdf",
        jobSeekingStatus: "ACTIVELY_LOOKING",
      },
    });

    // Update user with public data
    await prisma.user.update({
      where: { id: userId },
      data: {
        name: "Public Test User",
        bio: "I am a developer",
        location: "New York",
        website: "https://example.com",
        githubUsername: "publicuser",
        leetcodeUsername: "publicuser",
        twitter: "publicuser",
        linkedin: "publicuser",
        pronouns: "he/him",
      },
    });
  });

  afterAll(async () => {
    // Cleanup
    await prisma.developerProfile.deleteMany({
      where: { userId },
    });
    await prisma.user.deleteMany({
      where: { email: "test-public-profile@test.com" },
    });
    await app.close();
  });

  describe("GET /api/profile/public/:username", () => {
    it("should return public profile without authentication", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty("id");
          expect(res.body).toHaveProperty("username", username);
          expect(res.body).toHaveProperty("name");
          expect(res.body).toHaveProperty("developerProfile");
          expect(res.body.developerProfile).toHaveProperty("title");
          expect(res.body.developerProfile).toHaveProperty("skills");
        });
    });

    it("should include public resume when showResumePublicly is true", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.developerProfile.resume).toBe(
            "https://example.com/resume.pdf",
          );
        });
    });

    it("should include job seeking status when showJobSeekingStatus is true", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.developerProfile.jobSeekingStatus).toBe(
            "ACTIVELY_LOOKING",
          );
        });
    });

    it("should not include private data (expectedSalary, targetRoles)", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.developerProfile).not.toHaveProperty(
            "expectedSalary",
          );
          expect(res.body.developerProfile).not.toHaveProperty("targetRoles");
        });
    });

    it("should return 404 for non-existent username", () => {
      return request(app.getHttpServer())
        .get("/api/profile/public/nonexistentuser12345")
        .expect(404);
    });

    it("should return 404 for private profile", async () => {
      // Create a user with private profile
      const signupResponse = await request(app.getHttpServer())
        .post("/api/auth/signup")
        .send({
          email: "test-private-profile@test.com",
          password: "Test123!",
          name: "Private User",
          role: "DEVELOPER",
        });

      const accessToken = signupResponse.body.accessToken;
      const privateUserId = signupResponse.body.user.id;
      const privateUsername = "privateuser";

      // Set username
      await request(app.getHttpServer())
        .post("/api/users/username")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          username: privateUsername,
          source: "custom",
        });

      // Create private profile
      await prisma.developerProfile.upsert({
        where: { userId: privateUserId },
        create: {
          userId: privateUserId,
          isPublicProfile: false,
        },
        update: {
          isPublicProfile: false,
        },
      });

      return request(app.getHttpServer())
        .get(`/api/profile/public/${privateUsername}`)
        .expect(404)
        .finally(async () => {
          // Cleanup
          await prisma.user.deleteMany({
            where: { email: "test-private-profile@test.com" },
          });
        });
    });

    it("should hide resume when showResumePublicly is false", async () => {
      // Update profile to hide resume
      await prisma.developerProfile.update({
        where: { userId },
        data: { showResumePublicly: false },
      });

      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.developerProfile.resume).toBeNull();
        })
        .finally(async () => {
          // Restore
          await prisma.developerProfile.update({
            where: { userId },
            data: { showResumePublicly: true },
          });
        });
    });

    it("should hide job seeking status when showJobSeekingStatus is false", async () => {
      // Update profile to hide job status
      await prisma.developerProfile.update({
        where: { userId },
        data: { showJobSeekingStatus: false },
      });

      return request(app.getHttpServer())
        .get(`/api/profile/public/${username}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.developerProfile.jobSeekingStatus).toBeNull();
        })
        .finally(async () => {
          // Restore
          await prisma.developerProfile.update({
            where: { userId },
            data: { showJobSeekingStatus: true },
          });
        });
    });

    it("should work with case-insensitive username", () => {
      return request(app.getHttpServer())
        .get(`/api/profile/public/${username.toUpperCase()}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.username).toBe(username);
        });
    });
  });
});
