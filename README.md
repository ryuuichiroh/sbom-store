# sbom-store

[![NestJS](https://img.shields.io/badge/NestJS-11.x-E0234E?logo=nestjs)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.x-2D3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

SBOM（Software Bill of Materials）をサーバーサイドで保存・管理するための REST API バックエンドシステムです。

## 概要

sbom-store は、sbom-editor で編集した SBOM を永続化し、タグによる分類、承認保護機能を提供します。NestJS フレームワークと Prisma ORM を使用し、PostgreSQL データベースに SBOM を保存します。

### 主要機能

- **SBOM の永続化**: name と version の組み合わせで SBOM を一意に管理
- **タグによる分類**: 複数のタグを SBOM に付与し、柔軟に分類・検索
- **承認保護**: 承認済み SBOM の誤った変更・削除を防止
- **REST API**: sbom-editor との疎結合な連携を実現
- **CORS サポート**: ブラウザからの直接アクセスに対応

## 技術スタック

- **フレームワーク**: NestJS 11.x
- **ORM**: Prisma 6.x
- **データベース**: PostgreSQL 15
- **言語**: TypeScript 5.x
- **テスト**: Jest, Supertest

## セットアップ

### 前提条件

- Node.js 18.x 以上
- npm または yarn
- Docker と Docker Compose（開発環境用）
- PostgreSQL 15（Docker を使用しない場合）

### インストール手順

1. **リポジトリのクローン**

```bash
git clone <repository-url>
cd sbom-store
```

2. **依存パッケージのインストール**

```bash
npm install
```

3. **環境変数の設定**

`.env.example` をコピーして `.env` ファイルを作成し、必要に応じて編集します。

```bash
cp .env.example .env
```

4. **データベースの起動（Docker を使用する場合）**

```bash
docker compose up -d
```

データベースが起動するまで数秒待ちます。ヘルスチェックで確認できます。

```bash
docker compose ps
```

5. **Prisma マイグレーションの実行**

```bash
npm run prisma:migrate
```

初回実行時はマイグレーション名を入力するよう求められます（例: "init"）。

6. **Prisma Client の生成**

```bash
npm run prisma:generate
```

### 開発サーバーの起動

```bash
npm run start:dev
```

サーバーは `http://localhost:3000` で起動します。

## 環境変数

`.env` ファイルで以下の環境変数を設定します。

| 変数名 | 説明 | デフォルト値 | 必須 |
|--------|------|-------------|------|
| `DATABASE_URL` | PostgreSQL 接続文字列 | - | ✓ |
| `PORT` | サーバーポート番号 | 3000 | - |
| `CORS_ORIGIN` | CORS で許可するオリジン | http://localhost:5173 | - |

### DATABASE_URL の形式

```
postgresql://[user]:[password]@[host]:[port]/[database]
```

**例**:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sbom_store"
```

### CORS_ORIGIN の設定

sbom-editor のオリジンを指定します。開発環境では通常 `http://localhost:5173` です。

```
CORS_ORIGIN="http://localhost:5173"
```

複数のオリジンを許可する場合は、コード内で配列として設定する必要があります。

## 開発

### 利用可能なスクリプト

| コマンド | 説明 |
|---------|------|
| `npm run start` | 本番モードでサーバーを起動 |
| `npm run start:dev` | 開発モード（ホットリロード）でサーバーを起動 |
| `npm run start:debug` | デバッグモードでサーバーを起動 |
| `npm run build` | プロジェクトをビルド |
| `npm run format` | コードを Prettier でフォーマット |
| `npm run lint` | ESLint でコードをチェック・修正 |

### Prisma 関連コマンド

| コマンド | 説明 |
|---------|------|
| `npm run prisma:generate` | Prisma Client を生成 |
| `npm run prisma:migrate` | マイグレーションを作成・適用 |
| `npx prisma studio` | Prisma Studio（GUI）を起動 |
| `npx prisma migrate reset` | データベースをリセット（開発環境のみ） |

### データベース管理

**Prisma Studio でデータを確認**:
```bash
npx prisma studio
```

ブラウザで `http://localhost:5555` が開き、データベースの内容を GUI で確認・編集できます。

**マイグレーションの作成**:
```bash
npm run prisma:migrate
```

スキーマを変更した後、このコマンドでマイグレーションを生成・適用します。

## テスト

### ユニットテスト

```bash
# すべてのユニットテストを実行
npm run test

# watch モードで実行
npm run test:watch

# カバレッジレポートを生成
npm run test:cov
```

### API テスト（E2E テスト）

API テストは実際の PostgreSQL データベースに接続して実行されます。

**前提条件**:
- テスト用データベースが起動していること
- `DATABASE_URL` がテスト用データベースを指していること（または別の環境変数を使用）

```bash
# API テストを実行
npm run test:e2e
```

**テスト用データベースのセットアップ**:

`docker-compose.test.yml` を使用してテスト用データベースを起動できます。

```bash
docker compose -f docker-compose.test.yml up -d
```

テスト用データベースの接続文字列:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/sbom_store_test"
```

### すべてのテストを実行

```bash
npm run test && npm run test:e2e
```

## API エンドポイント

### SBOM 管理

| メソッド | エンドポイント | 説明 |
|---------|---------------|------|
| POST | `/api/sboms` | SBOM を新規作成 |
| GET | `/api/sboms` | SBOM 一覧を取得（ページネーション・フィルタリング） |
| GET | `/api/sboms/:name/:version` | 特定の SBOM を取得 |
| PUT | `/api/sboms/:name/:version` | SBOM を更新（未承認のみ） |
| DELETE | `/api/sboms/:name/:version` | SBOM を削除（未承認のみ） |

### 承認管理

| メソッド | エンドポイント | 説明 |
|---------|---------------|------|
| PATCH | `/api/sboms/:name/:version/approve` | 承認ステータスを変更 |

### タグ管理

| メソッド | エンドポイント | 説明 |
|---------|---------------|------|
| POST | `/api/sboms/:name/:version/tags` | SBOM にタグを追加 |
| DELETE | `/api/sboms/:name/:version/tags/:tagName` | SBOM からタグを削除 |
| GET | `/api/tags` | すべてのタグを取得 |

詳細な API 仕様については、API ドキュメントを参照してください。

## プロジェクト構造

```
sbom-store/
├── prisma/
│   ├── schema.prisma          # Prisma スキーマ定義
│   └── migrations/            # マイグレーションファイル
├── src/
│   ├── main.ts                # アプリケーションエントリーポイント
│   ├── app.module.ts          # ルートモジュール
│   ├── prisma/                # Prisma モジュール
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts
│   ├── sbom/                  # SBOM モジュール
│   │   ├── sbom.module.ts
│   │   ├── sbom.controller.ts
│   │   ├── sbom.service.ts
│   │   └── dto/               # Data Transfer Objects
│   └── tag/                   # タグモジュール
│       ├── tag.module.ts
│       ├── tag.controller.ts
│       └── tag.service.ts
├── test/                      # E2E テスト
├── .env.example               # 環境変数のサンプル
├── docker-compose.yml         # 開発用 Docker Compose
└── package.json
```

## トラブルシューティング

### データベース接続エラー

**エラー**: `Can't reach database server`

**解決方法**:
1. PostgreSQL が起動しているか確認
   ```bash
   docker compose ps
   ```
2. `DATABASE_URL` が正しいか確認
3. ファイアウォールでポート 5432 が開いているか確認

### マイグレーションエラー

**エラー**: `Migration failed`

**解決方法**:
1. データベースをリセット（開発環境のみ）
   ```bash
   npx prisma migrate reset
   ```
2. マイグレーションを再実行
   ```bash
   npm run prisma:migrate
   ```

### ポート競合エラー

**エラー**: `Port 3000 is already in use`

**解決方法**:
1. `.env` ファイルで別のポートを指定
   ```
   PORT=3001
   ```
2. または、既存のプロセスを終了

## Contributing

コントリビューションを歓迎します！

1. このリポジトリをフォーク
2. フィーチャーブランチを作成 (`git checkout -b feature/amazing-feature`)
3. 変更をコミット (`git commit -m 'Add some amazing feature'`)
4. ブランチにプッシュ (`git push origin feature/amazing-feature`)
5. プルリクエストを作成

バグ報告や機能要望は [Issues](https://github.com/ryuuichiroh/sbom-store/issues) からお願いします。

## Links

- [Issues](https://github.com/ryuuichiroh/sbom-store/issues) - バグ報告・機能要望
- [Releases](https://github.com/ryuuichiroh/sbom-store/releases) - リリース履歴

## ライセンス

Apache License 2.0

## 関連プロジェクト

- [sbom-editor](../sbom-editor): SBOM を編集するためのフロントエンドアプリケーション
