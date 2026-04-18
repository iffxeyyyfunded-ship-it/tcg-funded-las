import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import * as Sentry from "@sentry/node";

// Initialize Sentry before creating the app
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
  integrations: [
    // Enable HTTP tracing
    new Sentry.Integrations.Http({}),
  ],
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS for localhost:3000 and localhost:3002
  app.enableCors({
    origin: ["http://localhost:3000", "http://localhost:3002"],
    credentials: true,
  });

  // Global prefix: /api/v1
  app.setGlobalPrefix("api/v1");

  // Validation pipe with whitelist and forbid non-whitelisted
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger docs at /api/docs (dev only)
  if (process.env.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("TCG Trading API")
      .setDescription("Trading Platform API Documentation")
      .setVersion("1.0")
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("api/docs", app, document);
  }

  // Listen on PORT env var (default 3001)
  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}/api/v1`);
}
bootstrap();
