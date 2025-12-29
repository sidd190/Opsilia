import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, IsEnum } from "class-validator";

export enum UsernameSourceDto {
  GITHUB = "github",
  CUSTOM = "custom",
}

export class SetUsernameDto {
  @ApiProperty({
    description: "Custom username (required if source is 'custom')",
    example: "Luffy03",
    required: false,
  })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({
    description: "Source of the username",
    enum: UsernameSourceDto,
    example: UsernameSourceDto.CUSTOM,
    default: UsernameSourceDto.CUSTOM,
    required: false,
  })
  @IsOptional()
  @IsEnum(UsernameSourceDto)
  source?: UsernameSourceDto;
}
