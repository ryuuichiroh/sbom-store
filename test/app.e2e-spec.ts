import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const API_URL = process.env.API_URL || 'http://localhost:3001';

  beforeAll(() => {
    // HTTP リクエスト用の app（グローバルサーバーのポート情報）
    app = { getHttpServer: () => API_URL } as any;
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });
});
