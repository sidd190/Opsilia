import { ApiProperty } from "@nestjs/swagger";

export class AuthResponseDto {
  @ApiProperty({
    description: "JWT access token",
    example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  })
  accessToken: string;

  @ApiProperty({
    description: "JWT refresh token",
    example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  })
  refreshToken: string;

  @ApiProperty({
    description: "User information",
    example: {
      id: "123",
      email: "user@example.com",
      name: "John Doe",
      role: "DEVELOPER",
      githubUsername: "johndoe",
    },
  })
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    avatar?: string;
    bio?: string;
    location?: string;
    website?: string;
    githubId?: string;
    githubUsername?: string;
    googleId?: string;
    hasPassword?: boolean;
    emailVerified?: boolean;
    isActive?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  };
}
