import {
  IsOptional,
  IsString,
  IsBoolean,
  Length,
  Matches,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";

export class ConnectPlatformsDto {
  @ApiProperty({
    description: "GitHub username to connect",
    example: "sidd190",
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(1, 39) // GitHub username max length
  @Matches(/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, {
    message: "Invalid GitHub username format",
  })
  @Transform(({ value }) => value?.trim().toLowerCase())
  githubUsername?: string;

  @ApiProperty({
    description: "LeetCode username to connect",
    example: "474FgcO4AF",
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(1, 50) // LeetCode username reasonable max length
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: "Invalid LeetCode username format",
  })
  @Transform(({ value }) => value?.trim())
  leetcodeUsername?: string;

  @ApiProperty({
    description: "Whether to trigger immediate sync after connecting",
    example: true,
    required: false,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  triggerSync?: boolean = true;
}

export class GetRecommendationsDto {
  @ApiProperty({
    description: "User ID to get recommendations for",
    example: "user-123",
  })
  @IsString()
  userId: string;
}

export class OnboardingStatusDto {
  @ApiProperty({ description: "Current onboarding step" })
  step: "registration" | "platforms" | "sync" | "complete";

  @ApiProperty({ description: "Onboarding progress percentage (0-100)" })
  progress: number;

  @ApiProperty({ description: "Platforms connected" })
  connectedPlatforms: {
    github: boolean;
    leetcode: boolean;
  };

  @ApiProperty({ description: "Sync status for connected platforms" })
  syncStatus: {
    github?: {
      synced: boolean;
      score: number;
      lastSynced?: Date;
    };
    leetcode?: {
      synced: boolean;
      score: number;
      lastSynced?: Date;
    };
  };

  @ApiProperty({ description: "Recommendations for improving profile" })
  recommendations: Array<{
    type: "connect-github" | "connect-leetcode" | "sync-data";
    title: string;
    description: string;
    estimatedGain: number;
    priority: "high" | "medium" | "low";
  }>;
}
