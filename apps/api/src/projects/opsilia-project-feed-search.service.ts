import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { TypesenseService } from "../typesense/typesense.service";

interface OpsiliaProjectFeedDocument {
  id: string;
  title: string;
  tagline?: string;
  description: string;
  categories: string[];
  tech_stack: string[];
  upvotes_count: number;
  weekly_rank?: number;
  week_year: number;
  week_number: number;
  status: string;
  user_username: string;
  created_at: number;
}

@Injectable()
export class OpsiliaProjectFeedSearchService {
  private readonly logger = new Logger(OpsiliaProjectFeedSearchService.name);
  private readonly collectionName = "opsilia_project_feed_projects";

  constructor(private typesenseService: TypesenseService) {}

  async initializeCollection() {
    try {
      // Try to retrieve the collection to see if it exists
      await this.typesenseService
        .getClient()
        .collections(this.collectionName)
        .retrieve();
      this.logger.log(
        `Typesense collection ${this.collectionName} already exists`,
      );
    } catch (error: any) {
      if (error.httpStatus === 404) {
        // Collection doesn't exist, create it
        await this.createCollection();
      } else {
        this.logger.error(
          `Failed to check collection ${this.collectionName}`,
          error,
        );
        throw error;
      }
    }
  }

  async createCollection() {
    const schema = {
      name: this.collectionName,
      fields: [
        { name: "id", type: "string" },
        { name: "title", type: "string" },
        { name: "tagline", type: "string", optional: true },
        { name: "description", type: "string" },
        { name: "categories", type: "string[]", facet: true },
        { name: "tech_stack", type: "string[]", facet: true },
        { name: "upvotes_count", type: "int32", sort: true },
        { name: "weekly_rank", type: "int32", optional: true, sort: true },
        { name: "week_year", type: "int32", facet: true },
        { name: "week_number", type: "int32", facet: true },
        { name: "status", type: "string", facet: true },
        { name: "user_username", type: "string" },
        { name: "created_at", type: "int64", sort: true },
      ],
      default_sorting_field: "upvotes_count",
    };

    try {
      await this.typesenseService
        .getClient()
        .collections()
        .create(schema as any);
      this.logger.log(`Created Typesense collection: ${this.collectionName}`);
    } catch (error: any) {
      if (error.httpStatus === 409) {
        this.logger.log(`Collection ${this.collectionName} already exists`);
      } else {
        this.logger.error(
          `Failed to create collection ${this.collectionName}`,
          error,
        );
        throw error;
      }
    }
  }

  async indexProject(project: any) {
    const document: OpsiliaProjectFeedDocument = {
      id: project.id,
      title: project.title,
      tagline: project.tagline,
      description: project.description,
      categories: project.categories || [],
      tech_stack: project.techStack || [],
      upvotes_count: project.upvotesCount || 0,
      weekly_rank: project.weeklyRank,
      week_year: project.weekYear,
      week_number: project.weekNumber,
      status: "published", // All projects are published immediately
      user_username: project.user?.username || "",
      created_at: Math.floor(new Date(project.createdAt).getTime() / 1000),
    };

    try {
      await this.typesenseService
        .getClient()
        .collections(this.collectionName)
        .documents()
        .upsert(document);
      this.logger.debug(`Indexed project: ${project.title} (${project.id})`);
    } catch (error) {
      this.logger.error(`Failed to index project ${project.id}`, error);
      throw error;
    }
  }

  async searchProjects(query: string, filters: any = {}, page = 1, limit = 20) {
    const searchParameters = {
      q: query,
      query_by: "title,description,tagline,categories,tech_stack",
      filter_by: this.buildFilterString(filters),
      sort_by: "upvotes_count:desc",
      page,
      per_page: limit,
      facet_by: "categories,tech_stack,week_year,week_number",
    };

    try {
      const result = await this.typesenseService
        .getClient()
        .collections(this.collectionName)
        .documents()
        .search(searchParameters);

      return {
        projects: result.hits?.map((hit) => hit.document) || [],
        totalCount: result.found || 0,
        page,
        limit,
        facets: result.facet_counts || [],
      };
    } catch (error) {
      this.logger.error("Failed to search projects", error);
      return {
        projects: [],
        totalCount: 0,
        page,
        limit,
        facets: [],
      };
    }
  }

  private buildFilterString(filters: any): string {
    const conditions = [];

    if (filters.categories && filters.categories.length > 0) {
      conditions.push(`categories:[${filters.categories.join(",")}]`);
    }

    if (filters.techStack && filters.techStack.length > 0) {
      conditions.push(`tech_stack:[${filters.techStack.join(",")}]`);
    }

    if (filters.weekYear) {
      conditions.push(`week_year:=${filters.weekYear}`);
    }

    if (filters.weekNumber) {
      conditions.push(`week_number:=${filters.weekNumber}`);
    }

    if (filters.status) {
      conditions.push(`status:=${filters.status}`);
    }

    return conditions.join(" && ");
  }

  async updateProjectVotes(projectId: string, upvotesCount: number) {
    try {
      await this.typesenseService
        .getClient()
        .collections(this.collectionName)
        .documents(projectId)
        .update({
          upvotes_count: upvotesCount,
        });
      this.logger.debug(
        `Updated votes for project ${projectId}: ${upvotesCount}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to update votes for project ${projectId}`,
        error,
      );
      throw error;
    }
  }

  async updateProjectRanking(projectId: string, weeklyRank?: number) {
    try {
      const updateData: any = {};
      if (weeklyRank !== undefined) {
        updateData.weekly_rank = weeklyRank;
      }

      if (Object.keys(updateData).length > 0) {
        await this.typesenseService
          .getClient()
          .collections(this.collectionName)
          .documents(projectId)
          .update(updateData);
        this.logger.debug(
          `Updated ranking for project ${projectId}: ${weeklyRank}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to update ranking for project ${projectId}`,
        error,
      );
      throw error;
    }
  }

  async deleteProject(projectId: string) {
    try {
      await this.typesenseService
        .getClient()
        .collections(this.collectionName)
        .documents(projectId)
        .delete();
      this.logger.debug(`Deleted project from search index: ${projectId}`);
    } catch (error: any) {
      // If document doesn't exist (404), that's fine - it wasn't indexed
      if (error?.httpStatus === 404 || error?.message?.includes("Not Found")) {
        this.logger.debug(
          `Project ${projectId} was not in search index (already deleted or never indexed)`,
        );
        return;
      }
      // For other errors, log and throw
      this.logger.error(
        `Failed to delete project ${projectId} from search index`,
        error,
      );
      throw error;
    }
  }
}
