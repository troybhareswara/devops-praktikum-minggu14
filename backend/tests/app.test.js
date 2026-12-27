'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');
const { loadConfig } = require('../src/config');

function makeTestApp(overrides = {}) {
  const config = loadConfig({ APP_VERSION: '1.0.0', SERVICE_NAME: 'order-api' });
  const db = overrides.db || {
    query: vi.fn().mockResolvedValue({
      rows: [
        {
          id: 1,
          customer_id: 'cust-1',
          item_sku: 'SKU-001',
          quantity: 1,
          unit_price: '10000.00',
          total_amount: '10000.00',
          status: 'queued'
        }
      ]
    })
  };
  const queue = overrides.queue || { add: vi.fn().mockResolvedValue({ id: 'job-1' }) };
  const checkDb = overrides.checkDb || vi.fn().mockResolvedValue(true);
  const checkRedis = overrides.checkRedis || vi.fn().mockResolvedValue(true);

  return createApp({ config, db, queue, checkDb, checkRedis });
}

describe('order-api HTTP routes', () => {
  it('GET /healthz/live returns 200 ok with release metadata', async () => {
    const app = makeTestApp();
    const res = await request(app).get('/healthz/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('order-api');
    expect(res.body.version).toBe('1.0.0');
    expect(res.body.release).toBe('v1.0.0');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(res.body.timestamp).toBeTruthy();
  });

  it('GET /healthz/ready returns 200 when postgres and redis are up', async () => {
    const app = makeTestApp();
    const res = await request(app).get('/healthz/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toEqual({ postgres: 'up', redis: 'up' });
  });

  it('GET /healthz/ready returns 503 when dependencies are down', async () => {
    const app = makeTestApp({
      checkDb: vi.fn().mockRejectedValue(new Error('db down')),
      checkRedis: vi.fn().mockResolvedValue(false)
    });
    const res = await request(app).get('/healthz/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.checks).toEqual({ postgres: 'down', redis: 'down' });
  });

  it('GET /metrics returns prometheus exposition output', async () => {
    const app = makeTestApp();
    await request(app).get('/healthz/live');
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_requests_total');
    expect(res.text).toContain('order_api_');
  });

  it('POST and GET /api/v1/orders work properly', async () => {
    const app = makeTestApp();
    const createRes = await request(app).post('/api/v1/orders').send({
      customerId: 'cust-1',
      itemSku: 'SKU-001',
      quantity: 1,
      unitPrice: 10000
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.order.item_sku).toBe('SKU-001');

    const listRes = await request(app).get('/api/v1/orders');
    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBe(1);

    const getRes = await request(app).get('/api/v1/orders/1');
    expect(getRes.status).toBe(200);
    expect(getRes.body.order.id).toBe(1);
  });

  it('returns 400 on invalid order payload and 404 on unknown route', async () => {
    const app = makeTestApp();
    const badRes = await request(app).post('/api/v1/orders').send({ customerId: '' });
    expect(badRes.status).toBe(400);

    const notFoundRes = await request(app).get('/api/v1/unknown');
    expect(notFoundRes.status).toBe(404);
  });

  it('GET /api/v1/diagnostics/status and POST cpu-stress return expected payloads', async () => {
    const app = makeTestApp();
    const statusRes = await request(app).get('/api/v1/diagnostics/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.active).toBe(false);

    const startRes = await request(app).post('/api/v1/diagnostics/cpu-stress').send({ durationSeconds: 1 });
    expect(startRes.status).toBe(202);
    expect(startRes.body.active).toBe(true);
  });
});
