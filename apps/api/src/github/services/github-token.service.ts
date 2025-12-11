import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

@Injectable()
export class GitHubTokenService {
  private readonly logger = new Logger(GitHubTokenService.name);

  constructor(private prisma: PrismaService) {}

  private validateUserId(userId: string): void {
    if (!userId || userId.trim().length === 0) {
      throw new BadRequestException("User ID cannot be empty");
    }
  }

  private handleDatabaseError(
    error: unknown,
    operation: string,
    userId: string,
  ): never {
    if (error instanceof BadRequestException) {
      throw error;
    }

    this.logger.error(`Failed to ${operation} for user: ${userId}`, error);
    throw new InternalServerErrorException(`Failed to ${operation}`);
  }

  async storeToken(userId: string, token: string): Promise<void> {
    if (!token || token.trim().length === 0) {
      throw new BadRequestException("GitHub token cannot be empty");
    }

    this.validateUserId(userId);

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { githubToken: token },
      });

      this.logger.debug(`GitHub token stored for user: ${userId}`);
    } catch (error) {
      this.handleDatabaseError(error, "store GitHub token", userId);
    }
  }

  async getToken(userId: string): Promise<string | null> {
    this.validateUserId(userId);

    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { githubToken: true },
      });

      return user?.githubToken || null;
    } catch (error) {
      this.handleDatabaseError(error, "retrieve GitHub token", userId);
    }
  }

  async revokeToken(userId: string): Promise<void> {
    this.validateUserId(userId);

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { githubToken: null },
      });

      this.logger.debug(`GitHub token revoked for user: ${userId}`);
    } catch (error) {
      this.handleDatabaseError(error, "revoke GitHub token", userId);
    }
  }

  async hasToken(userId: string): Promise<boolean> {
    const token = await this.getToken(userId);
    return token !== null;
  }
}
