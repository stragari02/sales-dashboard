import { describe, expect, it } from 'vitest';
import { loadOrders, loadProducts } from '../src/data';
import { productSales, salesByCity, salesSummary, stepOrder } from '../src/sales';
import { replaceOrder } from '../src/store';

const now = new Date(2026, 11, 26, 15, 0);
const data = () => ({ orders: loadOrders(now), products: loadProducts() });
const stockOf = (d: ReturnType<typeof data>, code: string) => d.products.find((p) => p.code === code)!.stock;

describe('sample data', () => {
  it('always has orders for today, whatever the hour', () => {
    for (const hour of [0, 9, 23]) {
      const at = new Date(2026, 11, 26, hour, 5);
      expect(loadOrders(at).filter((o) => new Date(o.createdAt).toDateString() === at.toDateString())).toHaveLength(9);
    }
  });
});

describe('sales', () => {
  it('counts only paid orders', () => {
    const { orders } = data();
    const today = salesSummary(orders, 'today', now);
    // 9 pedidos hoy, 3 de ellos sin pagar
    expect(today.count).toBe(6);
    expect(today.total).toBe(39 + 49 + 49 + 79 + 39 + 79);
    expect(today.points.at(-1)!.value).toBe(today.total);
  });
  it('adds up the same by city, by product and in total', () => {
    const { orders, products } = data();
    const { total } = salesSummary(orders, '7d', now);
    expect(salesByCity(orders, '7d', now).reduce((sum, row) => sum + row.total, 0)).toBe(total);
    expect(productSales(products, orders, now).reduce((sum, row) => sum + row.money, 0)).toBe(total);
  });
});

describe('stock', () => {
  it('goes down when a payment is confirmed and comes back when it is undone', () => {
    const start = data();
    const order = start.orders.find((o) => o.status === 'payment' && o.items[0]!.qty === 2)!;
    const paid = replaceOrder(start, order.id, stepOrder(order, 'preparing', now.toISOString()));
    expect(stockOf(paid, 'BASS')).toBe(20);
    expect(replaceOrder(paid, order.id, order)).toEqual(start);
  });
  it('comes back when a paid order is deleted, and undo restores its place', () => {
    const start = data();
    const order = start.orders.find((o) => o.status === 'shipping')!;
    const code = order.items[0]!.code;
    const without = replaceOrder(start, order.id, null);
    expect(stockOf(without, code)).toBe(stockOf(start, code)! + 1);
    expect(replaceOrder(without, order.id, order)).toEqual(start);
  });
});
