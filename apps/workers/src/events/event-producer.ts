import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { DomainEvent, EventType } from "./event-types";
import { randomUUID } from "crypto";

export class EventProducer {
  private static instance: EventProducer;
  private readonly maxRetries = 3;
  private readonly retryDelay = 1000; // 1 second

  static getInstance(): EventProducer {
    if (!EventProducer.instance) {
      EventProducer.instance = new EventProducer();
    }
    return EventProducer.instance;
  }

  async publishEvent(
    event: Omit<DomainEvent, "id" | "timestamp" | "version">,
  ): Promise<void> {
    const fullEvent: DomainEvent = {
      ...event,
      id: randomUUID(),
      timestamp: new Date(),
      version: 1,
    };

    logger.debug(
      `Publishing event: ${fullEvent.type} for user ${fullEvent.userId}`,
    );

    try {
      // Multi-channel publishing for reliability and different use cases
      await Promise.all([
        this.publishToUserStream(fullEvent),
        this.publishToGlobalStream(fullEvent),
        this.publishToTypeStream(fullEvent),
        this.publishToRealTimeChannel(fullEvent),
      ]);

      logger.debug(`Event published successfully: ${fullEvent.id}`);
    } catch (error: any) {
      logger.error(`Failed to publish event ${fullEvent.id}:`, error);
      await this.handlePublishError(fullEvent, error);
    }
  }

  private async publishToUserStream(event: DomainEvent): Promise<void> {
    const streamKey = `events:user:${event.userId}`;

    await redis.xadd(
      streamKey,
      "*",
      "id",
      event.id,
      "type",
      event.type,
      "data",
      JSON.stringify(event.data),
      "metadata",
      JSON.stringify(event.metadata),
      "timestamp",
      event.timestamp.toISOString(),
      "version",
      event.version.toString(),
    );

    // Set TTL for stream cleanup (30 days)
    await redis.expire(streamKey, 86400 * 30);
  }

  private async publishToGlobalStream(event: DomainEvent): Promise<void> {
    const streamKey = "events:global";

    await redis.xadd(
      streamKey,
      "*",
      "id",
      event.id,
      "type",
      event.type,
      "userId",
      event.userId,
      "data",
      JSON.stringify(event.data),
      "metadata",
      JSON.stringify(event.metadata),
      "timestamp",
      event.timestamp.toISOString(),
    );

    // Trim stream to keep only recent events (last 100k events)
    await redis.xtrim(streamKey, "MAXLEN", "~", 100000);
  }

  private async publishToTypeStream(event: DomainEvent): Promise<void> {
    const streamKey = `events:type:${event.type}`;

    await redis.xadd(
      streamKey,
      "*",
      "id",
      event.id,
      "userId",
      event.userId,
      "data",
      JSON.stringify(event.data),
      "metadata",
      JSON.stringify(event.metadata),
      "timestamp",
      event.timestamp.toISOString(),
    );

    // Set TTL for type-specific streams (7 days)
    await redis.expire(streamKey, 86400 * 7);
  }

  private async publishToRealTimeChannel(event: DomainEvent): Promise<void> {
    // Publish to Redis pub/sub for real-time notifications
    const channel = `realtime:${event.userId}`;
    const message = {
      id: event.id,
      type: event.type,
      data: event.data,
      timestamp: event.timestamp,
    };

    await redis.publish(channel, JSON.stringify(message));

    // Also publish to global real-time channel for admin dashboards
    await redis.publish(
      "realtime:global",
      JSON.stringify({
        ...message,
        userId: event.userId,
      }),
    );
  }

  private async handlePublishError(
    event: DomainEvent,
    error: Error,
  ): Promise<void> {
    // Store failed events for retry
    const failedEventKey = `failed_events:${event.id}`;

    await redis.hset(failedEventKey, {
      event: JSON.stringify(event),
      error: error.message,
      timestamp: Date.now().toString(),
      retryCount: "0",
    });

    // Set TTL for failed events (24 hours)
    await redis.expire(failedEventKey, 86400);

    // Queue for retry
    await this.queueForRetry(event);
  }

