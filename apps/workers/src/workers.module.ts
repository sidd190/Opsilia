import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ScheduleModule } from "@nestjs/schedule";
import { PrismaModule } from "./database/prisma.module";
import { CoreModule } from "@repo/core";
import { CacheInvalidationService } from "./services/cache-invalidation.service";
import { WeeklyShowdownProcessor } from "./jobs/weekly-showdown.job";
import { WeeklyShowdownScheduler } from "./jobs/weekly-showdown-scheduler.job";
import { RankingUpdateJob } from "./jobs/ranking-update.job";
import { VoteCountSyncWorker } from "./workers/vote-count-sync.worker";
import { ProjectSubmissionWorker } from "./workers/project-submission.worker";
import { GitHubSyncWorker } from "./workers/github-sync.worker";
import { GitHubSyncService } from "./services/github-sync.service";
import { GitHubAPIService } from "./services/github-api.service";
import { SmartRetryService } from "./services/smart-retry.service";
import { ActivityTrackerService } from "./services/activity-tracker";
import { LeetCodeSyncWorker } from "./workers/leetcode-sync.worker";
import { LeetCodeSyncService } from "./services/leetcode-sync.service";
import { ScoreCalculationWorker } from "./workers/score-calculation.worker";
import { ScoreCalculationService } from "./services/score-calculation.service";
import { LeaderboardOptimizationService } from "./services/leaderboard-optimization.service";
import { HireabilityWorker } from "./workers/hireability.worker";
import { HireabilityService } from "./services/hireability.service";
import { HireabilityEligibilityService } from "./services/hireability-eligibility.service";
import { LLMAnalysisService } from "./services/llm-analysis.service";
import { PercentileService } from "./services/percentile.service";
import { StaleDataDetectorService } from "./services/stale-data-detector.service";
import { AutoSyncSchedulerService } from "./jobs/auto-sync-scheduler.service";
import { LeaderboardSchedulerService } from "./jobs/leaderboard-scheduler.service";
import { RetrySchedulerService } from "./jobs/retry-scheduler.service";
import { QueueCleanupSchedulerService } from "./jobs/queue-cleanup-scheduler.service";
import { RedisService, OpsiliaProjectFeedCache } from "@repo/redis";
import { EventProducer } from "./events/event-producer";
import { BatchDatabaseService } from "./services/batch-database.service";
import { RankingOptimizationService } from "./services/ranking-optimization.service";
import { BatchProcessorService } from "./services/batch-processor";
import { StorageService } from "./services/storage.service";
import { EventDrivenWorker } from "./event-driven-worker";

@Module({
  imports: [
    PrismaModule,
    CoreModule,
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || "localhost",
        port: parseInt(process.env.REDIS_PORT || "6379"),
      },
    }),
    BullModule.registerQueue(
      { name: "weekly-showdown" },
      { name: "vote-count-sync" },
      { name: "project-submission" },
      { name: "github-sync" },
      { name: "leetcode-sync" },
      { name: "score-calculation" },
      { name: "hireability-analysis" },
    ),
  ],
  controllers: [],
  providers: [
    {
      provide: RedisService,
      useFactory: () => {
        return new RedisService({
          host: process.env.REDIS_HOST || "localhost",
          port: parseInt(process.env.REDIS_PORT || "6379"),
        });
      },
    },
    {
      provide: OpsiliaProjectFeedCache,
      useFactory: (redisService: RedisService) => {
        return new OpsiliaProjectFeedCache(redisService);
      },
      inject: [RedisService],
    },
    CacheInvalidationService,
    WeeklyShowdownProcessor,
    WeeklyShowdownScheduler,
    RankingUpdateJob,
    VoteCountSyncWorker,
    ProjectSubmissionWorker,
    StorageService,
    GitHubSyncWorker,
    GitHubAPIService,
    GitHubSyncService,
    SmartRetryService,
    ActivityTrackerService,
    LeetCodeSyncWorker,
    LeetCodeSyncService,
    ScoreCalculationWorker,
    ScoreCalculationService,
    LeaderboardOptimizationService,
    HireabilityWorker,
    HireabilityService,
    HireabilityEligibilityService,
    LLMAnalysisService,
    PercentileService,
    StaleDataDetectorService,
    AutoSyncSchedulerService,
    LeaderboardSchedulerService,
    RetrySchedulerService,
    QueueCleanupSchedulerService,
    EventProducer,
    BatchDatabaseService,
    RankingOptimizationService,
    BatchProcessorService,
    EventDrivenWorker,
  ],
  exports: [CacheInvalidationService],
})
export class WorkersModule {}
