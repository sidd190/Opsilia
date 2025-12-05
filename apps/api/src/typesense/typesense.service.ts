import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Typesense from "typesense";

@Injectable()
export class TypesenseService implements OnModuleInit {
  private readonly logger = new Logger(TypesenseService.name);
  private client: Typesense.Client;

  constructor(private configService: ConfigService) {
    this.client = new Typesense.Client({
      nodes: [
        {
          host: this.configService.get<string>("TYPESENSE_HOST") || "localhost",
          port: parseInt(
            this.configService.get<string>("TYPESENSE_PORT") || "8108",
            10,
          ),
          protocol:
            this.configService.get<string>("TYPESENSE_PROTOCOL") || "http",
        },
      ],
      apiKey:
        this.configService.get<string>("TYPESENSE_API_KEY") ||
        "opsilia_typesense_dev_key",
      connectionTimeoutSeconds: 2,
    });
  }

  async onModuleInit() {
    try {
      await this.initializeCollections();
      this.logger.log("Typesense collections initialized successfully");
    } catch (error) {
      this.logger.error("Failed to initialize Typesense collections", error);
    }
  }

  getClient(): Typesense.Client {
    return this.client;
  }

  private async initializeCollections() {
    await this.createUsersCollection();
    await this.createJobsCollection();
    await this.createProjectsCollection();
  }

  private async createUsersCollection() {
    const collectionName = "users";

    try {
      await this.client.collections(collectionName).retrieve();
      this.logger.log(`Collection '${collectionName}' already exists`);
    } catch {
      this.logger.log(`Creating collection '${collectionName}'`);
      await this.client.collections().create({
        name: collectionName,
        fields: [
          { name: "id", type: "string" },
          { name: "name", type: "string", optional: true },
          { name: "email", type: "string" },
          { name: "role", type: "string", facet: true },
          { name: "bio", type: "string", optional: true },
          { name: "location", type: "string", optional: true, facet: true },

          // Profile fields
          { name: "title", type: "string", optional: true },
          { name: "experience", type: "int32", optional: true, facet: true },
          { name: "availability", type: "string", optional: true, facet: true },

          // Skills & Languages
          { name: "skills", type: "string[]", optional: true, facet: true },
          { name: "languages", type: "string[]", optional: true, facet: true },
          {
            name: "targetRoles",
            type: "string[]",
            optional: true,
            facet: true,
          },

          // GitHub Integration
          { name: "githubUsername", type: "string", optional: true },
          { name: "githubScore", type: "int32", optional: true },

          // LeetCode Integration
          { name: "leetcodeUsername", type: "string", optional: true },
          { name: "leetcodeScore", type: "int32", optional: true },

          // Scoring & Leaderboard
          { name: "hireabilityScore", type: "int32", optional: true },
          { name: "combinedScore", type: "int32", optional: true },

          // Premium
          { name: "isPremium", type: "bool", optional: true, facet: true },

          // Timestamps
          { name: "createdAt", type: "int64" },
        ],
        // @ts-expect-error - Typesense types may not include this field
        default_sorting_field: "combinedScore",
      });
      this.logger.log(`Collection '${collectionName}' created successfully`);
    }
  }

  private async createJobsCollection() {
    const collectionName = "jobs";

    try {
      await this.client.collections(collectionName).retrieve();
      this.logger.log(`Collection '${collectionName}' already exists`);
    } catch {
      this.logger.log(`Creating collection '${collectionName}'`);
      await this.client.collections().create({
        name: collectionName,
        fields: [
          { name: "id", type: "string" },
          { name: "title", type: "string" },
          { name: "description", type: "string" },

          // Company
          { name: "companyName", type: "string", facet: true },
          { name: "companyId", type: "string" },

          // Location & Type
          { name: "location", type: "string", optional: true, facet: true },
          { name: "remote", type: "bool", facet: true },
          { name: "type", type: "string", optional: true, facet: true },
          { name: "experience", type: "string", optional: true, facet: true },

          // Compensation
          { name: "salaryMin", type: "int32", optional: true },
          { name: "salaryMax", type: "int32", optional: true },
          { name: "currency", type: "string", facet: true },

          // Requirements
          { name: "skills", type: "string[]", facet: true },
          { name: "minHireabilityScore", type: "int32", optional: true },

          // Status
          { name: "status", type: "string", facet: true },

          // Timestamps
          { name: "publishedAt", type: "int64", optional: true },
          { name: "createdAt", type: "int64" },
        ],
        // @ts-expect-error - Typesense types may not include this field
        default_sorting_field: "publishedAt",
      });
      this.logger.log(`Collection '${collectionName}' created successfully`);
    }
  }

  private async createProjectsCollection() {
    const collectionName = "projects";

    try {
      await this.client.collections(collectionName).retrieve();
      this.logger.log(`Collection '${collectionName}' already exists`);
    } catch {
      this.logger.log(`Creating collection '${collectionName}'`);
      await this.client.collections().create({
        name: collectionName,
        fields: [
          { name: "id", type: "string" },
          { name: "name", type: "string" },
          { name: "description", type: "string", optional: true },

          // Owner
          { name: "userId", type: "string" },
          { name: "userName", type: "string", optional: true },

          // Links
          { name: "url", type: "string", optional: true },
          { name: "repoUrl", type: "string", optional: true },

          // Tech Stack
          { name: "languages", type: "string[]", facet: true },
          { name: "technologies", type: "string[]", facet: true },

          // GitHub Stats
          { name: "stars", type: "int32", optional: true },
          { name: "forks", type: "int32", optional: true },

          // Source & Analysis
          { name: "sourceType", type: "string", facet: true },
          { name: "complexityScore", type: "int32", optional: true },
          { name: "qualityScore", type: "int32", optional: true },

          // Status
          { name: "status", type: "string", facet: true },
          { name: "featured", type: "bool", facet: true },

          // Timestamps
          { name: "createdAt", type: "int64" },
        ],
        // @ts-expect-error - Typesense types may not include this field
        default_sorting_field: "stars",
      });
      this.logger.log(`Collection '${collectionName}' created successfully`);
    }
  }

