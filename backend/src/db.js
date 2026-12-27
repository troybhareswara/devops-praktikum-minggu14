'use strict';

const { Pool } = require('pg');

function createDbPool(config) {
  return new Pool({
    host: config.postgres.host,
    port: config.postgres.port,
    database: config.postgres.database,
    user: config.postgres.user,
    password: config.postgres.password,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
  });
}

async function runMigrations(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY,
      customer_id VARCHAR(128) NOT NULL,
      item_sku VARCHAR(128) NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
      total_amount NUMERIC(14, 2) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'queued',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
  `);
}

async function checkDbHealth(pool) {
  await pool.query('SELECT 1');
  return true;
}

module.exports = { createDbPool, runMigrations, checkDbHealth };
