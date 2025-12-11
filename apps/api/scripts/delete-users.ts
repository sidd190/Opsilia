import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/database/prisma.service";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const prisma = app.get(PrismaService);

  try {
    console.log("Starting user deletion...");

    const userCount = await prisma.user.count();
    console.log(`Found ${userCount} users to delete`);

    if (userCount === 0) {
      console.log("No users found. Nothing to delete.");
      await app.close();
      return;
    }

    const result = await prisma.user.deleteMany({});
    console.log(`Successfully deleted ${result.count} users`);

    const remainingUsers = await prisma.user.count();
    console.log(`Remaining users: ${remainingUsers}`);
  } catch (error) {
    console.error("Error deleting users:", error);
    throw error;
  } finally {
    await app.close();
  }
}

bootstrap()
  .then(() => {
    console.log("User deletion completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    console.error("User deletion failed:", error);
    process.exit(1);
  });
