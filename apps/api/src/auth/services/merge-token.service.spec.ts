import { Test, TestingModule } from "@nestjs/testing";
import { UnauthorizedException } from "@nestjs/common";
import { MergeTokenService } from "./merge-token.service";
import { RedisService } from "../../redis/redis.service";
import { CACHE_TTL, REDIS_KEYS } from "@repo/redis";

describe("MergeTokenService", () => {
  let service: MergeTokenService;
  let redisService: jest.Mocked<RedisService>;

  const mockExistingUserId = "user-123";
  const mockNewProvider = "google" as const;
  const mockProviderData = {
    id: "google-id-456",
    email: "test@example.com",
    name: "Test User",
  };
  const mockIpAddress = "192.168.1.1";
  const mockToken = "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6";
  const mockRedisKey = REDIS_KEYS.mergeToken(mockToken);

  const mockTokenData = {
    existingUserId: mockExistingUserId,
    newProvider: mockNewProvider,
    providerData: mockProviderData,
    ipAddress: mockIpAddress,
    createdAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    const mockRedisService = {
      setex: jest.fn(),
      get: jest.fn(),
      getdel: jest.fn(),
      del: jest.fn(),
      ttl: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MergeTokenService,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<MergeTokenService>(MergeTokenService);
    redisService = module.get(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("generateMergeToken", () => {
    it("should generate a secure token and store it in Redis", async () => {
      redisService.setex.mockResolvedValue(undefined);

      const token = await service.generateMergeToken(
        mockExistingUserId,
        mockNewProvider,
        mockProviderData,
        mockIpAddress,
      );

      // Token should be 64 hex characters (32 bytes)
      expect(token).toMatch(/^[a-f0-9]{64}$/);
      expect(redisService.setex).toHaveBeenCalledTimes(1);
      expect(redisService.setex).toHaveBeenCalledWith(
        expect.stringContaining("merge_token:"),
        CACHE_TTL.MERGE_TOKEN,
        expect.stringContaining(JSON.stringify(mockExistingUserId)),
      );
    });

    it("should store token with correct data structure", async () => {
      redisService.setex.mockResolvedValue(undefined);

      const token = await service.generateMergeToken(
        mockExistingUserId,
        mockNewProvider,
        mockProviderData,
        mockIpAddress,
      );

      const callArgs = redisService.setex.mock.calls[0];
      const storedData = JSON.parse(callArgs[2]);

      expect(storedData.existingUserId).toBe(mockExistingUserId);
      expect(storedData.newProvider).toBe(mockNewProvider);
      expect(storedData.providerData).toEqual(mockProviderData);
      expect(storedData.ipAddress).toBe(mockIpAddress);
      expect(storedData.createdAt).toBeDefined();
    });

    it("should generate unique tokens for each call", async () => {
      redisService.setex.mockResolvedValue(undefined);

      const token1 = await service.generateMergeToken(
        mockExistingUserId,
        mockNewProvider,
        mockProviderData,
        mockIpAddress,
      );
      const token2 = await service.generateMergeToken(
        mockExistingUserId,
        mockNewProvider,
        mockProviderData,
        mockIpAddress,
      );

      expect(token1).not.toBe(token2);
    });

    it("should handle Redis errors gracefully", async () => {
      redisService.setex.mockRejectedValue(
        new Error("Redis connection failed"),
      );

      await expect(
        service.generateMergeToken(
          mockExistingUserId,
          mockNewProvider,
          mockProviderData,
          mockIpAddress,
        ),
      ).rejects.toThrow("Failed to generate merge token");
    });

    it("should work with GitHub provider", async () => {
      redisService.setex.mockResolvedValue(undefined);

      const token = await service.generateMergeToken(
        mockExistingUserId,
        "github",
        mockProviderData,
        mockIpAddress,
      );

      expect(token).toBeDefined();
      const callArgs = redisService.setex.mock.calls[0];
      const storedData = JSON.parse(callArgs[2]);
      expect(storedData.newProvider).toBe("github");
    });

    it("should work without optional name field", async () => {
      redisService.setex.mockResolvedValue(undefined);

      const providerDataWithoutName = {
        id: "google-id-456",
        email: "test@example.com",
      };

      const token = await service.generateMergeToken(
        mockExistingUserId,
        mockNewProvider,
        providerDataWithoutName,
        mockIpAddress,
      );

      expect(token).toBeDefined();
      const callArgs = redisService.setex.mock.calls[0];
      const storedData = JSON.parse(callArgs[2]);
      expect(storedData.providerData).toEqual(providerDataWithoutName);
    });
  });

  describe("verifyMergeToken", () => {
    it("should verify valid token and return data", async () => {
      redisService.getdel.mockResolvedValue(JSON.stringify(mockTokenData));

      const result = await service.verifyMergeToken(mockToken, mockIpAddress);

      expect(result).toEqual({
        existingUserId: mockExistingUserId,
        newProvider: mockNewProvider,
        providerData: mockProviderData,
      });
      expect(redisService.getdel).toHaveBeenCalledWith(mockRedisKey);
    });

    it("should throw UnauthorizedException if token not found", async () => {
      redisService.getdel.mockResolvedValue(null);

      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow("Merge token is invalid or has expired");
    });

    it("should throw UnauthorizedException if IP address mismatch", async () => {
      redisService.getdel.mockResolvedValue(JSON.stringify(mockTokenData));
      const differentIp = "10.0.0.1";

      await expect(
        service.verifyMergeToken(mockToken, differentIp),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.verifyMergeToken(mockToken, differentIp),
      ).rejects.toThrow(
        "Merge token can only be used from the original IP address",
      );
    });

    it("should throw UnauthorizedException if token data is invalid JSON", async () => {
      redisService.getdel.mockResolvedValue("invalid json");

      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow("Merge token data is corrupted");
    });

    it("should throw UnauthorizedException if token structure is invalid", async () => {
      const invalidTokenData = {
        existingUserId: mockExistingUserId,
        ipAddress: mockIpAddress, // Include IP to pass IP check
        // Missing newProvider and providerData
      };
      redisService.get.mockResolvedValue(JSON.stringify(invalidTokenData));

      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow("Merge token has invalid structure");
    });

    it("should handle Redis errors", async () => {
      redisService.getdel.mockRejectedValue(new Error("Redis error"));

      await expect(
        service.verifyMergeToken(mockToken, mockIpAddress),
      ).rejects.toThrow(UnauthorizedException);
    });

    it("should verify token with GitHub provider", async () => {
      const githubTokenData = {
        ...mockTokenData,
        newProvider: "github" as const,
      };
      redisService.get.mockResolvedValue(JSON.stringify(githubTokenData));

      const result = await service.verifyMergeToken(mockToken, mockIpAddress);

      expect(result.newProvider).toBe("github");
    });
  });

  describe("invalidateToken", () => {
    it("should delete token from Redis", async () => {
      redisService.del.mockResolvedValue(1);

      await service.invalidateToken(mockToken);

      expect(redisService.del).toHaveBeenCalledWith(mockRedisKey);
    });

    it("should handle non-existent token gracefully", async () => {
      redisService.del.mockResolvedValue(0);

      await expect(service.invalidateToken(mockToken)).resolves.not.toThrow();
      expect(redisService.del).toHaveBeenCalledWith(mockRedisKey);
    });

    it("should handle Redis errors gracefully", async () => {
      redisService.del.mockRejectedValue(new Error("Redis error"));

      // Should not throw
      await expect(service.invalidateToken(mockToken)).resolves.not.toThrow();
    });
  });

  describe("getTokenTTL", () => {
    it("should return remaining TTL in seconds", async () => {
      const remainingTTL = 600; // 10 minutes
      redisService.ttl.mockResolvedValue(remainingTTL);

      const result = await service.getTokenTTL(mockToken);

      expect(result).toBe(remainingTTL);
      expect(redisService.ttl).toHaveBeenCalledWith(mockRedisKey);
    });

    it("should return 0 if token expired", async () => {
      redisService.ttl.mockResolvedValue(-2); // -2 means key doesn't exist

      const result = await service.getTokenTTL(mockToken);

      expect(result).toBe(0);
    });

    it("should return 0 if token has no expiry", async () => {
      redisService.ttl.mockResolvedValue(-1); // -1 means key exists but has no expiry

      const result = await service.getTokenTTL(mockToken);

      expect(result).toBe(0);
    });

    it("should handle Redis errors gracefully", async () => {
      redisService.ttl.mockRejectedValue(new Error("Redis error"));

      const result = await service.getTokenTTL(mockToken);

      expect(result).toBe(0);
    });
  });

  describe("isTokenValid", () => {
    it("should return true for valid token", async () => {
      redisService.getdel.mockResolvedValue(JSON.stringify(mockTokenData));

      const result = await service.isTokenValid(mockToken, mockIpAddress);

      expect(result).toBe(true);
    });

    it("should return false for invalid token", async () => {
      redisService.getdel.mockResolvedValue(null);

      const result = await service.isTokenValid(mockToken, mockIpAddress);

      expect(result).toBe(false);
    });

    it("should return false for IP mismatch", async () => {
      redisService.getdel.mockResolvedValue(JSON.stringify(mockTokenData));
      const differentIp = "10.0.0.1";

      const result = await service.isTokenValid(mockToken, differentIp);

      expect(result).toBe(false);
    });

    it("should return false for expired token", async () => {
      redisService.getdel.mockResolvedValue(null);

      const result = await service.isTokenValid(mockToken, mockIpAddress);

      expect(result).toBe(false);
    });
  });
});
