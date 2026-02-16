import { ApiProperty } from "@nestjs/swagger";

export class GitHubRepoDto {
  @ApiProperty({ description: "GitHub repository ID" })
  id: number;

  @ApiProperty({ description: "Repository name" })
  name: string;

  @ApiProperty({ description: "Full repository name (owner/repo)" })
  fullName: string;

  @ApiProperty({ description: "Repository description", nullable: true })
  description: string | null;

  @ApiProperty({ description: "GitHub repository URL" })
  url: string;

  @ApiProperty({ description: "Project homepage URL", nullable: true })
  homepage: string | null;

  @ApiProperty({ description: "Primary programming language", nullable: true })
  language: string | null;

  @ApiProperty({
    description: "All programming languages used",
    type: [String],
  })
  languages: string[];

  @ApiProperty({ description: "Number of stars" })
  stars: number;

  @ApiProperty({ description: "Number of forks" })
  forks: number;

  @ApiProperty({ description: "Number of watchers" })
  watchers: number;

  @ApiProperty({ description: "Number of open issues" })
  openIssues: number;

  @ApiProperty({ description: "Repository creation date (ISO)" })
  createdAt: string;

  @ApiProperty({ description: "Last update date (ISO)" })
  updatedAt: string;

  @ApiProperty({ description: "Last push date (ISO)" })
  pushedAt: string;

  @ApiProperty({ description: "Default branch name" })
  defaultBranch: string;

  @ApiProperty({ description: "Whether repository has README" })
  hasReadme: boolean;

  @ApiProperty({ description: "Whether repository is private" })
  isPrivate: boolean;

  @ApiProperty({ description: "Whether repository is a fork" })
  isFork: boolean;

  @ApiProperty({ description: "Whether repository is archived" })
  isArchived: boolean;

  @ApiProperty({ description: "Whether repository is already imported" })
  isImported: boolean;
}

export class PaginationDto {
  @ApiProperty({ description: "Current page number" })
  page: number;

  @ApiProperty({ description: "Items per page" })
  per_page: number;

  @ApiProperty({ description: "Total number of items" })
  total: number;

  @ApiProperty({ description: "Total number of pages" })
  total_pages: number;
}

export class GitHubReposResponseDto {
  @ApiProperty({
    description: "List of GitHub repositories",
    type: [GitHubRepoDto],
  })
  repos: GitHubRepoDto[];

  @ApiProperty({ description: "Pagination information", type: PaginationDto })
  pagination: PaginationDto;
}
