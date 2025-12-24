import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";

export class ChangeEmailDto {
  @ApiProperty({
    description: "New email address to change to",
    example: "new-email@example.com",
  })
  @IsEmail()
  @IsNotEmpty()
  newEmail: string;
}

export class VerifyEmailDto {
  @ApiProperty({
    description: "Email verification token from email link",
    example: "abc123def456...",
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class ConfirmEmailChangeDto {
  @ApiProperty({
    description: "Email change verification token from email link",
    example: "abc123def456...",
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}
