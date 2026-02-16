import { z } from "zod";

// Auth Validators
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  role: z.enum(["DEVELOPER", "EMPLOYER"]),
});

// User Validators
export const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  bio: z.string().max(500).optional(),
  location: z.string().max(100).optional(),
  website: z.string().url().optional(),
  avatar: z.string().url().optional(),
});

export const updateDeveloperProfileSchema = z.object({
  title: z.string().max(100).optional(),
  experience: z.number().int().min(0).max(50).optional(),
  skills: z.array(z.string()).max(50).optional(),
  languages: z.array(z.string()).max(20).optional(),
  availability: z
    .enum(["full-time", "part-time", "contract", "freelance"])
    .optional(),
  expectedSalary: z.number().int().min(0).optional(),
  portfolioUrl: z.string().url().optional(),
});

// Company Validators
export const createCompanySchema = z.object({
  name: z.string().min(2, "Company name must be at least 2 characters"),
  description: z.string().max(1000).optional(),
  website: z.string().url().optional(),
  location: z.string().max(100).optional(),
  size: z
    .enum(["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"])
    .optional(),
  industry: z.string().max(100).optional(),
});

export const updateCompanySchema = createCompanySchema.partial();

// Job Validators
export const createJobSchema = z.object({
  title: z.string().min(5, "Job title must be at least 5 characters"),
  description: z.string().min(50, "Description must be at least 50 characters"),
  requirements: z.string().optional(),
  location: z.string().max(100).optional(),
  remote: z.boolean().default(false),
  type: z.enum(["full-time", "part-time", "contract", "internship"]).optional(),
  experience: z.enum(["entry", "junior", "mid", "senior", "lead"]).optional(),
  salaryMin: z.number().int().min(0).optional(),
  salaryMax: z.number().int().min(0).optional(),
  currency: z.string().length(3).default("USD"),
  skills: z.array(z.string()).min(1, "At least one skill is required").max(20),
});

export const updateJobSchema = createJobSchema.partial();

export const jobStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"]),
});

// Project Validators
export const createProjectSchema = z.object({
  name: z.string().min(2, "Project name must be at least 2 characters"),
  description: z.string().max(500).optional(),
  readme: z.string().optional(),
  url: z.string().url().optional(),
  repoUrl: z.string().url().optional(),
  demoUrl: z.string().url().optional(),
  languages: z.array(z.string()).max(10).optional(),
  technologies: z.array(z.string()).max(20).optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

// Application Validators
export const createApplicationSchema = z.object({
  jobId: z.string().uuid("Job ID must be a valid UUID"),
  coverLetter: z.string().max(2000).optional(),
  resume: z.string().url().optional(),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "REVIEWED",
    "SHORTLISTED",
    "REJECTED",
    "ACCEPTED",
  ]),
});

// Search Validators
export const searchSchema = z.object({
  query: z.string().optional(),
  skills: z.array(z.string()).optional(),
  location: z.string().optional(),
  remote: z.boolean().optional(),
  salaryMin: z.number().int().min(0).optional(),
  salaryMax: z.number().int().min(0).optional(),
  experience: z.string().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

// Export types
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateDeveloperProfileInput = z.infer<
  typeof updateDeveloperProfileSchema
>;
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
