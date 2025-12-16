import { beforeAll, afterAll } from "vitest";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env.test" });
dotenv.config({ path: "../../.env" });

beforeAll(async () => {
  process.env.NODE_ENV = "test";

  if (!process.env.DATABASE_URL?.includes("test")) {
    console.warn(
      "Warning: Not using test database. Tests may affect production data.",
    );
  }

  console.log("Test environment initialized");
});

afterAll(async () => {
  console.log("Test environment cleanup completed");
});
