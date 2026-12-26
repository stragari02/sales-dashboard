import type { Order, OrderItem, OrderStatus, Product } from './types';

/*
 * Cuentas de los pedidos: cuánto se cobró, qué se vende y para cuántos días alcanza el stock.
 */

/** El paso que sigue; después de "entregado" no hay más. */
export const nextOrderStatus: Record<OrderStatus, OrderStatus | null> = {
  payment: 'preparing',
  preparing: 'shipping',
  shipping: 'delivered',
  delivered: null,
};

/** Mismo día del calendario en la hora del dispositivo. */
function isSameLocalDay(iso: string, now: Date): boolean {
  return new Date(iso).toDateString() === now.toDateString();
}

export const isPaid = (order: Pick<Order, 'status'>) => order.status !== 'payment';

/** Pedidos que importan hoy: los que siguen abiertos y los que se entregaron hoy. */
export const isActiveOrder = (order: Order, now: Date = new Date()) =>
  order.status !== 'delivered' || isSameLocalDay(order.deliveredAt ?? order.updatedAt, now);

export const orderTotal = (items: readonly OrderItem[]) => Math.round(items.reduce((sum, item) => sum + item.price * item.qty, 0) * 100) / 100;

/** Arma los renglones del pedido con el nombre y el precio de hoy. Si un producto se repite, se juntan. */
export function buildOrderItems(lines: ReadonlyArray<{ code: string; qty: number }>, products: readonly Product[]): OrderItem[] {
  const items = new Map<string, OrderItem>();
  for (const { code, qty } of lines) {
    const product = products.find((p) => p.code === code);
    if (!product) throw new Error(`Producto ${code} no encontrado`);
    const line = items.get(code);
    if (line) line.qty += qty;
    else items.set(code, { code, name: product.name, price: product.price, qty });
  }
  return [...items.values()];
}

/** El pedido en su paso nuevo, con las fechas de pago y entrega al día. */
export function stepOrder(order: Order, status: OrderStatus, stamp: string): Order {
  return {
    ...order,
    status,
    updatedAt: stamp,
    paidAt: status === 'payment' ? undefined : (order.paidAt ?? stamp),
    deliveredAt: status === 'delivered' ? (order.deliveredAt ?? stamp) : undefined,
  };
}

/** Unidades que hay que sumar o restar al stock cuando un pedido cambia, aparece o se borra. */
export function stockChanges(before: Order | null, after: Order | null): Map<string, number> {
  const changes = new Map<string, number>();
  const count = (order: Order | null, sign: 1 | -1) => {
    if (!order || !isPaid(order)) return;
    for (const item of order.items) changes.set(item.code, (changes.get(item.code) ?? 0) + item.qty * sign);
  };
  count(before, 1);
  count(after, -1);
  return new Map([...changes].filter(([, units]) => units !== 0));
}

/* ------------------------------------------------------------ Cobrado */

export const salesPeriods = ['today', '7d', '30d'] as const;
export type SalesPeriod = (typeof salesPeriods)[number];

export type SalesSummary = {
  from: Date;
  to: Date;
  total: number;
  /** Pedidos pagados en el periodo. */
  count: number;
  units: number;
  average: number;
  /** Lo cobrado en el mismo tramo del periodo anterior. */
  previous: number;
  /** Puntos de la curva. Hoy se va acumulando por hora; en los demás, cada punto es un tramo de días. */
  points: Array<{ at: Date; value: number }>;
};

const dayStart = (date: Date, shift = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift);
const shiftDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());

/** Desde qué momento cuenta un periodo ("7d" = hoy y los seis días anteriores). */
export function salesFrom(period: SalesPeriod, now: Date): Date {
  return period === 'today' ? dayStart(now) : dayStart(now, 1 - Number.parseInt(period, 10));
}

