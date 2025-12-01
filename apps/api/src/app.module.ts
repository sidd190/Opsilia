import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./database/prisma.module";
import { HealthController } from "./health/health.controller";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: "../../.env",
    }),
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.API_RATE_LIMIT_TTL || "60", 10) * 1000,
        limit: parseInt(process.env.API_RATE_LIMIT_MAX || "100", 10),
      },
    ]),
    PrismaModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
