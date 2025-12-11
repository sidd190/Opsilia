import { Test, TestingModule } from "@nestjs/testing";
import { EmailVerificationService } from "./email-verification.service";
import { PrismaService } from "../../database/prisma.service";
import { EmailService } from "../../common/services/email.service";
import { RedisService } from "../../redis/redis.service";
import { ConfigService } from "@nestjs/config";
import { BadRequestException, NotFoundException } from "@nestjs/common";

describe("EmailVerificationService", () => {
  let service: EmailVerificationService;
  let prismaService: jest.Mocked<PrismaService>;
  let emailService: jest.Mocked<EmailService>;
  let redisService: jest.Mocked<RedisService>;
  let mockRedisClient: { getdel: jest.Mock };

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findUnique: jest.fn() as jest.Mock,
        update: jest.fn() as jest.Mock,
      },
    };

    const mockEmailService = {
      sendVerificationEmail: jest.fn() as jest.Mock,
    };

    mockRedisClient = {
      getdel: jest.fn() as jest.Mock,
    };

    const mockRedisService = {
      set: jest.fn() as jest.Mock,
      get: jest.fn() as jest.Mock,
      del: jest.fn() as jest.Mock,
      getClient: jest.fn().mockReturnValue(mockRedisClient) as jest.Mock,
    };

    const mockConfigService = {
      get: jest.fn() as jest.Mock,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailVerificationService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<EmailVerificationService>(EmailVerificationService);
    prismaService = module.get(PrismaService);
    emailService = module.get(EmailService);
    redisService = module.get(RedisService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("generateVerificationToken", () => {
    it("should generate and store verification token", async () => {
      const userId = "user-123";

      redisService.set.mockResolvedValue(undefined);

      const result = await service.generateVerificationToken(userId);

      // Test behavior: token should be a string with reasonable length
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
      // Hex string from 32 bytes = 64 characters
      expect(result.length).toBe(64);

      // Verify token was stored in Redis
      expect(redisService.set).toHaveBeenCalledWith(
        expect.stringContaining("email_verification:"),
        userId,
        24 * 60 * 60,
      );
      // Verify the key contains the generated token
      const setCall = (redisService.set as jest.Mock).mock.calls[0];
      expect(setCall[0]).toBe(`email_verification:${result}`);
    });
  });

  describe("sendVerificationEmail", () => {
    it("should send verification email to user", async () => {
      const userId = "user-123";
      const user = {
        email: "test@example.com",
        name: "Test User",
        emailVerified: false,
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );
      jest
        .spyOn(service, "generateVerificationToken")
        .mockResolvedValue("token-123");
      emailService.sendVerificationEmail.mockResolvedValue(undefined);

      await service.sendVerificationEmail(userId);

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
        select: { email: true, name: true, emailVerified: true },
      });
      expect(emailService.sendVerificationEmail).toHaveBeenCalledWith(
        user.email,
        user.name,
        "token-123",
      );
    });

    it("should throw NotFoundException if user not found", async () => {
      const userId = "user-123";

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.sendVerificationEmail(userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should throw BadRequestException if email already verified", async () => {
      const userId = "user-123";
      const user = {
        email: "test@example.com",
        name: "Test User",
        emailVerified: true,
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(service.sendVerificationEmail(userId)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe("verifyEmail", () => {
    it("should verify email and update user", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const user = {
        id: userId,
        emailVerified: false,
      };

      mockRedisClient.getdel.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        ...user,
        emailVerified: true,
      } as any);

      await service.verifyEmail(token);

      expect(mockRedisClient.getdel).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { emailVerified: true },
      });
      // Token is atomically deleted by getdel, so no separate del call
      expect(redisService.del).not.toHaveBeenCalled();
    });

    it("should throw BadRequestException for invalid token", async () => {
      const token = "invalid-token";

      mockRedisClient.getdel.mockResolvedValue(null);

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockRedisClient.getdel).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
    });

    it("should throw NotFoundException if user not found", async () => {
      const token = "valid-token";
      const userId = "user-123";

      mockRedisClient.getdel.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.verifyEmail(token)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRedisClient.getdel).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
    });

    it("should throw BadRequestException if email already verified", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const user = {
        id: userId,
        emailVerified: true,
      };

      mockRedisClient.getdel.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
      // Token already consumed by getdel, no separate del call needed
      expect(mockRedisClient.getdel).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(redisService.del).not.toHaveBeenCalled();
    });
  });

  describe("resendVerificationEmail", () => {
    it("should resend verification email", async () => {
      const userId = "user-123";

      jest.spyOn(service, "sendVerificationEmail").mockResolvedValue(undefined);

      await service.resendVerificationEmail(userId);

      expect(service.sendVerificationEmail).toHaveBeenCalledWith(userId);
    });
  });
});
