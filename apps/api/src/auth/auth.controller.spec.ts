import { Test, TestingModule } from "@nestjs/testing";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { LoginDto, SignupDto, RefreshTokenDto } from "./dto";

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
      ],
    }).compile();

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

      expect(authService.googleLogin).toHaveBeenCalledWith(req.user);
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

      expect(authService.githubLogin).toHaveBeenCalledWith(req.user);
      expect(res.redirect).toHaveBeenCalled();
      const redirectUrl = res.redirect.mock.calls[0][0];
      expect(redirectUrl).toContain("auth-callback");
      expect(redirectUrl).toContain("refreshToken=");
    });
  });
});
