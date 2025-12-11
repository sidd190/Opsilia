import { Injectable, Logger, HttpException, HttpStatus } from "@nestjs/common";
import { RedisService } from "../../redis/redis.service";
import { REDIS_KEYS } from "../constants/auth.constants";

@Injectable()
export class AccountLockoutService {
  private readonly logger = new Logger(AccountLockoutService.name);
  private readonly MAX_ATTEMPTS = 5;
  private readonly LOCKOUT_TTL_SECONDS = 15 * 60; // 15 minutes

  constructor(private readonly redisService: RedisService) {}

  private getAttemptKey(email: string): string {
    return REDIS_KEYS.loginAttempts(email);
  }

  async recordFailedAttempt(email: string): Promise<void> {
    const key = this.getAttemptKey(email);
    const attemptsStr = await this.redisService.get(key);
    const attempts = attemptsStr ? parseInt(attemptsStr, 10) : 0;
    const newAttempts = attempts + 1;

    await this.redisService.set(
      key,
      newAttempts.toString(),
      this.LOCKOUT_TTL_SECONDS,
    );

    this.logger.warn(
      `Failed login attempt ${newAttempts}/${this.MAX_ATTEMPTS} for email: ${email}`,
    );
  }

  async getFailedAttempts(email: string): Promise<number> {
    const key = this.getAttemptKey(email);
    const attempts = await this.redisService.get(key);
    return attempts ? parseInt(attempts, 10) : 0;
  }

  async isAccountLocked(email: string): Promise<boolean> {
    const attempts = await this.getFailedAttempts(email);
    return attempts >= this.MAX_ATTEMPTS;
  }

  async checkAccountLock(email: string): Promise<void> {
    if (await this.isAccountLocked(email)) {
      const remainingTime = await this.getRemainingLockoutTime(email);
      throw new HttpException(
        `Account locked due to too many failed login attempts. Please try again in ${remainingTime} minutes.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async resetFailedAttempts(email: string): Promise<void> {
    const key = this.getAttemptKey(email);
    await this.redisService.del(key);
    this.logger.log(`Reset failed attempts for email: ${email}`);
  }

  private async getRemainingLockoutTime(email: string): Promise<number> {
    const key = this.getAttemptKey(email);
    const client = this.redisService.getClient();
    const ttl = await client.ttl(key);
    return Math.ceil(ttl / 60); // Convert to minutes
  }
}
