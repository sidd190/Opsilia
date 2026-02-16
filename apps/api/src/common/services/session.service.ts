import { Injectable, Logger } from "@nestjs/common";
import { RedisService } from "../../redis/redis.service";
import { generateToken } from "@repo/utils";
import {
  SESSION_TTL_SECONDS,
  REDIS_KEYS,
} from "../../auth/constants/auth.constants";

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  lastAccessedAt: string;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(private redisService: RedisService) {}

  async storeSession(
    userId: string,
    tokenId: string,
    metadata?: Partial<SessionMetadata>,
  ): Promise<void> {
    const sessionKey = this.getSessionKey(userId, tokenId);
    const sessionData: SessionMetadata = {
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
      createdAt: metadata?.createdAt || new Date().toISOString(),
      lastAccessedAt: new Date().toISOString(),
    };

    await this.redisService.set(
      sessionKey,
      JSON.stringify(sessionData),
      SESSION_TTL_SECONDS,
    );

    this.logger.debug(`Session stored: ${sessionKey}`);
  }

  async getSession(
    userId: string,
    tokenId: string,
  ): Promise<SessionMetadata | null> {
    const sessionKey = this.getSessionKey(userId, tokenId);
    const sessionData = await this.redisService.get(sessionKey);

    if (!sessionData) {
      return null;
    }

    try {
      const metadata = JSON.parse(sessionData) as SessionMetadata;
      // Update last accessed time
      metadata.lastAccessedAt = new Date().toISOString();
      await this.redisService.set(
        sessionKey,
        JSON.stringify(metadata),
        SESSION_TTL_SECONDS,
      );
      return metadata;
    } catch (error) {
      this.logger.error(`Failed to parse session data: ${error}`);
      return null;
    }
  }

  async revokeSession(userId: string, tokenId: string): Promise<void> {
    const sessionKey = this.getSessionKey(userId, tokenId);
    await this.redisService.del(sessionKey);
    this.logger.debug(`Session revoked: ${sessionKey}`);
  }

  async revokeAllSessions(userId: string): Promise<number> {
    const deleted = await this.redisService.deleteByPattern(
      REDIS_KEYS.sessionPattern(userId),
    );
    this.logger.debug(`Revoked ${deleted} sessions for user: ${userId}`);
    return deleted;
  }

  generateTokenId(): string {
    return generateToken();
  }

  private getSessionKey(userId: string, tokenId: string): string {
    return REDIS_KEYS.session(userId, tokenId);
  }
}
