import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * UUID を生成
 */
export function generateUuid(): string {
  return randomUUID();
}

/**
 * テストデータベースのクリーンアップ
 * 各テストの前後でデータベースをクリーンな状態にする
 */
export async function cleanupDatabase(prisma: PrismaClient): Promise<void> {
  // 中間テーブルから削除（外部キー制約のため）
  await prisma.sbomTag.deleteMany();
  // タグを削除
  await prisma.tag.deleteMany();
  // SBOM を削除
  await prisma.sbom.deleteMany();
}

/**
 * テスト用の SBOM データを作成
 */
export function createTestSbomData(overrides?: Partial<any>) {
  return {
    name: `test-sbom-${generateUuid().substring(0, 8)}`,
    version: '1.0.0',
    format: 'spdx',
    content: {
      format: 'spdx',
      spdxVersion: 'SPDX-2.3',
      dataLicense: 'CC0-1.0',
      SPDXID: 'SPDXRef-DOCUMENT',
      name: 'Test SBOM',
      documentNamespace: 'https://example.com/test',
      creationInfo: {
        created: '2024-01-01T00:00:00Z',
        creators: ['Tool: test'],
      },
      packages: [],
    },
    ...overrides,
  };
}

/**
 * テスト用の CycloneDX SBOM データを作成
 */
export function createTestCycloneDxData(overrides?: Partial<any>) {
  return {
    name: `test-cyclonedx-${generateUuid().substring(0, 8)}`,
    version: '1.0.0',
    format: 'cyclonedx',
    content: {
      format: 'cyclonedx',
      bomFormat: 'CycloneDX',
      specVersion: '1.4',
      version: 1,
      metadata: {
        timestamp: '2024-01-01T00:00:00Z',
        tools: [{ name: 'test' }],
      },
      components: [],
    },
    ...overrides,
  };
}

/**
 * テスト用のタグ配列を作成
 */
export function createTestTags(count: number = 3): string[] {
  return Array.from({ length: count }, (_, i) => `tag-${i + 1}`);
}

/**
 * データベース接続の待機
 * テスト開始前にデータベースが利用可能になるまで待つ
 */
export async function waitForDatabase(
  prisma: PrismaClient,
  maxRetries: number = 10,
  delayMs: number = 1000,
): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return;
    } catch (error) {
      if (i === maxRetries - 1) {
        throw new Error(
          `Database not available after ${maxRetries} retries: ${error.message}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
