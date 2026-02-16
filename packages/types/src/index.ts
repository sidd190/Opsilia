// User Types
export type UserRole = "DEVELOPER" | "EMPLOYER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name?: string;
  avatar?: string;
  bio?: string;
  location?: string;
  website?: string;
  githubId?: string;
  githubUsername?: string;
  googleId?: string;
  hasPassword?: boolean;
  leetcodeUsername?: string;
  pronouns?: string;
  twitter?: string;
  linkedin?: string;
  username?: string;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  // Relations
  developerProfile?: DeveloperProfile;
  employerProfile?: EmployerProfile;
}

export interface DeveloperProfile {
  id: string;
  userId: string;
  title?: string;
  experience?: number;
  skills: string[];
  availability?: string;
  expectedSalary?: number;
  resume?: string;
  portfolioUrl?: string;
  // Scores
  combinedScore?: number;
  githubScore?: number;
  leetcodeScore?: number;
  hireabilityScore?: number;
  // Ranks (pre-calculated by worker)
  leaderboardRank?: number;
  githubRank?: number;
  leetcodeRank?: number;
  // Percentiles (pre-calculated by worker)
  leaderboardPercentile?: number;
  githubPercentile?: number;
  leetcodePercentile?: number;
  // GitHub contributions (for heatmap)
  githubContributions?: any;
}

export interface EmployerProfile {
  id: string;
  userId: string;
  companyId: string;
  position?: string;
}

// Company Types
export interface Company {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  website?: string;
  location?: string;
  size?: string;
  industry?: string;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Job Types
export type JobStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";

export interface Job {
  id: string;
  companyId: string;
  title: string;
  description: string;
  requirements?: string;
  location?: string;
  remote: boolean;
  type?: string;
  experience?: string;
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  skills: string[];
  status: JobStatus;
  views: number;
  publishedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Application Types
export type ApplicationStatus =
  | "PENDING"
  | "REVIEWED"
  | "SHORTLISTED"
  | "REJECTED"
  | "ACCEPTED";

export interface Application {
  id: string;
  jobId: string;
  userId: string;
  coverLetter?: string;
  resume?: string;
  status: ApplicationStatus;
  appliedAt: Date;
  reviewedAt?: Date;
  updatedAt: Date;
}

// Project Types
export type ProjectStatus = "ACTIVE" | "COMPLETED" | "ARCHIVED";

export interface Project {
  id: string;
  userId: string;
  name: string;
  description?: string;
  readme?: string;
  url?: string;
  repoUrl?: string;
  demoUrl?: string;
  videoUrl?: string;
  languages: string[];
  technologies: string[];
  images?: string[];
  githubId?: string;
  stars: number;
  forks: number;
  status: ProjectStatus;
  featured: boolean;
  sourceType?: "github" | "manual";
  lastCommit?: string;
  user?: {
    name?: string;
    email: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

// Auth Types
export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Search Types
export interface SearchFilters {
  query?: string;
  skills?: string[];
  location?: string;
  remote?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  experience?: string;
  page?: number;
  pageSize?: number;
}
