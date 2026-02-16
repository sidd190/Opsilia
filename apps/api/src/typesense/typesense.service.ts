import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Typesense from "typesense";

@Injectable()
export class TypesenseService implements OnModuleInit {
  private readonly logger = new Logger(TypesenseService.name);
  private client: Typesense.Client;

  constructor(private configService: ConfigService) {
    // Validate API key - fail fast in production if missing
    const apiKey = this.configService.get<string>("TYPESENSE_API_KEY");
    const nodeEnv = this.configService.get<string>("NODE_ENV") || "development";

    if (!apiKey) {
      if (nodeEnv === "production") {
        throw new Error(
          "TYPESENSE_API_KEY must be set in production environment",
        );
      }
      // In development, log a warning and use fallback
      this.logger.warn(
        "TYPESENSE_API_KEY not set, using development fallback key. This should not be used in production.",
      );
    }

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
      apiKey: apiKey || "opsilia_typesense_dev_key",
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

  /**
   * Convert Date to Unix timestamp (seconds)
   */
  private toUnixTimestamp(date: Date): number {
    return Math.floor(date.getTime() / 1000);
  }

  /**
   * Generic method to create or validate a Typesense collection
   *
   * Note: Typesense does not support schema updates. Adding new fields requires
   * recreating the collection, which causes data loss. In production, schema
   * mismatches will cause the service to fail rather than delete data.
   */
  private async createCollectionIfNotExists(
    collectionName: string,
    schema: {
      name: string;
      fields: any[];
      default_sorting_field: string;
    },
    requiredFieldForSorting: string,
    requiredFields?: string[], // Additional required fields to check
  ): Promise<void> {
    const nodeEnv = this.configService.get<string>("NODE_ENV") || "development";
    const isProduction = nodeEnv === "production";

    try {
      const existing = await this.client.collections(collectionName).retrieve();
      this.logger.log(`Collection '${collectionName}' already exists`);

      const hasRequiredField = existing.fields?.some(
        (f: any) => f.name === requiredFieldForSorting && !f.optional,
      );

      // Check for additional required fields (like username for users collection)
      const hasAllRequiredFields =
        !requiredFields ||
        requiredFields.every((fieldName) =>
          existing.fields?.some((f: any) => f.name === fieldName),
        );

      if (!hasRequiredField || !hasAllRequiredFields) {
        const missingFields: string[] = [];
        if (!hasRequiredField) {
          missingFields.push(requiredFieldForSorting);
        }
        if (!hasAllRequiredFields && requiredFields) {
          missingFields.push(
            ...requiredFields.filter(
              (fieldName) =>
                !existing.fields?.some((f: any) => f.name === fieldName),
            ),
          );
        }

        const errorMessage = `Collection '${collectionName}' has schema mismatch. Missing required fields: ${missingFields.join(", ")}.`;

        if (isProduction) {
          // In production, fail rather than delete data
          this.logger.error(
            `${errorMessage} Schema changes require manual migration. Service will not start to prevent data loss.`,
          );
          throw new Error(
            `Schema mismatch in production: ${collectionName}. Missing fields: ${missingFields.join(", ")}. Manual migration required.`,
          );
        }

        // In development, warn and delete (with clear data loss warning)
        this.logger.error(
          `⚠️  DATA LOSS WARNING: ${errorMessage} Deleting and recreating collection will cause ALL indexed documents to be lost.`,
        );
        this.logger.warn(
          `Deleting collection '${collectionName}' to recreate with correct schema. All indexed data will be lost.`,
        );
        await this.client.collections(collectionName).delete();
        throw new Error("Schema mismatch - will recreate");
      }
    } catch (error: any) {
      // Check for 404 or schema mismatch - both indicate collection doesn't exist
      const isNotFound =
        error.httpStatus === 404 ||
        error.status === 404 ||
        error.message?.includes("Schema mismatch");

      if (isNotFound) {
        this.logger.log(`Creating collection '${collectionName}'`);
        await this.client.collections().create(schema as any);
        this.logger.log(`Collection '${collectionName}' created successfully`);
      } else {
        this.logger.error(
          `Failed to validate/create collection '${collectionName}'`,
          error,
        );
        throw error;
      }
    }
  }

  /**
   * Generic method to delete a document from a collection
   */
  private async deleteDocument(
    collectionName: string,
    documentId: string,
    entityType: string,
  ): Promise<void> {
    try {
      await this.client
        .collections(collectionName)
        .documents(documentId)
        .delete();
      this.logger.debug(`Deleted ${entityType} from index: ${documentId}`);
    } catch (error) {
      this.logger.error(`Failed to delete ${entityType} ${documentId}`, error);
    }
  }

  private async createUsersCollection() {
    await this.createCollectionIfNotExists(
      "users",
      {
        name: "users",
        fields: [
          { name: "id", type: "string" },
          { name: "name", type: "string", optional: true },
          { name: "username", type: "string", optional: true }, // Opsilia username (required for public profiles)
          {
            name: "email",
            type: "string",
            index: false,
          }, // Stored but NOT indexed/searchable to prevent email exposure in search results (privacy protection)
          { name: "avatar", type: "string", optional: true, index: false }, // Avatar URL (stored but not searchable)
          { name: "role", type: "string", facet: true },
          { name: "bio", type: "string", optional: true },
          { name: "location", type: "string", optional: true, facet: true },

          // Profile fields
          { name: "title", type: "string", optional: true },
          { name: "experience", type: "int32", optional: true, facet: true },
          { name: "availability", type: "string", optional: true, facet: true },

          // Skills
          { name: "skills", type: "string[]", optional: true, facet: true },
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
          { name: "combinedScore", type: "int32" },

          // Premium
          { name: "isPremium", type: "bool", optional: true, facet: true },

          // Timestamps
          { name: "createdAt", type: "int64" },
        ],
        default_sorting_field: "combinedScore",
      },
      "combinedScore",
      ["username"], // Check that username field exists (required for search)
    );
  }

  /**
   * Generic method to ensure a collection exists before indexing
   * This is a defensive check in case initialization failed silently
   */
  private async ensureCollectionExists(
    collectionName: string,
    createCollectionFn: () => Promise<void>,
  ): Promise<void> {
    try {
      await this.client.collections(collectionName).retrieve();
    } catch (error: any) {
      if (error.httpStatus === 404 || error.status === 404) {
        this.logger.warn(
          `${collectionName} collection not found, attempting to create it`,
        );
        await createCollectionFn();
      } else {
        throw error;
      }
    }
  }

  private async createJobsCollection() {
    await this.createCollectionIfNotExists(
      "jobs",
      {
        name: "jobs",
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
          { name: "publishedAt", type: "int64" },
          { name: "createdAt", type: "int64" },
        ],
        default_sorting_field: "publishedAt",
      },
      "publishedAt",
    );
  }

