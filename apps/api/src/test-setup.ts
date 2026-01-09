import { PrismaClient } from "@prisma/client";

// Global test setup
const prisma = new PrismaClient();

beforeAll(async () => {
  // Ensure test database is clean
  await cleanDatabase();
});

afterAll(async () => {
  // Clean up after all tests
  await cleanDatabase();
  await prisma.$disconnect();
});

async function cleanDatabase() {
  // Clean up test data in correct order (respecting foreign key constraints)
  const tablenames = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables WHERE schemaname='public'
  `;

  for (const { tablename } of tablenames) {
    if (tablename !== "_prisma_migrations") {
      try {
        await prisma.$executeRawUnsafe(
          `TRUNCATE TABLE "public"."${tablename}" CASCADE;`,
        );
      } catch (error) {
        console.log(`Could not truncate ${tablename}, probably doesn't exist.`);
      }
    }
  }
}

// Increase timeout for integration tests
jest.setTimeout(30000);
