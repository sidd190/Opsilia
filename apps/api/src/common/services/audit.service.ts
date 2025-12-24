import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { MergeAction, AccountMergeAuditLog } from "@prisma/client";

export interface AccountMergeAuditData {
  existingAccountId: string;
  newProvider: "google" | "github";
  existingProviders: string[];
  ipAddress?: string;
  userAgent?: string;
  mergeToken?: string;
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
   * @param action - The merge action (attempt, success, failed, cancelled)
   * @param data - Audit data including account IDs, providers, IP, etc.
   */
  async logAccountMerge(
    action: MergeAction,
    data: AccountMergeAuditData,
  ): Promise<void> {
    try {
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
   * This should be run as a scheduled job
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

    const logs = await this.prisma.accountMergeAuditLog.findMany({
      where: {
        createdAt: {
          gte: startDate,
        },
      },
    });

    const stats = {
      totalAttempts: logs.filter((log) => log.action === "MERGE_ATTEMPT")
        .length,
      successfulMerges: logs.filter((log) => log.action === "MERGE_SUCCESS")
        .length,
      failedMerges: logs.filter((log) => log.action === "MERGE_FAILED").length,
      cancelledMerges: logs.filter((log) => log.action === "MERGE_CANCELLED")
        .length,
      byProvider: {} as Record<string, number>,
    };

    // Count by provider
    logs.forEach((log) => {
      stats.byProvider[log.newProvider] =
        (stats.byProvider[log.newProvider] || 0) + 1;
    });

    return stats;
  }
}
