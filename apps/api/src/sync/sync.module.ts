import { Module } from "@nestjs/common";
import { SyncController } from "./sync.controller";
import { SyncService } from "./sync.service";
import { UserTierService } from "./services/user-tier.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { GitHubModule } from "../github/github.module";

@Module({
  imports: [PrismaModule, RedisModule, GitHubModule],
  controllers: [SyncController],
  providers: [SyncService, UserTierService],
  exports: [SyncService, UserTierService],
})
export class SyncModule {}
