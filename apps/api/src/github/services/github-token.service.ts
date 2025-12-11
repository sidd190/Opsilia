import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../database/prisma.service";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "crypto";

@Injectable()
export class GitHubTokenService {
  private readonly logger = new Logger(GitHubTokenService.name);
  private readonly encryptionKey: Buffer;
  private readonly algorithm = "aes-256-gcm";
  private readonly keyLength = 32; // 256 bits
  private readonly ivLength = 16; // 128 bits
  private readonly authTagLength = 16; // 128 bits

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const encryptionKeyString = this.configService.getOrThrow<string>(
      "GITHUB_TOKEN_ENCRYPTION_KEY",
    );
    // Derive a consistent 32-byte key from the provided string using SHA-256
    // This ensures we always get a 32-byte key regardless of input length
    this.encryptionKey = createHash("sha256")
      .update(encryptionKeyString)
      .digest();
  }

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

    this.logger.error(`Failed to ${operation}`, {
      errorMessage: error instanceof Error ? error.message : "Unknown error",
      errorType: error?.constructor?.name,
    });
    throw new InternalServerErrorException(`Failed to ${operation}`);
  }

  private async encryptToken(token: string): Promise<string> {
    try {
      const iv = randomBytes(this.ivLength);
      const cipher = createCipheriv(this.algorithm, this.encryptionKey, iv);

      let encrypted = cipher.update(token, "utf8", "hex");
      encrypted += cipher.final("hex");

      const authTag = cipher.getAuthTag();

      // Format: iv:authTag:encryptedData (all hex-encoded)
      return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
    } catch (error) {
      this.logger.error("Failed to encrypt token", {
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        errorType: error?.constructor?.name,
      });
      throw new InternalServerErrorException("Failed to encrypt token");
    }
  }

  private async decryptToken(encryptedToken: string): Promise<string> {
    try {
      const parts = encryptedToken.split(":");
      if (parts.length !== 3) {
        // Legacy unencrypted token or invalid format
        return encryptedToken;
      }

      const [ivHex, authTagHex, encrypted] = parts;
      const iv = Buffer.from(ivHex, "hex");
      const authTag = Buffer.from(authTagHex, "hex");

      const decipher = createDecipheriv(this.algorithm, this.encryptionKey, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, "hex", "utf8");
      decrypted += decipher.final("utf8");

      return decrypted;
    } catch (error) {
      this.logger.error("Failed to decrypt token", {
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        errorType: error?.constructor?.name,
      });
      throw new InternalServerErrorException("Failed to decrypt token");
    }
  }

  private isEncrypted(token: string): boolean {
    // Encrypted tokens have format: iv:authTag:encryptedData
    return token.split(":").length === 3;
  }

  async storeToken(userId: string, token: string): Promise<void> {
    if (!token || token.trim().length === 0) {
      throw new BadRequestException("GitHub token cannot be empty");
    }

    this.validateUserId(userId);

    try {
      // Encrypt token before storing
      const encryptedToken = await this.encryptToken(token);

      await this.prisma.user.update({
        where: { id: userId },
        data: { githubToken: encryptedToken },
      });

      this.logger.debug("GitHub token stored successfully");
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

      if (!user?.githubToken) {
        return null;
      }

      // Decrypt token if it's encrypted, otherwise return as-is (backward compatibility)
      if (this.isEncrypted(user.githubToken)) {
        return await this.decryptToken(user.githubToken);
      }

      // Legacy unencrypted token - encrypt it on next update
      return user.githubToken;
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

      this.logger.debug("GitHub token revoked successfully");
    } catch (error) {
      this.handleDatabaseError(error, "revoke GitHub token", userId);
    }
  }

  async hasToken(userId: string): Promise<boolean> {
    const token = await this.getToken(userId);
    return token !== null;
  }
}
