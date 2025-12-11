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

    const mockRedisService = {
      set: jest.fn() as jest.Mock,
      get: jest.fn() as jest.Mock,
      del: jest.fn() as jest.Mock,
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
      const token = "generated-token";

      jest
        .spyOn(service as any, "getTokenKey")
        .mockReturnValue(`email_verification:${token}`);
      jest.spyOn(require("crypto"), "randomBytes").mockReturnValue({
        toString: () => token,
      } as any);

      const result = await service.generateVerificationToken(userId);

      expect(result).toBe(token);
      expect(redisService.set).toHaveBeenCalledWith(
        `email_verification:${token}`,
        userId,
        24 * 60 * 60,
      );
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

      redisService.get.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        ...user,
        emailVerified: true,
      } as any);

      await service.verifyEmail(token);

      expect(redisService.get).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { emailVerified: true },
      });
      expect(redisService.del).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
    });

    it("should throw BadRequestException for invalid token", async () => {
      const token = "invalid-token";

      redisService.get.mockResolvedValue(null);

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw NotFoundException if user not found", async () => {
      const token = "valid-token";
      const userId = "user-123";

      redisService.get.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.verifyEmail(token)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should throw BadRequestException if email already verified", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const user = {
        id: userId,
        emailVerified: true,
      };

      redisService.get.mockResolvedValue(userId);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
      expect(redisService.del).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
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
