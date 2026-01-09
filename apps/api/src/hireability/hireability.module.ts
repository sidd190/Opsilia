import { Module } from "@nestjs/common";
import { HireabilityController } from "./controllers/hireability.controller";
import { HireabilityIntegrationService } from "./services/hireability-integration.service";
import { HireabilityQueueService } from "./services/hireability-queue.service";
import { HireabilityCacheService } from "./services/hireability-cache.service";
import { HireabilityMonitoringService } from "./services/hireability-monitoring.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [HireabilityController],
  providers: [
    HireabilityIntegrationService,
    HireabilityQueueService,
    HireabilityCacheService,
    HireabilityMonitoringService,
  ],
  exports: [
    HireabilityIntegrationService,
    HireabilityQueueService,
    HireabilityCacheService,
    HireabilityMonitoringService,
  ],
})
export class HireabilityModule {}
