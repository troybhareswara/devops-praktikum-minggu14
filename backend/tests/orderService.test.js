'use strict';

const { validateOrderPayload, createOrderService } = require('../src/services/orderService');

describe('orderService', () => {
  it('validates a correct order payload', () => {
    const res = validateOrderPayload({
      customerId: 'cust-1',
      itemSku: 'SKU-FLASH-01',
      quantity: 2,
      unitPrice: 150000
    });
    expect(res.valid).toBe(true);
    expect(res.data.totalAmount).toBe(300000);
  });

  it('rejects invalid payloads', () => {
    expect(validateOrderPayload(null).valid).toBe(false);
    const bad = validateOrderPayload({
      customerId: '',
      itemSku: '',
      quantity: 0,
      unitPrice: -5
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBe(4);
  });

  it('creates an order, enqueues job, and increments metrics', async () => {
    const fakeRow = {
      id: 101,
      customer_id: 'cust-1',
      item_sku: 'SKU-FLASH-01',
      quantity: 2,
      unit_price: '150000.00',
      total_amount: '300000.00',
      status: 'queued'
    };
    const db = { query: vi.fn().mockResolvedValue({ rows: [fakeRow] }) };
    const queue = { add: vi.fn().mockResolvedValue({ id: 'job-1' }) };
    const metrics = { ordersCreatedTotal: { inc: vi.fn() } };
    const service = createOrderService({ db, queue, metrics });

    const created = await service.createOrder({
      customerId: 'cust-1',
      itemSku: 'SKU-FLASH-01',
      quantity: 2,
      unitPrice: 150000
    });

    expect(created).toEqual(fakeRow);
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledWith('process-order', {
      orderId: 101,
      itemSku: 'SKU-FLASH-01',
      quantity: 2
    });
    expect(metrics.ordersCreatedTotal.inc).toHaveBeenCalledWith({ status: 'queued' });
  });

  it('throws 400 when creating invalid order', async () => {
    const service = createOrderService({ db: { query: vi.fn() } });
    await expect(service.createOrder({ quantity: -1 })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('lists orders with clamped limit', async () => {
    const db = { query: vi.fn().mockResolvedValue({ rows: [] }) };
    const service = createOrderService({ db });
    await service.listOrders(500);
    expect(db.query).toHaveBeenCalledWith(expect.any(String), [100]);
  });

  it('gets order by id and handles 400 / 404', async () => {
    const db = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ id: 7 }] })
        .mockResolvedValueOnce({ rows: [] })
    };
    const service = createOrderService({ db });

    expect(await service.getOrderById(7)).toEqual({ id: 7 });
    await expect(service.getOrderById(999)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.getOrderById('abc')).rejects.toMatchObject({ statusCode: 400 });
  });
});
