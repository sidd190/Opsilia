// Register tsconfig-paths for runtime path resolution
import "tsconfig-paths/register";
import dotenv from "dotenv";

// Load environment variables FIRST before any imports that might use them
dotenv.config({ path: "../../.env" });

import { NestFactory } from "@nestjs/core";
import { WorkersModule } from "./workers.module";
import { EventDrivenWorker } from "./event-driven-worker";
import { logger } from "./config/logger";

class WorkerManager {
  private workersApp: any;

  constructor() {
    logger.info("Starting Opsilia Workers");

    this.setupGracefulShutdown();
    this.startWorkers();

    logger.debug("Workers initialized successfully");
  }

  private async startWorkers() {
    try {
      // Create NestJS app for all workers (BullMQ + Event-Driven)
      this.workersApp = await NestFactory.create(WorkersModule);
      await this.workersApp.init();

      console.log("✅ NestJS workers started:");
      console.log(
        "   - BullMQ Workers: GitHubSync, LeetCodeSync, ScoreCalculation, VoteCountSync, ProjectSubmission, Hireability",
      );
      console.log(
        "   - Schedulers: AutoSync, Leaderboard, Retry, QueueCleanup, WeeklyShowdown",
      );
      console.log(
        "   - Event-Driven System: EventProducer, Consumers, StreamProcessor",
      );

      logger.info("All workers and event systems initialized successfully");
    } catch (error) {
      console.error("❌ Failed to start NestJS workers:", error);
      logger.error("NestJS workers startup failed", error);
      process.exit(1);
    }
  }

  private setupGracefulShutdown() {
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);

      try {
        // Close NestJS app (includes all workers and event systems)
        if (this.workersApp) {
          await this.workersApp.close();
          logger.info("All workers and event systems closed successfully");
        }

        process.exit(0);
      } catch (error) {
        logger.error("Error during shutdown:", error);
        process.exit(1);
      }
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  }
}

// Start the workers
new WorkerManager();
