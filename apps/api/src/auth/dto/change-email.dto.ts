import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty } from "class-validator";

export class ChangeEmailDto {
  @ApiProperty({
    description: "New email address to change to",
    example: "new-email@example.com",
  })
  @IsEmail()
  @IsNotEmpty()
  newEmail: string;
}
