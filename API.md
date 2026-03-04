# SBOM Store API ドキュメント

## 概要

SBOM Store は、SBOM（Software Bill of Materials）を保存・管理するための REST API バックエンドシステムです。

**ベース URL**: `http://localhost:3000`

**対話的なドキュメント**: `http://localhost:3000/api/docs` (Swagger UI)

## 認証

現在のバージョンでは認証は実装されていません。

## エラーレスポンス

すべてのエラーレスポンスは以下の形式で返されます：

```json
{
  "statusCode": 400,
  "message": "エラーメッセージ",
  "approvedConflict": true  // 承認済み SBOM の保護エラーの場合のみ
}
```

### エラーコード

- **400 Bad Request**: 入力バリデーションエラー
- **403 Forbidden**: 承認済み SBOM への更新・削除の試み
- **404 Not Found**: 指定されたリソースが見つからない
- **409 Conflict**: name と version の組み合わせが既に存在
- **500 Internal Server Error**: サーバー内部エラー

## エンドポイント

### SBOM 管理

#### POST /api/sboms

新しい SBOM を作成します。

**リクエストボディ**:
```json
{
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": {
    "format": "spdx",
    "spdxVersion": "SPDX-2.3",
    "dataLicense": "CC0-1.0",
    "SPDXID": "SPDXRef-DOCUMENT",
    "name": "my-application",
    "documentNamespace": "https://example.com/my-application-1.0.0",
    "creationInfo": {
      "created": "2024-01-01T00:00:00Z",
      "creators": ["Tool: sbom-editor"]
    },
    "packages": []
  },
  "tags": ["production", "release-2024Q1"]
}
```

