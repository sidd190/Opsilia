import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from "class-validator";

/**
 * DTO for username availability check query parameter
 * Matches the validation rules from UsernameValidationService
 */
export class CheckUsernameDto {
  @ApiProperty({
    description: "Username to check for availability",
    example: "Luffy03",
    minLength: 3,
    maxLength: 20,
  })
  @IsString({ message: "Username must be a string" })
  @IsNotEmpty({ message: "Username is required" })
  @MinLength(3, { message: "Username must be at least 3 characters" })
  @MaxLength(20, { message: "Username must be no more than 20 characters" })
  @Matches(/^[a-zA-Z0-9_-]+$/i, {
    message:
      "Username can only contain letters, numbers, hyphens, and underscores",
  })
  username: string;
}

