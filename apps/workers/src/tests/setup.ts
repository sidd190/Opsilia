import { beforeAll, afterAll } from "vitest";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env.test" });
dotenv.config({ path: "../../.env" });

beforeAll(async () => {
  process.env.NODE_ENV = "test";

  if (!process.env.DATABASE_URL?.includes("test")) {
    // Set test database URL if not provided
    process.env.DATABASE_URL =
      process.env.DATABASE_URL?.replace(/\/[^/]+$/, "/opsilia_test") ||
      "postgresql://opsilia:opsilia_dev_password@localhost:5433/opsilia_test";
  }

  console.log("Test environment initialized");
});

afterAll(async () => {
  console.log("Test environment cleanup completed");
});
