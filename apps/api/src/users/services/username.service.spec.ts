import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { UsernameService } from "./username.service";
import { UsernameValidationService } from "./username-validation.service";
import { PrismaService } from "../../database/prisma.service";
import { UsernameSource } from "@prisma/client";

describe("UsernameService", () => {
  let service: UsernameService;
  let prisma: PrismaService;
  let validationService: UsernameValidationService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockValidationService = {
    validateUsername: jest.fn(),
    generateSuggestions: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsernameService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: UsernameValidationService,
          useValue: mockValidationService,
        },
      ],
    }).compile();

    service = module.get<UsernameService>(UsernameService);
    prisma = module.get<PrismaService>(PrismaService);
    validationService = module.get<UsernameValidationService>(
      UsernameValidationService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getUsernameStatus", () => {
    it("should return status for user without username", async () => {
      const mockUser = {
        username: null,
        usernameSource: null,
        usernameSetAt: null,
        githubUsername: "githubuser",
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.getUsernameStatus("user-1");

      expect(result).toEqual({
        username: null,
        source: null,
        canSet: true,
        isImmutable: false,
        githubUsername: "githubuser",
      });
    });

    it("should return status for user with username", async () => {
      const mockUser = {
        username: "johndoe",
        usernameSource: UsernameSource.CUSTOM,
        usernameSetAt: new Date(),
        githubUsername: "githubuser",
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.getUsernameStatus("user-1");

      expect(result).toEqual({
        username: "johndoe",
        source: UsernameSource.CUSTOM,
        canSet: false,
        isImmutable: true,
        githubUsername: "githubuser",
      });
    });

    it("should throw NotFoundException if user not found", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getUsernameStatus("invalid-user")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("checkAvailability", () => {
    it("should return available for valid unused username", async () => {
      mockValidationService.validateUsername.mockReturnValue({ valid: true });
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.checkAvailability("johndoe");

      expect(result).toEqual({
        available: true,
        username: "johndoe",
      });
    });

    it("should return unavailable with error for invalid username", async () => {
      mockValidationService.validateUsername.mockReturnValue({
        valid: false,
        error: "Invalid format",
      });

      const result = await service.checkAvailability("invalid!");

      expect(result).toEqual({
        available: false,
        username: "invalid!",
        error: "Invalid format",
      });
    });

    it("should return unavailable with suggestions for taken username", async () => {
      mockValidationService.validateUsername.mockReturnValue({ valid: true });
      mockPrismaService.user.findUnique.mockResolvedValue({ id: "user-1" });
      mockValidationService.generateSuggestions.mockReturnValue([
        "johndoe1",
        "johndoe2",
        "johndoe3",
      ]);

      const result = await service.checkAvailability("johndoe");

      expect(result).toEqual({
        available: false,
        username: "johndoe",
        suggestions: ["johndoe1", "johndoe2", "johndoe3"],
      });
    });
  });

  describe("setUsername", () => {
    it("should set username for first time (custom)", async () => {
      const mockUser = {
        id: "user-1",
        username: null,
        usernameSetAt: null,
        githubUsername: null,
      };

      mockPrismaService.user.findUnique
        .mockResolvedValueOnce(mockUser) // First call for user lookup
        .mockResolvedValueOnce(null); // Second call for availability check
      mockValidationService.validateUsername.mockReturnValue({ valid: true });
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        username: "johndoe",
      });

      await service.setUsername("user-1", "johndoe", UsernameSource.CUSTOM);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: {
          username: "johndoe",
          usernameSource: UsernameSource.CUSTOM,
          usernameSetAt: expect.any(Date),
        },
      });
    });

    it("should set username from GitHub", async () => {
      const mockUser = {
        id: "user-1",
        username: null,
        usernameSetAt: null,
        githubUsername: "githubuser",
      };

      mockPrismaService.user.findUnique
        .mockResolvedValueOnce(mockUser) // First call for user lookup
        .mockResolvedValueOnce(null); // Second call for availability check
      mockValidationService.validateUsername.mockReturnValue({ valid: true });
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        username: "githubuser",
      });

      await service.setUsername("user-1", undefined, UsernameSource.GITHUB);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: {
          username: "githubuser",
          usernameSource: UsernameSource.GITHUB,
          usernameSetAt: expect.any(Date),
        },
      });
    });

    it("should throw BadRequestException if username already set", async () => {
      const mockUser = {
        id: "user-1",
        username: "existing",
        usernameSetAt: new Date(),
        githubUsername: null,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.setUsername("user-1", "newusername", UsernameSource.CUSTOM),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw BadRequestException if GitHub username not available", async () => {
      const mockUser = {
        id: "user-1",
        username: null,
        usernameSetAt: null,
        githubUsername: null,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.setUsername("user-1", undefined, UsernameSource.GITHUB),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw BadRequestException for invalid username", async () => {
      const mockUser = {
        id: "user-1",
        username: null,
        usernameSetAt: null,
        githubUsername: null,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockValidationService.validateUsername.mockReturnValue({
        valid: false,
        error: "Invalid format",
      });

      await expect(
        service.setUsername("user-1", "invalid!", UsernameSource.CUSTOM),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw ConflictException if username already taken", async () => {
      const mockUser = {
        id: "user-1",
        username: null,
        usernameSetAt: null,
        githubUsername: null,
      };

      mockPrismaService.user.findUnique
        .mockResolvedValueOnce(mockUser) // First call for user lookup
        .mockResolvedValueOnce({ id: "other-user" }); // Second call - username taken
      mockValidationService.validateUsername.mockReturnValue({ valid: true });
      mockValidationService.generateSuggestions.mockReturnValue([
        "johndoe1",
        "johndoe2",
      ]);

      await expect(
        service.setUsername("user-1", "johndoe", UsernameSource.CUSTOM),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe("findByUsername", () => {
    it("should find user by username", async () => {
      const mockUser = {
        id: "user-1",
        username: "johndoe",
        developerProfile: {},
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findByUsername("johndoe");

      expect(result).toEqual(mockUser);
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { username: "johndoe" },
        include: { developerProfile: true },
      });
    });

    it("should convert username to lowercase", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await service.findByUsername("JohnDoe");

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { username: "johndoe" },
        include: { developerProfile: true },
      });
    });
  });
});
