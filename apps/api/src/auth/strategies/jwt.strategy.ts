import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../database/prisma.service";
import { USER_SELECT_MINIMAL } from "../constants/auth.constants";

export interface JwtPayload {
  sub: string;
  email: string;
  role?: string;
  type: "access" | "refresh";
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>("JWT_SECRET"),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.type !== "access") {
      throw new UnauthorizedException("Invalid token type");
    }

    // Use minimal select for JWT validation - we only need basic user info
    // developerProfile is not needed for authentication
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: USER_SELECT_MINIMAL,
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    return user;
  }
}
