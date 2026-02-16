import { NestFactory } from "@nestjs/core";
import { WorkersModule } from "./workers.module";

async function bootstrap() {
  try {
    // Create main application for BullMQ workers and schedulers
    const app = await NestFactory.createApplicationContext(WorkersModule, {
      logger: ["log", "error", "warn"],
    });

    // Enable shutdown hooks for graceful shutdown
    app.enableShutdownHooks();

    console.log("✅ BullMQ workers and background jobs started...");

    // Handle graceful shutdown
    process.on("SIGTERM", async () => {
      console.log("SIGTERM received, shutting down gracefully...");
      await app.close();
      process.exit(0);
    });

    process.on("SIGINT", async () => {
      console.log("SIGINT received, shutting down gracefully...");
      await app.close();
      process.exit(0);
    });
  } catch (error) {
    console.error("❌ Failed to start workers:", error);
    process.exit(1);
  }
}

bootstrap();