**レスポンス** (201 Created):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": { ... },
  "approved": false,
  "tags": [
    { "id": "tag-id-1", "name": "production" },
    { "id": "tag-id-2", "name": "release-2024Q1" }
  ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**エラーレスポンス**:
- 400: 入力バリデーションエラー
- 409: name と version の組み合わせが既に存在

---

#### GET /api/sboms

SBOM 一覧を取得します（ページネーション・フィルタリング対応）。

**クエリパラメータ**:
- `page` (optional): ページ番号（デフォルト: 1）
- `limit` (optional): 1ページあたりの取得件数（デフォルト: 20、最大: 100）
- `tag` (optional): タグ名でフィルタリング（完全一致）
- `name` (optional): SBOM 名で部分一致検索（大文字小文字を区別しない）
- `approved` (optional): 承認状態でフィルタリング（true/false）

**例**: `GET /api/sboms?page=1&limit=20&tag=production&approved=true`

**レスポンス** (200 OK):
```json
{
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "my-application",
      "version": "1.0.0",
      "format": "spdx",
      "content": { ... },
      "approved": true,
      "tags": [
        { "id": "tag-id", "name": "production" }
      ],
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 1
}
```

---

#### GET /api/sboms/:name/:version

特定の SBOM を取得します。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン

**例**: `GET /api/sboms/my-application/1.0.0`

**レスポンス** (200 OK):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": { ... },
  "approved": false,
  "tags": [
    { "id": "tag-id", "name": "production" }
  ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**エラーレスポンス**:
- 404: 指定された SBOM が見つからない

---

#### PUT /api/sboms/:name/:version

SBOM を更新します（未承認の SBOM のみ）。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン

**リクエストボディ**:
```json
{
  "format": "cyclonedx",
  "content": {
    "format": "cyclonedx",
    "bomFormat": "CycloneDX",
    "specVersion": "1.4",
    "version": 1,
    "components": []
  }
}
```

**レスポンス** (200 OK):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "cyclonedx",
  "content": { ... },
  "approved": false,
  "tags": [],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T01:00:00.000Z"
}
```

**エラーレスポンス**:
- 403: 承認済みの SBOM は更新できません（`approvedConflict: true`）
- 404: 指定された SBOM が見つからない

---

#### DELETE /api/sboms/:name/:version

SBOM を削除します（未承認の SBOM のみ）。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン

**例**: `DELETE /api/sboms/my-application/1.0.0`

**レスポンス** (204 No Content)

**エラーレスポンス**:
- 403: 承認済みの SBOM は削除できません（`approvedConflict: true`）
- 404: 指定された SBOM が見つからない

---

### 承認管理

#### PATCH /api/sboms/:name/:version/approve

SBOM の承認ステータスを変更します。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン

**リクエストボディ**:
```json
{
  "approved": true
}
```

**レスポンス** (200 OK):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": { ... },
  "approved": true,
  "tags": [],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**エラーレスポンス**:
- 404: 指定された SBOM が見つからない

---

### タグ管理

#### POST /api/sboms/:name/:version/tags

SBOM にタグを追加します。存在しないタグは自動的に作成されます。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン

**リクエストボディ**:
```json
{
  "tags": ["production", "release-2024Q1"]
}
```

**レスポンス** (200 OK):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": { ... },
  "approved": false,
  "tags": [
    { "id": "tag-id-1", "name": "production" },
    { "id": "tag-id-2", "name": "release-2024Q1" }
  ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**エラーレスポンス**:
- 404: 指定された SBOM が見つからない

---

#### DELETE /api/sboms/:name/:version/tags/:tagName

SBOM からタグを削除します。

**パスパラメータ**:
- `name`: SBOM の名前
- `version`: SBOM のバージョン
- `tagName`: 削除するタグの名前

**例**: `DELETE /api/sboms/my-application/1.0.0/tags/production`

**レスポンス** (200 OK):
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "my-application",
  "version": "1.0.0",
  "format": "spdx",
  "content": { ... },
  "approved": false,
  "tags": [],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**エラーレスポンス**:
- 404: 指定された SBOM が見つからない

---

#### GET /api/tags

システムに登録されているすべてのタグを取得します。

**レスポンス** (200 OK):
```json
[
  {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "production"
  },
  {
    "id": "123e4567-e89b-12d3-a456-426614174001",
    "name": "release-2024Q1"
  }
]
```

---

## 承認済み SBOM の保護

承認済み（`approved: true`）の SBOM は、誤った変更や削除を防ぐために保護されています。

### 保護される操作

- **PUT /api/sboms/:name/:version**: 承認済み SBOM の更新
- **DELETE /api/sboms/:name/:version**: 承認済み SBOM の削除

### エラーレスポンス

承認済み SBOM への更新・削除を試みると、以下のエラーが返されます：

```json
{
  "statusCode": 403,
  "message": "この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。",
  "approvedConflict": true
}
```

`approvedConflict: true` フラグを検知することで、クライアント側で適切なメッセージを表示できます。

### 承認ステータスの変更

承認ステータス自体は、**PATCH /api/sboms/:name/:version/approve** エンドポイントを使用していつでも変更できます。

---

## 使用例

### SBOM の作成から承認までのワークフロー

```bash
# 1. SBOM を作成
curl -X POST http://localhost:3000/api/sboms \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-app",
    "version": "1.0.0",
    "format": "spdx",
    "content": {...},
    "tags": ["development"]
  }'

# 2. タグを追加
curl -X POST http://localhost:3000/api/sboms/my-app/1.0.0/tags \
  -H "Content-Type: application/json" \
  -d '{"tags": ["reviewed"]}'

# 3. SBOM を承認
curl -X PATCH http://localhost:3000/api/sboms/my-app/1.0.0/approve \
  -H "Content-Type: application/json" \
  -d '{"approved": true}'

# 4. 承認済み SBOM の一覧を取得
curl http://localhost:3000/api/sboms?approved=true
```

---

## CORS 設定

CORS（Cross-Origin Resource Sharing）は有効化されています。

- **デフォルト**: `http://localhost:5173` からのリクエストを許可
- **カスタマイズ**: `CORS_ORIGIN` 環境変数で許可するオリジンを設定可能

---

## 対話的なドキュメント

より詳細な情報や実際にリクエストを試すには、Swagger UI をご利用ください：

**URL**: http://localhost:3000/api/docs

Swagger UI では以下が可能です：
- すべてのエンドポイントの詳細な説明
- リクエスト・レスポンスのスキーマ
- 実際の API リクエストの実行
- エラーレスポンスの例
