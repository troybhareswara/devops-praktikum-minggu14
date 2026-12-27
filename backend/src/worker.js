'use strict';

const { Worker } = require('bullmq');
const { loadConfig } = require('./config');
const { createDbPool, runMigrations } = require('./db');
const { createRedisConnection } = require('./queue');

async function main() {
  const config = loadConfig();
  const db = createDbPool(config);
  const redis = createRedisConnection(config);

  await runMigrations(db);

  const worker = new Worker(
    config.queueName,
    async (job) => {
      const { orderId } = job.data;
      await db.query(
        `UPDATE orders SET status = 'completed', updated_at = NOW() WHERE id = $1`,
        [orderId]
      );
      console.log(`[worker] processed order #${orderId} (job=${job.id})`);
      return { orderId, status: 'completed' };
    },
    { connection: redis, concurrency: 5 }
  );

  worker.on('failed', (job, err) => {
    console.error(`[worker] job ${job ? job.id : 'unknown'} failed:`, err.message);
  });

  console.log(`[worker] listening on queue "${config.queueName}" (version=${config.appVersion})`);

  const shutdown = async (signal) => {
    console.log(`[worker] received ${signal}, shutting down`);
    await Promise.allSettled([worker.close(), redis.quit(), db.end()]);
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[worker] fatal startup error:', err);
  process.exit(1);
});
