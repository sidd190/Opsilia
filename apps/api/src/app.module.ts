import { Module, NestModule, MiddlewareConsumer } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { APP_GUARD } from "@nestjs/core";
import { PrismaModule } from "./database/prisma.module";
import { RedisModule } from "./redis/redis.module";
import { TypesenseModule } from "./typesense/typesense.module";
import { AuthModule } from "./auth/auth.module";
import { ProfileModule } from "./profile/profile.module";
import { GitHubModule } from "./github/github.module";
import { ProjectsModule } from "./projects/projects.module";
import { StorageModule } from "./storage/storage.module";
import { SyncModule } from "./sync/sync.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { ValidationModule } from "./validation/validation.module";
import { UsersModule } from "./users/users.module";
import { HireabilityModule } from "./hireability/hireability.module";
import { SearchModule } from "./search/search.module";
import { JwtAuthGuard } from "./auth/guards/jwt-auth.guard";
import { HealthController } from "./health/health.controller";
import { LoggerMiddleware } from "./common/middleware/logger.middleware";
import { ActivityTrackerMiddleware } from "./common/middleware/activity-tracker.middleware";
import { SessionService } from "./common/services/session.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: "../../.env",
    }),
    EventEmitterModule.forRoot({
      // Use wildcard to allow any event name
      wildcard: false,
      // Delimiter for namespaced events (e.g., 'project.created')
      delimiter: ".",
      // Maximum number of listeners per event
      maxListeners: 10,
      // Show warnings when listener count exceeds maxListeners
      verboseMemoryLeak: true,
      // Ignore errors thrown by event listeners
      ignoreErrors: false,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.API_RATE_LIMIT_TTL || "60", 10) * 1000,
        limit: parseInt(process.env.API_RATE_LIMIT_MAX || "100", 10),
      },
    ]),
    PrismaModule,
    RedisModule,
    TypesenseModule,
    AuthModule,
    ProfileModule,
    GitHubModule,
    ProjectsModule,
    StorageModule,
    SyncModule,
    DashboardModule,
    ValidationModule,
    UsersModule,
    HireabilityModule,
    SearchModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    SessionService,
    ActivityTrackerMiddleware,
  ],
  exports: [SessionService, ActivityTrackerMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes("*")
      .apply(ActivityTrackerMiddleware)
      .forRoutes("*"); // Track activity on all authenticated routes
  }
}
