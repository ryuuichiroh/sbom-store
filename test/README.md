# API Tests (E2E Tests)

このディレクトリには、sbom-store の REST API エンドポイントをテストする E2E テストが含まれています。

## テスト構成

### テストファイル

- `sbom-crud.e2e-spec.ts` - SBOM の CRUD 操作のテスト
  - POST /api/sboms (作成)
  - GET /api/sboms (一覧取得・フィルタリング)
  - GET /api/sboms/:name/:version (取得)
  - PUT /api/sboms/:name/:version (更新)
  - DELETE /api/sboms/:name/:version (削除)

- `sbom-approval-tags.e2e-spec.ts` - 承認とタグ管理のテスト
  - PATCH /api/sboms/:name/:version/approve (承認ステータス変更)
  - POST /api/sboms/:name/:version/tags (タグ追加)
  - DELETE /api/sboms/:name/:version/tags/:tagName (タグ削除)
  - GET /api/tags (タグ一覧取得)

- `error-handling.e2e-spec.ts` - エラーハンドリングのテスト
  - 409 Conflict (name+version 重複)
  - 403 Forbidden (承認済み SBOM の保護)
  - 404 Not Found (存在しない SBOM)
  - 400 Bad Request (バリデーションエラー)

### ヘルパー関数

- `helpers/test-utils.ts` - テスト用のユーティリティ関数
  - `cleanupDatabase()` - データベースのクリーンアップ
  - `createTestSbomData()` - テスト用 SPDX SBOM データの生成
  - `createTestCycloneDxData()` - テスト用 CycloneDX SBOM データの生成
  - `waitForDatabase()` - データベース接続の待機

## テスト環境のセットアップ

### 1. テスト用データベースの起動

```bash
# Docker Compose でテスト用 PostgreSQL を起動
docker compose -f docker-compose.test.yml up -d

# データベースが起動するまで待つ
docker compose -f docker-compose.test.yml ps
```

### 2. 環境変数の設定

`.env.test` ファイルが自動的に使用されます。必要に応じて編集してください。

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test"
PORT=3001
CORS_ORIGIN="http://localhost:5173"
```

### 3. マイグレーションの適用

```bash
# テスト用データベースにマイグレーションを適用
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test" npm run prisma:migrate
```

## テストの実行

### すべての E2E テストを実行

```bash
npm run test:e2e
```

### 特定のテストファイルを実行

```bash
# CRUD テストのみ
npm run test:e2e -- sbom-crud.e2e-spec.ts

# 承認・タグ管理テストのみ
npm run test:e2e -- sbom-approval-tags.e2e-spec.ts

# エラーハンドリングテストのみ
npm run test:e2e -- error-handling.e2e-spec.ts
```

### Watch モードで実行

```bash
npm run test:e2e -- --watch
```

### カバレッジレポート付きで実行

```bash
npm run test:e2e -- --coverage
```

## テストの仕組み

### データベースのクリーンアップ

各テストの前後で `cleanupDatabase()` を呼び出し、データベースを初期状態に戻します。

```typescript
beforeEach(async () => {
  await cleanupDatabase(prisma);
});
```

### テストデータの作成

`createTestSbomData()` や `createTestCycloneDxData()` を使用して、テスト用のデータを生成します。

```typescript
const sbomData = createTestSbomData({
  name: 'custom-name',
  version: '2.0.0',
  tags: ['tag1', 'tag2'],
});
```

### API リクエストのテスト

`supertest` を使用して、実際の HTTP リクエストを送信し、レスポンスを検証します。

```typescript
const response = await request(app.getHttpServer())
  .post('/api/sboms')
  .send(sbomData)
  .expect(201);

expect(response.body.name).toBe(sbomData.name);
```

## トラブルシューティング

### データベース接続エラー

```
Database not available after 10 retries
```

**解決方法:**
1. テスト用データベースが起動しているか確認
   ```bash
   docker compose -f docker-compose.test.yml ps
   ```
2. ポート 5433 が使用可能か確認
3. DATABASE_URL が正しいか確認

### マイグレーションエラー

```
Error: P3009: migrate found failed migrations
```

**解決方法:**
1. テスト用データベースをリセット
   ```bash
   docker compose -f docker-compose.test.yml down -v
   docker compose -f docker-compose.test.yml up -d
   ```
2. マイグレーションを再適用
   ```bash
   DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test" npm run prisma:migrate
   ```

### テストがタイムアウトする

**解決方法:**
1. データベースの接続が遅い場合、`waitForDatabase()` のタイムアウトを増やす
2. テストのタイムアウト設定を増やす
   ```typescript
   jest.setTimeout(30000); // 30秒
   ```

## CI/CD での実行

GitHub Actions などの CI 環境では、以下のように実行します:

```yaml
- name: Start test database
  run: docker compose -f docker-compose.test.yml up -d

- name: Wait for database
  run: sleep 5

- name: Run migrations
  run: DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test" npm run prisma:migrate

- name: Run E2E tests
  run: npm run test:e2e

- name: Stop test database
  run: docker compose -f docker-compose.test.yml down -v
```

## テストカバレッジ

現在のテストカバレッジ:

- ✅ SBOM CRUD 操作 (作成、取得、更新、削除)
- ✅ ページネーションとフィルタリング
- ✅ 承認ステータス管理
- ✅ タグの追加・削除
- ✅ エラーハンドリング (409, 403, 404, 400)
- ✅ バリデーション
- ✅ 承認済み SBOM の保護
- ✅ カスケード削除

## 参考資料

- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
- [Supertest](https://github.com/ladjs/supertest)
- [Jest](https://jestjs.io/)
- [Prisma Testing](https://www.prisma.io/docs/guides/testing)
