import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  Matches,
  MaxLength,
  MinLength,
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from "class-validator";
import { Transform } from "class-transformer";

/**
 * DTO for project ID parameter validation
 * Project IDs are CUIDs (Collision-resistant Unique Identifiers)
 * CUIDs are typically 25 characters long and contain lowercase letters and numbers
 */
export class ProjectIdParamDto {
  @ApiProperty({
    description: "Project ID (CUID)",
    example: "clxxxxxxxxxxxxxxxxxxxxx",
    minLength: 20,
    maxLength: 30,
  })
  @IsString()
  @IsNotEmpty({ message: "Project ID is required" })
  @MinLength(20, { message: "Project ID must be at least 20 characters" })
  @MaxLength(30, { message: "Project ID must be no more than 30 characters" })
  @Matches(/^[a-z0-9]+$/, {
    message: "Project ID must contain only lowercase letters and numbers",
  })
  id: string;
}

/**
 * Custom validator for username format in projects
 * Validates: alphanumeric, hyphens, underscores only (case-insensitive)
 * Cannot start/end with hyphen/underscore
 * Cannot have consecutive special characters
 */
function IsValidProjectUsername(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: "isValidProjectUsername",
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== "string") return false;
          if (!value) return false;
          const lower = value.toLowerCase();

          // Must be letters, numbers, hyphens, underscores only (case-insensitive)
          if (!/^[a-z0-9_-]+$/i.test(value)) {
            return false;
          }

          // Cannot start or end with hyphen or underscore
          if (/^[-_]|[-_]$/.test(lower)) {
            return false;
          }

          // Cannot have consecutive special characters
          if (/[-_]{2,}/.test(lower)) {
            return false;
          }

          return true;
        },
        defaultMessage(args: ValidationArguments) {
          return "Username must be 3-20 characters, contain only letters, numbers, hyphens, and underscores, cannot start/end with special characters, and cannot have consecutive special characters";
        },
      },
    });
  };
}

/**
 * DTO for username parameter validation in projects
 * Uses comprehensive validation to prevent injection and ensure data quality
 */
export class ProjectUsernameParamDto {
  @ApiProperty({
    description: "Username to look up",
    example: "johndoe",
    minLength: 3,
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty({ message: "Username is required" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @MinLength(3, { message: "Username must be at least 3 characters" })
  @MaxLength(20, { message: "Username must be no more than 20 characters" })
  @IsValidProjectUsername()
  username: string;
}

/**
 * Combined DTO for username and project ID parameters
 */
export class UsernameAndProjectIdParamDto extends ProjectUsernameParamDto {
  @ApiProperty({
    description: "Project ID (CUID)",
    example: "clxxxxxxxxxxxxxxxxxxxxx",
    minLength: 20,
    maxLength: 30,
  })
  @IsString()
  @IsNotEmpty({ message: "Project ID is required" })
  @MinLength(20, { message: "Project ID must be at least 20 characters" })
  @MaxLength(30, { message: "Project ID must be no more than 30 characters" })
  @Matches(/^[a-z0-9]+$/, {
    message: "Project ID must contain only lowercase letters and numbers",
  })
  id: string;
}
