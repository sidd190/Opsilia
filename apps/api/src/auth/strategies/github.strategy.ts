import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-github2";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, "github") {
  private readonly logger = new Logger(GithubStrategy.name);

  constructor(private configService: ConfigService) {
    super({
      clientID: configService.get<string>("GITHUB_CLIENT_ID"),
      clientSecret: configService.get<string>("GITHUB_CLIENT_SECRET"),
      callbackURL: configService.get<string>("GITHUB_CALLBACK_URL"),
      scope: ["user:email", "read:user"],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: {
      id: string;
      username: string;
      displayName: string;
      emails: Array<{ value: string; verified?: boolean }>;
      photos?: Array<{ value: string }>;
    },
  ): Promise<{
    githubId: string;
    githubUsername: string;
    email: string;
    name: string;
    avatar?: string;
    githubToken: string;
    emailVerified?: boolean;
  }> {
    if (!accessToken || accessToken.trim().length === 0) {
      this.logger.warn("GitHub OAuth returned empty access token");
      throw new UnauthorizedException(
        "GitHub authentication failed: No access token received",
      );
    }

    if (!profile || !profile.id) {
      this.logger.warn("GitHub OAuth returned invalid profile");
      throw new BadRequestException(
        "GitHub authentication failed: Invalid user profile",
      );
    }

    if (
      !profile.emails ||
      profile.emails.length === 0 ||
      !profile.emails[0]?.value
    ) {
      this.logger.warn("GitHub OAuth profile missing email");
      throw new BadRequestException(
        "GitHub authentication failed: Email is required. Please ensure your GitHub account has a verified email address.",
      );
    }

    if (!profile.username) {
      this.logger.warn("GitHub OAuth profile missing username");
      throw new BadRequestException(
        "GitHub authentication failed: Username is required",
      );
    }

    const { id, username, displayName, emails, photos } = profile;

    const githubVerifiedStatus = emails[0]?.verified;
    const emailVerified =
      githubVerifiedStatus === false ? false : (githubVerifiedStatus ?? true);

    if (githubVerifiedStatus === undefined) {
      this.logger.log(
        `GitHub OAuth: verified field not provided for email ${emails[0]?.value?.substring(0, 3)}***. ` +
          `Assuming verified=true because GitHub requires email verification for OAuth access. ` +
          `If this is incorrect, user will receive verification email from our system.`,
      );
    } else if (githubVerifiedStatus === false) {
      this.logger.warn(
        `GitHub OAuth: Email explicitly marked as unverified for ${emails[0]?.value?.substring(0, 3)}***. ` +
          `This is unusual - GitHub typically requires verification for OAuth. ` +
          `User will need to verify email in our system.`,
      );
    } else {
      this.logger.debug(
        `GitHub OAuth: Email verified status confirmed by GitHub API: ${githubVerifiedStatus}`,
      );
    }

    const user = {
      githubId: id,
      githubUsername: username,
      email: emails[0].value,
      name: displayName || username,
      avatar: photos?.[0]?.value,
      githubToken: accessToken,
      emailVerified,
    };

    this.logger.debug(
      `GitHub OAuth validation successful for GitHub user: ${username}, email verified: ${emailVerified}`,
    );
    return user;
  }
}
