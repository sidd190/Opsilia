import { Test, TestingModule } from "@nestjs/testing";
import { EmailVerificationRateLimitGuard } from "./email-verification-rate-limit.guard";
import { RedisService } from "../../redis/redis.service";
import { ExecutionContext, HttpException } from "@nestjs/common";

describe("EmailVerificationRateLimitGuard", () => {
  let guard: EmailVerificationRateLimitGuard;
  let redisService: jest.Mocked<RedisService>;

  const createExecutionContext = (req: Partial<Request>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    }) as any;

  beforeEach(async () => {
    const mockRedisService: Partial<jest.Mocked<RedisService>> = {
      get: jest.fn(),
      ttl: jest.fn(),
      incr: jest.fn(),
      expire: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailVerificationRateLimitGuard,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    guard = module.get<EmailVerificationRateLimitGuard>(
      EmailVerificationRateLimitGuard,
    );
    redisService = module.get(RedisService) as jest.Mocked<RedisService>;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should allow resend-verification when under user limit", async () => {
    const req: any = {
      method: "POST",
      path: "/auth/resend-verification",
      user: { id: "user-123" },
    };

    redisService.get.mockResolvedValue(null);
    redisService.incr.mockResolvedValue(1 as any);

    const context = createExecutionContext(req);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(redisService.incr).toHaveBeenCalledWith(
      "email_verify:resend:user:user-123",
    );
    expect(redisService.expire).toHaveBeenCalled();
  });

  it("should throw when resend-verification user limit exceeded", async () => {
    const req: any = {
      method: "POST",
      path: "/auth/resend-verification",
      user: { id: "user-123" },
    };

    redisService.get.mockResolvedValue("3"); // already at limit
    redisService.ttl.mockResolvedValue(120); // 2 minutes remaining

    const context = createExecutionContext(req);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      HttpException,
    );
  });

  it("should allow verify-email when under IP limit", async () => {
    const req: any = {
      method: "GET",
      path: "/auth/verify-email/some-token",
      headers: {},
      ip: "127.0.0.1",
      socket: { remoteAddress: "127.0.0.1" },
    };

    redisService.get.mockResolvedValue(null);
    redisService.incr.mockResolvedValue(1 as any);

    const context = createExecutionContext(req);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(redisService.incr).toHaveBeenCalledWith(
      "email_verify:verify:ip:127.0.0.1",
    );
    expect(redisService.expire).toHaveBeenCalled();
  });

  it("should throw when verify-email IP limit exceeded", async () => {
    const req: any = {
      method: "GET",
      path: "/auth/verify-email/some-token",
      headers: {},
      ip: "127.0.0.1",
      socket: { remoteAddress: "127.0.0.1" },
    };

    redisService.get.mockResolvedValue("10"); // at limit
    redisService.ttl.mockResolvedValue(600); // 10 minutes

    const context = createExecutionContext(req);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      HttpException,
    );
  });

  it("should pass through for unrelated routes", async () => {
    const req: any = {
      method: "GET",
      path: "/auth/some-other-endpoint",
    };

    const context = createExecutionContext(req);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(redisService.get).not.toHaveBeenCalled();
  });
});
