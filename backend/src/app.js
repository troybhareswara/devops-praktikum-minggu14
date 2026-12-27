'use strict';

const express = require('express');
const cors = require('cors');
const { createMetricsRegistry } = require('./metrics');
const { createOrderService } = require('./services/orderService');
const { createDiagnosticsService } = require('./services/diagnosticsService');

function createApp({
  config,
  db,
  queue,
  checkDb,
  checkRedis,
  metrics = createMetricsRegistry(),
  diagnostics = createDiagnosticsService({
    maxSeconds: config.cpuStressMaxSeconds,
    metrics
  })
}) {
  const app = express();
  const orderService = createOrderService({ db, queue, metrics });

  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const route = req.route ? `${req.baseUrl}${req.route.path}` : req.path;
      const elapsed = Number(process.hrtime.bigint() - start) / 1e9;
      const labels = {
        method: req.method,
        route,
        status_code: String(res.statusCode)
      };
      metrics.httpRequestsTotal.inc(labels);
      metrics.httpRequestDurationSeconds.observe(labels, elapsed);
    });
    next();
  });

  app.get('/healthz/live', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: config.serviceName,
      version: config.appVersion,
      release: `v${config.appVersion}`,
      environment: config.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  app.get('/healthz/ready', async (_req, res) => {
    const checks = { postgres: 'down', redis: 'down' };
    try {
      const dbOk = await checkDb();
      checks.postgres = dbOk ? 'up' : 'down';
    } catch {
      checks.postgres = 'down';
    }

    try {
      const redisOk = await checkRedis();
      checks.redis = redisOk ? 'up' : 'down';
    } catch {
      checks.redis = 'down';
    }

    const ready = checks.postgres === 'up' && checks.redis === 'up';
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      service: config.serviceName,
      version: config.appVersion,
      checks
    });
  });

  app.get('/metrics', async (_req, res, next) => {
    try {
      res.set('Content-Type', metrics.register.contentType);
      res.end(await metrics.register.metrics());
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/orders', async (req, res, next) => {
    try {
      const orders = await orderService.listOrders(req.query.limit);
      res.status(200).json({ orders, count: orders.length });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/orders/:id', async (req, res, next) => {
    try {
      const order = await orderService.getOrderById(req.params.id);
      res.status(200).json({ order });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/v1/orders', async (req, res, next) => {
    try {
      const order = await orderService.createOrder(req.body);
      res.status(201).json({ order });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/diagnostics/status', (_req, res) => {
    res.status(200).json(diagnostics.getStatus());
  });

  app.post('/api/v1/diagnostics/cpu-stress', (req, res) => {
    const duration = req.body && req.body.durationSeconds ? req.body.durationSeconds : 30;
    const status = diagnostics.startCpuStress(duration);
    res.status(202).json({
      message: status.alreadyRunning
        ? 'CPU stress test is already running'
        : 'CPU stress test started',
      ...status
    });
  });

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  app.use((err, _req, res, _next) => {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      error: err.message || 'Internal Server Error',
      ...(err.details ? { details: err.details } : {})
    });
  });

  return app;
}

module.exports = { createApp };
