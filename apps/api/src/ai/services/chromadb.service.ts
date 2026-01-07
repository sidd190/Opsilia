import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChromaClient, Collection } from 'chromadb';

export interface ChromaEmbeddingMetadata {
  userId: string;
  username?: string;
  role: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow additional string keys for ChromaDB compatibility
}

@Injectable()
export class ChromaDBService implements OnModuleInit {
  private readonly logger = new Logger(ChromaDBService.name);
  private client: ChromaClient;
  private collection: Collection;
  private readonly collectionName: string;
  private readonly dimensions: number;
  private readonly isCloudUrl: boolean;

  constructor(private configService: ConfigService) {
    const apiUrl = this.configService.get<string>('CHROMADB_API_URL');
    const apiKey = this.configService.get<string>('CHROMADB_API_KEY');
    const tenant = this.configService.get<string>('CHROMADB_TENANT', 'default-tenant');
    const database = this.configService.get<string>('CHROMADB_DATABASE', 'default_database');

    this.collectionName = this.configService.get<string>(
      'CHROMADB_COLLECTION',
      'user-embeddings',
    );
    this.dimensions = this.configService.get<number>(
      'EMBEDDING_DIMENSIONS',
      384,
    );

    // Validate required fields
    if (!apiUrl) {
      throw new Error('CHROMADB_API_URL is required');
    }

    // Only require API key for cloud deployments
    this.isCloudUrl = apiUrl.includes('trychroma.com') || apiUrl.includes('chroma.run');
    if (this.isCloudUrl && !apiKey) {
      throw new Error('CHROMADB_API_KEY is required for cloud deployments');
    }

    // Initialize ChromaDB client (local or cloud)
    const url = new URL(apiUrl);
    const clientConfig: any = {
      host: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      ssl: url.protocol === 'https:',
    };

    // Only add auth headers for cloud deployments
    if (apiKey && apiUrl.includes('trychroma.com')) {
      clientConfig.headers = {
        'Authorization': `Bearer ${apiKey}`,
        'X-Chroma-Tenant': tenant,
        'X-Chroma-Database': database,
      };
    }

    this.client = new ChromaClient(clientConfig);

    const connectionType = this.isCloudUrl ? 'Cloud' : 'Local';
    this.logger.log(`Connecting to ChromaDB ${connectionType}: ${apiUrl}`);
  }

  async onModuleInit() {
    try {
      // For local ChromaDB, always reset collection to avoid default embedding function issues
      if (!this.isCloudUrl) {
        this.logger.log(`Resetting collection ${this.collectionName} for clean local setup...`);
        try {
          await this.client.deleteCollection({ name: this.collectionName });
          this.logger.log(`Deleted existing collection: ${this.collectionName}`);
        } catch (deleteError) {
          // Collection might not exist, that's fine
          this.logger.log(`Collection ${this.collectionName} didn't exist or couldn't be deleted: ${deleteError.message}`);
        }
      }

      // Create fresh collection without default embedding function
      this.logger.log(`Creating new collection: ${this.collectionName}`);
      this.collection = await this.client.createCollection({
        name: this.collectionName,
        metadata: {
          description: 'User profile embeddings for semantic search',
          'hnsw:space': 'cosine', // Cosine similarity for normalized vectors
        },
      });

      const count = await this.collection.count();
      this.logger.log(
        `✅ ChromaDB initialized: collection="${this.collectionName}", count=${count}`,
      );
    } catch (error) {
      this.logger.error(`Failed to initialize ChromaDB: ${error.message}`);
      throw error;
    }
  }

  /**
   * Store or update a user embedding
   */
  async upsertEmbedding(
    userId: string,
    embedding: number[],
    metadata: ChromaEmbeddingMetadata,
  ): Promise<void> {
    try {
      await this.collection.upsert({
        ids: [userId],
        embeddings: [embedding],
        metadatas: [metadata],
      });

      this.logger.debug(`Upserted embedding for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to upsert embedding for user ${userId}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Get a user embedding
   */
  async getEmbedding(userId: string): Promise<number[] | null> {
    try {
      const result = await this.collection.get({
        ids: [userId],
        include: ['embeddings'] as any,
      });

      if (result.embeddings && result.embeddings.length > 0) {
        return result.embeddings[0] as number[];
      }

      return null;
    } catch (error) {
      this.logger.error(
        `Failed to get embedding for user ${userId}: ${error.message}`,
      );
      return null;
    }
  }

  /**
   * Delete a user embedding
   */
  async deleteEmbedding(userId: string): Promise<void> {
    try {
      await this.collection.delete({
        ids: [userId],
      });

      this.logger.debug(`Deleted embedding for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to delete embedding for user ${userId}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Batch upsert embeddings
   */
  async batchUpsertEmbeddings(
    userIds: string[],
    embeddings: number[][],
    metadatas: ChromaEmbeddingMetadata[],
  ): Promise<void> {
    if (
      userIds.length !== embeddings.length ||
      userIds.length !== metadatas.length
    ) {
      throw new Error('userIds, embeddings, and metadatas must have same length');
    }

    try {
      await this.collection.upsert({
        ids: userIds,
        embeddings: embeddings,
        metadatas: metadatas,
      });

      this.logger.log(`Batch upserted ${userIds.length} embeddings`);
    } catch (error) {
      this.logger.error(`Failed to batch upsert embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Similarity search
   */
  async searchSimilar(
    queryEmbedding: number[],
    limit: number = 10,
    filter?: Record<string, any>,
  ): Promise<{
    ids: string[];
    distances: number[];
    metadatas: ChromaEmbeddingMetadata[];
  }> {
    try {
      const result = await this.collection.query({
        queryEmbeddings: [queryEmbedding],
        nResults: limit,
        where: filter,
        include: ['distances', 'metadatas'] as any,
      });

      return {
        ids: result.ids[0] as string[],
        distances: result.distances![0] as number[],
        metadatas: (result.metadatas![0] as unknown) as ChromaEmbeddingMetadata[],
      };
    } catch (error) {
      this.logger.error(`Failed to search similar embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get collection statistics
   */
  async getStats() {
    try {
      const count = await this.collection.count();
      return {
        collectionName: this.collectionName,
        totalEmbeddings: count,
        dimensions: this.dimensions,
      };
    } catch (error) {
      this.logger.error(`Failed to get stats: ${error.message}`);
      return {
        collectionName: this.collectionName,
        totalEmbeddings: 0,
        dimensions: this.dimensions,
        error: error.message,
      };
    }
  }

  /**
   * Reset collection (USE WITH CAUTION)
   */
  async resetCollection() {
    try {
      await this.client.deleteCollection({ name: this.collectionName });
      this.collection = await this.client.createCollection({
        name: this.collectionName,
        metadata: {
          description: 'User profile embeddings for semantic search',
          'hnsw:space': 'cosine',
        },
      });

      this.logger.warn(`Collection ${this.collectionName} has been reset`);
    } catch (error) {
      this.logger.error(`Failed to reset collection: ${error.message}`);
      throw error;
    }
  }
}

