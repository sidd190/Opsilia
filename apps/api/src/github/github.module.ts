import { Module } from "@nestjs/common";
import { GitHubController } from "./github.controller";
import { GitHubService } from "./github.service";
import { GitHubTokenService } from "./services/github-token.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [GitHubController],
  providers: [GitHubService, GitHubTokenService],
  exports: [GitHubService, GitHubTokenService],
})
export class GitHubModule {}
