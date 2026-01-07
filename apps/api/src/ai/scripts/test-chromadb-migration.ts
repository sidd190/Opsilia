import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { LocalEmbeddingService } from '../services/local-embedding.service';
import { ChromaDBService } from '../services/chromadb.service';
import { ChromaDBMigrationService } from '../services/chromadb-migration.service';

async function testMigration() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    console.log('🧪 Testing ChromaDB Migration...\n');

    // Test 1: Local embedding service
    console.log('Test 1: Local Embedding Generation');
    const embeddingService = app.get(LocalEmbeddingService);
    const testText = 'Senior Full-Stack Developer with 5 years of experience in React, Node.js, and TypeScript';

    const startTime = Date.now();
    const embedding = await embeddingService.generateEmbedding(testText);
    const duration = Date.now() - startTime;

    console.log(`✅ Generated embedding in ${duration}ms`);
    console.log(`   Dimensions: ${embedding.length}`);
    console.log(`   First 5 values: [${embedding.slice(0, 5).map(v => v.toFixed(4)).join(', ')}...]`);

    // Test 2: ChromaDB connection
    console.log('\nTest 2: ChromaDB Connection');
    const chromaService = app.get(ChromaDBService);
    const stats = await chromaService.getStats();
    console.log(`✅ ChromaDB connected`);
    console.log(`   Collection: ${stats.collectionName}`);
    console.log(`   Total embeddings: ${stats.totalEmbeddings}`);

    // Test 3: Store and retrieve
    console.log('\nTest 3: Store & Retrieve');
    const testUserId = 'test-user-123';
    await chromaService.upsertEmbedding(testUserId, embedding, {
      userId: testUserId,
      username: 'testuser',
      role: 'DEVELOPER',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    console.log('✅ Stored test embedding');

    const retrieved = await chromaService.getEmbedding(testUserId);
    console.log(`✅ Retrieved embedding: ${retrieved !== null}`);

    // Test 4: Similarity search
    console.log('\nTest 4: Similarity Search');
    const searchResults = await chromaService.searchSimilar(embedding, 5);
    console.log(`✅ Found ${searchResults.ids.length} similar embeddings`);
    console.log(`   Top result distance: ${searchResults.distances[0]?.toFixed(4)}`);

    // Cleanup
    await chromaService.deleteEmbedding(testUserId);
    console.log('\n✅ Cleanup complete');

    console.log('\n🎉 All tests passed!');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  } finally {
    await app.close();
  }
}

testMigration();
