import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsNumber,
  IsArray,
  IsOptional,
  Min,
  IsObject,
  ValidateNested,
  IsEnum,
} from "class-validator";
import { Type } from "class-transformer";
import { JobSeekingStatus } from "@repo/database";

export class CreateProfileDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  experience?: number;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  availability?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  expectedSalary?: number;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetRoles?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  portfolioUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  githubUsername?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  leetcodeUsername?: string;

  // User profile fields
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  twitter?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  linkedin?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  social3?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  social4?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  pronouns?: string;

  // Developer profile fields
  @ApiProperty({
    required: false,
    enum: JobSeekingStatus,
    description: "Job seeking status",
  })
  @IsOptional()
  @IsEnum(JobSeekingStatus)
  jobSeekingStatus?: JobSeekingStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  resumeUrl?: string;
}
