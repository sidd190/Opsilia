import { Module } from "@nestjs/common";
import { SyncController } from "./sync.controller";
import { SyncService } from "./sync.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { GitHubModule } from "../github/github.module";

@Module({
  imports: [PrismaModule, RedisModule, GitHubModule],
  controllers: [SyncController],
  providers: [SyncService],
  exports: [SyncService],
})
export class SyncModule {}
