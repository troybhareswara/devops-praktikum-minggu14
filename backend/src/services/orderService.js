'use strict';

function validateOrderPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object'] };
  }

  const customerId = String(payload.customerId || '').trim();
  const itemSku = String(payload.itemSku || '').trim();
  const quantity = Number(payload.quantity);
  const unitPrice = Number(payload.unitPrice);

  if (!customerId) errors.push('customerId is required');
  if (!itemSku) errors.push('itemSku is required');
  if (!Number.isInteger(quantity) || quantity <= 0) {
    errors.push('quantity must be a positive integer');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    errors.push('unitPrice must be a non-negative number');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const totalAmount = Number((quantity * unitPrice).toFixed(2));
  return {
    valid: true,
    data: { customerId, itemSku, quantity, unitPrice, totalAmount }
  };
}

function createOrderService({ db, queue, metrics }) {
  async function createOrder(payload) {
    const validation = validateOrderPayload(payload);
    if (!validation.valid) {
      const err = new Error(validation.errors.join('; '));
      err.statusCode = 400;
      err.details = validation.errors;
      throw err;
    }

    const { customerId, itemSku, quantity, unitPrice, totalAmount } = validation.data;
    const result = await db.query(
      `INSERT INTO orders (customer_id, item_sku, quantity, unit_price, total_amount, status)
       VALUES ($1, $2, $3, $4, $5, 'queued')
       RETURNING id, customer_id, item_sku, quantity, unit_price, total_amount, status, created_at, updated_at`,
      [customerId, itemSku, quantity, unitPrice, totalAmount]
    );
    const order = result.rows[0];

    if (queue) {
      await queue.add('process-order', {
        orderId: order.id,
        itemSku: order.item_sku,
        quantity: order.quantity
      });
    }

    if (metrics) {
      metrics.ordersCreatedTotal.inc({ status: 'queued' });
    }

    return order;
  }

  async function listOrders(limit = 25) {
    const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
    const result = await db.query(
      `SELECT id, customer_id, item_sku, quantity, unit_price, total_amount, status, created_at, updated_at
       FROM orders
       ORDER BY created_at DESC
       LIMIT $1`,
      [safeLimit]
    );
    return result.rows;
  }

  async function getOrderById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      const err = new Error('Order id must be a positive integer');
      err.statusCode = 400;
      throw err;
    }

    const result = await db.query(
      `SELECT id, customer_id, item_sku, quantity, unit_price, total_amount, status, created_at, updated_at
       FROM orders
       WHERE id = $1`,
      [numericId]
    );

    if (result.rows.length === 0) {
      const err = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }

    return result.rows[0];
  }

  return { createOrder, listOrders, getOrderById };
}

module.exports = { validateOrderPayload, createOrderService };
