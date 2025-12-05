import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { LoginDto, SignupDto, AuthResponseDto } from "./dto";
import { JwtPayload } from "./strategies/jwt.strategy";
import { GoogleUser, GithubUser } from "./interfaces/oauth-user.interface";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private redisService: RedisService,
  ) {}

  async signup(signupDto: SignupDto): Promise<AuthResponseDto> {
    const { email, password, name, role } = signupDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException("User with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role,
        // Auto-create profile based on role
        ...(role === "DEVELOPER" && {
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "none",
            },
          },
        }),
        ...(role === "EMPLOYER" && {
          employerProfile: {
            create: {
              company: {
                create: {
                  name: "My Company", // Placeholder
                  slug: `company-${Date.now()}`,
                },
              },
            },
          },
        }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    this.logger.log(`User created with ${role} profile: ${user.id}`);

    const tokens = await this.generateTokens(user.id, user.email);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      this.logger.warn(`Login failed: User not found for email ${email}`);
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      this.logger.warn(`Login failed: Invalid password for user ${user.id}`);
      throw new UnauthorizedException("Invalid credentials");
    }

    const tokens = await this.generateTokens(user.id, user.email);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async refreshToken(refreshToken: string): Promise<AuthResponseDto> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>("JWT_REFRESH_SECRET"),
      });

      if (payload.type !== "refresh") {
        throw new UnauthorizedException("Invalid token type");
      }

      const storedToken = await this.redisService.get(
        `refresh_token:${payload.sub}`,
      );

      if (storedToken !== refreshToken) {
        throw new UnauthorizedException("Invalid refresh token");
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      });

      if (!user) {
        throw new UnauthorizedException("User not found");
      }

      const tokens = await this.generateTokens(user.id, user.email);
      await this.storeRefreshToken(user.id, tokens.refreshToken);

      return {
        ...tokens,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      };
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
  }

  async logout(userId: string): Promise<void> {
    await this.redisService.del(`refresh_token:${userId}`);
  }

  private async generateTokens(
    userId: string,
    email: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessPayload: JwtPayload = {
      sub: userId,
      email,
      type: "access",
    };

    const refreshPayload: JwtPayload = {
      sub: userId,
      email,
      type: "refresh",
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.get<string>("JWT_SECRET"),
        expiresIn: this.configService.get<string>("JWT_EXPIRES_IN", "15m"),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.get<string>("JWT_REFRESH_SECRET"),
        expiresIn: this.configService.get<string>(
          "JWT_REFRESH_EXPIRES_IN",
          "7d",
        ),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }

  async googleLogin(googleUser: GoogleUser): Promise<AuthResponseDto> {
    const { email, name, googleId, picture } = googleUser;

    let user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name,
          password: "",
          googleId,
          picture,
          role: "DEVELOPER",
          // Auto-create developer profile
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "none",
            },
          },
        },
      });
      this.logger.log(`Google OAuth user created with profile: ${user.id}`);
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId, picture },
      });

      // Create profile if doesn't exist
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId: user.id },
      });

      if (!profile && user.role === "DEVELOPER") {
        await this.prisma.developerProfile.create({
          data: {
            userId: user.id,
            skills: [],
            languages: [],
            targetRoles: [],
            githubDataSource: "none",
          },
        });
        this.logger.log(`Profile created for existing user: ${user.id}`);
      }
    }

    const tokens = await this.generateTokens(user.id, user.email);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async githubLogin(githubUser: GithubUser): Promise<AuthResponseDto> {
    const { email, name, githubId, githubUsername, avatar, githubToken } =
      githubUser;

    let user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name,
          password: "",
          githubId,
          githubUsername,
          githubToken,
          avatar,
          role: "DEVELOPER",
          // Auto-create developer profile with GitHub OAuth
          developerProfile: {
            create: {
              skills: [],
              languages: [],
              targetRoles: [],
              githubDataSource: "oauth", // OAuth connection
            },
          },
        },
      });
      this.logger.log(`GitHub OAuth user created with profile: ${user.id}`);
    } else if (!user.githubId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { githubId, githubUsername, githubToken, avatar },
      });

      // Create or update profile
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId: user.id },
      });

      if (!profile && user.role === "DEVELOPER") {
        await this.prisma.developerProfile.create({
          data: {
            userId: user.id,
            skills: [],
            languages: [],
            targetRoles: [],
            githubDataSource: "oauth",
          },
        });
        this.logger.log(`Profile created for existing user: ${user.id}`);
      } else if (profile) {
        // Update to OAuth if connecting GitHub
        await this.prisma.developerProfile.update({
          where: { userId: user.id },
          data: { githubDataSource: "oauth" },
        });
      }
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { githubToken },
      });
    }

    const tokens = await this.generateTokens(user.id, user.email);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  private async storeRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<void> {
    const ttl = 7 * 24 * 60 * 60;
    await this.redisService.set(`refresh_token:${userId}`, refreshToken, ttl);
  }
}
