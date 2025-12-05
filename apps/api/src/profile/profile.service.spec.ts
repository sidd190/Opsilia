import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException, BadRequestException } from "@nestjs/common";
import { ProfileService } from "./profile.service";
import { PrismaService } from "../database/prisma.service";
import { TypesenseService } from "../typesense/typesense.service";

describe("ProfileService", () => {
  let service: ProfileService;
  let prisma: PrismaService;
  let typesense: TypesenseService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
    developerProfile: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockTypesenseService = {
    indexUser: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfileService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: TypesenseService,
          useValue: mockTypesenseService,
        },
      ],
    }).compile();

    service = module.get<ProfileService>(ProfileService);
    prisma = module.get<PrismaService>(PrismaService);
    typesense = module.get<TypesenseService>(TypesenseService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getMyProfile", () => {
    it("should return profile with user data", async () => {
      const mockProfile = {
        id: "profile-1",
        userId: "user-1",
        title: "Developer",
        skills: ["JavaScript"],
        user: {
          id: "user-1",
          name: "Test User",
          email: "test@test.com",
        },
      };

      mockPrismaService.developerProfile.findUnique.mockResolvedValue(
        mockProfile,
      );

      const result = await service.getMyProfile("user-1");

      expect(result).toEqual(mockProfile);
      expect(prisma.developerProfile.findUnique).toHaveBeenCalledWith({
        where: { userId: "user-1" },
        include: expect.any(Object),
      });
    });

    it("should throw NotFoundException if profile not found", async () => {
      mockPrismaService.developerProfile.findUnique.mockResolvedValue(null);

      await expect(service.getMyProfile("user-1")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("createOrUpdateProfile", () => {
    it("should update existing profile", async () => {
      const mockUser = {
        id: "user-1",
        role: "DEVELOPER",
        developerProfile: { id: "profile-1" },
      };

      const mockUpdatedProfile = {
        id: "profile-1",
        title: "Senior Developer",
        skills: ["JavaScript", "TypeScript"],
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.developerProfile.update.mockResolvedValue(
        mockUpdatedProfile,
      );
      mockTypesenseService.indexUser.mockResolvedValue(undefined);

      const dto = {
        title: "Senior Developer",
        skills: ["JavaScript", "TypeScript"],
      };

      const result = await service.createOrUpdateProfile("user-1", dto);

      expect(result).toEqual(mockUpdatedProfile);
      expect(prisma.developerProfile.update).toHaveBeenCalled();
      expect(typesense.indexUser).toHaveBeenCalled();
    });

    it("should create new profile if none exists", async () => {
      const mockUser = {
        id: "user-1",
        role: "DEVELOPER",
        developerProfile: null,
      };

      const mockNewProfile = {
        id: "profile-1",
        userId: "user-1",
        title: "Junior Developer",
        skills: ["JavaScript"],
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.developerProfile.create.mockResolvedValue(
        mockNewProfile,
      );
      mockTypesenseService.indexUser.mockResolvedValue(undefined);

      const dto = {
        title: "Junior Developer",
        skills: ["JavaScript"],
      };

      const result = await service.createOrUpdateProfile("user-1", dto);

      expect(result).toEqual(mockNewProfile);
      expect(prisma.developerProfile.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "user-1",
            title: "Junior Developer",
            skills: ["JavaScript"],
          }),
        }),
      );
    });

    it("should throw BadRequestException if user is not developer", async () => {
      const mockUser = {
        id: "user-1",
        role: "EMPLOYER",
        developerProfile: null,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(service.createOrUpdateProfile("user-1", {})).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw NotFoundException if user not found", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.createOrUpdateProfile("nonexistent", {}),
      ).rejects.toThrow(NotFoundException);
    });

    it("should update profile with all fields", async () => {
      const mockUser = {
        id: "user-1",
        role: "DEVELOPER",
        developerProfile: { id: "profile-1" },
      };

      const fullDto = {
        title: "Full Stack Developer",
        experience: 5,
        skills: ["JavaScript", "TypeScript", "React", "Node.js"],
        languages: ["JavaScript", "TypeScript", "Python"],
        targetRoles: ["Senior Developer", "Tech Lead"],
        availability: "available" as const,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.developerProfile.update.mockResolvedValue({
        id: "profile-1",
        userId: "user-1",
        ...fullDto,
      });
      mockTypesenseService.indexUser.mockResolvedValue(undefined);

      const result = await service.createOrUpdateProfile("user-1", fullDto);

      expect(result).toMatchObject(fullDto);
      expect(prisma.developerProfile.update).toHaveBeenCalled();
    });
  });

  describe("getProfile", () => {
    it("should return public profile by userId", async () => {
      const mockProfile = {
        id: "profile-1",
        userId: "user-1",
        title: "Developer",
        skills: ["JavaScript"],
        user: {
          id: "user-1",
          name: "Test User",
          email: "test@test.com",
        },
      };

      mockPrismaService.developerProfile.findUnique.mockResolvedValue(
        mockProfile,
      );

      const result = await service.getProfile("user-1");

      expect(result).toEqual(mockProfile);
      expect(prisma.developerProfile.findUnique).toHaveBeenCalledWith({
        where: { userId: "user-1" },
        include: expect.any(Object),
      });
    });

    it("should throw NotFoundException if profile not found", async () => {
      mockPrismaService.developerProfile.findUnique.mockResolvedValue(null);

      await expect(service.getProfile("nonexistent")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("updateTargetRoles", () => {
    it("should update target roles", async () => {
      const existingProfile = {
        id: "profile-1",
        userId: "user-1",
        targetRoles: ["Old Role"],
      };

      const mockProfile = {
        id: "profile-1",
        userId: "user-1",
        targetRoles: ["Backend Engineer", "DevOps Engineer"],
      };

      mockPrismaService.developerProfile.findUnique.mockResolvedValue(
        existingProfile,
      );
      mockPrismaService.developerProfile.update.mockResolvedValue(mockProfile);
      mockTypesenseService.indexUser.mockResolvedValue(undefined);

      const targetRoles = ["Backend Engineer", "DevOps Engineer"];
      const result = await service.updateTargetRoles("user-1", targetRoles);

      expect(result).toEqual(mockProfile);
      expect(prisma.developerProfile.findUnique).toHaveBeenCalledWith({
        where: { userId: "user-1" },
      });
      expect(prisma.developerProfile.update).toHaveBeenCalledWith({
        where: { userId: "user-1" },
        data: { targetRoles },
      });
    });

    it("should handle empty target roles array", async () => {
      const existingProfile = {
        id: "profile-1",
        userId: "user-1",
        targetRoles: ["Old Role"],
      };

      const mockProfile = {
        id: "profile-1",
        userId: "user-1",
        targetRoles: [],
      };

      mockPrismaService.developerProfile.findUnique.mockResolvedValue(
        existingProfile,
      );
      mockPrismaService.developerProfile.update.mockResolvedValue(mockProfile);
      mockTypesenseService.indexUser.mockResolvedValue(undefined);

      const result = await service.updateTargetRoles("user-1", []);

      expect(result.targetRoles).toEqual([]);
    });

    it("should throw NotFoundException if profile not found", async () => {
      mockPrismaService.developerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.updateTargetRoles("nonexistent", ["Role"]),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
