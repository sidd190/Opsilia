import { Module } from "@nestjs/common";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { TypesenseModule } from "../typesense/typesense.module";
import { GitHubModule } from "../github/github.module";

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    TypesenseModule,
    GitHubModule,
    // SearchModule removed - no longer needed due to event-based architecture
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
