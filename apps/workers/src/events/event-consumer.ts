import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";
import { DomainEvent, EventType } from "./event-types";

export interface EventHandler {
  handle(event: DomainEvent): Promise<void>;
}

export interface ConsumerConfig {
  groupName: string;
  consumerName: string;
  streams: string[];
  batchSize?: number;
  blockTime?: number;
  maxRetries?: number;
}

export class EventConsumer {
  private handlers = new Map<EventType, EventHandler[]>();
  private isRunning = false;
  private consumers: ConsumerProcess[] = [];

  constructor(private config: ConsumerConfig) {}

  // Register event handlers
  on(eventType: EventType, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  // Start consuming events
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("Event consumer is already running");
      return;
    }

    this.isRunning = true;
    logger.debug(`Starting event consumer: ${this.config.groupName}`);

    try {
      // Create consumer groups if they don't exist
      await this.createConsumerGroups();

      // Start consumer processes for different stream types
      this.consumers = [
        new ConsumerProcess(
          "user-events",
          "events:user:*",
          this.config,
          this.handlers,
        ),
        new ConsumerProcess(
          "global-events",
          "events:global",
          this.config,
          this.handlers,
        ),
        new ConsumerProcess(
          "type-events",
          "events:type:*",
          this.config,
          this.handlers,
        ),
      ];

      await Promise.all(this.consumers.map((consumer) => consumer.start()));
    } catch (error: any) {
      logger.error("Failed to start event consumer:", error);
      this.isRunning = false;
      throw error;
    }
  }

  // Stop consuming events
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    logger.info(`Stopping event consumer: ${this.config.groupName}`);
    this.isRunning = false;

    await Promise.all(this.consumers.map((consumer) => consumer.stop()));
    this.consumers = [];
  }

  private async createConsumerGroups(): Promise<void> {
    const streams = ["events:global", ...this.config.streams];

    for (const stream of streams) {
      try {
        await redis.xgroup(
          "CREATE",
          stream,
          this.config.groupName,
          "$",
          "MKSTREAM",
        );
      } catch (error: any) {
        // Group might already exist
        if (!error.message.includes("BUSYGROUP")) {
          logger.warn(
            `Failed to create consumer group for ${stream}:`,
            error.message,
          );
        }
      }
    }
  }
}

class ConsumerProcess {
  private isRunning = false;

  constructor(
    private name: string,
    private streamPattern: string,
    private config: ConsumerConfig,
    private handlers: Map<EventType, EventHandler[]>,
  ) {}