  private async queueForRetry(event: DomainEvent): Promise<void> {
    await redis.lpush(
      "retry_events",
      JSON.stringify({
        ...event,
        retryAt: Date.now() + this.retryDelay,
      }),
    );
  }

  // Batch event publishing for high-throughput scenarios
  async publishBatch(
    events: Omit<DomainEvent, "id" | "timestamp" | "version">[],
  ): Promise<void> {
    const batchSize = 100;

    for (let i = 0; i < events.length; i += batchSize) {
      const batch = events.slice(i, i + batchSize);

      await Promise.all(batch.map((event) => this.publishEvent(event)));
    }
  }

  // Helper methods for common event types
  async publishGitHubCommitEvent(
    userId: string,
    commitData: any,
    correlationId: string,
  ): Promise<void> {
    await this.publishEvent({
      type: EventType.GITHUB_COMMIT,
      userId,
      data: commitData,
      metadata: {
        source: "github-worker",
        correlationId,
        platform: "github",
        category: "commit",
      },
    });
  }

  async publishLeetCodeSubmissionEvent(
    userId: string,
    submissionData: any,
    correlationId: string,
  ): Promise<void> {
    await this.publishEvent({
      type: EventType.LEETCODE_PROBLEM_SOLVED,
      userId,
      data: submissionData,
      metadata: {
        source: "leetcode-worker",
        correlationId,
        platform: "leetcode",
        category: "submission",
      },
    });
  }

  async publishScoreUpdateEvent(
    userId: string,
    scoreData: any,
    correlationId: string,
  ): Promise<void> {
    await this.publishEvent({
      type: EventType.SCORE_UPDATED,
      userId,
      data: scoreData,
      metadata: {
        source: "score-calculator",
        correlationId,
        category: "score",
      },
    });
  }

  async publishRankChangeEvent(
    userId: string,
    rankData: any,
    correlationId: string,
  ): Promise<void> {
    await this.publishEvent({
      type: EventType.RANK_IMPROVED,
      userId,
      data: rankData,
      metadata: {
        source: "leaderboard-updater",
        correlationId,
        category: "ranking",
      },
    });
  }

  // Event replay functionality for debugging and recovery
  async replayEvents(userId: string, fromTimestamp?: Date): Promise<void> {
    const streamKey = `events:user:${userId}`;
    const start = fromTimestamp ? `${fromTimestamp.getTime()}-0` : "-";

    const events = await redis.xrange(streamKey, start, "+");

    for (const [eventId, fields] of events) {
      const event = this.parseEventFromStream(eventId, fields);

      // Re-publish event with replay metadata
      await this.publishEvent({
        ...event,
        metadata: {
          ...event.metadata,
          source: "replay-service",
        },
      });
    }
  }

  private parseEventFromStream(eventId: string, fields: string[]): DomainEvent {
    const fieldMap = new Map<string, string>();

    for (let i = 0; i < fields.length; i += 2) {
      fieldMap.set(fields[i], fields[i + 1]);
    }

    return {
      id: fieldMap.get("id") || eventId,
      type: fieldMap.get("type") as EventType,
      userId: fieldMap.get("userId") || "",
      timestamp: new Date(fieldMap.get("timestamp") || Date.now()),
      version: parseInt(fieldMap.get("version") || "1"),
      data: JSON.parse(fieldMap.get("data") || "{}"),
      metadata: JSON.parse(fieldMap.get("metadata") || "{}"),
    };
  }

  // Cleanup old events
  async cleanupOldEvents(): Promise<void> {
    const cutoffTime = Date.now() - 86400 * 30 * 1000; // 30 days ago

    // Get all user event streams
    const userStreams = await redis.keys("events:user:*");

    for (const stream of userStreams) {
      // Remove events older than cutoff
      const oldEventIds = await this.getOldEventIds(stream, cutoffTime);
      if (oldEventIds.length > 0) {
        await redis.xdel(stream, ...oldEventIds);
      }
    }
  }

  private async getOldEventIds(
    stream: string,
    cutoffTime: number,
  ): Promise<string[]> {
    const events = await redis.xrange(stream, "-", `${cutoffTime}-0`);
    return events.map(([eventId]) => eventId);
  }
}
