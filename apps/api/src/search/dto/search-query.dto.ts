import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  MinLength,
  MaxLength,
} from "class-validator";
import { Type } from "class-transformer";

export class SearchQueryDto {
  @ApiProperty({
    description: "Search query",
    example: "vikram",
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty({ message: "Search query is required" })
  @MinLength(1, { message: "Search query must be at least 1 character" })
  @MaxLength(200, {
    message: "Search query must be no more than 200 characters",
  })
  q: string;

  @ApiProperty({
    description: "Filter by result type",
    enum: ["profiles", "projects"],
    required: false,
    example: "profiles",
  })
  @IsOptional()
  @IsEnum(["profiles", "projects"], {
    message: "Type must be either 'profiles' or 'projects'",
  })
  type?: "profiles" | "projects";

  @ApiProperty({
    description:
      "Page number (maximum: 20, pages 11-20 use approximate ordering)",
    required: false,
    minimum: 1,
    maximum: 20,
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "Page must be an integer" })
  @Min(1, { message: "Page must be at least 1" })
  @Max(20, { message: "Page must be no more than 20" })
  page?: number = 1;

  @ApiProperty({
    description: "Results per page",
    required: false,
    minimum: 1,
    maximum: 100,
    default: 20,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "Per page must be an integer" })
  @Min(1, { message: "Per page must be at least 1" })
  @Max(100, { message: "Per page must be no more than 100" })
  per_page?: number = 20;
}
