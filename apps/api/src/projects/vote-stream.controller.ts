import { Controller, Get, Query, Res, OnModuleDestroy } from "@nestjs/common";
import { Response } from "express";
import { Public } from "../auth/decorators/public.decorator";
import { RedisService } from "@repo/redis";
import { generateToken } from "@repo/utils";

interface VoteUpdate {
  projectId: string;
  voteCount: number;
  timestamp: number;
  userId?: string;
  action: string;
  weekYear: number;
  weekNumber: number;
}

@Controller("opsilia-project-feed/stream")
export class VoteStreamController implements OnModuleDestroy {
  private redisSubscriber: any;
  private clients: Map<string, Response> = new Map();

  constructor(private redis: RedisService) {
    this.initializeRedisSubscription();
  }

  async onModuleDestroy() {
    // Close all client connections
    this.clients.forEach((client) => {
      try {
        client.end();
      } catch (error) {
        // Ignore errors on cleanup
      }
    });
    this.clients.clear();

    // Close Redis subscriber
    if (this.redisSubscriber) {
      await this.redisSubscriber.quit();
    }
  }

  @Get("votes")
  @Public()
  async streamVotes(
    @Res() res: Response,
    @Query("projectIds") projectIds?: string | string[],
    @Query("weekYear") weekYear?: string,
    @Query("weekNumber") weekNumber?: string,
  ) {
    // Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // Disable nginx buffering

    // Generate unique client ID using CUID2 (short-lived, session-only)
    const clientId = generateToken();

    // Store client connection
    this.clients.set(clientId, res);

    // Parse filters
    const projectIdSet = projectIds
      ? new Set(Array.isArray(projectIds) ? projectIds : [projectIds])
      : null;

    const weekYearNum = weekYear ? parseInt(weekYear) : null;
    const weekNumberNum = weekNumber ? parseInt(weekNumber) : null;

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: "connected", clientId })}\n\n`);

    // Handle client disconnect
    res.on("close", () => {
      console.log(`Client ${clientId} disconnected`);
      this.clients.delete(clientId);
    });

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
      if (this.clients.has(clientId)) {
        res.write(`: heartbeat\n\n`);
      } else {
        clearInterval(heartbeat);
      }
    }, 30000); // Every 30 seconds

    // Store filter function for this client
    (res as any).filterUpdate = (update: VoteUpdate) => {
      // Filter by project IDs
      if (projectIdSet && !projectIdSet.has(update.projectId)) {
        return false;
      }

      // Filter by week
      if (weekYearNum && weekNumberNum) {
        if (
          update.weekYear !== weekYearNum ||
          update.weekNumber !== weekNumberNum
        ) {
          return false;
        }
      }

      return true;
    };

    console.log(`Client ${clientId} connected with filters:`, {
      projectIds: projectIdSet ? Array.from(projectIdSet) : "all",
      week:
        weekYearNum && weekNumberNum
          ? `${weekYearNum}-W${weekNumberNum}`
          : "all",
    });
  }

  private async initializeRedisSubscription() {
    try {
      // Create separate Redis client for pub/sub (ioredis duplicate)
      this.redisSubscriber = this.redis.getClient().duplicate();

      // Subscribe to vote updates channel
      this.redisSubscriber.subscribe("vote_updates", (err: Error | null) => {
        if (err) {
          console.error(
            "❌ SSE Vote Stream: Failed to subscribe to Redis:",
            err,
          );
        } else {
          console.log(
            "✅ SSE Vote Stream: Subscribed to Redis vote_updates channel",
          );
        }
      });

      // Handle incoming messages
      this.redisSubscriber.on("message", (channel: string, message: string) => {
        if (channel !== "vote_updates") return;

        try {
          // Skip empty or invalid messages
          if (!message || message.trim() === "") {
            return;
          }

          const update = JSON.parse(message);

          // Validate update has required fields
          if (
            !update ||
            !update.projectId ||
            typeof update.voteCount !== "number"
          ) {
            console.warn("Invalid vote update received:", message);
            return;
          }

          const voteUpdate: VoteUpdate = {
            projectId: update.projectId,
            voteCount: update.voteCount,
            timestamp: update.timestamp || Date.now(),
            userId: update.userId,
            action: update.action,
            weekYear: update.weekYear,
            weekNumber: update.weekNumber,
          };

          // Broadcast to all connected clients (with filtering)
          this.broadcastUpdate(voteUpdate);
        } catch (error) {
          console.error(
            "Error parsing vote update:",
            error,
            "Message:",
            message,
          );
        }
      });
    } catch (error) {
      console.error(
        "❌ SSE Vote Stream: Failed to initialize Redis subscription:",
        error,
      );
    }
  }

  private broadcastUpdate(update: VoteUpdate) {
    let sentCount = 0;

    this.clients.forEach((client, clientId) => {
      try {
        // Apply client-specific filter
        const filterFn = (client as any).filterUpdate;
        if (filterFn && !filterFn(update)) {
          return; // Skip this client
        }

        // Send update to client
        client.write(`data: ${JSON.stringify(update)}\n\n`);
        sentCount++;
      } catch (error) {
        console.error(`Failed to send update to client ${clientId}:`, error);
        // Remove dead client
        this.clients.delete(clientId);
      }
    });

    if (sentCount > 0) {
      console.log(
        `Broadcasted vote update to ${sentCount} clients: ${update.projectId} -> ${update.voteCount}`,
      );
    }
  }

  // Health check endpoint
  @Get("health")
  @Public()
  getHealth() {
    return {
      status: "ok",
      connectedClients: this.clients.size,
      redisConnected: this.redisSubscriber?.status === "ready",
    };
  }
}
