import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy, VerifyCallback } from "passport-google-oauth20";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(private configService: ConfigService) {
    super({
      clientID: configService.get<string>("GOOGLE_CLIENT_ID"),
      clientSecret: configService.get<string>("GOOGLE_CLIENT_SECRET"),
      callbackURL: configService.get<string>("GOOGLE_CALLBACK_URL"),
      scope: ["email", "profile"],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: {
      id: string;
      name: { givenName: string; familyName: string };
      emails: Array<{ value: string; verified?: boolean }>;
      photos: Array<{ value: string }>;
      _json?: {
        email_verified?: boolean;
      };
    },
    done: VerifyCallback,
  ): Promise<void> {
    const { id, name, emails, photos, _json } = profile;

    // Check email verification status from Google
    // Google provides email_verified in the _json payload
    const emailVerified = _json?.email_verified ?? emails[0]?.verified ?? true;

    const user = {
      googleId: id,
      email: emails[0].value,
      name: `${name.givenName} ${name.familyName}`,
      picture: photos[0].value,
      emailVerified,
    };
    done(null, user);
  }
}
