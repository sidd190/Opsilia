import { ApiProperty } from "@nestjs/swagger";
import {
  IsNumber,
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  IsNotEmpty,
} from "class-validator";
import { Type } from "class-transformer";

export class ImportGitHubProjectDto {
  @ApiProperty({
    example: 123456789,
    description: "GitHub repository ID",
  })
  @IsNumber()
  repositoryId: number;

  @ApiProperty({
    example: "my-awesome-repo",
    description: "Repository name",
  })
  @IsNotEmpty()
  @IsString()
  repositoryName: string;

  @ApiProperty({
    example: "username",
    description: "GitHub owner username",
  })
  @IsString()
  owner: string;

  @ApiProperty({
    example: "My Custom Project Name",
    description: "Custom name to override repository name",
    required: false,
  })
  @IsOptional()
  @IsString()
  customName?: string;

  @ApiProperty({
    example: "Custom description for the project",
    description: "Custom description to override repository description",
    required: false,
  })
  @IsOptional()
  @IsString()
  customDescription?: string;

  @ApiProperty({
    example: true,
    description: "Whether to import README content",
    default: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  importReadme?: boolean = true;
}

export class BulkImportGitHubProjectsDto {
  @ApiProperty({
    description: "Array of repositories to import",
    type: [ImportGitHubProjectDto],
    minItems: 1,
  })
  @IsArray()
  @ArrayMinSize(1, { message: "At least one repository must be provided" })
  @ValidateNested({ each: true })
  @Type(() => ImportGitHubProjectDto)
  repositories: ImportGitHubProjectDto[];
}
