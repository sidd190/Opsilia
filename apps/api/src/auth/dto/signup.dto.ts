import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, MinLength, Matches, IsEnum } from "class-validator";

export class SignupDto {
  @ApiProperty({
    example: "user@example.com",
    description: "User email address",
  })
  @IsEmail({}, { message: "Invalid email address" })
  email: string;

  @ApiProperty({
    example: "SecurePass123!",
    description:
      "User password (min 8 chars, must include uppercase, lowercase, number, and special char)",
    minLength: 8,
  })
  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters" })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      "Password must contain uppercase, lowercase, number, and special character",
  })
  password: string;

  @ApiProperty({
    example: "John Doe",
    description: "User full name",
  })
  @IsString()
  @MinLength(2, { message: "Name must be at least 2 characters" })
  name: string;

  @ApiProperty({
    example: "DEVELOPER",
    description: "User role",
    enum: ["DEVELOPER", "EMPLOYER"],
  })
  @IsEnum(["DEVELOPER", "EMPLOYER"], {
    message: "Role must be either DEVELOPER or EMPLOYER",
  })
  role: "DEVELOPER" | "EMPLOYER";
}
