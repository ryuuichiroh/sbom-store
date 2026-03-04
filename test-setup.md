# E2E テストセットアップガイド

このガイドでは、sbom-store の E2E テストを実行するための環境セットアップ手順を説明します。

## 前提条件

- Node.js (v18 以上)
- Docker Desktop (Windows)
- WSL2 (Docker 実行用)

## セットアップ手順

### 1. テスト用データベースの起動

Windows では Docker を WSL 経由で実行します:

```bash
# WSL 経由で Docker Compose を起動
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml up -d"
```

**注意**: `YOUR_USERNAME` を実際のユーザー名に置き換えてください。

データベースが起動したことを確認:

```bash
wsl bash -c "docker ps --filter name=sbom-store-postgres-test"
```

以下のような出力が表示されれば成功です:

```
CONTAINER ID   IMAGE          COMMAND                  CREATED         STATUS         PORTS                    NAMES
xxxxxxxxxxxxx  postgres:15    "docker-entrypoint.s…"   X seconds ago   Up X seconds   0.0.0.0:5433->5432/tcp   sbom-store-postgres-test
```

### 2. 環境変数の確認

`test/.env.test` ファイルが存在することを確認してください。存在しない場合は作成します:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test"
PORT=3001
CORS_ORIGIN="http://localhost:5173"
```

### 3. Prisma Client の生成

```bash
npm run prisma:generate
```

### 4. マイグレーションの適用

テスト用データベースにマイグレーションを適用します:

**Windows Command Prompt:**
```cmd
set DATABASE_URL=postgresql://postgres:postgres@localhost:5433/sbom_store_test && npm run prisma:migrate
```

**PowerShell:**
```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test"; npm run prisma:migrate
```

### 5. E2E テストの実行

すべてのテストを実行:

```bash
npm run test:e2e
```

特定のテストファイルのみ実行:

```bash
# CRUD テスト
npm run test:e2e -- sbom-crud.e2e-spec.ts

# 承認・タグ管理テスト
npm run test:e2e -- sbom-approval-tags.e2e-spec.ts

# エラーハンドリングテスト
npm run test:e2e -- error-handling.e2e-spec.ts
```

## テスト後のクリーンアップ

テスト用データベースを停止・削除:

```bash
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml down -v"
```

`-v` オプションでボリュームも削除されます。

## トラブルシューティング

### データベース接続エラー

**エラー:**
```
Database not available after 10 retries
```

**解決方法:**

1. Docker Desktop が起動しているか確認
2. テスト用データベースが起動しているか確認:
   ```bash
   wsl bash -c "docker ps"
   ```
3. ポート 5433 が使用可能か確認:
   ```bash
   netstat -ano | findstr :5433
   ```
4. データベースを再起動:
   ```bash
   wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml restart"
   ```

### マイグレーションエラー

**エラー:**
```
Error: P3009: migrate found failed migrations
```

**解決方法:**

データベースをリセットして再作成:

```bash
# データベースを停止・削除
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml down -v"

# データベースを再起動
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml up -d"

# 少し待つ
timeout /t 5

# マイグレーションを再適用
set DATABASE_URL=postgresql://postgres:postgres@localhost:5433/sbom_store_test && npm run prisma:migrate
```

### テストがタイムアウトする

**解決方法:**

1. データベースの起動を待つ:
   ```bash
   timeout /t 10
   ```

2. Jest のタイムアウトを増やす (test/jest-e2e.json):
   ```json
   {
     "testTimeout": 30000
   }
   ```

### ポート競合エラー

**エラー:**
```
Error: bind: address already in use
```

**解決方法:**

1. ポート 5433 を使用しているプロセスを確認:
   ```bash
   netstat -ano | findstr :5433
   ```

2. プロセスを終了するか、docker-compose.test.yml のポートを変更:
   ```yaml
   ports:
     - "5434:5432"  # 5433 から 5434 に変更
   ```

   その場合、.env.test の DATABASE_URL も更新:
   ```env
   DATABASE_URL="postgresql://postgres:postgres@localhost:5434/sbom_store_test"
   ```

## CI/CD での実行例

GitHub Actions での実行例:

```yaml
name: E2E Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: sbom_store_test
        ports:
          - 5433:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Generate Prisma Client
        run: npm run prisma:generate
      
      - name: Run migrations
        run: npm run prisma:migrate
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5433/sbom_store_test
      
      - name: Run E2E tests
        run: npm run test:e2e
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5433/sbom_store_test
```

## テストカバレッジ

実装済みのテスト:

### SBOM CRUD (sbom-crud.e2e-spec.ts)
- ✅ POST /api/sboms - SBOM 作成
  - 正常系: SPDX/CycloneDX 形式
  - タグ付き作成
  - 異常系: 重複、バリデーションエラー
- ✅ GET /api/sboms - 一覧取得
  - ページネーション
  - フィルタリング (name, tag, approved)
- ✅ GET /api/sboms/:name/:version - 取得
- ✅ PUT /api/sboms/:name/:version - 更新
  - 承認保護のテスト
- ✅ DELETE /api/sboms/:name/:version - 削除
  - 承認保護のテスト
  - カスケード削除のテスト

### 承認・タグ管理 (sbom-approval-tags.e2e-spec.ts)
- ✅ PATCH /api/sboms/:name/:version/approve - 承認ステータス変更
- ✅ POST /api/sboms/:name/:version/tags - タグ追加
  - タグの自動作成
  - 既存タグの再利用
- ✅ DELETE /api/sboms/:name/:version/tags/:tagName - タグ削除
- ✅ GET /api/tags - タグ一覧取得
- ✅ 統合テスト: 承認とタグの組み合わせ

### エラーハンドリング (error-handling.e2e-spec.ts)
- ✅ 409 Conflict - name+version 重複
- ✅ 403 Forbidden - 承認済み SBOM の保護
  - approvedConflict フラグのテスト
- ✅ 404 Not Found - 存在しない SBOM
- ✅ 400 Bad Request - バリデーションエラー
  - 各フィールドのバリデーション
- ✅ エッジケース
  - 特殊文字
  - 長い名前
  - 大きなコンテンツ

## 次のステップ

テストが正常に動作することを確認したら:

1. ユニットテストも実行して全体の動作を確認:
   ```bash
   npm run test
   ```

2. カバレッジレポートを生成:
   ```bash
   npm run test:cov
   npm run test:e2e -- --coverage
   ```

3. 開発サーバーを起動して手動テスト:
   ```bash
   npm run start:dev
   ```
