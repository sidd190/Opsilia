import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtService } from "./services/jwt.service";
import { PasswordService } from "./services/password.service";
import { AccountLockoutService } from "./services/account-lockout.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { GoogleStrategy } from "./strategies/google.strategy";
import { GithubStrategy } from "./strategies/github.strategy";
import { RolesGuard } from "./guards/roles.guard";
import { PrismaModule } from "../database/prisma.module";
import { RedisModule } from "../redis/redis.module";
import { GitHubModule } from "../github/github.module";
import { SyncModule } from "../sync/sync.module";
import { EmailService } from "../common/services/email.service";
import { AuditService } from "../common/services/audit.service";
import { MergeRateLimitGuard } from "./guards/merge-rate-limit.guard";
import { EmailVerificationRateLimitGuard } from "./guards/email-verification-rate-limit.guard";
import { EmailVerificationCheckService } from "./services/email-verification-check.service";
import { MergeTokenService } from "./services/merge-token.service";
import { AccountMergeService } from "./services/account-merge.service";

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: configService.get<string>("JWT_EXPIRES_IN", "15m"),
        },
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    RedisModule,
    GitHubModule,
    SyncModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtService,
    PasswordService,
    AccountLockoutService,
    EmailVerificationService,
    EmailService,
    AuditService,
    MergeRateLimitGuard,
    EmailVerificationRateLimitGuard,
    EmailVerificationCheckService,
    MergeTokenService,
    AccountMergeService,
    JwtStrategy,
    GoogleStrategy,
    GithubStrategy,
    RolesGuard,
  ],
  exports: [
    AuthService,
    JwtService,
    PasswordService,
    AccountLockoutService,
    EmailVerificationService,
    MergeTokenService,
    AccountMergeService,
    RolesGuard,
  ],
})
export class AuthModule {}
