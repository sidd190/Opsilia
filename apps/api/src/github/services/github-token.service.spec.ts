import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { GitHubTokenService } from "./github-token.service";
import { PrismaService } from "../../database/prisma.service";

describe("GitHubTokenService", () => {
  let service: GitHubTokenService;
  let prismaService: PrismaService;

  const mockUserId = "user-123";
  const mockToken = "ghp_test_token_12345";

  beforeEach(async () => {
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
      ],
    }).compile();

    service = module.get<GitHubTokenService>(GitHubTokenService);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("storeToken", () => {
    it("should store token successfully", async () => {
      const updateSpy = jest
        .spyOn(prismaService.user, "update")
        .mockResolvedValue({
          id: mockUserId,
          githubToken: mockToken,
        } as any);

      await service.storeToken(mockUserId, mockToken);

      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: mockUserId },
        data: { githubToken: mockToken },
      });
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
    it("should return token when user has one", async () => {
      jest.spyOn(prismaService.user, "findUnique").mockResolvedValue({
        id: mockUserId,
        githubToken: mockToken,
      } as any);

      const result = await service.getToken(mockUserId);

      expect(result).toBe(mockToken);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUserId },
        select: { githubToken: true },
      });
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
