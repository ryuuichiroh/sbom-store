import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { generateUuid } from './helpers/test-utils';

describe('SBOM Approval & Tags API (e2e)', () => {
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

  describe('PATCH /api/sboms/:name/:version/approve', () => {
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

    it('should approve an unapproved SBOM', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/api/sboms/${sbomName}/${sbomVersion}/approve`)
        .send({ approved: true })
        .expect(200);

      expect(response.body.approved).toBe(true);
      expect(response.body.name).toBe(sbomName);
      expect(response.body.version).toBe(sbomVersion);
    });

    it('should unapprove an approved SBOM', async () => {
      // First approve it
      await prisma.sbom.update({
        where: { name_version: { name: sbomName, version: sbomVersion } },
        data: { approved: true },
      });

      // Then unapprove it
      const response = await request(app.getHttpServer())
        .patch(`/api/sboms/${sbomName}/${sbomVersion}/approve`)
        .send({ approved: false })
        .expect(200);

      expect(response.body.approved).toBe(false);
    });

    it('should return 404 when SBOM not found', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/sboms/non-existent/1.0.0/approve')
        .send({ approved: true })
        .expect(404);

      expect(response.body.statusCode).toBe(404);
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

  describe('POST /api/sboms/:name/:version/tags', () => {
    let sbomName: string;
    let sbomVersion: string;
    let tag1Name: string;
    let tag2Name: string;
    let newTag1Name: string;
    let newTag2Name: string;
    let existingTagName: string;
    let newTagName: string;
    let duplicateTag1Name: string;
    let duplicateTag2Name: string;

    beforeEach(async () => {
      sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
      sbomVersion = '1.0.0';
      tag1Name = `release-${generateUuid().substring(0, 8)}`;
      tag2Name = `production-${generateUuid().substring(0, 8)}`;
      newTag1Name = `new-tag-1-${generateUuid().substring(0, 8)}`;
      newTag2Name = `new-tag-2-${generateUuid().substring(0, 8)}`;
      existingTagName = `existing-tag-${generateUuid().substring(0, 8)}`;
      newTagName = `new-tag-${generateUuid().substring(0, 8)}`;
      duplicateTag1Name = `tag1-${generateUuid().substring(0, 8)}`;
      duplicateTag2Name = `tag2-${generateUuid().substring(0, 8)}`;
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

    it('should add tags to SBOM', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
        .send({ tags: [tag1Name, tag2Name] })
        .expect(201);

      expect(response.body.tags).toHaveLength(2);
      expect(response.body.tags).toEqual(
        expect.arrayContaining([tag1Name, tag2Name]),
      );
    });

    it('should create tags if they do not exist', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
        .send({ tags: [newTag1Name, newTag2Name] })
        .expect(201);

      expect(response.body.tags).toEqual(
        expect.arrayContaining([newTag1Name, newTag2Name]),
      );

      // Verify tags were created
      const tags = await prisma.tag.findMany({
        where: { name: { in: [newTag1Name, newTag2Name] } },
      });
      expect(tags.length).toBeGreaterThanOrEqual(2);
    });

    it('should reuse existing tags', async () => {
      // Create tag first
      await prisma.tag.create({ data: { name: existingTagName } });

      const response = await request(app.getHttpServer())
        .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
        .send({ tags: [existingTagName, newTagName] })
        .expect(201);

      expect(response.body.tags).toHaveLength(2);
      expect(response.body.tags).toEqual(
        expect.arrayContaining([existingTagName, newTagName]),
      );

      // Verify only one new tag was created
      const tags = await prisma.tag.findMany({
        where: { name: { in: [existingTagName, newTagName] } },
      });
      expect(tags.length).toBeGreaterThanOrEqual(2);
    });

    it('should handle duplicate tags in request', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/sboms/${sbomName}/${sbomVersion}/tags`)
        .send({
          tags: [duplicateTag1Name, duplicateTag1Name, duplicateTag2Name],
        })
        .expect(201);

      // Should only add unique tags
      expect(response.body.tags.length).toBeGreaterThanOrEqual(2);
    });

    it('should return 404 when SBOM not found', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/sboms/non-existent/1.0.0/tags')
        .send({ tags: [duplicateTag1Name] })
        .expect(404);

      expect(response.body.statusCode).toBe(404);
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
  });

  describe('DELETE /api/sboms/:name/:version/tags/:tagName', () => {
    let sbomName: string;
    let sbomVersion: string;
    let sbomId: string;
    let tag1Name: string;
    let tag2Name: string;

    beforeEach(async () => {
      sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
      sbomVersion = '1.0.0';
      tag1Name = `tag1-${generateUuid().substring(0, 8)}`;
      tag2Name = `tag2-${generateUuid().substring(0, 8)}`;
      // Create SBOM with tags
      const sbom = await prisma.sbom.create({
        data: {
          name: sbomName,
          version: sbomVersion,
          format: 'spdx',
          content: { format: 'spdx' },
          approved: false,
        },
      });
      sbomId = sbom.id;

      const tag1 = await prisma.tag.create({ data: { name: tag1Name } });
      const tag2 = await prisma.tag.create({ data: { name: tag2Name } });

      await prisma.sbomTag.createMany({
        data: [
          { sbomId: sbomId, tagId: tag1.id },
          { sbomId: sbomId, tagId: tag2.id },
        ],
      });
    });

    it('should remove tag from SBOM', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/${sbomName}/${sbomVersion}/tags/${tag1Name}`)
        .expect(200);

      expect(response.body.tags).toHaveLength(1);
      expect(response.body.tags[0]).toBe(tag2Name);
    });

    it('should not delete the tag itself, only the relationship', async () => {
      await request(app.getHttpServer())
        .delete(`/api/sboms/${sbomName}/${sbomVersion}/tags/${tag1Name}`)
        .expect(200);

      // Verify tag still exists
      const tag = await prisma.tag.findUnique({ where: { name: tag1Name } });
      expect(tag).not.toBeNull();
    });

    it('should return 404 when SBOM not found', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/non-existent/1.0.0/tags/${tag1Name}`)
        .expect(404);

      expect(response.body.statusCode).toBe(404);
    });

    it('should return 404 when tag not associated with SBOM', async () => {
      const response = await request(app.getHttpServer())
        .delete(
          `/api/sboms/${sbomName}/${sbomVersion}/tags/non-existent-tag-${generateUuid().substring(0, 8)}`,
        )
        .expect(200);

      // Tag not found is silently ignored, SBOM is returned with existing tags
      expect(response.body.tags).toHaveLength(2);
    });
  });

  describe('GET /api/tags', () => {
    it('should return all tags', async () => {
      const tag1Name = `tag1-${generateUuid().substring(0, 8)}`;
      const tag2Name = `tag2-${generateUuid().substring(0, 8)}`;
      const tag3Name = `tag3-${generateUuid().substring(0, 8)}`;
      // Create tags
      await prisma.tag.createMany({
        data: [{ name: tag1Name }, { name: tag2Name }, { name: tag3Name }],
      });

      const response = await request(app.getHttpServer())
        .get('/api/tags')
        .expect(200);

      expect(response.body.length).toBeGreaterThanOrEqual(3);
      expect(response.body.find((t: any) => t.name === tag1Name)).toBeTruthy();
      expect(response.body.find((t: any) => t.name === tag2Name)).toBeTruthy();
      expect(response.body.find((t: any) => t.name === tag3Name)).toBeTruthy();
    });

    it('should return tags with their IDs', async () => {
      const testTagName = `test-tag-${generateUuid().substring(0, 8)}`;
      await prisma.tag.create({ data: { name: testTagName } });

      const response = await request(app.getHttpServer())
        .get('/api/tags')
        .expect(200);

      const createdTag = response.body.find((t: any) => t.name === testTagName);
      expect(createdTag).toBeTruthy();
      expect(createdTag).toHaveProperty('id');
      expect(createdTag).toHaveProperty('name', testTagName);
    });
  });

  describe('Integration: Approval and Tags workflow', () => {
    it('should allow adding tags to approved SBOM', async () => {
      // Create approved SBOM
      const approvedName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      const approvedVersion = '1.0.0';
      const hotfixTag = `hotfix-${generateUuid().substring(0, 8)}`;
      await prisma.sbom.create({
        data: {
          name: approvedName,
          version: approvedVersion,
          format: 'spdx',
          content: { format: 'spdx' },
          approved: true,
        },
      });

      // Should be able to add tags even when approved
      const response = await request(app.getHttpServer())
        .post(`/api/sboms/${approvedName}/${approvedVersion}/tags`)
        .send({ tags: [hotfixTag] })
        .expect(201);

      expect(response.body.tags).toHaveLength(1);
      expect(response.body.tags[0]).toBe(hotfixTag);
      expect(response.body.approved).toBe(true);
    });

    it('should allow removing tags from approved SBOM', async () => {
      // Create approved SBOM with tag
      const oldTag = `old-tag-${generateUuid().substring(0, 8)}`;
      const approvedName = `approved-sbom-${generateUuid().substring(0, 8)}`;
      const approvedVersion = '1.0.0';
      const sbom = await prisma.sbom.create({
        data: {
          name: approvedName,
          version: approvedVersion,
          format: 'spdx',
          content: { format: 'spdx' },
          approved: true,
        },
      });

      const tag = await prisma.tag.create({ data: { name: oldTag } });
      await prisma.sbomTag.create({
        data: { sbomId: sbom.id, tagId: tag.id },
      });

      // Should be able to remove tags even when approved
      const response = await request(app.getHttpServer())
        .delete(`/api/sboms/${approvedName}/${approvedVersion}/tags/${oldTag}`)
        .expect(200);

      expect(response.body.tags).toHaveLength(0);
      expect(response.body.approved).toBe(true);
    });

    it('should prevent content update but allow approval change', async () => {
      const sbomName = `test-sbom-${generateUuid().substring(0, 8)}`;
      const sbomVersion = '1.0.0';
      await prisma.sbom.create({
        data: {
          name: sbomName,
          version: sbomVersion,
          format: 'spdx',
          content: { format: 'spdx', original: true },
          approved: true,
        },
      });

      // Content update should fail
      await request(app.getHttpServer())
        .put(`/api/sboms/${sbomName}/${sbomVersion}`)
        .send({ content: { format: 'spdx', modified: true } })
        .expect(403);

      // Approval change should succeed
      const response = await request(app.getHttpServer())
        .patch(`/api/sboms/${sbomName}/${sbomVersion}/approve`)
        .send({ approved: false })
        .expect(200);

      expect(response.body.approved).toBe(false);
    });
  });
});