/** Cuánto se cobró en un periodo, comparado con el anterior hasta la misma hora. */
export function salesSummary(orders: readonly Order[], period: SalesPeriod, now: Date = new Date()): SalesSummary {
  const from = salesFrom(period, now);
  const paid = orders.filter(isPaid).map((order) => ({ time: Date.parse(order.paidAt ?? order.createdAt), total: order.total, units: order.items.reduce((n, item) => n + item.qty, 0) }));
  const sum = (a: Date, b: Date) => paid.reduce((acc, p) => (p.time >= a.getTime() && p.time <= b.getTime() ? acc + p.total : acc), 0);
  const inside = paid.filter((p) => p.time >= from.getTime() && p.time <= now.getTime());
  const total = inside.reduce((acc, p) => acc + p.total, 0);

  // Se redondea porque el cambio de horario puede dejar un día de 23 o 25 horas.
  const days = Math.round((dayStart(now, 1).getTime() - from.getTime()) / 86_400_000);
  const previous = sum(shiftDays(from, -days), shiftDays(now, -days));

  const points: SalesSummary['points'] = [];
  if (period === 'today') {
    const first = inside.reduce((min, p) => Math.min(min, new Date(p.time).getHours()), Math.min(8, now.getHours()));
    const step = Math.max(1, Math.ceil((now.getHours() - first) / 7));
    for (let hour = first; hour < now.getHours(); hour += step) {
      const at = new Date(from.getFullYear(), from.getMonth(), from.getDate(), hour);
      points.push({ at, value: sum(from, at) });
    }
    points.push({ at: now, value: total });
  } else {
    const size = days <= 7 ? 1 : Math.ceil(days / 6);
    // Se cuenta desde hoy hacia atrás, así el último tramo siempre está completo.
    for (let end = 0; end < days; end += size) {
      const a = dayStart(now, 1 - end - size);
      const b = new Date(dayStart(now, 1 - end).getTime() - 1);
      points.unshift({ at: a < from ? from : a, value: sum(a < from ? from : a, b < now ? b : now) });
    }
  }
  return { from, to: now, total, count: inside.length, units: inside.reduce((acc, p) => acc + p.units, 0), average: inside.length ? Math.round(total / inside.length) : 0, previous, points };
}

/* --------------------------------------------------------------- Stock */

/** Con esto o menos días de venta por delante, se avisa que hay que reponer. */
export const LOW_STOCK_DAYS = 5;

export type ProductSales = {
  product: Product;
  /** Unidades vendidas cada día, de hace seis días hasta hoy. */
  daily: number[];
  sold: number;
  money: number;
  /** Para cuántos días alcanza al ritmo de esta semana; null si no se vendió nada o no se lleva stock. */
  daysLeft: number | null;
  low: boolean;
};

/** Ventas de los últimos 7 días por producto, del que más dinero dejó al que menos. */
export function productSales(products: readonly Product[], orders: readonly Order[], now: Date = new Date()): ProductSales[] {
  const starts = Array.from({ length: 7 }, (_, index) => dayStart(now, index - 6).getTime());
  return products
    .map((product) => {
      const daily = starts.map(() => 0);
      let money = 0;
      for (const order of orders) {
        if (!isPaid(order)) continue;
        const time = Date.parse(order.paidAt ?? order.createdAt);
        if (time < starts[0]! || time > now.getTime()) continue;
        const day = starts.findLastIndex((start) => time >= start);
        for (const item of order.items) {
          if (item.code !== product.code) continue;
          daily[day]! += item.qty;
          money += item.qty * item.price;
        }
      }
      const sold = daily.reduce((a, b) => a + b, 0);
      const daysLeft = sold > 0 && product.stock !== null ? Math.max(0, Math.round(product.stock / (sold / 7))) : null;
      return { product, daily, sold, money, daysLeft, low: product.stock !== null && (product.stock <= 0 || (daysLeft !== null && daysLeft <= LOW_STOCK_DAYS)) };
    })
    .sort((a, b) => b.money - a.money);
}

/** Lo cobrado por ciudad en un periodo, de más a menos. */
export function salesByCity(orders: readonly Order[], period: SalesPeriod, now: Date = new Date()): Array<{ city: string; total: number }> {
  const from = salesFrom(period, now).getTime();
  const totals = new Map<string, number>();
  for (const order of orders) {
    if (!isPaid(order) || !order.city) continue;
    const time = Date.parse(order.paidAt ?? order.createdAt);
    if (time >= from && time <= now.getTime()) totals.set(order.city, (totals.get(order.city) ?? 0) + order.total);
  }
  return [...totals].map(([city, total]) => ({ city, total })).sort((a, b) => b.total - a.total);
}
