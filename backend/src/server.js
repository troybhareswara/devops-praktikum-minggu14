'use strict';

const { loadConfig } = require('./config');
const { createDbPool, runMigrations, checkDbHealth } = require('./db');
const { createRedisConnection, createOrderQueue, checkRedisHealth } = require('./queue');
const { createApp } = require('./app');

async function waitForDatabase(pool, attempts = 15, delayMs = 2000) {
  for (let i = 1; i <= attempts; i += 1) {
    try {
      await runMigrations(pool);
      return;
    } catch (err) {
      console.warn(`[db] Migration attempt ${i}/${attempts} failed: ${err.message}`);
      if (i === attempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function main() {
  const config = loadConfig();
  const db = createDbPool(config);
  const redis = createRedisConnection(config);
  const queue = createOrderQueue(redis, config.queueName);

  await waitForDatabase(db);

  const app = createApp({
    config,
    db,
    queue,
    checkDb: () => checkDbHealth(db),
    checkRedis: () => checkRedisHealth(redis)
  });

  const server = app.listen(config.port, () => {
    console.log(`[order-api] listening on port ${config.port} (version=${config.appVersion})`);
  });

  const shutdown = async (signal) => {
    console.log(`[order-api] received ${signal}, shutting down gracefully`);
    server.close(async () => {
      await Promise.allSettled([queue.close(), redis.quit(), db.end()]);
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[order-api] fatal startup error:', err);
  process.exit(1);
});
