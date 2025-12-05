import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcryptjs";
import { AuthService } from "./auth.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";

jest.mock("bcryptjs");

describe("AuthService", () => {
  let service: AuthService;
  let prismaService: jest.Mocked<PrismaService>;
  let jwtService: jest.Mocked<JwtService>;
  let redisService: jest.Mocked<RedisService>;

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
      },
    };

    const mockJwtService = {
      signAsync: jest.fn(),
      verify: jest.fn(),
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService);
    jwtService = module.get(JwtService);
    redisService = module.get(RedisService);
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
      (bcrypt.hash as jest.Mock).mockResolvedValue("$2b$12$hashedpassword");
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "new-user-123",
        email: signupDto.email,
        name: signupDto.name,
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      const result = await service.signup(signupDto);

      expect(bcrypt.hash).toHaveBeenCalledWith("Password123!", 12);
      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: signupDto.email,
          password: "$2b$12$hashedpassword",
          name: signupDto.name,
          role: "DEVELOPER",
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "none",
            },
          },
        },
        select: { id: true, email: true, name: true, role: true },
      });
      expect(result).toHaveProperty("accessToken", "access-token");
      expect(result).toHaveProperty("refreshToken", "refresh-token");
      expect(redisService.set).toHaveBeenCalled();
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
      (bcrypt.hash as jest.Mock).mockResolvedValue("$2b$12$hashedpassword");
      (prismaService.user.create as jest.Mock).mockResolvedValue({
        id: "recruiter-123",
        email: signupDto.email,
        name: signupDto.name,
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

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

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      const result = await service.login(loginDto);

      expect(bcrypt.compare).toHaveBeenCalledWith(
        "Password123!",
        mockUser.password,
      );
      expect(result).toHaveProperty("accessToken", "access-token");
      expect(result).toHaveProperty("refreshToken", "refresh-token");
      expect(result.user).toEqual({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
      });
    });

    it("should throw UnauthorizedException for non-existent user", async () => {
      const loginDto = {
        email: "nonexistent@example.com",
        password: "Password123!",
      };

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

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

      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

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
      await service.logout("user-123");

      expect(redisService.del).toHaveBeenCalledWith("refresh_token:user-123");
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

      expect(result).toEqual({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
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
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      const result = await service.googleLogin(googleUser);

      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: googleUser.email,
          name: googleUser.name,
          password: "",
          googleId: googleUser.googleId,
          picture: googleUser.picture,
          role: "DEVELOPER",
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "none",
            },
          },
        },
      });
      expect(result).toHaveProperty("accessToken");
    });

    it("should link Google account to existing user", async () => {
      const googleUser = {
        email: "existing@example.com",
        name: "Existing User",
        googleId: "google-456",
        picture: "https://example.com/photo.jpg",
      };

      const existingUser = { ...mockUser, googleId: null };
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        existingUser,
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        ...existingUser,
        googleId: googleUser.googleId,
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      await service.googleLogin(googleUser);

      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: existingUser.id },
        data: { googleId: googleUser.googleId, picture: googleUser.picture },
      });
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
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      const result = await service.githubLogin(githubUser);

      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: githubUser.email,
          name: githubUser.name,
          password: "",
          githubId: githubUser.githubId,
          githubUsername: githubUser.githubUsername,
          githubToken: githubUser.githubToken,
          avatar: githubUser.avatar,
          role: "DEVELOPER",
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "oauth",
            },
          },
        },
      });
      expect(result).toHaveProperty("accessToken");
    });

    it("should link GitHub account to existing user", async () => {
      const githubUser = {
        email: "existing@example.com",
        name: "Existing User",
        githubId: "github-789",
        githubUsername: "existinguser",
        avatar: "https://github.com/avatar2.jpg",
        githubToken: "github-token-789",
      };

      const existingUser = { ...mockUser, githubId: null };
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue(
        existingUser,
      );
      (prismaService.user.update as jest.Mock).mockResolvedValue({
        ...existingUser,
        githubId: githubUser.githubId,
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      await service.githubLogin(githubUser);

      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: existingUser.id },
        data: {
          githubId: githubUser.githubId,
          githubUsername: githubUser.githubUsername,
          githubToken: githubUser.githubToken,
          avatar: githubUser.avatar,
        },
      });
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

      (jwtService.verify as jest.Mock).mockReturnValue(payload);
      (redisService.get as jest.Mock).mockResolvedValue(refreshToken);
      (prismaService.user.findUnique as jest.Mock).mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
      });
      (jwtService.signAsync as jest.Mock)
        .mockResolvedValueOnce("new-access-token")
        .mockResolvedValueOnce("new-refresh-token");

      const result = await service.refreshToken(refreshToken);

      expect(jwtService.verify).toHaveBeenCalledWith(refreshToken, {
        secret: "test-refresh-secret",
      });
      expect(result).toHaveProperty("accessToken", "new-access-token");
      expect(result).toHaveProperty("refreshToken", "new-refresh-token");
    });

    it("should throw UnauthorizedException for invalid token type", async () => {
      const refreshToken = "invalid-type-token";
      const payload = {
        sub: "user-123",
        email: "test@example.com",
        type: "access" as const, // Wrong type
      };

      (jwtService.verify as jest.Mock).mockReturnValue(payload);

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException for token not in Redis", async () => {
      const refreshToken = "not-stored-token";
      const payload = {
        sub: "user-123",
        email: "test@example.com",
        type: "refresh" as const,
      };

      (jwtService.verify as jest.Mock).mockReturnValue(payload);
      (redisService.get as jest.Mock).mockResolvedValue(null);

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException for mismatched token", async () => {
      const refreshToken = "token-1";
      const payload = {
        sub: "user-123",
        email: "test@example.com",
        type: "refresh" as const,
      };

      (jwtService.verify as jest.Mock).mockReturnValue(payload);
      (redisService.get as jest.Mock).mockResolvedValue("token-2"); // Different token

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException for expired token", async () => {
      const refreshToken = "expired-token";

      (jwtService.verify as jest.Mock).mockImplementation(() => {
        throw new Error("Token expired");
      });

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
