import { PrismaClient } from "./generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

export interface OnModuleInit {
  onModuleInit(): Promise<void>;
}

export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly logger = console;
  private isConnected = false;
  private pool: pg.Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set");
    }

    const pool = new pg.Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    super({
      adapter,
      log:
        process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      errorFormat: "pretty",
    });

    this.pool = pool;
  }

  async onModuleInit() {
    await this.connect();
  }

  async connect() {
    if (this.isConnected) {
      return;
    }

    try {
      await this.$connect();
      this.isConnected = true;
      this.logger.log(
        "✅ Database connection initialized with connection pool",
      );
    } catch (error) {
      this.logger.error("❌ Database connection failed:", error);
      throw error;
    }
  }

  async disconnect() {
    try {
      await this.$disconnect();
      await this.pool.end();
      this.logger.log("✅ Database connection closed");
    } catch (error) {
      this.logger.error("❌ Database disconnect failed:", error);
      throw error;
    }
  }
}
