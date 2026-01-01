import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ["error", "warn", "log", "debug"],
  });

  // Security headers
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === "production",
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Cookie parser for OAuth intent tracking
  // Use signed cookies to prevent tampering
  const cookieSecret = process.env.COOKIE_SECRET;
  if (!cookieSecret) {
    const message =
      "COOKIE_SECRET not set. OAuth intent cookies will be unsigned and vulnerable to tampering.";
    if (process.env.NODE_ENV === "production") {
      throw new Error(`FATAL: ${message}`);
    }
    console.warn(`WARNING: ${message}`);
  }
  app.use(cookieParser(cookieSecret));

  // Global prefix
  app.setGlobalPrefix("api");

  // CORS
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(",") || ["http://localhost:3000"],
    credentials: true,
  });

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Validation with detailed error messages
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        return new ValidationPipe().createExceptionFactory()(errors);
      },
    }),
  );

  // Swagger
  const config = new DocumentBuilder()
    .setTitle("Opsilia API")
    .setDescription("Developer community and hiring platform API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  const port = process.env.API_PORT || 3001;
  const host = process.env.API_HOST || "127.0.0.1"; // Listen on all interfaces for WSL access
  await app.listen(port, host);
  console.log(`API running on http://${host}:${port}`);
  console.log(`Swagger docs on http://${host}:${port}/api/docs`);
}

bootstrap();
