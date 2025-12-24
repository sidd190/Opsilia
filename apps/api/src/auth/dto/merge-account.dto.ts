import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsBoolean, IsNotEmpty } from "class-validator";

export class MergeStatusRequestDto {
  @ApiProperty({
    description: "Merge token to check status for",
    example: "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6",
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class MergeAccountDto {
  @ApiProperty({
    description: "Merge token received from OAuth callback",
    example: "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6",
  })
  @IsString()
  @IsNotEmpty()
  mergeToken: string;

  @ApiProperty({
    description: "User confirmation to proceed with merge",
    example: true,
  })
  @IsBoolean()
  confirmed: boolean;
}

export class MergeStatusResponseDto {
  @ApiProperty({
    description: "Whether the merge token is valid",
    example: true,
  })
  valid: boolean;

  @ApiProperty({
    description: "Existing account information (if token is valid)",
    required: false,
    example: {
      email: "user@example.com",
      providers: ["email", "google"],
      createdAt: "2024-01-01T00:00:00.000Z",
    },
  })
  existingAccount?: {
    email: string;
    providers: string[];
    createdAt: Date;
  };

  @ApiProperty({
    description: "New provider being linked (if token is valid)",
    required: false,
    example: "github",
  })
  newProvider?: "google" | "github";
}
