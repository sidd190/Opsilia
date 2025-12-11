import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../database/prisma.service";
import { EmailService } from "../../common/services/email.service";
import { RedisService } from "../../redis/redis.service";
import { REDIS_KEYS } from "../constants/auth.constants";
import { randomBytes } from "crypto";

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  private readonly TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}

  private getTokenKey(token: string): string {
    return REDIS_KEYS.emailVerification(token);
  }

  async generateVerificationToken(userId: string): Promise<string> {
    const token = randomBytes(32).toString("hex");

    await this.redisService.set(
      this.getTokenKey(token),
      userId,
      this.TOKEN_TTL_SECONDS,
    );

    this.logger.log(`Generated verification token for user: ${userId}`);
    return token;
  }

  async sendVerificationEmail(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, emailVerified: true },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.emailVerified) {
      throw new BadRequestException("Email is already verified");
    }

    const token = await this.generateVerificationToken(userId);

    try {
      await this.emailService.sendVerificationEmail(
        user.email,
        user.name,
        token,
      );
      this.logger.log(`Verification email sent to: ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send verification email: ${error}`);
      throw error;
    }
  }

  async verifyEmail(token: string): Promise<void> {
    const tokenKey = this.getTokenKey(token);
    const userId = await this.redisService.get(tokenKey);

    if (!userId) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.emailVerified) {
      await this.redisService.del(tokenKey);
      throw new BadRequestException("Email is already verified");
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });

    await this.redisService.del(tokenKey);

    this.logger.log(`Email verified for user: ${userId}`);
  }

  async resendVerificationEmail(userId: string): Promise<void> {
    await this.sendVerificationEmail(userId);
  }
}
