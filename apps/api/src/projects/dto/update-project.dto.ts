import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsArray,
  IsOptional,
  IsUrl,
  IsBoolean,
  MinLength,
  MaxLength,
} from "class-validator";

export class UpdateProjectDto {
  @ApiProperty({
    example: "My Updated Project",
    description: "Project name",
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: "Name must be at least 1 character" })
  @MaxLength(200, { message: "Name must not exceed 200 characters" })
  name?: string;

  @ApiProperty({
    example: "Updated description",
    description: "Project description",
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: "Description must not exceed 2000 characters" })
  description?: string;

  @ApiProperty({
    example: "https://myproject.com",
    description: "Live demo URL",
    required: false,
  })
  @IsOptional()
  @IsUrl({}, { message: "URL must be a valid URL" })
  url?: string;

  @ApiProperty({
    example: "https://github.com/user/repo",
    description: "GitHub repository URL",
    required: false,
  })
  @IsOptional()
  @IsUrl({}, { message: "Repository URL must be a valid URL" })
  repoUrl?: string;

  @ApiProperty({
    example: "https://demo.myproject.com",
    description: "Demo URL",
    required: false,
  })
  @IsOptional()
  @IsUrl({}, { message: "Demo URL must be a valid URL" })
  demoUrl?: string;

  @ApiProperty({
    example: ["JavaScript", "TypeScript"],
    description: "Programming languages used",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @ApiProperty({
    example: ["React", "Node.js"],
    description: "Technologies and frameworks used",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];

  @ApiProperty({
    example: ["https://example.com/image1.jpg"],
    description: "Array of image URLs",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true, message: "Each image URL must be a valid URL" })
  images?: string[];

  @ApiProperty({
    example: "https://example.com/demo-video.mp4",
    description: "Demo video URL",
    required: false,
  })
  @IsOptional()
  @IsUrl({}, { message: "Video URL must be a valid URL" })
  videoUrl?: string;

  @ApiProperty({
    example: true,
    description: "Whether project is featured",
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}
