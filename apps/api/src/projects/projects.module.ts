import { Module } from "@nestjs/common";
import { MulterModule } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";
import { ProjectIndexProcessor } from "./processors/project-index.processor";
import { OpsiliaProjectFeedController } from "./opsilia-project-feed.controller";
import { OpsiliaProjectFeedService } from "./opsilia-project-feed.service";
import { VoteStreamController } from "./vote-stream.controller";
import { FileValidationService } from "./file-validation.service";
import { OpsiliaProjectFeedStorageService } from "../storage/opsilia-project-feed-storage";
import { OpsiliaProjectFeedSearchService } from "./opsilia-project-feed-search.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { TypesenseModule } from "../typesense/typesense.module";
import { GitHubModule } from "../github/github.module";
import { VoteQueueService, ProjectQueueService } from "@repo/queue";

@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(), // Store files in memory for processing
    }),
    PrismaModule,
    RedisModule,
    TypesenseModule,
    GitHubModule,
  ],
  controllers: [
    ProjectsController,
    OpsiliaProjectFeedController,
    VoteStreamController,
  ],
  providers: [
    ProjectsService,
    ProjectIndexProcessor,
    OpsiliaProjectFeedService,
    FileValidationService,
    OpsiliaProjectFeedStorageService,
    OpsiliaProjectFeedSearchService,
    VoteQueueService, // BullMQ queue service for background jobs
    ProjectQueueService, // Project submission queue service
  ],
  exports: [ProjectsService, OpsiliaProjectFeedService],
})
export class ProjectsModule {}
