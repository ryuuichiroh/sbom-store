# E2E テスト クイックスタートガイド

## 最速で E2E テストを実行する方法

### オプション 1: バッチスクリプトを使用 (推奨)

```bash
run-e2e-tests.bat
```

このスクリプトは以下を自動的に実行します:
1. テスト用データベースの起動確認・起動
2. Prisma Client の生成
3. マイグレーションの適用
4. E2E テストの実行

### オプション 2: 手動実行

#### ステップ 1: データベース起動

現在のディレクトリパスを確認:
```bash
cd
```

出力例: `C:\Users\r00493981\Desktop\sbom-manager\sbom-store`

このパスを WSL 形式に変換して Docker を起動:
```bash
wsl bash -c "cd /mnt/c/Users/r00493981/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml up -d"
```

#### ステップ 2: Prisma セットアップ

```bash
npm run prisma:generate
```

#### ステップ 3: マイグレーション

```bash
set DATABASE_URL=postgresql://postgres:postgres@localhost:5433/sbom_store_test && npm run prisma:migrate
```

#### ステップ 4: テスト実行

```bash
npm run test:e2e
```

## テスト結果の確認

成功時の出力例:
```
PASS  test/sbom-crud.e2e-spec.ts
PASS  test/sbom-approval-tags.e2e-spec.ts
PASS  test/error-handling.e2e-spec.ts

Test Suites: 3 passed, 3 total
Tests:       78 passed, 78 total
```

## トラブルシューティング

### データベース接続エラー

```bash
# データベースの状態確認
wsl bash -c "docker ps --filter name=sbom-store-postgres-test"

# データベース再起動
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml restart"
```

### マイグレーションエラー

```bash
# データベースをリセット
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml down -v"
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml up -d"

# 10秒待機
timeout /t 10

# マイグレーション再実行
set DATABASE_URL=postgresql://postgres:postgres@localhost:5433/sbom_store_test && npm run prisma:migrate
```

## テスト後のクリーンアップ

```bash
wsl bash -c "cd /mnt/c/Users/YOUR_USERNAME/Desktop/sbom-manager/sbom-store && docker compose -f docker-compose.test.yml down -v"
```

## 詳細情報

- [TEST_IMPLEMENTATION_SUMMARY.md](TEST_IMPLEMENTATION_SUMMARY.md) - 実装の詳細
- [test-setup.md](test-setup.md) - 詳細なセットアップ手順
- [test/README.md](test/README.md) - テストの詳細ガイド
