import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { pipeline, Pipeline } from '@xenova/transformers';

@Injectable()
export class LocalEmbeddingService implements OnModuleInit {
  private readonly logger = new Logger(LocalEmbeddingService.name);
  private embeddingPipeline: Pipeline;
  private readonly model: string;
  private readonly dimensions: number;
  private readonly batchSize: number;

  // Performance tracking
  private totalEmbeddings = 0;
  private totalInferenceTime = 0;

  constructor(private configService: ConfigService) {
    this.model = this.configService.get<string>(
      'EMBEDDING_MODEL',
      'Xenova/all-MiniLM-L6-v2',
    );
    this.dimensions = this.configService.get<number>(
      'EMBEDDING_DIMENSIONS',
      384,
    );
    this.batchSize = this.configService.get<number>(
      'EMBEDDING_BATCH_SIZE',
      32,
    );
  }

  async onModuleInit() {
    this.logger.log(`Loading embedding model: ${this.model}...`);
    const startTime = Date.now();

    try {
      // Load the feature-extraction pipeline
      this.embeddingPipeline = (await pipeline(
        'feature-extraction',
        this.model,
        {
          // Use quantized model for faster inference (optional)
          quantized: true,
        },
      )) as any;

      const loadTime = Date.now() - startTime;
      this.logger.log(
        `✅ Embedding model loaded successfully in ${loadTime}ms`,
      );
      this.logger.log(`Model: ${this.model}`);
      this.logger.log(`Dimensions: ${this.dimensions}`);
      this.logger.log(`Batch size: ${this.batchSize}`);
    } catch (error) {
      this.logger.error(`Failed to load embedding model: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate embedding for a single text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    if (!this.embeddingPipeline) {
      throw new Error('Embedding model not initialized');
    }

    const startTime = Date.now();

    try {
      // Generate embedding
      const output = await this.embeddingPipeline(text, {
        pooling: 'mean', // Mean pooling for sentence embeddings
        normalize: true, // Normalize for cosine similarity
      });

      // Extract the embedding array
      const embedding = Array.from(output.data) as number[];

      const inferenceTime = Date.now() - startTime;
      this.totalEmbeddings++;
      this.totalInferenceTime += inferenceTime;

      this.logger.debug(
        `Generated embedding in ${inferenceTime}ms (${embedding.length} dimensions)`,
      );

      return embedding;
    } catch (error) {
      this.logger.error(
        `Failed to generate embedding: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Generate embeddings for multiple texts (batched)
   */
  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    if (!texts || texts.length === 0) {
      throw new Error('Texts array cannot be empty');
    }

    if (!this.embeddingPipeline) {
      throw new Error('Embedding model not initialized');
    }

    const startTime = Date.now();
    const embeddings: number[][] = [];

    try {
      // Process in batches for optimal performance
      for (let i = 0; i < texts.length; i += this.batchSize) {
        const batch = texts.slice(i, i + this.batchSize);
        const batchStartTime = Date.now();

        // Generate embeddings for the batch
        const outputs = await Promise.all(
          batch.map((text) =>
            this.embeddingPipeline(text, {
              pooling: 'mean',
              normalize: true,
            }),
          ),
        );

        // Extract embeddings
        const batchEmbeddings = outputs.map((output) =>
          Array.from(output.data),
        ) as number[][];
        embeddings.push(...batchEmbeddings);

        const batchTime = Date.now() - batchStartTime;
        this.logger.debug(
          `Processed batch ${Math.floor(i / this.batchSize) + 1}: ${batch.length} texts in ${batchTime}ms (${(batchTime / batch.length).toFixed(1)}ms per text)`,
        );
      }

      const totalTime = Date.now() - startTime;
      this.totalEmbeddings += texts.length;
      this.totalInferenceTime += totalTime;

      this.logger.log(
        `Generated ${texts.length} embeddings in ${totalTime}ms (${(totalTime / texts.length).toFixed(1)}ms per text)`,
      );

      return embeddings;
    } catch (error) {
      this.logger.error(
        `Failed to generate batch embeddings: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get performance statistics
   */
  getStats() {
    const avgInferenceTime =
      this.totalEmbeddings > 0
        ? this.totalInferenceTime / this.totalEmbeddings
        : 0;

    return {
      totalEmbeddings: this.totalEmbeddings,
      totalInferenceTime: this.totalInferenceTime,
      avgInferenceTime: avgInferenceTime.toFixed(2),
      model: this.model,
      dimensions: this.dimensions,
    };
  }

  /**
   * Warm up the model with a test inference
   */
  async warmUp() {
    this.logger.log('Warming up embedding model...');
    const testText = 'This is a test sentence for model warm-up.';
    await this.generateEmbedding(testText);
    this.logger.log('Model warm-up complete');
  }
}

