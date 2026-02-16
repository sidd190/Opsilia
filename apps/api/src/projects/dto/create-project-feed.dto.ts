import {
  IsString,
  IsOptional,
  IsArray,
  MaxLength,
  ArrayMaxSize,
  ArrayMinSize,
  IsUrl,
  IsNotEmpty,
  Allow,
} from "class-validator";
import { Transform } from "class-transformer";

export class CreateProjectFeedDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(45, { message: "Project name must be 45 characters or less" })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(60, { message: "Tagline must be 60 characters or less" })
  tagline?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000, { message: "Description must be 5000 characters or less" })
  description: string;

  @Transform(({ value }) => {
    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return Array.isArray(value) ? value : [];
  })
  @IsArray()
  @ArrayMinSize(1, { message: "Select at least 1 category" })
  @ArrayMaxSize(3, { message: "Select up to 3 categories" })
  @IsString({ each: true })
  categories: string[];

  @Transform(({ value }) => {
    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return Array.isArray(value) ? value : [];
  })
  @IsArray()
  @ArrayMinSize(1, { message: "Select at least 1 technology" })
  @ArrayMaxSize(10, { message: "Select up to 10 technologies" })
  @IsString({ each: true })
  techStack: string[];

  @IsOptional()
  @IsUrl({}, { message: "Website URL must be a valid URL" })
  websiteUrl?: string;

  @IsOptional()
  @IsUrl({}, { message: "GitHub URL must be a valid URL" })
  githubUrl?: string;

  // Files are handled separately by @UploadedFiles() decorator
  // But we need to allow these fields in the body for multipart/form-data
  @Allow()
  @IsOptional()
  logo?: any;

  @Allow()
  @IsOptional()
  screenshots?: any;
}
