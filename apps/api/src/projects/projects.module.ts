import { Module, forwardRef } from "@nestjs/common";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { TypesenseModule } from "../typesense/typesense.module";
import { GitHubModule } from "../github/github.module";
import { SearchModule } from "../search/search.module";

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    TypesenseModule,
    GitHubModule,
    forwardRef(() => SearchModule), // Forward ref to avoid circular dependency
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
