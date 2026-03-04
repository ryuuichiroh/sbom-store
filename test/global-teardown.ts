/**
 * グローバルテアダウン：すべてのテスト実行後に1回実行
 * 共有サーバーをシャットダウンする
 */
import { PrismaClient } from '@prisma/client';
import { cleanupDatabase } from './helpers/test-utils';

export default async function globalTeardown(): Promise<void> {
  console.log(
    `\n🛑 グローバルテアダウン開始 - API サーバーをシャットダウンします...`,
  );

  try {
    // All tests have finished. Safe to clean the database once here.
    const prisma = new PrismaClient();
    await cleanupDatabase(prisma);
    await prisma.$disconnect();

    const app = (global as any).__APP__;

    if (app) {
      await app.close();
      console.log(`✅ API サーバーをシャットダウンしました`);
    } else {
      console.warn(`⚠️  シャットダウンするアプリケーションが見つかりません`);
    }

    console.log(`✅ グローバルテアダウン完了\n`);
  } catch (error) {
    console.error(`❌ グローバルテアダウン失敗:`, error);
    throw error;
  }
}
