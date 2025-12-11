import { Test, TestingModule } from "@nestjs/testing";
import { SessionService } from "./session.service";
import { RedisService } from "../../redis/redis.service";
import {
  SESSION_TTL_SECONDS,
  REDIS_KEYS,
} from "../../auth/constants/auth.constants";

describe("SessionService", () => {
  let service: SessionService;
  let redisService: jest.Mocked<RedisService>;

  const mockUserId = "user-123";
  const mockTokenId = "token-456";
  const mockMetadata = {
    ipAddress: "127.0.0.1",
    userAgent: "Mozilla/5.0",
  };

  beforeEach(async () => {
    const mockRedisService = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
      deleteByPattern: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionService,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<SessionService>(SessionService);
    redisService = module.get(RedisService);
  });

  describe("storeSession", () => {
    it("should store session with metadata", async () => {
      redisService.set.mockResolvedValue(undefined);

      await service.storeSession(mockUserId, mockTokenId, mockMetadata);

      expect(redisService.set).toHaveBeenCalledWith(
        REDIS_KEYS.session(mockUserId, mockTokenId),
        expect.stringContaining('"ipAddress":"127.0.0.1"'),
        SESSION_TTL_SECONDS,
      );
    });

    it("should store session without metadata", async () => {
      redisService.set.mockResolvedValue(undefined);

      await service.storeSession(mockUserId, mockTokenId);

      expect(redisService.set).toHaveBeenCalledWith(
        REDIS_KEYS.session(mockUserId, mockTokenId),
        expect.any(String),
        SESSION_TTL_SECONDS,
      );
    });
  });

  describe("getSession", () => {
    it("should retrieve session metadata", async () => {
      const sessionData = {
        ipAddress: "127.0.0.1",
        userAgent: "Mozilla/5.0",
        createdAt: "2024-01-01T00:00:00.000Z",
        lastAccessedAt: "2024-01-01T00:00:00.000Z",
      };

      redisService.get.mockResolvedValue(JSON.stringify(sessionData));
      redisService.set.mockResolvedValue(undefined);

      const result = await service.getSession(mockUserId, mockTokenId);

      expect(result).toMatchObject({
        ipAddress: sessionData.ipAddress,
        userAgent: sessionData.userAgent,
        createdAt: sessionData.createdAt,
      });
      expect(result?.lastAccessedAt).toBeDefined();
      expect(new Date(result!.lastAccessedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(sessionData.lastAccessedAt).getTime(),
      );
      expect(redisService.get).toHaveBeenCalledWith(
        REDIS_KEYS.session(mockUserId, mockTokenId),
      );
      expect(redisService.set).toHaveBeenCalled();
    });

    it("should return null if session not found", async () => {
      redisService.get.mockResolvedValue(null);

      const result = await service.getSession(mockUserId, mockTokenId);

      expect(result).toBeNull();
    });
  });

  describe("revokeSession", () => {
    it("should delete session from Redis", async () => {
      redisService.del.mockResolvedValue(1);

      await service.revokeSession(mockUserId, mockTokenId);

      expect(redisService.del).toHaveBeenCalledWith(
        REDIS_KEYS.session(mockUserId, mockTokenId),
      );
    });
  });

  describe("revokeAllSessions", () => {
    it("should delete all sessions for user", async () => {
      redisService.deleteByPattern.mockResolvedValue(3);

      const result = await service.revokeAllSessions(mockUserId);

      expect(result).toBe(3);
      expect(redisService.deleteByPattern).toHaveBeenCalledWith(
        REDIS_KEYS.sessionPattern(mockUserId),
      );
    });
  });

  describe("generateTokenId", () => {
    it("should generate unique token IDs", () => {
      const id1 = service.generateTokenId();
      const id2 = service.generateTokenId();

      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(id1.length).toBeGreaterThan(0);
    });
  });
});
