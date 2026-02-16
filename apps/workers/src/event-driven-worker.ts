import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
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
 *
 * Migrated from standalone class to NestJS service with dependency injection
 */
@Injectable()
export class EventDrivenWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventDrivenWorker.name);
  private consumers: any[] = [];
  private streamProcessor: StreamProcessor;
  private isRunning = false;
  private cleanupIntervals: NodeJS.Timeout[] = [];

  constructor(private readonly eventProducer: EventProducer) {
    this.streamProcessor = new StreamProcessor();
  }

  async onModuleInit() {
    // Auto-start on module initialization
    await this.start();
  }

  async onModuleDestroy() {
    await this.stop();
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn("Event-driven worker is already running");
      return;
    }

    this.logger.log("Starting Event-Driven Worker System...");
    this.isRunning = true;

    try {
      // Initialize consumers
      await this.initializeConsumers();

      // Start stream processors
      await this.streamProcessor.start();

      // Start cleanup tasks
      this.startCleanupTasks();

      this.logger.log("Event-Driven Worker System started successfully");
    } catch (error: any) {
      this.logger.error("Failed to start Event-Driven Worker System:", error);
      this.isRunning = false;
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    this.logger.log("🛑 Stopping Event-Driven Worker System...");
    this.isRunning = false;

    try {
      // Clear all cleanup intervals
      this.cleanupIntervals.forEach(clearInterval);
      this.cleanupIntervals = [];

      // Stop all consumers
      await Promise.all(this.consumers.map((consumer) => consumer.stop()));

      // Stop stream processor
      await this.streamProcessor.stop();

      this.logger.log("Event-Driven Worker System stopped successfully");
    } catch (error: any) {
      this.logger.error("Error stopping Event-Driven Worker System:", error);
    }
  }

  private async initializeConsumers(): Promise<void> {
    this.logger.debug("Initializing event consumers...");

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

    this.logger.debug("All event consumers initialized and started");
  }

  private startCleanupTasks(): void {
    this.logger.debug("Starting cleanup tasks...");

    // Cleanup old events every hour
    this.cleanupIntervals.push(
      setInterval(
        async () => {
          try {
            await this.eventProducer.cleanupOldEvents();
            this.logger.debug("Old events cleaned up");
          } catch (error: any) {
            this.logger.error("Failed to cleanup old events:", error);
          }
        },
        60 * 60 * 1000,
      ),
    ); // 1 hour

    // Reset daily counters at midnight
    this.cleanupIntervals.push(
      setInterval(
        async () => {
          try {
            const dashboardHandler = new DashboardProjectionHandler();
            await dashboardHandler.cleanup();
            this.logger.debug("Daily counters reset");
          } catch (error: any) {
            this.logger.error("Failed to reset daily counters:", error);
          }
        },
        24 * 60 * 60 * 1000,
      ),
    ); // 24 hours

    this.logger.debug("Cleanup tasks started");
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
      this.logger.error("Failed to get metrics:", error);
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

    this.logger.log(`Test event published: ${eventType} for user ${userId}`);
  }

  // Batch event publishing for high-throughput scenarios
  async publishBatchEvents(events: any[]): Promise<void> {
    const batchSize = 100;

    for (let i = 0; i < events.length; i += batchSize) {
      const batch = events.slice(i, i + batchSize);
      await this.eventProducer.publishBatch(batch);
    }

    this.logger.log(`Published ${events.length} events in batches`);
  }
}

// Export for use in other modules
export default EventDrivenWorker;
