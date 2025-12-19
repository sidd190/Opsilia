import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GitHubTokenService } from "./github-token.service";
import { PrismaService } from "../../database/prisma.service";

describe("GitHubTokenService", () => {
  let service: GitHubTokenService;
  let prismaService: PrismaService;
  let _configService: ConfigService;

  const mockUserId = "user-123";
  const mockToken = "ghp_test_token_12345";
  const mockEncryptionKey =
    "test-encryption-key-at-least-32-bytes-long-for-aes-256";

  beforeEach(async () => {
    const mockConfigService = {
      getOrThrow: jest.fn((key: string) => {
        if (key === "GITHUB_TOKEN_ENCRYPTION_KEY") {
          return mockEncryptionKey;
        }
        throw new Error(`Unknown config key: ${key}`);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GitHubTokenService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              update: jest.fn(),
              findUnique: jest.fn(),
            },
          },
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<GitHubTokenService>(GitHubTokenService);
    prismaService = module.get<PrismaService>(PrismaService);
    _configService = module.get<ConfigService>(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("storeToken", () => {
    it("should store encrypted token successfully", async () => {
      const updateSpy = jest
        .spyOn(prismaService.user, "update")
        .mockResolvedValue({
          id: mockUserId,
          githubToken: "encrypted-token",
        } as any);

      await service.storeToken(mockUserId, mockToken);

      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: mockUserId },
        data: { githubToken: expect.any(String) },
      });

      // Verify the stored token is encrypted (format: iv:authTag:encryptedData)
      const storedToken = updateSpy.mock.calls[0][0].data.githubToken;
      expect(storedToken).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);
      expect(storedToken).not.toBe(mockToken);
    });

    it("should throw BadRequestException for empty token", async () => {
      await expect(service.storeToken(mockUserId, "")).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.storeToken(mockUserId, "   ")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw BadRequestException for empty userId", async () => {
      await expect(service.storeToken("", mockToken)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.storeToken("   ", mockToken)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw InternalServerErrorException on database error", async () => {
      jest
        .spyOn(prismaService.user, "update")
        .mockRejectedValue(new Error("Database error"));

      await expect(service.storeToken(mockUserId, mockToken)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe("getToken", () => {
    it("should decrypt and return token when user has encrypted one", async () => {
      // First, store a token to get the encrypted format
      const updateSpy = jest
        .spyOn(prismaService.user, "update")
        .mockResolvedValue({
          id: mockUserId,
          githubToken: "encrypted-token",
        } as any);

      await service.storeToken(mockUserId, mockToken);
      const encryptedToken = updateSpy.mock.calls[0][0].data.githubToken;

      // Now retrieve it
      jest.spyOn(prismaService.user, "findUnique").mockResolvedValue({
        id: mockUserId,
        githubToken: encryptedToken,
      } as any);

      const result = await service.getToken(mockUserId);

      expect(result).toBe(mockToken);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUserId },
        select: { githubToken: true },
      });
    });

    it("should return legacy unencrypted token as-is", async () => {
      jest.spyOn(prismaService.user, "findUnique").mockResolvedValue({
        id: mockUserId,
        githubToken: mockToken,
      } as any);

      const result = await service.getToken(mockUserId);

      expect(result).toBe(mockToken);
    });

    it("should return null when user has no token", async () => {
      jest.spyOn(prismaService.user, "findUnique").mockResolvedValue({
        id: mockUserId,
        githubToken: null,
      } as any);

      const result = await service.getToken(mockUserId);

      expect(result).toBeNull();
    });

    it("should return null when user does not exist", async () => {
      jest.spyOn(prismaService.user, "findUnique").mockResolvedValue(null);

      const result = await service.getToken(mockUserId);

      expect(result).toBeNull();
    });

    it("should throw BadRequestException for empty userId", async () => {
      await expect(service.getToken("")).rejects.toThrow(BadRequestException);
      await expect(service.getToken("   ")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw InternalServerErrorException on database error", async () => {
      jest
        .spyOn(prismaService.user, "findUnique")
        .mockRejectedValue(new Error("Database error"));

      await expect(service.getToken(mockUserId)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe("revokeToken", () => {
    it("should revoke token successfully", async () => {
      const updateSpy = jest
        .spyOn(prismaService.user, "update")
        .mockResolvedValue({
          id: mockUserId,
          githubToken: null,
        } as any);

      await service.revokeToken(mockUserId);

      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: mockUserId },
        data: { githubToken: null },
      });
    });

    it("should throw BadRequestException for empty userId", async () => {
      await expect(service.revokeToken("")).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.revokeToken("   ")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw InternalServerErrorException on database error", async () => {
      jest
        .spyOn(prismaService.user, "update")
        .mockRejectedValue(new Error("Database error"));

      await expect(service.revokeToken(mockUserId)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe("hasToken", () => {
    it("should return true when user has token", async () => {
      jest.spyOn(service, "getToken").mockResolvedValue(mockToken);

      const result = await service.hasToken(mockUserId);

      expect(result).toBe(true);
    });

    it("should return false when user has no token", async () => {
      jest.spyOn(service, "getToken").mockResolvedValue(null);

      const result = await service.hasToken(mockUserId);

      expect(result).toBe(false);
    });
  });
});
