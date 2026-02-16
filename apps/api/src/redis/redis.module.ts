import { Global, Module } from "@nestjs/common";
import { RedisService } from "./redis.service";
import {
  OpsiliaProjectFeedCache,
  BloomFilterService,
  RateLimiterService,
} from "@repo/redis";

@Global()
@Module({
  providers: [
    {
      provide: RedisService,
      useFactory: () => {
        return new RedisService({
          host: process.env.REDIS_HOST || "localhost",
          port: parseInt(process.env.REDIS_PORT || "6379"),
          maxRetriesPerRequest: null,
        });
      },
    },
    OpsiliaProjectFeedCache,
    BloomFilterService,
    RateLimiterService,
  ],
  exports: [
    RedisService,
    OpsiliaProjectFeedCache,
    BloomFilterService,
    RateLimiterService,
  ],
})
export class RedisModule {}
