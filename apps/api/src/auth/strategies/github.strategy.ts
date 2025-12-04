import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-github2";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, "github") {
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
      emails: Array<{ value: string }>;
      photos?: Array<{ value: string }>;
    },
  ): Promise<{
    githubId: string;
    githubUsername: string;
    email: string;
    name: string;
    avatar?: string;
    githubToken: string;
  }> {
    const { id, username, displayName, emails, photos } = profile;
    const user = {
      githubId: id,
      githubUsername: username,
      email: emails[0].value,
      name: displayName || username,
      avatar: photos?.[0]?.value,
      githubToken: accessToken,
    };
    return user;
  }
}
