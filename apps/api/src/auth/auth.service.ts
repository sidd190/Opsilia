import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { LoginDto, SignupDto, AuthResponseDto } from "./dto";
import { GoogleUser, GithubUser } from "./interfaces/oauth-user.interface";
import { JwtService } from "./services/jwt.service";
import { PasswordService } from "./services/password.service";
import { AccountLockoutService } from "./services/account-lockout.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { GitHubTokenService } from "../github/services/github-token.service";
import {
  DEFAULT_USER_SELECT,
  DEFAULT_DEVELOPER_PROFILE_DATA,
} from "./constants/auth.constants";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private passwordService: PasswordService,
    private accountLockoutService: AccountLockoutService,
    private emailVerificationService: EmailVerificationService,
    private githubTokenService: GitHubTokenService,
  ) {}

  async signup(signupDto: SignupDto): Promise<AuthResponseDto> {
    const { email, password, name, role } = signupDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException("User with this email already exists");
    }

    const hashedPassword = await this.passwordService.hashPassword(password);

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
              ...DEFAULT_DEVELOPER_PROFILE_DATA,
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
      select: DEFAULT_USER_SELECT,
    });

    this.logger.log(`User created with ${role} profile: ${user.id}`);

    // Send verification email (non-blocking)
    this.emailVerificationService
      .sendVerificationEmail(user.id)
      .catch((error) => {
        this.logger.error(
          `Failed to send verification email: ${error.message}`,
        );
      });

    return this.buildAuthResponse(user);
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    // Check if account is locked
    await this.accountLockoutService.checkAccountLock(email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      this.logger.warn(`Login failed: User not found`);
      await this.accountLockoutService.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await this.passwordService.comparePassword(
      password,
      user.password || "",
    );

    if (!isPasswordValid) {
      this.logger.warn(`Login failed: Invalid password for user ${user.id}`);
      await this.accountLockoutService.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }

    // Reset failed attempts on successful login
    await this.accountLockoutService.resetFailedAttempts(email);

    return this.buildAuthResponse(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthResponseDto> {
    const payload = await this.jwtService.validateRefreshToken(refreshToken);

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: DEFAULT_USER_SELECT,
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    // Revoke old refresh token and generate new pair (token rotation)
    await this.jwtService.revokeRefreshToken(user.id);
    return this.buildAuthResponse(user);
  }

  async logout(userId: string): Promise<void> {
    await this.jwtService.revokeRefreshToken(userId);
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: DEFAULT_USER_SELECT,
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    return user;
  }

  async googleLogin(googleUser: GoogleUser): Promise<AuthResponseDto> {
    const { email, name, googleId, picture } = googleUser;

    const user = await this.findOrCreateOAuthUser(
      email,
      name,
      { googleId, picture },
      "google",
    );

    await this.ensureDeveloperProfile(user.id, user.role, "none");

    return this.buildAuthResponse(user);
  }

  async githubLogin(githubUser: GithubUser): Promise<AuthResponseDto> {
    const { email, name, githubId, githubUsername, avatar, githubToken } =
      githubUser;

    const user = await this.findOrCreateOAuthUser(
      email,
      name,
      { githubId, githubUsername, avatar },
      "github",
    );

    await this.ensureDeveloperProfile(user.id, user.role, "oauth");
    await this.githubTokenService.storeToken(user.id, githubToken);

    return this.buildAuthResponse(user);
  }

  private async findOrCreateOAuthUser(
    email: string,
    name: string,
    oauthData: Record<string, string | undefined>,
    provider: "google" | "github",
  ): Promise<{ id: string; email: string; name: string | null; role: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...DEFAULT_USER_SELECT, googleId: true, githubId: true },
    });

    if (!user) {
      const createdUser = await this.prisma.user.create({
        data: {
          email,
          name,
          password: "",
          role: "DEVELOPER",
          ...oauthData,
          developerProfile: {
            create: {
              ...DEFAULT_DEVELOPER_PROFILE_DATA,
              githubDataSource: provider === "github" ? "oauth" : "none",
            },
          },
        },
        select: DEFAULT_USER_SELECT,
      });
      this.logger.log(
        `${provider} OAuth user created with profile: ${createdUser.id}`,
      );
      return createdUser;
    }

    const needsOAuthUpdate =
      (provider === "google" && !user.googleId) ||
      (provider === "github" && !user.githubId);

    if (needsOAuthUpdate) {
      const updatedUser = await this.prisma.user.update({
        where: { id: user.id },
        data: oauthData,
        select: DEFAULT_USER_SELECT,
      });
      return updatedUser;
    }

    // Return the user with fresh data including GitHub fields
    const freshUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: DEFAULT_USER_SELECT,
    });

    return freshUser!;
  }

  private async ensureDeveloperProfile(
    userId: string,
    role: string,
    githubDataSource: "oauth" | "none",
  ): Promise<void> {
    if (role !== "DEVELOPER") {
      return;
    }

    await this.prisma.developerProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...DEFAULT_DEVELOPER_PROFILE_DATA,
        githubDataSource,
      },
      update: githubDataSource === "oauth" ? { githubDataSource: "oauth" } : {},
    });
  }

  private async buildAuthResponse(user: any): Promise<AuthResponseDto> {
    const tokens = await this.jwtService.generateTokenPair(
      user.id,
      user.email,
      user.role,
    );

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        location: user.location,
        website: user.website,
        githubId: user.githubId,
        githubUsername: user.githubUsername,
        emailVerified: user.emailVerified,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }
}
