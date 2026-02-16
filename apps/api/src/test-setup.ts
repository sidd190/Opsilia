import { PrismaClient } from "@repo/database";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

// Global test setup
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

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
