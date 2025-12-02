import { Test, TestingModule } from "@nestjs/testing";
import { HealthController } from "./health.controller";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";

describe("HealthController", () => {
  let controller: HealthController;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;

  beforeEach(async () => {
    const mockPrismaService = {
      $queryRaw: jest.fn(),
    };

    const mockRedisClient = {
      ping: jest.fn() as jest.MockedFunction<() => Promise<string>>,
    };

    const mockRedisService = {
      getClient: jest.fn().mockReturnValue(mockRedisClient),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  it("should return health status when all services are healthy", async () => {
    (prismaService.$queryRaw as jest.Mock).mockResolvedValue([
      { "?column?": 1 },
    ]);
    (redisService.getClient().ping as jest.Mock).mockResolvedValue("PONG");

    const result = await controller.check();

    expect(result).toHaveProperty("status", "ok");
    expect(result).toHaveProperty("timestamp");
    expect(result).toHaveProperty("uptime");
    expect(result).toHaveProperty("checks");
    expect(result.checks.database.status).toBe("healthy");
    expect(result.checks.redis.status).toBe("healthy");
  });

  it("should return degraded status when database is unhealthy", async () => {
    (prismaService.$queryRaw as jest.Mock).mockRejectedValue(
      new Error("Database connection failed"),
    );
    (redisService.getClient().ping as jest.Mock).mockResolvedValue("PONG");

    await expect(controller.check()).rejects.toMatchObject({
      status: 503,
      response: {
        status: "degraded",
        checks: {
          database: { status: "unhealthy" },
          redis: { status: "healthy" },
        },
      },
    });
  });

  it("should return degraded status when redis is unhealthy", async () => {
    (prismaService.$queryRaw as jest.Mock).mockResolvedValue([
      { "?column?": 1 },
    ]);
    (redisService.getClient().ping as jest.Mock).mockRejectedValue(
      new Error("Redis connection failed"),
    );

    await expect(controller.check()).rejects.toMatchObject({
      status: 503,
      response: {
        status: "degraded",
        checks: {
          database: { status: "healthy" },
          redis: { status: "unhealthy" },
        },
      },
    });
  });

  it("should timeout if health checks take too long", async () => {
    (prismaService.$queryRaw as jest.Mock).mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve([{ "?column?": 1 }]), 6000),
        ),
    );
    (redisService.getClient().ping as jest.Mock).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve("PONG"), 6000)),
    );

    await expect(controller.check()).rejects.toMatchObject({
      status: 503,
      response: {
        status: "degraded",
        error: "Health check timeout",
      },
    });
  }, 10000);
});
