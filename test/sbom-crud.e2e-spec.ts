import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import {
  createTestSbomData,
  createTestCycloneDxData,
  generateUuid,
} from './helpers/test-utils';

describe('SBOM CRUD API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  const API_URL = process.env.API_URL || 'http://localhost:3001';

  beforeAll(() => {
    // HTTP リクエスト用の app（グローバルサーバーのポート情報）
    app = { getHttpServer: () => API_URL } as any;
    // 各ワーカーで独自の Prisma インスタンスを作成
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    // テスト後のクリーンアップは実行
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  describe('POST /api/sboms', () => {
    it('should create a new SBOM successfully', async () => {
      const sbomData = createTestSbomData();

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body).toMatchObject({
        name: sbomData.name,
        version: sbomData.version,
        format: sbomData.format,
        approved: false,
      });
      expect(response.body.id).toBeDefined();
      expect(response.body.createdAt).toBeDefined();
      expect(response.body.updatedAt).toBeDefined();
      expect(response.body.content).toEqual(sbomData.content);
    });

    it('should create SBOM with tags', async () => {
      const tag1Name = `release-${generateUuid().substring(0, 8)}`;
      const tag2Name = `production-${generateUuid().substring(0, 8)}`;
      const sbomData = createTestSbomData({
        tags: [tag1Name, tag2Name],
      });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body.tags).toHaveLength(2);
      expect(response.body.tags).toEqual(
        expect.arrayContaining([tag1Name, tag2Name]),
      );
    });

    it('should create CycloneDX format SBOM', async () => {
      const sbomData = createTestCycloneDxData();

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body.format).toBe('cyclonedx');
      expect(response.body.content).toEqual(sbomData.content);
    });

    it('should return 409 when name+version already exists', async () => {
      const sbomData = createTestSbomData();

      // Create first SBOM
      await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      // Try to create duplicate
      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(409);

      expect(response.body.statusCode).toBe(409);
      expect(response.body.message).toContain('already exists');
    });

    it('should return 400 when name is empty', async () => {
      const sbomData = createTestSbomData({ name: '' });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toBeDefined();
    });

    it('should return 400 when version is empty', async () => {
      const sbomData = createTestSbomData({ version: '' });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should return 400 when format is invalid', async () => {
      const sbomData = createTestSbomData({ format: 'invalid' });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should return 400 when content is not an object', async () => {
      const sbomData = createTestSbomData({ content: 'not an object' });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });
  });

  describe('GET /api/sboms', () => {
    let sbomNames: string[];
    let tagName: string;

    beforeEach(async () => {
      tagName = `production-${generateUuid().substring(0, 8)}`;
      // Create test SBOMs with unique names
      sbomNames = [
        `sbom-${generateUuid().substring(0, 8)}`,
        `sbom-${generateUuid().substring(0, 8)}`,
        `sbom-${generateUuid().substring(0, 8)}`,
      ];

      await prisma.sbom.createMany({
        data: [
          {
            name: sbomNames[0],
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
          {
            name: sbomNames[1],
            version: '2.0.0',
            format: 'cyclonedx',
            content: { format: 'cyclonedx' },
            approved: true,
          },
          {
            name: sbomNames[2],
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
        ],
      });
    });

    it('should return paginated list of SBOMs', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms')
        .expect(200);

      // In parallel execution, other tests may create SBOMs and affect ordering
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.total).toBeGreaterThanOrEqual(3);
    });

    it('should support pagination with page and limit', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms?page=1&limit=2')
        .expect(200);

      // Pagination may return 0-2 items depending on total count
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data.length).toBeLessThanOrEqual(2);
      expect(response.body.total).toBeGreaterThanOrEqual(3);
    });

    it('should filter by name (partial match, case-insensitive)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/sboms?name=${sbomNames[0]}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe(sbomNames[0]);
    });

    it('should filter by approved status', async () => {
      // Filter by a specific SBOM name to isolate from other tests
      const response = await request(app.getHttpServer())
        .get(`/api/sboms?name=${sbomNames[1]}&approved=true`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].approved).toBe(true);
      expect(response.body.data[0].name).toBe(sbomNames[1]);
    });

    it('should filter by tag', async () => {
      // Create SBOM with tag
      const tag = await prisma.tag.create({ data: { name: tagName } });
      const sbom = await prisma.sbom.findFirst({
        where: { name: sbomNames[0] },
      });
      expect(sbom).not.toBeNull();
      await prisma.sbomTag.create({
        data: { sbomId: sbom!.id, tagId: tag.id },
      });

      const response = await request(app.getHttpServer())
        .get(`/api/sboms?tag=${tagName}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe(sbomNames[0]);
    });

    it('should combine multiple filters', async () => {
      // Use the unique sbom name prefix to filter only this test's data
      const commonPrefix = sbomNames[0].substring(0, 12);
      const response = await request(app.getHttpServer())
        .get(`/api/sboms?name=${commonPrefix}&approved=false`)
        .expect(200);

      expect(response.body.data.length).toBeGreaterThanOrEqual(1);
      expect(response.body.data.every((s: any) => !s.approved)).toBe(true);
    });
  });

  describe('GET /api/sboms/:name/:version', () => {
    let sbomName: string;

    beforeEach(async () => {
      sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
      await prisma.sbom.create({
        data: {
          name: sbomName,
          version: '1.0.0',
          format: 'spdx',
          content: { format: 'spdx', data: 'test' },
          approved: false,
        },
      });
    });

    it('should return SBOM by name and version', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/sboms/${sbomName}/1.0.0`)
        .expect(200);

      expect(response.body.name).toBe(sbomName);
      expect(response.body.version).toBe('1.0.0');
      expect(response.body.content).toEqual({ format: 'spdx', data: 'test' });
    });

    it('should return 404 when SBOM not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body.statusCode).toBe(404);
      expect(response.body.message).toContain('not found');
    });
  });

  describe('PUT /api/sboms/:name/:version', () => {
    let unapprovedName: string;
    let approvedName: string;

    beforeEach(async () => {
      unapprovedName = `unapproved-sbom-${generateUuid().substring(0, 8)}`;
      approvedName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      await prisma.sbom.createMany({
        data: [
          {
            name: unapprovedName,
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
          {
            name: approvedName,
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: true,
          },
        ],
      });
    });

    it('should update unapproved SBOM successfully', async () => {
      const updateData = {
        format: 'cyclonedx',
        content: { format: 'cyclonedx', updated: true },
      };

      const response = await request(app.getHttpServer())
        .put(`/api/sboms/${unapprovedName}/1.0.0`)
        .send(updateData)
        .expect(200);

      expect(response.body.format).toBe('cyclonedx');
      expect(response.body.content).toEqual(updateData.content);
      expect(response.body.updatedAt).toBeDefined();
    });

    it('should return 403 when updating approved SBOM', async () => {
      const updateData = {
        content: { format: 'spdx', updated: true },
      };

      const response = await request(app.getHttpServer())
        .put(`/api/sboms/${approvedName}/1.0.0`)
        .send(updateData)
        .expect(403);

      expect(response.body.statusCode).toBe(403);
      expect(response.body.approvedConflict).toBe(true);
      expect(response.body.message).toContain('承認済み');
    });

    it('should return 404 when SBOM not found', async () => {
      const updateData = {
        content: { format: 'spdx' },
      };

      const response = await request(app.getHttpServer())
        .put('/api/sboms/non-existent/1.0.0')
        .send(updateData)
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });
  });

  describe('DELETE /api/sboms/:name/:version', () => {
    let unapprovedName: string;
    let approvedName: string;

    beforeEach(async () => {
      unapprovedName = `unapproved-sbom-${generateUuid().substring(0, 8)}`;
      approvedName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      await prisma.sbom.createMany({
        data: [
          {
            name: unapprovedName,
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
          {
            name: approvedName,
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: true,
          },
        ],
      });
    });

    it('should delete unapproved SBOM successfully', async () => {
      await request(app.getHttpServer())
        .delete(`/api/sboms/${unapprovedName}/1.0.0`)
        .expect(204);

      // Verify deletion
      const sbom = await prisma.sbom.findFirst({
        where: { name: unapprovedName, version: '1.0.0' },
      });
      expect(sbom).toBeNull();
    });

    it('should return 403 when deleting approved SBOM', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/${approvedName}/1.0.0`)
        .expect(403);

      expect(response.body.statusCode).toBe(403);
      expect(response.body.approvedConflict).toBe(true);
      expect(response.body.message).toContain('承認済み');

      // Verify SBOM still exists
      const sbom = await prisma.sbom.findFirst({
        where: { name: approvedName, version: '1.0.0' },
      });
      expect(sbom).not.toBeNull();
    });

    it('should return 404 when SBOM not found', async () => {
      const response = await request(app.getHttpServer())
        .delete('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should cascade delete tag relationships', async () => {
      // Create SBOM with tags
      const tagName = `test-tag-${generateUuid().substring(0, 8)}`;
      const tag = await prisma.tag.create({ data: { name: tagName } });
      const sbom = await prisma.sbom.findFirst({
        where: { name: unapprovedName },
      });
      expect(sbom).not.toBeNull();
      await prisma.sbomTag.create({
        data: { sbomId: sbom!.id, tagId: tag.id },
      });

      // Delete SBOM
      await request(app.getHttpServer())
        .delete(`/api/sboms/${unapprovedName}/1.0.0`)
        .expect(204);

      // Verify tag relationship is deleted
      const sbomTag = await prisma.sbomTag.findFirst({
        where: { sbomId: sbom!.id },
      });
      expect(sbomTag).toBeNull();

      // Verify tag still exists
      const tagStillExists = await prisma.tag.findUnique({
        where: { id: tag.id },
      });
      expect(tagStillExists).not.toBeNull();
    });
  });
});
