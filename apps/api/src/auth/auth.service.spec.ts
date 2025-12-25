import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthService } from "./auth.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { JwtService } from "./services/jwt.service";
import { PasswordService } from "./services/password.service";
import { AccountLockoutService } from "./services/account-lockout.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { EmailVerificationCheckService } from "./services/email-verification-check.service";
import { GitHubTokenService } from "../github/services/github-token.service";
import { SyncService } from "../sync/sync.service";
import { AuditService } from "../common/services/audit.service";
import { MergeTokenService } from "./services/merge-token.service";

describe("AuthService", () => {
  let service: AuthService;
  let module: TestingModule;
  let prismaService: jest.Mocked<PrismaService>;
  let jwtService: jest.Mocked<JwtService>;
  let passwordService: jest.Mocked<PasswordService>;
  let accountLockoutService: jest.Mocked<AccountLockoutService>;
  let emailVerificationService: jest.Mocked<EmailVerificationService>;
  let githubTokenService: jest.Mocked<GitHubTokenService>;
  let _redisService: jest.Mocked<RedisService>;

  const mockUser = {
    id: "user-123",
    email: "test@example.com",
    name: "Test User",
    password: "$2b$12$hashedpassword",
    role: "DEVELOPER" as const,
  };

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      developerProfile: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
    };

    const mockJwtService = {
      generateTokenPair: jest.fn(),
      validateRefreshToken: jest.fn(),
      revokeRefreshToken: jest.fn(),
    };

    const mockPasswordService = {
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
    };

    const mockAccountLockoutService = {
      checkAccountLock: jest.fn(),
      recordFailedAttempt: jest.fn(),
      resetFailedAttempts: jest.fn(),
    };

    const mockEmailVerificationService = {
      sendVerificationEmail: jest.fn(),
    };

    const mockEmailVerificationCheckService = {
      verifyEmailOwnershipWithProvider: jest.fn().mockResolvedValue(true),
    };

    const mockAuditService = {
      logAccountMerge: jest.fn().mockResolvedValue(undefined),
    };

    const mockMergeTokenService = {
      generateMergeToken: jest.fn().mockResolvedValue("mock-merge-token"),
      verifyMergeToken: jest.fn(),
      invalidateToken: jest.fn(),
    };

    const mockGitHubTokenService = {
      storeToken: jest.fn(),
    };

    const mockSyncService = {
      syncGitHub: jest.fn(),
      syncLeetCode: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          JWT_SECRET: "test-secret",
          JWT_REFRESH_SECRET: "test-refresh-secret",
          JWT_EXPIRES_IN: "15m",
          JWT_REFRESH_EXPIRES_IN: "7d",
        };
        return config[key];
      }),
    };

    const mockRedisService = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    };

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: PasswordService, useValue: mockPasswordService },
        { provide: AccountLockoutService, useValue: mockAccountLockoutService },
        {
          provide: EmailVerificationService,
          useValue: mockEmailVerificationService,
        },
        {
          provide: EmailVerificationCheckService,
          useValue: mockEmailVerificationCheckService,
        },
        { provide: AuditService, useValue: mockAuditService },
        { provide: MergeTokenService, useValue: mockMergeTokenService },
        { provide: GitHubTokenService, useValue: mockGitHubTokenService },
        { provide: SyncService, useValue: mockSyncService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService);
    jwtService = module.get(JwtService);
    passwordService = module.get(PasswordService);
    accountLockoutService = module.get(AccountLockoutService);
    emailVerificationService = module.get(EmailVerificationService);
    githubTokenService = module.get(GitHubTokenService);
    _redisService = module.get(RedisService);
  });

  describe("signup", () => {
    it("should create a new user with hashed password", async () => {
      const signupDto = {
        email: "new@example.com",
        password: "Password123!",
        name: "New User",
        role: "DEVELOPER" as const,
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);
      (passwordService.hashPassword as jest.Mock).mockResolvedValue(
        "$2b$12$hashedpassword",
      );
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "new-user-123",
        email: signupDto.email,
        name: signupDto.name,
        role: signupDto.role,
      });
      (
        emailVerificationService.sendVerificationEmail as jest.Mock
      ).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.signup(signupDto);

      expect(passwordService.hashPassword).toHaveBeenCalledWith("Password123!");
      expect(prismaService.user.create).toHaveBeenCalled();
      expect(result).toHaveProperty("accessToken", "access-token");
      expect(result).toHaveProperty("refreshToken", "refresh-token");
    });

    it("should throw ConflictException if user already exists", async () => {
      const signupDto = {
        email: "existing@example.com",
        password: "Password123!",
        name: "Existing User",
        role: "DEVELOPER" as const,
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await expect(service.signup(signupDto)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.signup(signupDto)).rejects.toThrow(
        "User with this email already exists",
      );
    });

    it("should create user with EMPLOYER role", async () => {
      const signupDto = {
        email: "recruiter@example.com",
        password: "Password123!",
        name: "Recruiter",
        role: "EMPLOYER" as const,
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);
      (passwordService.hashPassword as jest.Mock).mockResolvedValue(
        "$2b$12$hashedpassword",
      );
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "recruiter-123",
        email: signupDto.email,
        name: signupDto.name,
        role: signupDto.role,
      });
      (
        emailVerificationService.sendVerificationEmail as jest.Mock
      ).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      await service.signup(signupDto);

      expect(prismaService.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: "EMPLOYER" }),
        }),
      );
    });
  });

  describe("login", () => {
    it("should login user with correct credentials", async () => {
      const loginDto = {
        email: "test@example.com",
        password: "Password123!",
      };

      (accountLockoutService.checkAccountLock as jest.Mock).mockResolvedValue(
        undefined,
      );
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (passwordService.comparePassword as jest.Mock).mockResolvedValue(true);
      (
        accountLockoutService.resetFailedAttempts as jest.Mock
      ).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.login(loginDto);

      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        "Password123!",
        mockUser.password,
      );
      expect(result).toHaveProperty("accessToken", "access-token");
      expect(result).toHaveProperty("refreshToken", "refresh-token");
      expect(result.user).toMatchObject({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
        hasPassword: true,
      });
    });

    it("should throw UnauthorizedException for non-existent user", async () => {
      const loginDto = {
        email: "nonexistent@example.com",
        password: "Password123!",
      };

      (accountLockoutService.checkAccountLock as jest.Mock).mockResolvedValue(
        undefined,
      );
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);
      (
        accountLockoutService.recordFailedAttempt as jest.Mock
      ).mockResolvedValue(undefined);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login(loginDto)).rejects.toThrow(
        "Invalid credentials",
      );
    });

    it("should throw UnauthorizedException for wrong password", async () => {
      const loginDto = {
        email: "test@example.com",
        password: "WrongPassword123!",
      };

      (accountLockoutService.checkAccountLock as jest.Mock).mockResolvedValue(
        undefined,
      );
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (passwordService.comparePassword as jest.Mock).mockResolvedValue(false);
      (
        accountLockoutService.recordFailedAttempt as jest.Mock
      ).mockResolvedValue(undefined);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login(loginDto)).rejects.toThrow(
        "Invalid credentials",
      );
    });
  });

  describe("logout", () => {
    it("should delete refresh token from Redis", async () => {
      (jwtService.revokeRefreshToken as jest.Mock).mockResolvedValue(undefined);

      await service.logout("user-123");

      expect(jwtService.revokeRefreshToken).toHaveBeenCalledWith("user-123");
    });
  });

  describe("getCurrentUser", () => {
    it("should return user data", async () => {
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
      });

      const result = await service.getCurrentUser("user-123");

      expect(result).toMatchObject({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
        hasPassword: false,
      });
    });

    it("should throw UnauthorizedException if user not found", async () => {
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.getCurrentUser("nonexistent")).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("googleLogin", () => {
    it("should create new user from Google OAuth", async () => {
      const googleUser = {
        email: "google@example.com",
        name: "Google User",
        googleId: "google-123",
        picture: "https://example.com/photo.jpg",
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "new-google-user",
        email: googleUser.email,
        name: googleUser.name,
        role: "DEVELOPER",
        googleId: googleUser.googleId,
        githubId: null,
      });
      (prismaService.developerProfile.upsert as jest.Mock).mockResolvedValue(
        {},
      );
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.googleLogin(googleUser);

      expect(prismaService.user.create).toHaveBeenCalled();
      expect(result).toHaveProperty("accessToken");
    });

    it("should login with Google account when already linked", async () => {
      const googleUser = {
        email: "existing@example.com",
        name: "Existing User",
        googleId: "google-456",
        picture: "https://example.com/photo.jpg",
        emailVerified: true,
      };

      const existingUser = {
        ...mockUser,
        googleId: "google-456",
        githubId: null,
        emailVerified: true,
      };
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        existingUser,
      );
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.googleLogin(googleUser, "127.0.0.1");

      expect(result).toHaveProperty("accessToken", "access-token");
    });
  });

  describe("githubLogin", () => {
    it("should create new user from GitHub OAuth", async () => {
      const githubUser = {
        email: "github@example.com",
        name: "GitHub User",
        githubId: "github-123",
        githubUsername: "githubuser",
        avatar: "https://github.com/avatar.jpg",
        githubToken: "github-token-123",
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "new-github-user",
        email: githubUser.email,
        name: githubUser.name,
        role: "DEVELOPER",
        googleId: null,
        githubId: githubUser.githubId,
      });
      (prismaService.developerProfile.upsert as jest.Mock).mockResolvedValue(
        {},
      );
      (githubTokenService.storeToken as jest.Mock).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.githubLogin(githubUser);

      expect(prismaService.user.create).toHaveBeenCalled();
      expect(githubTokenService.storeToken).toHaveBeenCalled();
      expect(result).toHaveProperty("accessToken");
    });

    it("should login with GitHub account when already linked", async () => {
      const githubUser = {
        email: "existing@example.com",
        name: "Existing User",
        githubId: "github-789",
        githubUsername: "existinguser",
        avatar: "https://github.com/avatar2.jpg",
        githubToken: "github-token-789",
        emailVerified: true,
      };

      const existingUser = {
        ...mockUser,
        googleId: null,
        githubId: "github-789",
        emailVerified: true,
      };
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        existingUser,
      );
      (githubTokenService.storeToken as jest.Mock).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await service.githubLogin(githubUser, "127.0.0.1");

      expect(result).toHaveProperty("accessToken", "access-token");
      expect(githubTokenService.storeToken).toHaveBeenCalled();
    });
  });

  describe("refreshToken", () => {
    it("should refresh access token with valid refresh token", async () => {
      const refreshToken = "valid-refresh-token";
      const payload = {
        sub: "user-123",
        email: "test@example.com",
        type: "refresh" as const,
      };

      (jwtService.validateRefreshToken as jest.Mock).mockResolvedValue(payload);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
      });
      (jwtService.revokeRefreshToken as jest.Mock).mockResolvedValue(undefined);
      (jwtService.generateTokenPair as jest.Mock).mockResolvedValue({
        accessToken: "new-access-token",
        refreshToken: "new-refresh-token",
      });

      const result = await service.refreshToken(refreshToken);

      expect(jwtService.validateRefreshToken).toHaveBeenCalledWith(
        refreshToken,
      );
      expect(result).toHaveProperty("accessToken", "new-access-token");
      expect(result).toHaveProperty("refreshToken", "new-refresh-token");
    });

    it("should throw UnauthorizedException for invalid token", async () => {
      const refreshToken = "invalid-token";

      (jwtService.validateRefreshToken as jest.Mock).mockRejectedValue(
        new UnauthorizedException("Invalid token"),
      );

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
