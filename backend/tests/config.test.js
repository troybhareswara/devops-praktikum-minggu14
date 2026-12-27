'use strict';

const { loadConfig } = require('../src/config');

describe('config', () => {
  it('loads default values when env vars are missing', () => {
    const cfg = loadConfig({});
    expect(cfg.port).toBe(3000);
    expect(cfg.serviceName).toBe('order-api');
    expect(cfg.appVersion).toBe('1.0.0');
    expect(cfg.postgres.host).toBe('localhost');
    expect(cfg.postgres.port).toBe(5432);
    expect(cfg.redis.host).toBe('localhost');
    expect(cfg.redis.port).toBe(6379);
  });

  it('reads custom values from env vars', () => {
    const cfg = loadConfig({
      PORT: '4000',
      NODE_ENV: 'production',
      SERVICE_NAME: 'orders-svc',
      APP_VERSION: '1.1.0',
      POSTGRES_HOST: 'db',
      POSTGRES_PORT: '5433',
      POSTGRES_DB: 'shop',
      POSTGRES_USER: 'admin',
      POSTGRES_PASSWORD: 'pw',
      REDIS_HOST: 'cache',
      REDIS_PORT: '6380',
      ORDER_QUEUE_NAME: 'flash-orders',
      CPU_STRESS_MAX_SECONDS: '45'
    });
    expect(cfg.port).toBe(4000);
    expect(cfg.appVersion).toBe('1.1.0');
    expect(cfg.postgres.database).toBe('shop');
    expect(cfg.redis.port).toBe(6380);
    expect(cfg.queueName).toBe('flash-orders');
    expect(cfg.cpuStressMaxSeconds).toBe(45);
  });
});
