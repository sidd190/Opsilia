import { Test, TestingModule } from "@nestjs/testing";
import { createHash } from "crypto";
import { AccountLockoutService } from "./account-lockout.service";
import { RedisService } from "../../redis/redis.service";
import { HttpException, HttpStatus } from "@nestjs/common";

// Helper to hash email for test assertions
const hashEmail = (email: string): string => {
  return createHash("sha256").update(email.toLowerCase().trim()).digest("hex");
};

describe("AccountLockoutService", () => {
  let service: AccountLockoutService;
  let redisService: jest.Mocked<RedisService>;

  const mockRedisClient = {
    ttl: jest.fn(),
    incr: jest.fn(),
    expire: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockRedisService = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
      getClient: jest.fn().mockReturnValue(mockRedisClient),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountLockoutService,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<AccountLockoutService>(AccountLockoutService);
    redisService = module.get(RedisService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("recordFailedAttempt", () => {
    it("should record failed attempt and increment count", async () => {
      const email = "test@example.com";
      const expectedKey = `login:attempts:${hashEmail(email)}`;

      mockRedisClient.incr.mockResolvedValue(3);

      await service.recordFailedAttempt(email);

      expect(mockRedisClient.incr).toHaveBeenCalledWith(expectedKey);
      expect(mockRedisClient.expire).not.toHaveBeenCalled();
    });

    it("should set TTL on first attempt", async () => {
      const email = "test@example.com";
      const expectedKey = `login:attempts:${hashEmail(email)}`;

      mockRedisClient.incr.mockResolvedValue(1);

      await service.recordFailedAttempt(email);

      expect(mockRedisClient.incr).toHaveBeenCalledWith(expectedKey);
      expect(mockRedisClient.expire).toHaveBeenCalledWith(expectedKey, 15 * 60);
    });
  });

  describe("getFailedAttempts", () => {
    it("should return number of failed attempts", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("3");

      const result = await service.getFailedAttempts(email);

      const expectedKey = `login:attempts:${hashEmail(email)}`;
      expect(redisService.get).toHaveBeenCalledWith(expectedKey);
      expect(result).toBe(3);
    });

    it("should return 0 if no attempts recorded", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue(null);

      const result = await service.getFailedAttempts(email);

      expect(result).toBe(0);
    });
  });

  describe("isAccountLocked", () => {
    it("should return true when attempts >= MAX_ATTEMPTS", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("5");

      const result = await service.isAccountLocked(email);

      expect(result).toBe(true);
    });

    it("should return false when attempts < MAX_ATTEMPTS", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("3");

      const result = await service.isAccountLocked(email);

      expect(result).toBe(false);
    });
  });

  describe("checkAccountLock", () => {
    it("should throw TooManyRequestsException when account is locked", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("5");
      mockRedisClient.ttl.mockResolvedValue(600); // 10 minutes

      await expect(service.checkAccountLock(email)).rejects.toThrow(
        HttpException,
      );
      await expect(service.checkAccountLock(email)).rejects.toThrow(
        expect.objectContaining({ status: HttpStatus.TOO_MANY_REQUESTS }),
      );
    });

    it("should handle TTL edge case when key doesn't exist (-2)", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("5");
      mockRedisClient.ttl.mockResolvedValue(-2); // Key doesn't exist

      await expect(service.checkAccountLock(email)).rejects.toThrow(
        HttpException,
      );
      const error = await service.checkAccountLock(email).catch((e) => e);
      expect(error.message).toContain("Please try again in 0 minutes");
    });

    it("should handle TTL edge case when key has no expiry (-1)", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("5");
      mockRedisClient.ttl.mockResolvedValue(-1); // Key exists but no expiry

      await expect(service.checkAccountLock(email)).rejects.toThrow(
        HttpException,
      );
      const error = await service.checkAccountLock(email).catch((e) => e);
      expect(error.message).toContain("Please try again in 0 minutes");
    });

    it("should not throw when account is not locked", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("3");

      await expect(service.checkAccountLock(email)).resolves.not.toThrow();
    });
  });

  describe("resetFailedAttempts", () => {
    it("should delete failed attempts key", async () => {
      const email = "test@example.com";

      await service.resetFailedAttempts(email);

      const expectedKey = `login:attempts:${hashEmail(email)}`;
      expect(redisService.del).toHaveBeenCalledWith(expectedKey);
    });
  });
});
