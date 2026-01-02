import {
  Controller,
  Get,
  Query,
  UsePipes,
  ValidationPipe,
  Header,
  Logger,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBadRequestResponse,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { Public } from "../auth/decorators/public.decorator";
import { SearchService } from "./search.service";
import { SearchQueryDto } from "./dto/search-query.dto";
import { SearchResponseDto } from "./dto/search-response.dto";
import { RedisService } from "../redis/redis.service";

@ApiTags("search")
@Controller("search")
@Public() // Search is public
export class SearchController {
  private readonly logger = new Logger(SearchController.name);

  constructor(
    private readonly searchService: SearchService,
    private readonly redisService: RedisService,
  ) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute for public
  @Header(
    "Cache-Control",
    "public, s-maxage=300, max-age=60, stale-while-revalidate=600",
  )
  @ApiOperation({ summary: "Search across profiles and projects" })
  @ApiResponse({
    status: 200,
    description: "Search results",
    type: SearchResponseDto,
  })
  @ApiBadRequestResponse({ description: "Invalid query parameters" })
  @UsePipes(new ValidationPipe({ transform: true }))
  async search(@Query() query: SearchQueryDto): Promise<SearchResponseDto> {
    // Build cache key
    const cacheKey = this.buildCacheKey(
      query.q,
      query.type,
      query.page || 1,
      query.per_page || 20,
    );

    // Try cache first
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT for search`);
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Cache read failed for ${cacheKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Continue to search on cache error
    }

    this.logger.debug(`Cache MISS for search`);

    // Perform search
    const results = await this.searchService.searchAll(
      query.q,
      {
        type: query.type,
      },
      query.page || 1,
      query.per_page || 20,
    );

    // Cache results for 5 minutes (300 seconds) - non-blocking
    try {
      await this.redisService.set(cacheKey, JSON.stringify(results), 300);
      this.logger.debug(`Cached search results (TTL: 300s)`);
    } catch (error) {
      this.logger.warn(
        `Cache write failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Continue without caching - search results are still returned
    }

    return results;
  }

  @Get("profiles")
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @Header(
    "Cache-Control",
    "public, s-maxage=300, max-age=60, stale-while-revalidate=600",
  )
  @ApiOperation({ summary: "Search profiles only" })
  @ApiResponse({
    status: 200,
    description: "Profile search results",
    type: SearchResponseDto,
  })
  @ApiBadRequestResponse({ description: "Invalid query parameters" })
  @UsePipes(new ValidationPipe({ transform: true }))
  async searchProfiles(
    @Query() query: SearchQueryDto,
  ): Promise<SearchResponseDto> {
    // Build cache key
    const cacheKey = this.buildCacheKey(
      query.q,
      "profiles",
      query.page || 1,
      query.per_page || 20,
    );

    // Try cache first
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT for profile search: ${cacheKey}`);
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Cache read failed for ${cacheKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Continue to search on cache error
    }

    this.logger.debug(`Cache MISS for profile search: ${cacheKey}`);

    // Perform search
    const results = await this.searchService.searchProfiles(
      query.q,
      {},
      query.page || 1,
      query.per_page || 20,
    );

    const response: SearchResponseDto = {
      results: results.results,
      total: results.total,
      page: results.page,
      per_page: results.per_page,
      total_pages: Math.ceil(results.total / results.per_page),
      query_time_ms: results.query_time_ms,
    };

    // Cache results for 5 minutes (300 seconds) - non-blocking
    try {
      await this.redisService.set(cacheKey, JSON.stringify(response), 300);
      this.logger.debug(`Cached profile search results (TTL: 300s)`);
    } catch (error) {
      this.logger.warn(
        `Cache write failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return response;
  }

  @Get("projects")
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @Header(
    "Cache-Control",
    "public, s-maxage=300, max-age=60, stale-while-revalidate=600",
  )
  @ApiOperation({ summary: "Search projects only" })
  @ApiResponse({
    status: 200,
    description: "Project search results",
    type: SearchResponseDto,
  })
  @ApiBadRequestResponse({ description: "Invalid query parameters" })
  @UsePipes(new ValidationPipe({ transform: true }))
  async searchProjects(
    @Query() query: SearchQueryDto,
  ): Promise<SearchResponseDto> {
    // Build cache key
    const cacheKey = this.buildCacheKey(
      query.q,
      "projects",
      query.page || 1,
      query.per_page || 20,
    );

    // Try cache first
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT for project search: ${cacheKey}`);
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Cache read failed for ${cacheKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Continue to search on cache error
    }

    this.logger.debug(`Cache MISS for project search: ${cacheKey}`);

    // Perform search
    const results = await this.searchService.searchProjects(
      query.q,
      {},
      query.page || 1,
      query.per_page || 20,
    );

    const response: SearchResponseDto = {
      results: results.results,
      total: results.total,
      page: results.page,
      per_page: results.per_page,
      total_pages: Math.ceil(results.total / (query.per_page || 20)),
      query_time_ms: results.query_time_ms,
    };

    // Cache results for 5 minutes (300 seconds) - non-blocking
    try {
      await this.redisService.set(cacheKey, JSON.stringify(response), 300);
      this.logger.debug(`Cached project search results (TTL: 300s)`);
    } catch (error) {
      this.logger.warn(
        `Cache write failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Continue without caching - search results are still returned
    }

    return response;
  }

  /**
   * Build cache key using base64-encoded JSON to prevent collisions from special characters.
   * This ensures queries with colons, spaces, or other special characters don't create
   * malformed cache keys or collisions.
   */
  private buildCacheKey(
    query: string,
    type: string | undefined,
    page: number,
    perPage: number,
  ): string {
    const params = {
      q: query.toLowerCase().trim(),
      type: type || "all",
      page,
      perPage,
    };
    const encoded = Buffer.from(JSON.stringify(params)).toString("base64");
    return `search:${encoded}`;
  }
}
