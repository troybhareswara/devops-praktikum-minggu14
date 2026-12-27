'use strict';

const IORedis = require('ioredis');
const { Queue } = require('bullmq');

function createRedisConnection(config) {
  return new IORedis({
    host: config.redis.host,
    port: config.redis.port,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false
  });
}

function createOrderQueue(connection, queueName) {
  return new Queue(queueName, { connection });
}

async function checkRedisHealth(connection) {
  const result = await connection.ping();
  return result === 'PONG';
}

module.exports = { createRedisConnection, createOrderQueue, checkRedisHealth };
