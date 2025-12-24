import { Test, TestingModule } from "@nestjs/testing";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { EmailVerificationRateLimitGuard } from "./guards/email-verification-rate-limit.guard";
import { MergeRateLimitGuard } from "./guards/merge-rate-limit.guard";
import { AuditService } from "../common/services/audit.service";
import { AccountMergeService } from "./services/account-merge.service";
import { MergeTokenService } from "./services/merge-token.service";
import { PrismaService } from "../database/prisma.service";
import { EmailService } from "../common/services/email.service";
import { RedisService } from "../redis/redis.service";
import { LoginDto, SignupDto, RefreshTokenDto } from "./dto";
import { BadRequestException, NotFoundException } from "@nestjs/common";

describe("AuthController", () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  const mockAuthResponse = {
    accessToken: "access-token",
    refreshToken: "refresh-token",
    user: {
      id: "user-123",
      email: "test@example.com",
      name: "Test User",
      role: "DEVELOPER" as const,
    },
  };

  const mockAuthService = {
    signup: jest.fn(),
    login: jest.fn(),
    refreshToken: jest.fn(),
    logout: jest.fn(),
    getCurrentUser: jest.fn(),
    googleLogin: jest.fn(),
    githubLogin: jest.fn(),
  };

  const mockEmailVerificationService = {
    verifyEmail: jest.fn(),
    resendVerificationEmail: jest.fn(),
    initiateEmailChange: jest.fn(),
    confirmEmailChange: jest.fn(),
    getVerificationStatus: jest.fn(),
  };

  const mockAuditService = {
    logAccountMerge: jest.fn(),
  };

  const mockAccountMergeService = {
    mergeAccounts: jest.fn(),
  };

  const mockMergeTokenService = {
    verifyMergeToken: jest.fn(),
  };

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockEmailService = {
    sendMergeNotification: jest.fn(),
    sendUnlinkNotification: jest.fn(),
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    incr: jest.fn(),
    expire: jest.fn(),
    ttl: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: EmailVerificationService,
          useValue: mockEmailVerificationService,
        },
        {
          provide: AuditService,
          useValue: mockAuditService,
        },
        {
          provide: MergeRateLimitGuard,
          useValue: { canActivate: () => true },
        },
        {
          provide: EmailVerificationRateLimitGuard,
          useValue: { canActivate: () => true },
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: AccountMergeService,
          useValue: mockAccountMergeService,
        },
        {
          provide: MergeTokenService,
          useValue: mockMergeTokenService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
      ],
    })
      .overrideGuard(EmailVerificationRateLimitGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MergeRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("signup", () => {
    it("should register a new user", async () => {
      const signupDto: SignupDto = {
        email: "new@example.com",
        password: "Password123!",
        name: "New User",
        role: "DEVELOPER",
      };

      mockAuthService.signup.mockResolvedValue(mockAuthResponse);

      const result = await controller.signup(signupDto);

      expect(authService.signup).toHaveBeenCalledWith(signupDto);
      expect(result).toEqual(mockAuthResponse);
    });

    it("should register a recruiter", async () => {
      const signupDto: SignupDto = {
        email: "recruiter@example.com",
        password: "Password123!",
        name: "Recruiter",
        role: "EMPLOYER",
      };

      const recruiterResponse = {
        ...mockAuthResponse,
        user: { ...mockAuthResponse.user, role: "EMPLOYER" as const },
      };

      mockAuthService.signup.mockResolvedValue(recruiterResponse);

      const result = await controller.signup(signupDto);

      expect(authService.signup).toHaveBeenCalledWith(signupDto);
      expect(result.user.role).toBe("EMPLOYER");
    });
  });

  describe("login", () => {
    it("should login user with valid credentials", async () => {
      const loginDto: LoginDto = {
        email: "test@example.com",
        password: "Password123!",
      };

      mockAuthService.login.mockResolvedValue(mockAuthResponse);

      const result = await controller.login(loginDto);

      expect(authService.login).toHaveBeenCalledWith(loginDto);
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe("refresh", () => {
    it("should refresh access token", async () => {
      const refreshTokenDto: RefreshTokenDto = {
        refreshToken: "valid-refresh-token",
      };

      mockAuthService.refreshToken.mockResolvedValue(mockAuthResponse);

      const result = await controller.refresh(refreshTokenDto);

      expect(authService.refreshToken).toHaveBeenCalledWith(
        refreshTokenDto.refreshToken,
      );
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe("logout", () => {
    it("should logout user", async () => {
      const req = { user: { id: "user-123" } };

      mockAuthService.logout.mockResolvedValue(undefined);

      await controller.logout(req);

      expect(authService.logout).toHaveBeenCalledWith("user-123");
    });
  });

  describe("getCurrentUser", () => {
    it("should return current user data", async () => {
      const req = { user: { id: "user-123" } };
      const userData = {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
        role: "DEVELOPER" as const,
      };

      mockAuthService.getCurrentUser.mockResolvedValue(userData);

      const result = await controller.getCurrentUser(req);

      expect(authService.getCurrentUser).toHaveBeenCalledWith("user-123");
      expect(result).toEqual(userData);
    });
  });

  describe("googleAuthCallback", () => {
    it("should handle Google OAuth callback", async () => {
      const req = {
        query: {},
        headers: {
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
        user: {
          email: "google@example.com",
          name: "Google User",
          googleId: "google-123",
          picture: "https://example.com/photo.jpg",
        },
      };

      const res = {
        redirect: jest.fn(),
      };

      mockAuthService.googleLogin.mockResolvedValue(mockAuthResponse);

      await controller.googleAuthCallback(req, res);

      expect(authService.googleLogin).toHaveBeenCalledWith(
        req.user,
        expect.any(String),
      );
      expect(res.redirect).toHaveBeenCalled();
      const redirectUrl = res.redirect.mock.calls[0][0];
      expect(redirectUrl).toContain("auth-callback");
      expect(redirectUrl).toContain("accessToken=");
    });
  });

  describe("githubAuthCallback", () => {
    it("should handle GitHub OAuth callback", async () => {
      const req = {
        query: {},
        headers: {
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
        user: {
          email: "github@example.com",
          name: "GitHub User",
          githubId: "github-123",
          githubUsername: "githubuser",
          avatar: "https://github.com/avatar.jpg",
          githubToken: "github-token-123",
        },
      };

      const res = {
        redirect: jest.fn(),
      };

      mockAuthService.githubLogin.mockResolvedValue(mockAuthResponse);

      await controller.githubAuthCallback(req, res);

      expect(authService.githubLogin).toHaveBeenCalledWith(
        req.user,
        expect.any(String),
      );
      expect(res.redirect).toHaveBeenCalled();
      const redirectUrl = res.redirect.mock.calls[0][0];
      expect(redirectUrl).toContain("auth-callback");
      expect(redirectUrl).toContain("refreshToken=");
    });
  });

  describe("resendVerificationEmail", () => {
    it("should resend verification email successfully", async () => {
      const req = {
        user: { id: "user-123" },
        headers: {
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
      };

      mockEmailVerificationService.resendVerificationEmail.mockResolvedValue(
        undefined,
      );

      const result = await controller.resendVerificationEmail(req);

      expect(
        mockEmailVerificationService.resendVerificationEmail,
      ).toHaveBeenCalledWith("user-123", expect.any(String));
      expect(result).toEqual({ message: "Verification email sent" });
    });

    it("should throw error if email already verified", async () => {
      const req = {
        user: { id: "user-123" },
        headers: {
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
      };

      const error = new BadRequestException("Email is already verified");
      mockEmailVerificationService.resendVerificationEmail.mockRejectedValue(
        error,
      );

      await expect(controller.resendVerificationEmail(req)).rejects.toThrow(
        BadRequestException,
      );
      expect(
        mockEmailVerificationService.resendVerificationEmail,
      ).toHaveBeenCalledWith("user-123", expect.any(String));
    });

    it("should throw error if user not found", async () => {
      const req = {
        user: { id: "user-123" },
        headers: {
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
      };

      const error = new NotFoundException("User not found");
      mockEmailVerificationService.resendVerificationEmail.mockRejectedValue(
        error,
      );

      await expect(controller.resendVerificationEmail(req)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("getVerificationStatus", () => {
    it("should return verification status for unverified user", async () => {
      const req = {
        user: { id: "user-123" },
      };

      const userData = {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
        role: "DEVELOPER" as const,
        emailVerified: false,
      };

      mockAuthService.getCurrentUser.mockResolvedValue(userData);

      const result = await controller.getVerificationStatus(req);

      expect(authService.getCurrentUser).toHaveBeenCalledWith("user-123");
      expect(result).toEqual({
        emailVerified: false,
        email: "test@example.com",
        canResend: true,
      });
    });

    it("should return verification status for verified user", async () => {
      const req = {
        user: { id: "user-123" },
      };

      const userData = {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
        role: "DEVELOPER" as const,
        emailVerified: true,
      };

      mockAuthService.getCurrentUser.mockResolvedValue(userData);

      const result = await controller.getVerificationStatus(req);

      expect(authService.getCurrentUser).toHaveBeenCalledWith("user-123");
      expect(result).toEqual({
        emailVerified: true,
        email: "test@example.com",
        canResend: false,
      });
    });
  });

  describe("initiateEmailChange", () => {
    it("should initiate email change and return token", async () => {
      const req = { user: { id: "user-123" } };
      const dto = { newEmail: "new@example.com" };

      (
        mockEmailVerificationService.initiateEmailChange as jest.Mock
      ).mockResolvedValue({ token: "change-token" });

      const result = await controller.initiateEmailChange(dto as any, req);

      expect(
        mockEmailVerificationService.initiateEmailChange,
      ).toHaveBeenCalledWith("user-123", "new@example.com");
      expect(result).toEqual({
        token: "change-token",
        message: "Verification email sent to new address",
      });
    });
  });

  describe("confirmEmailChange", () => {
    it("should confirm email change successfully", async () => {
      const dto = { token: "change-token" };

      (
        mockEmailVerificationService.confirmEmailChange as jest.Mock
      ).mockResolvedValue(undefined);

      const result = await controller.confirmEmailChange(dto);

      expect(
        mockEmailVerificationService.confirmEmailChange,
      ).toHaveBeenCalledWith(dto.token);
      expect(result).toEqual({ message: "Email changed successfully" });
    });
  });
});