  async indexUser(user: {
    id: string;
    name?: string;
    email: string;
    role: string;
    bio?: string;
    location?: string;
    skills?: string[];
    languages?: string[];
    title?: string;
    experience?: number;
    availability?: string;
    githubUsername?: string;
    targetRoles?: string[];
    githubScore?: number;
    leetcodeUsername?: string;
    leetcodeScore?: number;
    hireabilityScore?: number;
    combinedScore?: number;
    isPremium?: boolean;
    createdAt: Date;
  }) {
    try {
      await this.client
        .collections("users")
        .documents()
        .upsert({
          id: user.id,
          name: user.name || "",
          email: user.email,
          role: user.role,
          bio: user.bio || "",
          location: user.location || "",
          skills: user.skills || [],
          languages: user.languages || [],
          title: user.title || "",
          experience: user.experience || 0,
          availability: user.availability || "",
          githubUsername: user.githubUsername || "",
          targetRoles: user.targetRoles || [],
          githubScore: user.githubScore || 0,
          leetcodeUsername: user.leetcodeUsername || "",
          leetcodeScore: user.leetcodeScore || 0,
          hireabilityScore: user.hireabilityScore || 0,
          combinedScore: user.combinedScore || 0,
          isPremium: user.isPremium || false,
          createdAt: Math.floor(user.createdAt.getTime() / 1000),
        });
      this.logger.debug(`Indexed user: ${user.id}`);
    } catch (error) {
      this.logger.error(`Failed to index user ${user.id}`, error);
      throw error;
    }
  }

  async indexJob(job: {
    id: string;
    title: string;
    description: string;
    companyName: string;
    companyId: string;
    location?: string;
    remote: boolean;
    type?: string;
    experience?: string;
    salaryMin?: number;
    salaryMax?: number;
    currency: string;
    skills: string[];
    minHireabilityScore?: number;
    status: string;
    publishedAt?: Date;
    createdAt: Date;
  }) {
    try {
      await this.client
        .collections("jobs")
        .documents()
        .upsert({
          id: job.id,
          title: job.title,
          description: job.description,
          companyName: job.companyName,
          companyId: job.companyId,
          location: job.location || "",
          remote: job.remote,
          type: job.type || "",
          experience: job.experience || "",
          salaryMin: job.salaryMin || 0,
          salaryMax: job.salaryMax || 0,
          currency: job.currency,
          skills: job.skills,
          minHireabilityScore: job.minHireabilityScore || 0,
          status: job.status,
          publishedAt: job.publishedAt
            ? Math.floor(job.publishedAt.getTime() / 1000)
            : 0,
          createdAt: Math.floor(job.createdAt.getTime() / 1000),
        });
      this.logger.debug(`Indexed job: ${job.id}`);
    } catch (error) {
      this.logger.error(`Failed to index job ${job.id}`, error);
      throw error;
    }
  }

  async indexProject(project: {
    id: string;
    name: string;
    description?: string;
    userId: string;
    userName?: string;
    url?: string;
    repoUrl?: string;
    languages: string[];
    technologies: string[];
    stars: number;
    forks: number;
    sourceType: string;
    complexityScore?: number;
    qualityScore?: number;
    status: string;
    featured: boolean;
    createdAt: Date;
  }) {
    try {
      await this.client
        .collections("projects")
        .documents()
        .upsert({
          id: project.id,
          name: project.name,
          description: project.description || "",
          userId: project.userId,
          userName: project.userName || "",
          url: project.url || "",
          repoUrl: project.repoUrl || "",
          languages: project.languages,
          technologies: project.technologies,
          stars: project.stars,
          forks: project.forks,
          sourceType: project.sourceType,
          complexityScore: project.complexityScore || 0,
          qualityScore: project.qualityScore || 0,
          status: project.status,
          featured: project.featured,
          createdAt: Math.floor(project.createdAt.getTime() / 1000),
        });
      this.logger.debug(`Indexed project: ${project.id}`);
    } catch (error) {
      this.logger.error(`Failed to index project ${project.id}`, error);
      throw error;
    }
  }

  async deleteUser(userId: string) {
    try {
      await this.client.collections("users").documents(userId).delete();
      this.logger.debug(`Deleted user from index: ${userId}`);
    } catch (error) {
      this.logger.error(`Failed to delete user ${userId}`, error);
    }
  }

  async deleteJob(jobId: string) {
    try {
      await this.client.collections("jobs").documents(jobId).delete();
      this.logger.debug(`Deleted job from index: ${jobId}`);
    } catch (error) {
      this.logger.error(`Failed to delete job ${jobId}`, error);
    }
  }

  async deleteProject(projectId: string) {
    try {
      await this.client.collections("projects").documents(projectId).delete();
      this.logger.debug(`Deleted project from index: ${projectId}`);
    } catch (error) {
      this.logger.error(`Failed to delete project ${projectId}`, error);
    }
  }
}
