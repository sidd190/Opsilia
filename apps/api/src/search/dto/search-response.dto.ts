import { ApiProperty } from "@nestjs/swagger";

export class SearchResultMetadataDto {
  @ApiProperty({ required: false })
  username?: string;

  @ApiProperty({ required: false })
  usernameHighlighted?: string;

  @ApiProperty({ required: false })
  avatar?: string;

  @ApiProperty({ required: false })
  location?: string;

  @ApiProperty({ required: false })
  hireabilityScore?: number;

  @ApiProperty({ required: false, type: [String] })
  skills?: string[];

  @ApiProperty({ required: false })
  title?: string;

  @ApiProperty({ required: false })
  name?: string;

  @ApiProperty({ required: false })
  nameHighlighted?: string;

  @ApiProperty({ required: false })
  stars?: number;

  @ApiProperty({ required: false })
  forks?: number;

  @ApiProperty({ required: false, type: [String] })
  languages?: string[];

  @ApiProperty({ required: false })
  userName?: string;

  @ApiProperty({ required: false })
  repoUrl?: string;

  @ApiProperty({ required: false })
  sourceType?: string;

  @ApiProperty({ required: false })
  hasReadme?: boolean;
}

export class SearchHighlightDto {
  @ApiProperty()
  field: string;

  @ApiProperty()
  snippet: string;

  @ApiProperty({ type: [String] })
  matched_tokens: string[];
}

export class SearchResultDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: ["profile", "project"] })
  type: "profile" | "project";

  @ApiProperty()
  title: string;

  @ApiProperty({ required: false })
  titleHighlighted?: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty({ required: false })
  descriptionHighlighted?: string;

  @ApiProperty({ required: false })
  readmeSnippet?: string;

  @ApiProperty({ required: false })
  readmeSnippetHighlighted?: string;

  @ApiProperty()
  url: string;

  @ApiProperty({ required: false, type: [SearchHighlightDto] })
  highlights?: SearchHighlightDto[];

  @ApiProperty({ type: SearchResultMetadataDto })
  metadata: SearchResultMetadataDto;
}

export class SearchResponseDto {
  @ApiProperty({ type: [SearchResultDto] })
  results: SearchResultDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  per_page: number;

  @ApiProperty()
  total_pages: number;

  @ApiProperty()
  query_time_ms: number;
}