  private async createProjectsCollection() {
    await this.createCollectionIfNotExists(
      "projects",
      {
        name: "projects",
        fields: [
          { name: "id", type: "string" },
          { name: "name", type: "string" },
          { name: "description", type: "string", optional: true },
          { name: "readme", type: "string", optional: true }, // README content for discoverability

          // Owner
          { name: "userId", type: "string" },
          { name: "userName", type: "string", optional: true },
          { name: "userAvatar", type: "string", optional: true, index: false }, // Project owner's avatar URL

          // Links
          { name: "url", type: "string", optional: true },
          { name: "repoUrl", type: "string", optional: true },

          // Tech Stack
          { name: "languages", type: "string[]", facet: true },
          { name: "technologies", type: "string[]", facet: true },

          // GitHub Stats
          { name: "stars", type: "int32" },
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
        default_sorting_field: "stars",
      },
      "stars",
      ["readme"], // Check that readme field exists (required for search)
    );
  }

  async indexUser(user: {
    id: string;
    name?: string;
    username?: string; // Opsilia username (required for public profiles)
    email: string;
    role: string;
    avatar?: string; // Avatar URL
    bio?: string;
    location?: string;
    skills?: string[];
    title?: string;
    experience?: number;
    availability?: string;
    githubUsername?: string; // Display only, NOT used for search
    targetRoles?: string[];
    githubScore?: number;
    leetcodeUsername?: string;
    leetcodeScore?: number;
    hireabilityScore?: number;
    combinedScore?: number;
    isPremium?: boolean;
    createdAt: Date;
  }) {
    // CRITICAL: Only index users with username set (public profiles only)
    if (!user.username) {
      this.logger.debug(`Skipping user ${user.id} - no username set`);
      return;
    }

    try {
      // Ensure collection exists before indexing (defensive check)
      await this.ensureCollectionExists("users", () =>
        this.createUsersCollection(),
      );

      await this.client
        .collections("users")
        .documents()
        .upsert({
          id: user.id,
          name: user.name || "",
          username: user.username || "", // Opsilia username for search
          email: user.email,
          avatar: user.avatar || "", // Avatar URL
          role: user.role,
          bio: user.bio || "",
          location: user.location || "",
          skills: user.skills || [],
          title: user.title || "",
          experience: user.experience || 0,
          availability: user.availability || "",
          githubUsername: user.githubUsername || "", // Display only, NOT for search
          targetRoles: user.targetRoles || [],
          githubScore: user.githubScore || 0,
          leetcodeUsername: user.leetcodeUsername || "",
          leetcodeScore: user.leetcodeScore || 0,
          hireabilityScore: user.hireabilityScore || 0,
          combinedScore: user.combinedScore || 0,
          isPremium: user.isPremium || false,
          createdAt: this.toUnixTimestamp(user.createdAt),
        });
      this.logger.debug(
        `Indexed user: ${user.id} (username: ${user.username})`,
      );
    } catch (error) {
      this.logger.error(`Failed to index user ${user.id}`, error);
      throw error;
    }
  }

  /**
   * Partially update user fields in Typesense (more efficient than full re-index)
   * Only updates the fields that are provided
   */
  async partialUpdateUser(
    userId: string,
    updates: Partial<{
      name: string;
      username: string;
      avatar: string;
      bio: string;
      location: string;
      skills: string[];
      title: string;
      experience: number;
      availability: string;
      githubUsername: string;
      targetRoles: string[];
      githubScore: number;
      leetcodeUsername: string;
      leetcodeScore: number;
      hireabilityScore: number;
      combinedScore: number;
      isPremium: boolean;
    }>,
  ) {
    try {
      // Ensure collection exists
      await this.ensureCollectionExists("users", () =>
        this.createUsersCollection(),
      );

      // Typesense partial update using update endpoint
      await this.client.collections("users").documents(userId).update(updates);

      this.logger.debug(
        `Partially updated user ${userId} with fields: ${Object.keys(updates).join(", ")}`,
      );
    } catch (error) {
      this.logger.error(`Failed to partially update user ${userId}`, error);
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
      // Ensure collection exists before indexing (defensive check)
      await this.ensureCollectionExists("jobs", () =>
        this.createJobsCollection(),
      );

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
            ? this.toUnixTimestamp(job.publishedAt)
            : this.toUnixTimestamp(job.createdAt),
          createdAt: this.toUnixTimestamp(job.createdAt),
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
    readme?: string; // README content for discoverability
    userId: string;
    userName?: string;
    userAvatar?: string; // Project owner's avatar URL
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
      // Ensure collection exists before indexing (defensive check)
      await this.ensureCollectionExists("projects", () =>
        this.createProjectsCollection(),
      );

      await this.client
        .collections("projects")
        .documents()
        .upsert({
          id: project.id,
          name: project.name,
          description: project.description || "",
          readme: project.readme || "", // README content for search
          userId: project.userId,
          userName: project.userName || "",
          userAvatar: project.userAvatar || "",
          url: project.url || "",
          repoUrl: project.repoUrl || "",
          languages: project.languages,
          technologies: project.technologies,
          stars: project.stars || 0,
          forks: project.forks || 0,
          sourceType: project.sourceType,
          complexityScore: project.complexityScore || 0,
          qualityScore: project.qualityScore || 0,
          status: project.status,
          featured: project.featured,
          createdAt: this.toUnixTimestamp(project.createdAt),
        });
      this.logger.debug(`Indexed project: ${project.id}`);
    } catch (error) {
      this.logger.error(`Failed to index project ${project.id}`, error);
      throw error;
    }
  }

  async deleteUser(userId: string) {
    return this.deleteDocument("users", userId, "user");
  }

  async deleteJob(jobId: string) {
    return this.deleteDocument("jobs", jobId, "job");
  }

  async deleteProject(projectId: string) {
    return this.deleteDocument("projects", projectId, "project");
  }
}
