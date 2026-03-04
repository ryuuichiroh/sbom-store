import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './filters/prisma-exception.filter';
import { HttpExceptionFilter } from './filters/http-exception.filter';

async function bootstrap() {
  // 環境変数の検証
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required');
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule);

  // CORS 設定
  const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  // グローバル ValidationPipe の設定
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 余分なプロパティを削除
      transform: true, // 型変換を有効化
    }),
  );

  // グローバル Exception Filters の設定
  // 注意: フィルタは登録順に適用される
  // 1. Prisma エラーを HTTP エラーに変換
  // 2. HTTP エラーを標準化されたレスポンスに変換
  app.useGlobalFilters(new PrismaExceptionFilter(), new HttpExceptionFilter());

  // Swagger/OpenAPI ドキュメントの設定
  const config = new DocumentBuilder()
    .setTitle('SBOM Store API')
    .setDescription(
      'SBOM（Software Bill of Materials）を保存・管理するためのREST APIバックエンドシステム',
    )
    .setVersion('1.0')
    .addTag('sboms', 'SBOM の作成・取得・更新・削除・承認管理')
    .addTag('tags', 'タグの管理')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(
    `API Documentation is available at: http://localhost:${port}/api/docs`,
  );
}
void bootstrap();
