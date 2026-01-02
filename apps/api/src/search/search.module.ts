import { Module } from "@nestjs/common";
import { SearchController } from "./search.controller";
import { SearchService } from "./search.service";
import { QueryParserService } from "./query-parser.service";
import { TypesenseModule } from "../typesense/typesense.module";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";

@Module({
  imports: [TypesenseModule, PrismaModule, RedisModule],
  controllers: [SearchController],
  providers: [SearchService, QueryParserService],
  exports: [SearchService, QueryParserService],
})
export class SearchModule {}

