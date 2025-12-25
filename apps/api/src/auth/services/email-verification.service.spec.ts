import { Test, TestingModule } from "@nestjs/testing";
import { EmailVerificationService } from "./email-verification.service";
import { PrismaService } from "../../database/prisma.service";
import { EmailService } from "../../common/services/email.service";
import { RedisService } from "../../redis/redis.service";
import { ConfigService } from "@nestjs/config";
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";

describe("EmailVerificationService", () => {
  let service: EmailVerificationService;
  let prismaService: jest.Mocked<PrismaService>;
  let emailService: jest.Mocked<EmailService>;
  let redisService: jest.Mocked<RedisService>;
  let mockRedisClient: {
    getdel: jest.Mock;
    get: jest.Mock;
    ttl: jest.Mock;
  };

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findUnique: jest.fn() as jest.Mock,
        update: jest.fn() as jest.Mock,
      },
    };

    const mockEmailService = {
      sendVerificationEmail: jest.fn() as jest.Mock,
      sendEmailChangeVerification: jest.fn() as jest.Mock,
    };

    mockRedisClient = {
      getdel: jest.fn() as jest.Mock,
      get: jest.fn() as jest.Mock,
      ttl: jest.fn() as jest.Mock,
    };

    const mockRedisService = {
      set: jest.fn() as jest.Mock,
      get: jest.fn() as jest.Mock,
      del: jest.fn() as jest.Mock,
      setex: jest.fn() as jest.Mock,
      ttl: jest.fn() as jest.Mock,
      getClient: jest.fn().mockReturnValue(mockRedisClient) as jest.Mock,
    };

    const mockConfigService = {
      get: jest.fn().mockReturnValue("false") as jest.Mock, // Default: IP binding disabled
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
    it("should generate and store verification token without IP binding", async () => {
      const userId = "user-123";
      const email = "test@example.com";

      redisService.setex.mockResolvedValue(undefined);

      const result = await service.generateVerificationToken(userId, email);

      // Test behavior: token should be a string with reasonable length
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
      // Hex string from 32 bytes = 64 characters
      expect(result.length).toBe(64);

      // Verify token was stored in Redis as JSON
      expect(redisService.setex).toHaveBeenCalledWith(
        expect.stringContaining("email_verification:"),
        24 * 60 * 60,
        expect.stringContaining(userId),
      );

      // Verify token data structure
      const setexCall = (redisService.setex as jest.Mock).mock.calls[0];
      const tokenData = JSON.parse(setexCall[2]);
      expect(tokenData.userId).toBe(userId);
      expect(tokenData.email).toBe(email);
      expect(tokenData.ipAddress).toBeUndefined();
    });

    it("should generate token with IP binding when enabled", async () => {
      // Create new service instance with IP binding enabled
      const mockConfigServiceWithIP = {
        get: jest.fn().mockReturnValue("true") as jest.Mock,
      };

      const moduleWithIP: TestingModule = await Test.createTestingModule({
        providers: [
          EmailVerificationService,
          {
            provide: PrismaService,
            useValue: prismaService,
          },
          {
            provide: EmailService,
            useValue: emailService,
          },
          {
            provide: RedisService,
            useValue: redisService,
          },
          {
            provide: ConfigService,
            useValue: mockConfigServiceWithIP,
          },
        ],
      }).compile();

      const serviceWithIP = moduleWithIP.get<EmailVerificationService>(
        EmailVerificationService,
      );

      const userId = "user-123";
      const email = "test@example.com";
      const ipAddress = "192.168.1.1";

      redisService.setex.mockResolvedValue(undefined);

      const result = await serviceWithIP.generateVerificationToken(
        userId,
        email,
        ipAddress,
      );

      expect(result.length).toBe(64);

      // Verify token data includes IP address
      const setexCall = (redisService.setex as jest.Mock).mock.calls[0];
      const tokenData = JSON.parse(setexCall[2]);
      expect(tokenData.userId).toBe(userId);
      expect(tokenData.email).toBe(email);
      expect(tokenData.ipAddress).toBe(ipAddress);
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
      expect(service.generateVerificationToken).toHaveBeenCalledWith(
        userId,
        user.email,
        undefined,
      );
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
      const email = "test@example.com";
      const user = {
        id: userId,
        email,
        emailVerified: false,
      };

      const tokenData = JSON.stringify({
        userId,
        email,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);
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

    it("should throw BadRequestException for invalid token data", async () => {
      const token = "bad-token";

      mockRedisClient.getdel.mockResolvedValue("invalid-json");

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw UnauthorizedException for IP mismatch when IP binding enabled", async () => {
      // Create service with IP binding enabled
      const mockConfigServiceWithIP = {
        get: jest.fn().mockReturnValue("true") as jest.Mock,
      };

      const moduleWithIP: TestingModule = await Test.createTestingModule({
        providers: [
          EmailVerificationService,
          {
            provide: PrismaService,
            useValue: prismaService,
          },
          {
            provide: EmailService,
            useValue: emailService,
          },
          {
            provide: RedisService,
            useValue: redisService,
          },
          {
            provide: ConfigService,
            useValue: mockConfigServiceWithIP,
          },
        ],
      }).compile();

      const serviceWithIP = moduleWithIP.get<EmailVerificationService>(
        EmailVerificationService,
      );

      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";
      const tokenData = JSON.stringify({
        userId,
        email,
        ipAddress: "192.168.1.1",
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);

      await expect(
        serviceWithIP.verifyEmail(token, "192.168.1.2"), // Different IP
      ).rejects.toThrow(UnauthorizedException);
    });

    it("should verify successfully with matching IP when IP binding enabled", async () => {
      const mockConfigServiceWithIP = {
        get: jest.fn().mockReturnValue("true") as jest.Mock,
      };

      const moduleWithIP: TestingModule = await Test.createTestingModule({
        providers: [
          EmailVerificationService,
          {
            provide: PrismaService,
            useValue: prismaService,
          },
          {
            provide: EmailService,
            useValue: emailService,
          },
          {
            provide: RedisService,
            useValue: redisService,
          },
          {
            provide: ConfigService,
            useValue: mockConfigServiceWithIP,
          },
        ],
      }).compile();

      const serviceWithIP = moduleWithIP.get<EmailVerificationService>(
        EmailVerificationService,
      );

      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";
      const ipAddress = "192.168.1.1";
      const user = {
        id: userId,
        email,
        emailVerified: false,
      };

      const tokenData = JSON.stringify({
        userId,
        email,
        ipAddress,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        ...user,
        emailVerified: true,
      } as any);

      await serviceWithIP.verifyEmail(token, ipAddress);

      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { emailVerified: true },
      });
    });

    it("should throw NotFoundException if user not found", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";

      const tokenData = JSON.stringify({
        userId,
        email,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.verifyEmail(token)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should throw BadRequestException if email already verified", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";
      const user = {
        id: userId,
        email,
        emailVerified: true,
      };

      const tokenData = JSON.stringify({
        userId,
        email,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw BadRequestException if email mismatch", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const tokenEmail = "token@example.com";
      const userEmail = "different@example.com";
      const user = {
        id: userId,
        email: userEmail,
        emailVerified: false,
      };

      const tokenData = JSON.stringify({
        userId,
        email: tokenEmail,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.getdel.mockResolvedValue(tokenData);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(service.verifyEmail(token)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe("resendVerificationEmail", () => {
    it("should resend verification email", async () => {
      const userId = "user-123";
      const ipAddress = "192.168.1.1";

      jest.spyOn(service, "sendVerificationEmail").mockResolvedValue(undefined);

      await service.resendVerificationEmail(userId, ipAddress);

      expect(service.sendVerificationEmail).toHaveBeenCalledWith(
        userId,
        ipAddress,
      );
    });
  });

  describe("validateToken", () => {
    it("should return valid=true when token exists", async () => {
      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";
      const tokenData = JSON.stringify({
        userId,
        email,
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.get.mockResolvedValue(tokenData);
      mockRedisClient.ttl.mockResolvedValue(3600);

      const result = await service.validateToken(token);

      expect(mockRedisClient.get).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(result).toEqual({
        valid: true,
        userId,
        expired: false,
        expiresIn: 3600,
      });
    });

    it("should return valid=false and expired=true when token key does not exist", async () => {
      const token = "missing-token";

      mockRedisClient.get.mockResolvedValue(null);
      mockRedisClient.ttl.mockResolvedValue(-2);

      const result = await service.validateToken(token);

      expect(mockRedisClient.get).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(mockRedisClient.ttl).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(result).toEqual({
        valid: false,
        expired: true,
      });
    });

    it("should return valid=false on IP mismatch when IP binding enabled", async () => {
      const mockConfigServiceWithIP = {
        get: jest.fn().mockReturnValue("true") as jest.Mock,
      };

      const moduleWithIP: TestingModule = await Test.createTestingModule({
        providers: [
          EmailVerificationService,
          {
            provide: PrismaService,
            useValue: prismaService,
          },
          {
            provide: EmailService,
            useValue: emailService,
          },
          {
            provide: RedisService,
            useValue: redisService,
          },
          {
            provide: ConfigService,
            useValue: mockConfigServiceWithIP,
          },
        ],
      }).compile();

      const serviceWithIP = moduleWithIP.get<EmailVerificationService>(
        EmailVerificationService,
      );

      const token = "valid-token";
      const userId = "user-123";
      const email = "test@example.com";
      const tokenData = JSON.stringify({
        userId,
        email,
        ipAddress: "192.168.1.1",
        createdAt: new Date().toISOString(),
      });

      mockRedisClient.get.mockResolvedValue(tokenData);
      mockRedisClient.ttl.mockResolvedValue(3600);

      const result = await serviceWithIP.validateToken(
        token,
        "192.168.1.2", // Different IP
      );

      expect(result).toEqual({
        valid: false,
        expired: false,
      });
    });

    it("should return valid=false and expired=false on Redis error", async () => {
      const token = "error-token";

      mockRedisClient.get.mockRejectedValue(new Error("Redis error"));

      const result = await service.validateToken(token);

      expect(result).toEqual({
        valid: false,
        expired: false,
      });
    });
  });

  describe("getTokenTTL", () => {
    it("should return TTL in seconds", async () => {
      const token = "valid-token";

      redisService.ttl.mockResolvedValue(3600);

      const result = await service.getTokenTTL(token);

      expect(redisService.ttl).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
      expect(result).toBe(3600);
    });

    it("should return 0 for expired token", async () => {
      const token = "expired-token";

      redisService.ttl.mockResolvedValue(-2);

      const result = await service.getTokenTTL(token);

      expect(result).toBe(0);
    });
  });

  describe("invalidateToken", () => {
    it("should delete token from Redis", async () => {
      const token = "valid-token";

      redisService.del.mockResolvedValue(1);

      await service.invalidateToken(token);

      expect(redisService.del).toHaveBeenCalledWith(
        `email_verification:${token}`,
      );
    });

    it("should handle non-existent token gracefully", async () => {
      const token = "non-existent-token";

      redisService.del.mockResolvedValue(0);

      await expect(service.invalidateToken(token)).resolves.not.toThrow();
    });
  });

  describe("invalidateUserTokens", () => {
    it("should log invalidation request", async () => {
      const userId = "user-123";
      const email = "test@example.com";

      const logSpy = jest.spyOn(service["logger"], "log");

      await service.invalidateUserTokens(userId, email);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining("Token invalidation requested"),
      );
    });
  });

  describe("initiateEmailChange", () => {
    it("should throw BadRequestException for invalid email format", async () => {
      await expect(
        service.initiateEmailChange("user-123", "not-an-email"),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw NotFoundException when user does not exist", async () => {
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.initiateEmailChange("user-123", "new@example.com"),
      ).rejects.toThrow(NotFoundException);
    });

    it("should throw BadRequestException when new email equals current", async () => {
      const user = {
        id: "user-123",
        email: "same@example.com",
        name: "User",
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        user as any,
      );

      await expect(
        service.initiateEmailChange("user-123", "same@example.com"),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw BadRequestException when new email already exists", async () => {
      const user = {
        id: "user-123",
        email: "old@example.com",
        name: "User",
      };

      (prismaService.user.findUnique as jest.Mock)
        .mockResolvedValueOnce(user as any) // current user
        .mockResolvedValueOnce({ id: "other-user" } as any); // existing user with new email

      await expect(
        service.initiateEmailChange("user-123", "new@example.com"),
      ).rejects.toThrow(BadRequestException);
    });

    it("should generate token, store change data and send email", async () => {
      const user = {
        id: "user-123",
        email: "old@example.com",
        name: "User",
      };

      (prismaService.user.findUnique as jest.Mock)
        .mockResolvedValueOnce(user as any) // current user
        .mockResolvedValueOnce(null); // no existing user with new email

      (redisService.setex as jest.Mock).mockResolvedValue(undefined);
      emailService.sendEmailChangeVerification.mockResolvedValue(undefined);

      const result = await service.initiateEmailChange(
        "user-123",
        "new@example.com",
      );

      expect(typeof result.token).toBe("string");
      expect(result.token.length).toBe(64);
      expect(redisService.setex).toHaveBeenCalled();
      expect(emailService.sendEmailChangeVerification).toHaveBeenCalledWith(
        "new@example.com",
        "User",
        result.token,
      );
    });
  });

  describe("confirmEmailChange", () => {
    it("should throw BadRequestException for invalid/expired token", async () => {
      const token = "invalid-token";

      mockRedisClient.getdel.mockResolvedValue(null);

      await expect(service.confirmEmailChange(token)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw BadRequestException for invalid token data structure", async () => {
      const token = "bad-structure";
      mockRedisClient.getdel.mockResolvedValue("{}");

      await expect(service.confirmEmailChange(token)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw NotFoundException when user not found", async () => {
      const token = "valid-token";
      const changeData = {
        userId: "user-123",
        oldEmail: "old@example.com",
        newEmail: "new@example.com",
        createdAt: Date.now(),
      };

      mockRedisClient.getdel.mockResolvedValue(JSON.stringify(changeData));
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.confirmEmailChange(token)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should update user email on valid token", async () => {
      const token = "valid-token";
      const changeData = {
        userId: "user-123",
        oldEmail: "old@example.com",
        newEmail: "new@example.com",
        createdAt: Date.now(),
      };

      mockRedisClient.getdel.mockResolvedValue(JSON.stringify(changeData));
      (prismaService.user.findUnique as jest.Mock).mockImplementation(
        (args: any) => {
          // Return null for new email check (email doesn't exist)
          if (args.where.email === "new@example.com") {
            return Promise.resolve(null);
          }
          // Return user for old email
          return Promise.resolve({
            id: "user-123",
            email: "old@example.com",
          } as any);
        },
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        id: "user-123",
        email: "new@example.com",
        emailVerified: true,
      } as any);

      await service.confirmEmailChange(token);

      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: "user-123" },
        data: {
          email: "new@example.com",
          emailVerified: true,
        },
      });
    });
  });
});
