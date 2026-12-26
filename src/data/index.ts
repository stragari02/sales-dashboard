import type { Order, OrderStatus, Product } from '../types';
import orderRows from './orders.json';
import productRows from './products.json';

/*
 * Datos de ejemplo, inventados y guardados en dos archivos JSON: no hay servidor ni base de datos.
 * Las fechas se guardan como "hace cuánto", así el panel siempre muestra ventas de esta semana.
 */

/** `daysAgo` y `time` para los días anteriores; `minutesAgo` para los pedidos de hoy. */
type OrderRow = {
  customer: string;
  city: string;
  product: string;
  qty: number;
  status: string;
  daysAgo?: number;
  time?: string;
  minutesAgo?: number;
};

export function loadProducts(): Product[] {
  return productRows.map((row) => ({ ...row, id: `product-${row.code}` }));
}

export function loadOrders(now: Date = new Date()): Order[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // De madrugada, los pedidos de hoy se juntan para que ninguno caiga en ayer.
  const scale = Math.min(1, (now.getTime() - midnight.getTime()) / (450 * 60_000));
  const ago = (minutes: number) => new Date(now.getTime() - minutes * scale * 60_000);

  return (orderRows as OrderRow[])
    .map((row, index): Order => {
      const product = productRows.find((p) => p.code === row.product)!;
      const status = row.status as OrderStatus;
      let created: Date;
      let paid: Date;
      let delivered: Date;
      if (row.minutesAgo !== undefined) {
        created = ago(row.minutesAgo);
        paid = ago(row.minutesAgo * 0.92);
        delivered = ago(row.minutesAgo * 0.3);
      } else {
        const [hour = 0, minute = 0] = (row.time ?? '').split(':').map(Number);
        const at = (extra: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (row.daysAgo ?? 1), hour, minute + extra);
        created = at(0);
        paid = at(12);
        delivered = at(200);
      }
      const last = status === 'payment' ? created : status === 'delivered' ? delivered : paid;
      return {
        id: `order-${index + 1}`,
        number: index + 1,
        customer: row.customer,
        city: row.city,
        items: [{ code: product.code, name: product.name, price: product.price, qty: row.qty }],
        total: product.price * row.qty,
        status,
        createdAt: created.toISOString(),
        updatedAt: last.toISOString(),
        paidAt: status === 'payment' ? undefined : paid.toISOString(),
        deliveredAt: status === 'delivered' ? delivered.toISOString() : undefined,
      };
    })
    .reverse(); // los más recientes primero
}
