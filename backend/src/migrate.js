'use strict';

const { loadConfig } = require('./config');
const { createDbPool, runMigrations } = require('./db');

async function main() {
  const config = loadConfig();
  const db = createDbPool(config);
  try {
    await runMigrations(db);
    console.log('[migrate] database migrations applied successfully');
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error('[migrate] failed:', err);
  process.exit(1);
});
