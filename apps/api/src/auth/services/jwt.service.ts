import { Injectable, UnauthorizedException, Logger } from "@nestjs/common";
import { JwtService as NestJwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { RedisService } from "../../redis/redis.service";
import { JwtPayload } from "../strategies/jwt.strategy";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  REDIS_KEYS,
} from "../constants/auth.constants";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class JwtService {
  private readonly logger = new Logger(JwtService.name);
  private readonly accessTokenSecret: string;
  private readonly refreshTokenSecret: string;
  private readonly accessTokenExpiresIn: string;
  private readonly refreshTokenExpiresIn: string;

  constructor(
    private nestJwtService: NestJwtService,
    private configService: ConfigService,
    private redisService: RedisService,
  ) {
    this.accessTokenSecret =
      this.configService.getOrThrow<string>("JWT_SECRET");
    this.refreshTokenSecret =
      this.configService.getOrThrow<string>("JWT_REFRESH_SECRET");
    this.accessTokenExpiresIn = this.configService.get<string>(
      "JWT_EXPIRES_IN",
      "15m", // Default access token lifetime: 15 minutes
    );
    this.refreshTokenExpiresIn = this.configService.get<string>(
      "JWT_REFRESH_EXPIRES_IN",
      "7d",
    );
  }

  async generateAccessToken(
    userId: string,
    email: string,
    role: string,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: userId,
      email,
      role,
      type: "access",
    };

    return this.nestJwtService.signAsync(payload, {
      secret: this.accessTokenSecret,
      expiresIn: this.accessTokenExpiresIn,
    });
  }

  async generateRefreshToken(userId: string, email: string): Promise<string> {
    const payload: JwtPayload = {
      sub: userId,
      email,
      type: "refresh",
    };

    const refreshToken = await this.nestJwtService.signAsync(payload, {
      secret: this.refreshTokenSecret,
      expiresIn: this.refreshTokenExpiresIn,
    });

    // Store refresh token in Redis with TTL
    await this.storeRefreshToken(userId, refreshToken);

    return refreshToken;
  }

  async generateTokenPair(
    userId: string,
    email: string,
    role: string,
  ): Promise<TokenPair> {
    const [accessToken, refreshToken] = await Promise.all([
      this.generateAccessToken(userId, email, role),
      this.generateRefreshToken(userId, email),
    ]);

    return { accessToken, refreshToken };
  }

  async validateToken(
    token: string,
    type: "access" | "refresh",
  ): Promise<JwtPayload> {
    let payload: JwtPayload;
    try {
      const secret =
        type === "access" ? this.accessTokenSecret : this.refreshTokenSecret;
      payload = this.nestJwtService.verify<JwtPayload>(token, {
        secret,
      });
    } catch (error) {
      this.logger.warn(
        `Token validation failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new UnauthorizedException("Invalid or expired token");
    }

    if (payload.type !== type) {
      this.logger.warn(
        `Token type mismatch: expected ${type}, got ${payload.type}`,
      );
      throw new UnauthorizedException("Invalid token type");
    }

    return payload;
  }

  async validateRefreshToken(refreshToken: string): Promise<JwtPayload> {
    const payload = await this.validateToken(refreshToken, "refresh");

    const storedToken = await this.redisService.get(
      REDIS_KEYS.refreshToken(payload.sub),
    );

    if (storedToken !== refreshToken) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    return payload;
  }

  decodeToken(token: string): JwtPayload | null {
    try {
      return this.nestJwtService.decode<JwtPayload>(token);
    } catch {
      return null;
    }
  }

  private async storeRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<void> {
    await this.redisService.set(
      REDIS_KEYS.refreshToken(userId),
      refreshToken,
      REFRESH_TOKEN_TTL_SECONDS,
    );
  }

  async revokeRefreshToken(userId: string): Promise<void> {
    await this.redisService.del(REDIS_KEYS.refreshToken(userId));
  }

  async isRefreshTokenValid(
    userId: string,
    refreshToken: string,
  ): Promise<boolean> {
    const storedToken = await this.redisService.get(
      REDIS_KEYS.refreshToken(userId),
    );
    return storedToken === refreshToken;
  }
}
