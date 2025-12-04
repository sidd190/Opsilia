import { Test, TestingModule } from "@nestjs/testing";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SignupDto } from "./dto/signup.dto";
import { LoginDto } from "./dto/login.dto";

describe("AuthController", () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  const mockAuthResponse = {
    accessToken: "mock-access-token",
    refreshToken: "mock-refresh-token",
    user: {
      id: "user-123",
      email: "test@example.com",
      name: "Test User",
    },
  };

  beforeEach(async () => {
    const mockAuthService = {
      signup: jest.fn(),
      login: jest.fn(),
      refreshToken: jest.fn(),
      logout: jest.fn(),
      getCurrentUser: jest.fn(),
      googleLogin: jest.fn(),
      githubLogin: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  describe("signup", () => {
    it("should create a new developer user", async () => {
      const signupDto: SignupDto = {
        email: "dev@example.com",
        password: "DevPass123!",
        name: "Developer",
        role: "DEVELOPER",
      };

      (authService.signup as jest.Mock).mockResolvedValue(mockAuthResponse);

      const result = await controller.signup(signupDto);

      expect(authService.signup).toHaveBeenCalledWith(signupDto);
      expect(result).toEqual(mockAuthResponse);
    });

    it("should create a new recruiter user", async () => {
      const signupDto: SignupDto = {
        email: "recruiter@example.com",
        password: "RecPass123!",
        name: "Recruiter",
        role: "EMPLOYER",
      };

      (authService.signup as jest.Mock).mockResolvedValue(mockAuthResponse);

      const result = await controller.signup(signupDto);

      expect(authService.signup).toHaveBeenCalledWith(signupDto);
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe("login", () => {
    it("should login user with valid credentials", async () => {
      const loginDto: LoginDto = {
        email: "test@example.com",
        password: "Password123!",
      };

      (authService.login as jest.Mock).mockResolvedValue(mockAuthResponse);

      const result = await controller.login(loginDto);

      expect(authService.login).toHaveBeenCalledWith(loginDto);
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe("refresh", () => {
    it("should refresh access token", async () => {
      const refreshTokenDto = { refreshToken: "old-refresh-token" };

      (authService.refreshToken as jest.Mock).mockResolvedValue(
        mockAuthResponse,
      );

      const result = await controller.refresh(refreshTokenDto);

      expect(authService.refreshToken).toHaveBeenCalledWith(
        "old-refresh-token",
      );
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe("logout", () => {
    it("should logout user", async () => {
      const req = { user: { id: "user-123" } };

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
      };

      (authService.getCurrentUser as jest.Mock).mockResolvedValue(userData);

      const result = await controller.getCurrentUser(req);

      expect(authService.getCurrentUser).toHaveBeenCalledWith("user-123");
      expect(result).toEqual(userData);
    });
  });
});
