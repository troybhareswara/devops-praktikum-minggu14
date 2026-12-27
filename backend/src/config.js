'use strict';

function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    nodeEnv: env.NODE_ENV || 'development',
    serviceName: env.SERVICE_NAME || 'order-api',
    appVersion: env.APP_VERSION || '1.0.0',
    postgres: {
      host: env.POSTGRES_HOST || 'localhost',
      port: Number(env.POSTGRES_PORT || 5432),
      database: env.POSTGRES_DB || 'orders_db',
      user: env.POSTGRES_USER || 'postgres',
      password: env.POSTGRES_PASSWORD || ''
    },
    redis: {
      host: env.REDIS_HOST || 'localhost',
      port: Number(env.REDIS_PORT || 6379)
    },
    queueName: env.ORDER_QUEUE_NAME || 'orders',
    cpuStressMaxSeconds: Number(env.CPU_STRESS_MAX_SECONDS || 90)
  };
}

module.exports = { loadConfig };
