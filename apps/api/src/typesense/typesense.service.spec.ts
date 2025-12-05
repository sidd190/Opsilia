import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { TypesenseService } from "./typesense.service";

describe("TypesenseService", () => {
  let service: TypesenseService;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string> = {
        TYPESENSE_HOST: "localhost",
        TYPESENSE_PORT: "8108",
        TYPESENSE_PROTOCOL: "http",
        TYPESENSE_API_KEY: "test_key",
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypesenseService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<TypesenseService>(TypesenseService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("should return Typesense client", () => {
    const client = service.getClient();
    expect(client).toBeDefined();
    expect(client.collections).toBeDefined();
  });

  describe("indexing methods", () => {
    it("should have indexUser method", () => {
      expect(service.indexUser).toBeDefined();
    });

    it("should have indexJob method", () => {
      expect(service.indexJob).toBeDefined();
    });

    it("should have indexProject method", () => {
      expect(service.indexProject).toBeDefined();
    });
  });

  describe("deletion methods", () => {
    it("should have deleteUser method", () => {
      expect(service.deleteUser).toBeDefined();
    });

    it("should have deleteJob method", () => {
      expect(service.deleteJob).toBeDefined();
    });

    it("should have deleteProject method", () => {
      expect(service.deleteProject).toBeDefined();
    });
  });

  describe("indexUser", () => {
    it("should index user with all fields", async () => {
      const mockUser = {
        id: "user-123",
        name: "Test User",
        email: "test@example.com",
        role: "DEVELOPER",
        bio: "Test bio",
        location: "San Francisco",
        skills: ["JavaScript", "TypeScript"],
        languages: ["JavaScript"],
        title: "Senior Developer",
        experience: 5,
        availability: "available",
        githubUsername: "testuser",
        targetRoles: ["Tech Lead"],
        githubScore: 85,
        leetcodeUsername: "testuser",
        leetcodeScore: 90,
        hireabilityScore: 88,
        combinedScore: 87,
        isPremium: true,
        createdAt: new Date(),
      };

      const mockUpsert = jest.fn().mockResolvedValue({});
      const mockDocuments = jest.fn().mockReturnValue({
        upsert: mockUpsert,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await service.indexUser(mockUser);

      expect(mockCollections).toHaveBeenCalledWith("users");
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockUser.id,
          email: mockUser.email,
          role: mockUser.role,
        }),
      );
    });

    it("should handle optional fields", async () => {
      const minimalUser = {
        id: "user-456",
        email: "minimal@example.com",
        role: "DEVELOPER",
        createdAt: new Date(),
      };

      const mockUpsert = jest.fn().mockResolvedValue({});
      const mockDocuments = jest.fn().mockReturnValue({
        upsert: mockUpsert,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await service.indexUser(minimalUser);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: minimalUser.id,
          email: minimalUser.email,
          skills: [],
          languages: [],
        }),
      );
    });

    it("should throw error on indexing failure", async () => {
      const mockUser = {
        id: "user-error",
        email: "error@example.com",
        role: "DEVELOPER",
        createdAt: new Date(),
      };

      const mockUpsert = jest
        .fn()
        .mockRejectedValue(new Error("Indexing failed"));
      const mockDocuments = jest.fn().mockReturnValue({
        upsert: mockUpsert,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await expect(service.indexUser(mockUser)).rejects.toThrow(
        "Indexing failed",
      );
    });
  });

  describe("deleteUser", () => {
    it("should delete user from index", async () => {
      const userId = "user-to-delete";

      const mockDelete = jest.fn().mockResolvedValue({});
      const mockDocuments = jest.fn().mockReturnValue({
        delete: mockDelete,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await service.deleteUser(userId);

      expect(mockCollections).toHaveBeenCalledWith("users");
      expect(mockDocuments).toHaveBeenCalledWith(userId);
      expect(mockDelete).toHaveBeenCalled();
    });

    it("should handle deletion errors gracefully", async () => {
      const userId = "nonexistent-user";

      const mockDelete = jest.fn().mockRejectedValue(new Error("Not found"));
      const mockDocuments = jest.fn().mockReturnValue({
        delete: mockDelete,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      // Should not throw
      await expect(service.deleteUser(userId)).resolves.not.toThrow();
    });
  });

  describe("indexJob", () => {
    it("should index job with all fields", async () => {
      const mockJob = {
        id: "job-123",
        title: "Senior Developer",
        description: "Great opportunity",
        companyName: "Tech Corp",
        companyId: "company-123",
        location: "San Francisco",
        remote: true,
        type: "full-time",
        experience: "senior",
        salaryMin: 120000,
        salaryMax: 180000,
        currency: "USD",
        skills: ["JavaScript", "React"],
        minHireabilityScore: 80,
        status: "published",
        publishedAt: new Date(),
        createdAt: new Date(),
      };

      const mockUpsert = jest.fn().mockResolvedValue({});
      const mockDocuments = jest.fn().mockReturnValue({
        upsert: mockUpsert,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await service.indexJob(mockJob);

      expect(mockCollections).toHaveBeenCalledWith("jobs");
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockJob.id,
          title: mockJob.title,
          companyName: mockJob.companyName,
        }),
      );
    });
  });

  describe("indexProject", () => {
    it("should index project with all fields", async () => {
      const mockProject = {
        id: "project-123",
        name: "Awesome Project",
        description: "A great project",
        userId: "user-123",
        userName: "Test User",
        url: "https://example.com",
        repoUrl: "https://github.com/user/repo",
        languages: ["JavaScript", "TypeScript"],
        technologies: ["React", "Node.js"],
        stars: 100,
        forks: 20,
        sourceType: "github",
        complexityScore: 85,
        qualityScore: 90,
        status: "active",
        featured: true,
        createdAt: new Date(),
      };

      const mockUpsert = jest.fn().mockResolvedValue({});
      const mockDocuments = jest.fn().mockReturnValue({
        upsert: mockUpsert,
      });
      const mockCollections = jest.fn().mockReturnValue({
        documents: mockDocuments,
      });

      jest
        .spyOn(service.getClient(), "collections")
        .mockImplementation(mockCollections as any);

      await service.indexProject(mockProject);

      expect(mockCollections).toHaveBeenCalledWith("projects");
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockProject.id,
          name: mockProject.name,
          stars: mockProject.stars,
        }),
      );
    });
  });
});
