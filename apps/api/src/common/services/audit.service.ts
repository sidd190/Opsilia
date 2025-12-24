import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { MergeAction, AccountMergeAuditLog } from "@prisma/client";

/**
 * Audit data for account merge operations.
 * 
 * Privacy & Security Notes:
 * - ipAddress: PII under GDPR/CCPA. Used for security auditing, fraud detection, and attack pattern analysis.
 *   Retention: 90 days (see cleanupOldLogs). Legitimate purpose: security and fraud prevention.
 *   Consider hashing if exact IP matching is not required for fraud detection.
 * 
 * - mergeToken: Sensitive authentication token. Stored for security investigation and audit trail.
 *   Tokens are single-use, expire after 15 minutes, and are stored transiently in Redis.
 *   Only stored in audit log for security forensics. Consider storing only token prefix if full token not needed.
 */
export interface AccountMergeAuditData {
  existingAccountId: string;
  newProvider: "google" | "github";
  existingProviders: string[];
  ipAddress?: string; // PII: Stored for security auditing (90-day retention)
  userAgent?: string;
  mergeToken?: string; // SENSITIVE: Single-use auth token (stored for security forensics)
  errorMessage?: string;
  errorCode?: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Log account merge operations for security auditing
   * 
   * Privacy & Security Notes:
   * - IP addresses (PII) are stored for security auditing and fraud detection (90-day retention)
   * - Merge tokens are stored in plaintext for security forensics (tokens expire after 15 minutes)
   *   Consider storing only token prefix (first 8 chars) if full token not needed for investigation
   * 
   * @param action - The merge action (attempt, success, failed, cancelled)
   * @param data - Audit data including account IDs, providers, IP, etc.
   */
  async logAccountMerge(
    action: MergeAction,
    data: AccountMergeAuditData,
  ): Promise<void> {
    try {
      // TODO: Consider storing only token prefix (data.mergeToken?.substring(0, 8)) 
      // instead of full token if exact token verification is not needed for forensics
      await this.prisma.accountMergeAuditLog.create({
        data: {
          existingAccountId: data.existingAccountId,
          action,
          newProvider: data.newProvider,
          existingProviders: data.existingProviders,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          mergeToken: data.mergeToken,
          errorMessage: data.errorMessage,
          errorCode: data.errorCode,
          metadata: data.metadata || {},
        },
      });

      this.logger.log(
        `Account merge audit logged: ${action} for account ${data.existingAccountId}, ` +
          `provider: ${data.newProvider}, existing: [${data.existingProviders.join(", ")}]`,
      );
    } catch (error) {
      // Don't fail the main operation if audit logging fails
      // But log the error for monitoring
      this.logger.error(
        `Failed to log account merge audit: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /**
   * Get audit logs for a specific account
   * @param accountId - The account ID to get logs for
   * @param limit - Maximum number of logs to return (default: 100)
   * @returns Array of audit logs
   */
  async getAccountMergeLogs(
    accountId: string,
    limit: number = 100,
  ): Promise<AccountMergeAuditLog[]> {
    return this.prisma.accountMergeAuditLog.findMany({
      where: {
        existingAccountId: accountId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    });
  }

  /**
   * Get audit logs by action type
   * @param action - The merge action to filter by
   * @param limit - Maximum number of logs to return (default: 100)
   * @returns Array of audit logs
   */
  async getLogsByAction(
    action: MergeAction,
    limit: number = 100,
  ): Promise<AccountMergeAuditLog[]> {
    return this.prisma.accountMergeAuditLog.findMany({
      where: {
        action,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    });
  }

  /**
   * Get audit logs by IP address (for security investigation)
   * 
   * Privacy Note: IP addresses are PII under GDPR/CCPA. This method should only be used
   * for legitimate security investigations and fraud detection purposes.
   * 
   * @param ipAddress - The IP address to search for
   * @param limit - Maximum number of logs to return (default: 100)
   * @returns Array of audit logs
   */
  async getLogsByIpAddress(
    ipAddress: string,
    limit: number = 100,
  ): Promise<AccountMergeAuditLog[]> {
    return this.prisma.accountMergeAuditLog.findMany({
      where: {
        ipAddress,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    });
  }

  /**
   * Clean up old audit logs (retention policy: 90 days)
   * This should be run as a scheduled job (e.g., daily cron)
   * 
   * Privacy Compliance:
   * - Implements data retention policy for PII (IP addresses) under GDPR/CCPA
   * - Deletes logs older than 90 days to minimize data retention
   * - Legitimate purpose: Security auditing and fraud detection
   */
  async cleanupOldLogs(): Promise<number> {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const result = await this.prisma.accountMergeAuditLog.deleteMany({
      where: {
        createdAt: {
          lt: ninetyDaysAgo,
        },
      },
    });

    this.logger.log(`Cleaned up ${result.count} audit logs older than 90 days`);

    return result.count;
  }

  /**
   * Get statistics about merge operations
   * Uses database aggregation for efficient querying
   * @param days - Number of days to look back (default: 30)
   * @returns Statistics object
   */
  async getMergeStatistics(days: number = 30): Promise<{
    totalAttempts: number;
    successfulMerges: number;
    failedMerges: number;
    cancelledMerges: number;
    byProvider: Record<string, number>;
  }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get action counts using database aggregation (much faster than in-memory filtering)
    const actionCounts = await this.prisma.accountMergeAuditLog.groupBy({
      by: ["action"],
      where: {
        createdAt: {
          gte: startDate,
        },
      },
      _count: {
        action: true,
      },
    });

    // Get provider counts using database aggregation
    const providerCounts = await this.prisma.accountMergeAuditLog.groupBy({
      by: ["newProvider"],
      where: {
        createdAt: {
          gte: startDate,
        },
      },
      _count: {
        newProvider: true,
      },
    });

    // Initialize stats object
    const stats = {
      totalAttempts: 0,
      successfulMerges: 0,
      failedMerges: 0,
      cancelledMerges: 0,
      byProvider: {} as Record<string, number>,
    };

    // Transform action counts into stats
    actionCounts.forEach((item) => {
      const count = item._count.action;
      switch (item.action) {
        case "MERGE_ATTEMPT":
          stats.totalAttempts = count;
          break;
        case "MERGE_SUCCESS":
          stats.successfulMerges = count;
          break;
        case "MERGE_FAILED":
          stats.failedMerges = count;
          break;
        case "MERGE_CANCELLED":
          stats.cancelledMerges = count;
          break;
      }
    });

    // Transform provider counts into stats
    providerCounts.forEach((item) => {
      stats.byProvider[item.newProvider] = item._count.newProvider;
    });

    return stats;
  }
}
