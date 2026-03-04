import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { waitForDatabase } from './helpers/test-utils';

let app: INestApplication;
const PORT = process.env.PORT || '3001';
const API_URL = `http://localhost:${PORT}`;

/**
 * グローバルセットアップ：すべてのテスト実行前に1回実行
 * 共有サーバーを起動し、すべてのテストワーカーがそれを使用する
 */
export default async function globalSetup(): Promise<void> {
  console.log(`🚀 グローバルセットアップ開始 - API サーバーを起動します...`);

  try {
    // NestJS アプリケーションを作成
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Global validation pipe を適用（main.ts と同じ）
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );

    // サーバー起動
    await app.listen(PORT);
    console.log(`✅ API サーバーが起動しました: ${API_URL}`);

    // データベース接続確認
    const prisma = app.get<PrismaService>(PrismaService);
    await waitForDatabase(prisma);
    console.log(`✅ データベースが利用可能です`);

    // 環境変数にAPI URL を設定（各テストワーカーが参照）
    process.env.API_URL = API_URL;

    // グローバル変数にサーバーの情報を保存
    (global as any).__APP__ = app;

    console.log(`✅ グローバルセットアップ完了\n`);
  } catch (error) {
    console.error(`❌ グローバルセットアップ失敗:`, error);
    throw error;
  }
}
