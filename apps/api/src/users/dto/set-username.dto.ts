import { ApiProperty } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  IsEnum,
  ValidateIf,
  IsNotEmpty,
} from "class-validator";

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
  @ValidateIf((o) => o.source === UsernameSourceDto.CUSTOM || !o.source)
  @IsNotEmpty({
    message: "Username is required when source is 'custom'",
  })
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
