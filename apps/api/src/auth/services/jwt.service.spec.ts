import { Test, TestingModule } from "@nestjs/testing";
import { JwtService } from "./jwt.service";
import { JwtService as NestJwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { RedisService } from "../../redis/redis.service";
import { UnauthorizedException } from "@nestjs/common";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  REDIS_KEYS,
} from "../constants/auth.constants";

describe("JwtService", () => {
  let service: JwtService;
  let nestJwtService: jest.Mocked<NestJwtService>;
  let _configService: jest.Mocked<ConfigService>;
  let redisService: jest.Mocked<RedisService>;

  const mockAccessToken = "access-token";
  const mockRefreshToken = "refresh-token";
  const mockUserId = "user-123";
  const mockEmail = "test@example.com";
  const mockRole = "DEVELOPER";

  beforeEach(async () => {
    const mockNestJwtService = {
      signAsync: jest.fn(),
      verify: jest.fn(),
      decode: jest.fn(),
    };

    const mockConfigService = {
      getOrThrow: jest.fn((key: string) => {
        if (key === "JWT_SECRET") return "access-secret";
        if (key === "JWT_REFRESH_SECRET") return "refresh-secret";
        throw new Error(`Unknown key: ${key}`);
      }),
      get: jest.fn((key: string, defaultValue?: string) => {
        if (key === "JWT_EXPIRES_IN") return "15m";
        if (key === "JWT_REFRESH_EXPIRES_IN") return "7d";
        return defaultValue;
      }),
    };

    const mockRedisService = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtService,
        {
          provide: NestJwtService,
          useValue: mockNestJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<JwtService>(JwtService);
    nestJwtService = module.get(NestJwtService);
    _configService = module.get(ConfigService);
    redisService = module.get(RedisService);
  });

  describe("generateAccessToken", () => {
    it("should generate access token with correct payload", async () => {
      nestJwtService.signAsync.mockResolvedValue(mockAccessToken);

      const result = await service.generateAccessToken(
        mockUserId,
        mockEmail,
        mockRole,
      );

      expect(result).toBe(mockAccessToken);
      expect(nestJwtService.signAsync).toHaveBeenCalledWith(
        {
          sub: mockUserId,
          email: mockEmail,
          role: mockRole,
          type: "access",
        },
        {
          secret: "access-secret",
          expiresIn: "15m",
        },
      );
    });
  });

  describe("generateRefreshToken", () => {
    it("should generate refresh token and store in Redis", async () => {
      nestJwtService.signAsync.mockResolvedValue(mockRefreshToken);
      redisService.set.mockResolvedValue(undefined);

      const result = await service.generateRefreshToken(mockUserId, mockEmail);

      expect(result).toBe(mockRefreshToken);
      expect(nestJwtService.signAsync).toHaveBeenCalledWith(
        {
          sub: mockUserId,
          email: mockEmail,
          type: "refresh",
        },
        {
          secret: "refresh-secret",
          expiresIn: "7d",
        },
      );
      expect(redisService.set).toHaveBeenCalledWith(
        REDIS_KEYS.refreshToken(mockUserId),
        mockRefreshToken,
        REFRESH_TOKEN_TTL_SECONDS,
      );
    });
  });

  describe("generateTokenPair", () => {
    it("should generate both access and refresh tokens", async () => {
      nestJwtService.signAsync
        .mockResolvedValueOnce(mockAccessToken)
        .mockResolvedValueOnce(mockRefreshToken);
      redisService.set.mockResolvedValue(undefined);

      const result = await service.generateTokenPair(
        mockUserId,
        mockEmail,
        mockRole,
      );

      expect(result).toEqual({
        accessToken: mockAccessToken,
        refreshToken: mockRefreshToken,
      });
      expect(nestJwtService.signAsync).toHaveBeenCalledTimes(2);
    });
  });

  describe("validateToken", () => {
    it("should validate access token successfully", async () => {
      const payload = {
        sub: mockUserId,
        email: mockEmail,
        role: mockRole,
        type: "access" as const,
      };

      nestJwtService.verify.mockReturnValue(payload);

      const result = await service.validateToken(mockAccessToken, "access");

      expect(result).toEqual(payload);
      expect(nestJwtService.verify).toHaveBeenCalledWith(mockAccessToken, {
        secret: "access-secret",
      });
    });

    it("should throw UnauthorizedException for invalid token type", async () => {
      const payload = {
        sub: mockUserId,
        email: mockEmail,
        type: "refresh" as const,
      };

      nestJwtService.verify.mockReturnValue(payload);

      await expect(
        service.validateToken(mockAccessToken, "access"),
      ).rejects.toThrow(UnauthorizedException);
    });

    it("should throw UnauthorizedException for invalid token", async () => {
      nestJwtService.verify.mockImplementation(() => {
        throw new Error("Invalid token");
      });

      await expect(
        service.validateToken("invalid-token", "access"),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe("validateRefreshToken", () => {
    it("should validate refresh token and check Redis", async () => {
      const payload = {
        sub: mockUserId,
        email: mockEmail,
        type: "refresh" as const,
      };

      nestJwtService.verify.mockReturnValue(payload);
      redisService.get.mockResolvedValue(mockRefreshToken);

      const result = await service.validateRefreshToken(mockRefreshToken);

      expect(result).toEqual(payload);
      expect(redisService.get).toHaveBeenCalledWith(
        REDIS_KEYS.refreshToken(mockUserId),
      );
    });

    it("should throw UnauthorizedException if token not in Redis", async () => {
      const payload = {
        sub: mockUserId,
        email: mockEmail,
        type: "refresh" as const,
      };

      nestJwtService.verify.mockReturnValue(payload);
      redisService.get.mockResolvedValue(null);

      await expect(
        service.validateRefreshToken(mockRefreshToken),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe("decodeToken", () => {
    it("should decode token successfully", () => {
      const payload = {
        sub: mockUserId,
        email: mockEmail,
        type: "access" as const,
      };

      nestJwtService.decode.mockReturnValue(payload);

      const result = service.decodeToken(mockAccessToken);

      expect(result).toEqual(payload);
    });

    it("should return null for invalid token", () => {
      nestJwtService.decode.mockReturnValue(null);

      const result = service.decodeToken("invalid-token");

      expect(result).toBeNull();
    });
  });

  describe("revokeRefreshToken", () => {
    it("should delete refresh token from Redis", async () => {
      redisService.del.mockResolvedValue(1);

      await service.revokeRefreshToken(mockUserId);

      expect(redisService.del).toHaveBeenCalledWith(
        REDIS_KEYS.refreshToken(mockUserId),
      );
    });
  });

  describe("isRefreshTokenValid", () => {
    it("should return true if token matches", async () => {
      redisService.get.mockResolvedValue(mockRefreshToken);

      const result = await service.isRefreshTokenValid(
        mockUserId,
        mockRefreshToken,
      );

      expect(result).toBe(true);
    });

    it("should return false if token does not match", async () => {
      redisService.get.mockResolvedValue("different-token");

      const result = await service.isRefreshTokenValid(
        mockUserId,
        mockRefreshToken,
      );

      expect(result).toBe(false);
    });
  });
});
