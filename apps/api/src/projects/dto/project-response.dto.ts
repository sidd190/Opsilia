import { ApiProperty } from "@nestjs/swagger";

export class ProjectResponseDto {
  @ApiProperty({ description: "Project ID" })
  id: string;

  @ApiProperty({ description: "User ID who owns the project" })
  userId: string;

  @ApiProperty({ description: "Project name" })
  name: string;

  @ApiProperty({ description: "Project description", nullable: true })
  description: string | null;

  @ApiProperty({ description: "README content (markdown)", nullable: true })
  readme: string | null;

  @ApiProperty({
    description: "Source type: 'manual' or 'github'",
    example: "manual",
  })
  sourceType: string;

  @ApiProperty({ description: "Live demo URL", nullable: true })
  url: string | null;

  @ApiProperty({ description: "GitHub repository URL", nullable: true })
  repoUrl: string | null;

  @ApiProperty({ description: "Demo URL", nullable: true })
  demoUrl: string | null;

  @ApiProperty({
    description: "Array of image URLs",
    type: [String],
  })
  images: string[];

  @ApiProperty({ description: "Demo video URL", nullable: true })
  videoUrl: string | null;

  @ApiProperty({
    description: "Programming languages used",
    type: [String],
  })
  languages: string[];

  @ApiProperty({
    description: "Technologies and frameworks used",
    type: [String],
  })
  technologies: string[];

  @ApiProperty({ description: "GitHub repository ID", nullable: true })
  githubId: string | null;

  @ApiProperty({ description: "Number of stars", default: 0 })
  stars: number;

  @ApiProperty({ description: "Number of forks", default: 0 })
  forks: number;

  @ApiProperty({ description: "Last commit date", nullable: true })
  lastCommit: Date | null;

  @ApiProperty({ description: "Complexity score (0-100)", nullable: true })
  complexityScore: number | null;

  @ApiProperty({ description: "Quality score (0-100)", nullable: true })
  qualityScore: number | null;

  @ApiProperty({ description: "Analysis report (JSON)", nullable: true })
  analysisReport: unknown | null;

  @ApiProperty({
    description: "Project status",
    enum: ["ACTIVE", "COMPLETED", "ARCHIVED"],
  })
  status: string;

  @ApiProperty({ description: "Whether project is featured" })
  featured: boolean;

  @ApiProperty({ description: "Creation date" })
  createdAt: Date;

  @ApiProperty({ description: "Last update date" })
  updatedAt: Date;
}