  /**
   * Scan for keys matching pattern using SCAN instead of KEYS
   */
  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = result[0];
      keys.push(...result[1]);
    } while (cursor !== "0");

    return keys;
  }

  async start(): Promise<void> {
    this.isRunning = true;
    logger.debug(`Starting consumer process: ${this.name}`);

    // Run consumer loop
    this.consumeLoop().catch((error) => {
      logger.error(`Consumer process ${this.name} failed:`, error);
    });
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    logger.info(`Stopping consumer process: ${this.name}`);
  }

  private async consumeLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        await this.consumeBatch();
      } catch (error: any) {
        logger.error(`Error in consumer loop ${this.name}:`, error);

        // Back off on error
        await this.sleep(5000);
      }
    }
  }

  private async consumeBatch(): Promise<void> {
    const streams = await this.getStreams();
    if (streams.length === 0) {
      await this.sleep(1000);
      return;
    }

    // First, try to recover pending messages
    await this.recoverPendingMessages(streams);

    const streamArgs = streams.flatMap((stream) => [stream, ">"]);

    try {
      const result = await redis.xreadgroup(
        "GROUP",
        this.config.groupName,
        this.config.consumerName,
        "COUNT",
        this.config.batchSize || 10,
        "BLOCK",
        this.config.blockTime || 1000,
        "STREAMS",
        ...streamArgs,
      );

      if (result && result.length > 0) {
        await this.processStreamResults(result);
      }
    } catch (error: any) {
      if (!error.message.includes("NOGROUP")) {
        throw error;
      }
    }
  }

  private async recoverPendingMessages(streams: string[]): Promise<void> {
    for (const stream of streams) {
      try {
        // Get pending messages older than 30 seconds
        const pendingResult = await redis.xpending(
          stream,
          this.config.groupName,
          "-",
          "+",
          10,
        );

        if (pendingResult && pendingResult.length > 1) {
          const pendingMessages = pendingResult.slice(1);

          for (const [messageId, consumerName, idleTime] of pendingMessages as [
            string,
            string,
            string,
          ][]) {
            // Claim messages that have been idle for more than 30 seconds
            if (parseInt(idleTime) > 30000) {
              try {
                await this.retryMessage(stream, messageId);
                await redis.xack(stream, this.config.groupName, messageId);
              } catch (error: any) {
                logger.error(
                  `Failed to recover pending message ${messageId}:`,
                  error,
                );
              }
            }
          }
        }
      } catch (error: any) {
        // Ignore errors in pending recovery to not block normal processing
        logger.debug(`Pending recovery failed for stream ${stream}:`, error);
      }
    }
  }

  private async getStreams(): Promise<string[]> {
    if (this.streamPattern.includes("*")) {
      // Get matching streams using SCAN
      return await this.scanKeys(this.streamPattern);
    } else {
      // Single stream
      return [this.streamPattern];
    }
  }

  private async processStreamResults(results: any[]): Promise<void> {
    for (const [streamName, messages] of results) {
      await this.processMessages(streamName, messages);
    }
  }

  private async processMessages(
    streamName: string,
    messages: any[],
  ): Promise<void> {
    for (const [messageId, fields] of messages) {
      try {
        const event = this.parseEvent(messageId, fields);
        await this.handleEvent(streamName, messageId, event);

        // Acknowledge message
        await redis.xack(streamName, this.config.groupName, messageId);
      } catch (error: any) {
        logger.error(`Failed to process message ${messageId}:`, error);
        await this.handleProcessingError(streamName, messageId, error);
      }
    }
  }

  private parseEvent(messageId: string, fields: string[]): DomainEvent {
    const fieldMap = new Map<string, string>();

    for (let i = 0; i < fields.length; i += 2) {
      fieldMap.set(fields[i], fields[i + 1]);
    }

    return {
      id: fieldMap.get("id") || messageId,
      type: fieldMap.get("type") as EventType,
      userId: fieldMap.get("userId") || "",
      timestamp: new Date(fieldMap.get("timestamp") || Date.now()),
      version: parseInt(fieldMap.get("version") || "1"),
      data: JSON.parse(fieldMap.get("data") || "{}"),
      metadata: JSON.parse(fieldMap.get("metadata") || "{}"),
    };
  }

  private async handleEvent(
    streamName: string,
    messageId: string,
    event: DomainEvent,
  ): Promise<void> {
    const handlers = this.handlers.get(event.type) || [];

    if (handlers.length === 0) {
      logger.debug(`No handlers registered for event type: ${event.type}`);
      return;
    }

    // Process handlers in parallel for better performance
    await Promise.all(
      handlers.map(async (handler) => {
        try {
          await handler.handle(event);
        } catch (error: any) {
          logger.error(`Handler failed for event ${event.id}:`, error);
          throw error;
        }
      }),
    );
  }

  private async handleProcessingError(
    streamName: string,
    messageId: string,
    error: Error,
  ): Promise<void> {
    // Get retry count
    const retryKey = `retry:${streamName}:${messageId}`;
    const retryCount = await redis.incr(retryKey);
    await redis.expire(retryKey, CACHE_TTL.JOB_TRACKING);

    const maxRetries = this.config.maxRetries || 3;

    if (retryCount <= maxRetries) {
      logger.info(
        `Retrying message ${messageId} (attempt ${retryCount}/${maxRetries})`,
      );

      // Exponential backoff
      const delay = Math.pow(2, retryCount - 1) * 1000;
      await this.sleep(delay);

      // Re-process the message after backoff
      try {
        await this.retryMessage(streamName, messageId);
        // Acknowledge on successful retry
        await redis.xack(streamName, this.config.groupName, messageId);
      } catch (retryError: any) {
        // Retry failed, will be handled in next iteration or by pending recovery
        logger.error(`Retry failed for message ${messageId}:`, retryError);
      }
      return;
    }

    // Max retries exceeded, move to dead letter queue
    await this.moveToDeadLetterQueue(streamName, messageId, error);

    // Acknowledge to remove from pending
    await redis.xack(streamName, this.config.groupName, messageId);
  }

  private async retryMessage(
    streamName: string,
    messageId: string,
  ): Promise<void> {
    // Claim the message to re-process it
    const claimResult = await redis.xclaim(
      streamName,
      this.config.groupName,
      this.config.consumerName,
      0, // min-idle-time (0 to claim immediately)
      messageId,
    );

    if (claimResult && claimResult.length > 0) {
      const [claimedId, fields] = claimResult[0] as [string, any];
      const event = this.parseEvent(claimedId, fields);
      await this.handleEvent(streamName, claimedId, event);
    }
  }

  private async moveToDeadLetterQueue(
    streamName: string,
    messageId: string,
    error: Error,
  ): Promise<void> {
    const dlqKey = `dlq:${streamName}`;

    await redis.xadd(
      dlqKey,
      "*",
      "originalMessageId",
      messageId,
      "originalStream",
      streamName,
      "error",
      error.message,
      "timestamp",
      Date.now().toString(),
      "consumerGroup",
      this.config.groupName,
      "consumerName",
      this.config.consumerName,
    );

    logger.error(
      `Message ${messageId} moved to dead letter queue after ${this.config.maxRetries} retries`,
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Specialized consumers for different purposes
export class DashboardEventConsumer extends EventConsumer {
  constructor() {
    super({
      groupName: "dashboard-group",
      consumerName: `dashboard-${process.pid}`,
      streams: ["events:user:*"],
      batchSize: 50,
      blockTime: 1000,
    });
  }
}

export class AnalyticsEventConsumer extends EventConsumer {
  constructor() {
    super({
      groupName: "analytics-group",
      consumerName: `analytics-${process.pid}`,
      streams: ["events:global"],
      batchSize: 100,
      blockTime: 5000,
    });
  }
}

export class NotificationEventConsumer extends EventConsumer {
  constructor() {
    super({
      groupName: "notification-group",
      consumerName: `notification-${process.pid}`,
      streams: ["events:type:*"],
      batchSize: 20,
      blockTime: 1000,
    });
  }
}

export class LeaderboardEventConsumer extends EventConsumer {
  constructor() {
    super({
      groupName: "leaderboard-group",
      consumerName: `leaderboard-${process.pid}`,
      streams: ["events:global"],
      batchSize: 200,
      blockTime: 2000,
    });
  }
}
