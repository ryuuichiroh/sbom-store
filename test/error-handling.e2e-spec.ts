import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestSbomData, generateUuid } from './helpers/test-utils';

describe('Error Handling (e2e)', () => {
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

  describe('409 Conflict Error', () => {
    it('should return 409 with proper message when name+version exists', async () => {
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

      expect(response.body).toMatchObject({
        statusCode: 409,
        message: expect.stringContaining('already exists'),
      });
      expect(response.body.message).toContain(sbomData.name);
      expect(response.body.message).toContain(sbomData.version);
    });

    it('should not have approvedConflict flag for 409 errors', async () => {
      const sbomData = createTestSbomData();

      await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(409);

      expect(response.body.approvedConflict).toBeUndefined();
    });
  });

  describe('403 Forbidden Error with approvedConflict', () => {
    let approvedSbomName: string;
    let approvedSbomVersion: string;

    beforeEach(async () => {
      approvedSbomName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      approvedSbomVersion = '1.0.0';
      await prisma.sbom.create({
        data: {
          name: approvedSbomName,
          version: approvedSbomVersion,
          format: 'spdx',
          content: { format: 'spdx' },
          approved: true,
        },
      });
    });

    it('should return 403 with approvedConflict=true when updating approved SBOM', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/sboms/${approvedSbomName}/${approvedSbomVersion}`)
        .send({ content: { format: 'spdx', updated: true } })
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        approvedConflict: true,
      });
      expect(response.body.message).toContain('承認済み');
      expect(response.body.message).toContain('更新できません');
    });

    it('should return 403 with approvedConflict=true when deleting approved SBOM', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/${approvedSbomName}/${approvedSbomVersion}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        approvedConflict: true,
      });
      expect(response.body.message).toContain('承認済み');
      expect(response.body.message).toContain('削除できません');
    });

    it('should include guidance message for approved conflict', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/sboms/${approvedSbomName}/${approvedSbomVersion}`)
        .send({ content: { format: 'spdx' } })
        .expect(403);

      expect(response.body.message).toMatch(
        /別の名前|別のバージョン|保存してください/,
      );
    });
  });

  describe('404 Not Found Error', () => {
    it('should return 404 when getting non-existent SBOM', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
      });
      expect(response.body.message).toContain('not found');
    });

    it('should return 404 when updating non-existent SBOM', async () => {
      const response = await request(app.getHttpServer())
        .put('/api/sboms/non-existent/1.0.0')
        .send({ content: { format: 'spdx' } })
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should return 404 when deleting non-existent SBOM', async () => {
      const response = await request(app.getHttpServer())
        .delete('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should return 404 when changing approval of non-existent SBOM', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/sboms/non-existent/1.0.0/approve')
        .send({ approved: true })
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should return 404 when adding tags to non-existent SBOM', async () => {
      const tagName = `tag-${generateUuid().substring(0, 8)}`;
      const response = await request(app.getHttpServer())
        .post('/api/sboms/non-existent/1.0.0/tags')
        .send({ tags: [tagName] })
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should return 404 when removing tag from non-existent SBOM', async () => {
      const tagName = `tag-${generateUuid().substring(0, 8)}`;
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/non-existent/1.0.0/tags/${tagName}`)
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should not have approvedConflict flag for 404 errors', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body.approvedConflict).toBeUndefined();
    });
  });

  describe('400 Bad Request Error', () => {
    describe('Validation errors for SBOM creation', () => {
      it('should return 400 when name is missing', async () => {
        const sbomData = createTestSbomData();
        delete sbomData.name;

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
        expect(response.body.message).toBeDefined();
      });

      it('should return 400 when name is empty string', async () => {
        const sbomData = createTestSbomData({ name: '' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when name is whitespace only', async () => {
        const sbomData = createTestSbomData({ name: '   ' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when version is missing', async () => {
        const sbomData = createTestSbomData();
        delete sbomData.version;

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when version is empty string', async () => {
        const sbomData = createTestSbomData({ version: '' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when format is invalid', async () => {
        const sbomData = createTestSbomData({ format: 'invalid-format' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
        expect(response.body.message).toBeDefined();
      });

      it('should return 400 when format is missing', async () => {
        const sbomData = createTestSbomData();
        delete sbomData.format;

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when content is not an object', async () => {
        const sbomData = createTestSbomData({ content: 'not-an-object' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when content is missing', async () => {
        const sbomData = createTestSbomData();
        delete sbomData.content;

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when tags is not an array', async () => {
        const sbomData = createTestSbomData({ tags: 'not-an-array' });

        const response = await request(app.getHttpServer())
          .post('/api/sboms')
          .send(sbomData)
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });
    });

    describe('Validation errors for approval update', () => {
      let sbomName: string;
      let sbomVersion: string;

      beforeEach(async () => {
        sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
        sbomVersion = '1.0.0';
        await prisma.sbom.create({
          data: {
            name: sbomName,
            version: sbomVersion,
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
        });
      });

      it('should return 400 when approved field is missing', async () => {
        const response = await request(app.getHttpServer())
          .patch(`/api/sboms/${sbomName}/${sbomVersion}/approve`)
          .send({})
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when approved is not a boolean', async () => {
        const response = await request(app.getHttpServer())
          .patch(`/api/sboms/${sbomName}/${sbomVersion}/approve`)
          .send({ approved: 'yes' })
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });
    });

    describe('Validation errors for tag operations', () => {
      let sbomName: string;
      let sbomVersion: string;

      beforeEach(async () => {
        sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
        sbomVersion = '1.0.0';
        await prisma.sbom.create({
          data: {
            name: sbomName,
            version: sbomVersion,
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
          },
        });
      });

      it('should return 400 when tags array is empty', async () => {
        const response = await request(app.getHttpServer())
          .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
          .send({ tags: [] })
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when tags is not an array', async () => {
        const response = await request(app.getHttpServer())
          .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
          .send({ tags: 'not-an-array' })
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });

      it('should return 400 when tags field is missing', async () => {
        const response = await request(app.getHttpServer())
          .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
          .send({})
          .expect(400);

        expect(response.body.statusCode).toBe(400);
      });
    });

    it('should not have approvedConflict flag for 400 errors', async () => {
      const sbomData = createTestSbomData({ name: '' });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(400);

      expect(response.body.approvedConflict).toBeUndefined();
    });
  });

  describe('Error response structure', () => {
    it('should always include statusCode in error response', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body).toHaveProperty('statusCode');
      expect(typeof response.body.statusCode).toBe('number');
    });

    it('should always include message in error response', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/sboms/non-existent/1.0.0')
        .expect(404);

      expect(response.body).toHaveProperty('message');
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message.length).toBeGreaterThan(0);
    });

    it('should include approvedConflict only for approval-related 403 errors', async () => {
      const approvedName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      const approvedVersion = '1.0.0';
      await prisma.sbom.create({
        data: {
          name: approvedName,
          version: approvedVersion,
          format: 'spdx',
          content: { format: 'spdx' },
          approved: true,
        },
      });

      const response = await request(app.getHttpServer())
        .put(`/api/sboms/${approvedName}/${approvedVersion}`)
        .send({ content: { format: 'spdx' } })
        .expect(403);

      expect(response.body).toHaveProperty('approvedConflict', true);
    });
  });

  describe('Edge cases', () => {
    it('should handle special characters in name and version', async () => {
      const sbomData = createTestSbomData({
        name: `test-sbom-@special-${generateUuid().substring(0, 8)}`,
        version: `1.0.0-beta+build.${generateUuid().substring(0, 8)}`,
      });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body.name).toBe(sbomData.name);
      expect(response.body.version).toBe(sbomData.version);
    });

    it('should handle very long names', async () => {
      const longName = `a${generateUuid().substring(0, 8)}`.padEnd(255, 'a');
      const sbomData = createTestSbomData({ name: longName });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body.name).toBe(longName);
    });

    it('should handle large content objects', async () => {
      const largeContent = {
        format: 'spdx',
        packages: Array.from({ length: 100 }, (_, i) => ({
          id: `package-${i}`,
          name: `Package ${i}`,
          version: '1.0.0',
        })),
      };

      const sbomData = createTestSbomData({ content: largeContent });

      const response = await request(app.getHttpServer())
        .post('/api/sboms')
        .send(sbomData)
        .expect(201);

      expect(response.body.content.packages).toHaveLength(100);
    });
  });
});
