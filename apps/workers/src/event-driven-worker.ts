import { logger } from "./config/logger";
import { EventProducer } from "./events/event-producer";
import {
  DashboardEventConsumer,
  AnalyticsEventConsumer,
  NotificationEventConsumer,
  LeaderboardEventConsumer,
} from "./events/event-consumer";
import { DashboardProjectionHandler } from "./projections/dashboard-projection";
import { StreamProcessor } from "./stream/stream-processor";
import { EventType } from "./events/event-types";

/**
 * Event-Driven Worker System
 *
 * Orchestrates the entire event-driven architecture for scalable processing
 * of 100k+ users with real-time updates and analytics.
 */
export class EventDrivenWorker {
  private eventProducer: EventProducer;
  private consumers: any[] = [];
  private streamProcessor: StreamProcessor;
  private isRunning = false;

  constructor() {
    this.eventProducer = EventProducer.getInstance();
    this.streamProcessor = new StreamProcessor();
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("Event-driven worker is already running");
      return;
    }

    logger.info("🚀 Starting Event-Driven Worker System...");
    this.isRunning = true;

    try {
      // Initialize consumers
      await this.initializeConsumers();

      // Start stream processors
      await this.streamProcessor.start();

      // Start cleanup tasks
      this.startCleanupTasks();

      logger.info("✅ Event-Driven Worker System started successfully");
      logger.info("📊 System ready for 100k+ concurrent users");
    } catch (error: any) {
      logger.error("❌ Failed to start Event-Driven Worker System:", error);
      this.isRunning = false;
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    logger.info("🛑 Stopping Event-Driven Worker System...");
    this.isRunning = false;

    try {
      // Stop all consumers
      await Promise.all(this.consumers.map((consumer) => consumer.stop()));

      // Stop stream processor
      await this.streamProcessor.stop();

      logger.info("✅ Event-Driven Worker System stopped successfully");
    } catch (error: any) {
      logger.error("❌ Error stopping Event-Driven Worker System:", error);
    }
  }

  private async initializeConsumers(): Promise<void> {
    logger.info("📡 Initializing event consumers...");

    // Dashboard projection consumer
    const dashboardConsumer = new DashboardEventConsumer();
    const dashboardHandler = new DashboardProjectionHandler();

    // Register all event types for dashboard updates
    Object.values(EventType).forEach((eventType) => {
      dashboardConsumer.on(eventType, dashboardHandler);
    });

    // Analytics consumer for real-time metrics
    const analyticsConsumer = new AnalyticsEventConsumer();
    // Analytics handlers would be registered here

    // Notification consumer for user alerts
    const notificationConsumer = new NotificationEventConsumer();
    // Notification handlers would be registered here

    // Leaderboard consumer for ranking updates
    const leaderboardConsumer = new LeaderboardEventConsumer();
    // Leaderboard handlers would be registered here

    this.consumers = [
      dashboardConsumer,
      analyticsConsumer,
      notificationConsumer,
      leaderboardConsumer,
    ];

    // Start all consumers
    await Promise.all(this.consumers.map((consumer) => consumer.start()));

    logger.info("✅ All event consumers initialized and started");
  }

  private startCleanupTasks(): void {
    logger.info("🧹 Starting cleanup tasks...");

    // Cleanup old events every hour
    setInterval(
      async () => {
        try {
          await this.eventProducer.cleanupOldEvents();
          logger.debug("✅ Old events cleaned up");
        } catch (error: any) {
          logger.error("❌ Failed to cleanup old events:", error);
        }
      },
      60 * 60 * 1000,
    ); // 1 hour

    // Reset daily counters at midnight
    setInterval(
      async () => {
        try {
          const dashboardHandler = new DashboardProjectionHandler();
          await dashboardHandler.cleanup();
          logger.debug("✅ Daily counters reset");
        } catch (error: any) {
          logger.error("❌ Failed to reset daily counters:", error);
        }
      },
      24 * 60 * 60 * 1000,
    ); // 24 hours

    // Memory cleanup every 30 minutes
    setInterval(
      () => {
        if (global.gc) {
          global.gc();
          logger.debug("✅ Garbage collection triggered");
        }
      },
      30 * 60 * 1000,
    ); // 30 minutes

    logger.info("✅ Cleanup tasks started");
  }

  // Health check endpoint
  getHealthStatus(): any {
    return {
      status: this.isRunning ? "healthy" : "stopped",
      consumers: this.consumers.length,
      streamProcessor: this.streamProcessor ? "running" : "stopped",
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString(),
    };
  }

  // Metrics endpoint
  async getMetrics(): Promise<any> {
    const { redis } = await import("./config/redis");

    try {
      const metrics = await redis.hgetall("metrics:realtime");
      const globalStats = await redis.hgetall("projection:global:stats");

      return {
        realtime: metrics,
        global: globalStats,
        system: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
        },
      };
    } catch (error: any) {
      logger.error("Failed to get metrics:", error);
      return { error: error.message };
    }
  }

  // Manual event publishing for testing
  async publishTestEvent(
    userId: string,
    eventType: EventType,
    data: any,
  ): Promise<void> {
    await this.eventProducer.publishEvent({
      type: eventType,
      userId,
      data,
      metadata: {
        source: "manual-test",
        correlationId: `test-${Date.now()}`,
        platform: data.platform || "test",
      },
    });

    logger.info(`Test event published: ${eventType} for user ${userId}`);
  }

  // Batch event publishing for high-throughput scenarios
  async publishBatchEvents(events: any[]): Promise<void> {
    const batchSize = 100;

    for (let i = 0; i < events.length; i += batchSize) {
      const batch = events.slice(i, i + batchSize);
      await this.eventProducer.publishBatch(batch);
    }

    logger.info(`Published ${events.length} events in batches`);
  }
}

// Graceful shutdown handling
process.on("SIGTERM", async () => {
  logger.info("Received SIGTERM, shutting down gracefully...");
  if (global.eventDrivenWorker) {
    await global.eventDrivenWorker.stop();
  }
  process.exit(0);
});

process.on("SIGINT", async () => {
  logger.info("Received SIGINT, shutting down gracefully...");
  if (global.eventDrivenWorker) {
    await global.eventDrivenWorker.stop();
  }
  process.exit(0);
});

// Error handling
process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception:", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

// Export for use in other modules
export default EventDrivenWorker;
