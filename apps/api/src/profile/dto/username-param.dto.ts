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

/**
 * Custom validator for username format
 * Validates: alphanumeric, hyphens, underscores only (case-insensitive, converted to lowercase)
 * Cannot start/end with hyphen/underscore
 * Cannot have consecutive special characters
 */
function IsValidUsername(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: "isValidUsername",
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== "string") return false;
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
 * DTO for username parameter validation
 * Matches the validation rules from UsernameValidationService
 */
export class UsernameParamDto {
  @ApiProperty({
    description: "Username to look up",
    example: "johndoe",
    minLength: 3,
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3, { message: "Username must be at least 3 characters" })
  @MaxLength(20, { message: "Username must be no more than 20 characters" })
  @IsValidUsername()
  username: string;
}

