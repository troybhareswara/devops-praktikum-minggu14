'use strict';

const client = require('prom-client');

function createMetricsRegistry() {
  const register = new client.Registry();
  register.setDefaultLabels({ service: 'order-api' });

  client.collectDefaultMetrics({
    register,
    prefix: 'order_api_'
  });

  const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests processed by the order API',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register]
  });

  const httpRequestDurationSeconds = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register]
  });

  const ordersCreatedTotal = new client.Counter({
    name: 'orders_created_total',
    help: 'Total orders accepted via POST /api/v1/orders',
    labelNames: ['status'],
    registers: [register]
  });

  const cpuStressActive = new client.Gauge({
    name: 'diagnostics_cpu_stress_active',
    help: 'Indicates whether a diagnostic CPU stress test is running (1=yes, 0=no)',
    registers: [register]
  });

  return {
    register,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    ordersCreatedTotal,
    cpuStressActive
  };
}

module.exports = { createMetricsRegistry };
