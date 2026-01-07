import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../database/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { LocalEmbeddingService } from './services/local-embedding.service';
import { ChromaDBService } from './services/chromadb.service';
import { ChromaDBMigrationService } from './services/chromadb-migration.service';
import { UserEmbeddingService } from './services/user-embedding.service';
import { BatchEmbeddingService } from './services/batch-embedding.service';
import { UserEmbeddingQueue } from './queues/user-embedding.queue';
import { UserEmbeddingProcessor } from './processors/user-embedding.processor';

@Module({
  imports: [ConfigModule, PrismaModule, RedisModule],
  providers: [
    LocalEmbeddingService,
    ChromaDBService,
    ChromaDBMigrationService,
    UserEmbeddingService,
    BatchEmbeddingService,
    UserEmbeddingQueue,
    UserEmbeddingProcessor,
  ],
  exports: [
    LocalEmbeddingService,
    ChromaDBService,
    ChromaDBMigrationService,
    UserEmbeddingService,
    BatchEmbeddingService,
    UserEmbeddingQueue,
  ],
})
export class AiModule {}

