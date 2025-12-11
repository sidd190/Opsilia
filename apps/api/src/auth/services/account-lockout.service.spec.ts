import { Test, TestingModule } from "@nestjs/testing";
import { AccountLockoutService } from "./account-lockout.service";
import { RedisService } from "../../redis/redis.service";
import { HttpException, HttpStatus } from "@nestjs/common";

describe("AccountLockoutService", () => {
  let service: AccountLockoutService;
  let redisService: jest.Mocked<RedisService>;

  const mockRedisClient = {
    ttl: jest.fn(),
  };

  beforeEach(async () => {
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

      redisService.get.mockResolvedValue("2");

      await service.recordFailedAttempt(email);

      expect(redisService.get).toHaveBeenCalledWith(`login:attempts:${email}`);
      expect(redisService.set).toHaveBeenCalledWith(
        `login:attempts:${email}`,
        "3",
        15 * 60,
      );
    });

    it("should start from 0 if no previous attempts", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue(null);

      await service.recordFailedAttempt(email);

      expect(redisService.set).toHaveBeenCalledWith(
        `login:attempts:${email}`,
        "1",
        15 * 60,
      );
    });
  });

  describe("getFailedAttempts", () => {
    it("should return number of failed attempts", async () => {
      const email = "test@example.com";

      redisService.get.mockResolvedValue("3");

      const result = await service.getFailedAttempts(email);

      expect(redisService.get).toHaveBeenCalledWith(`login:attempts:${email}`);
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

      expect(redisService.del).toHaveBeenCalledWith(`login:attempts:${email}`);
    });
  });
});
