import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { animate } from './animate';
import { useApp } from './app-context';
import { loadOrders, loadProducts } from './data';
import { buildOrderItems, orderTotal, stepOrder, stockChanges } from './sales';
import type { Order, OrderStatus, Product } from './types';
import { useToast } from './ui';

export type NewOrder = { customer: string; city?: string; note?: string; lines: Array<{ code: string; qty: number }> };
export type ProductInput = { name: string; price: number; stock: number | null };

type Data = { orders: Order[]; products: Product[] };

/**
 * Pedidos y productos en memoria, compartidos por todo el panel: el menú, el resumen, la lista y
 * el detalle cambian juntos. Al recargar la página vuelven los datos de ejemplo.
 */
export type Store = Data & {
  now: Date;
  /** Cambia el paso de un pedido y deja un aviso con "Deshacer". */
  moveOrder(order: Order, status: OrderStatus): void;
  createOrder(input: NewOrder): Order;
  removeOrder(order: Order): void;
  createProduct(input: ProductInput & { code: string }): void;
  updateProduct(id: string, patch: Partial<ProductInput>): void;
  removeProduct(product: Product): void;
};

const StoreContext = createContext<Store | null>(null);

/** Reemplaza, agrega o quita un pedido, y ajusta el stock según lo que cambió. */
export function replaceOrder(data: Data, id: string, after: Order | null): Data {
  const before = data.orders.find((order) => order.id === id) ?? null;
  const changes = stockChanges(before, after);
  const orders = before
    ? data.orders.flatMap((order) => (order.id === id ? (after ? [after] : []) : [order]))
    : after
      ? [...data.orders, after].sort((a, b) => b.number - a.number)
      : data.orders;
  const products = data.products.map((product) =>
    changes.has(product.code) && product.stock !== null ? { ...product, stock: product.stock + changes.get(product.code)! } : product,
  );
  return { orders, products };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { t } = useApp();
  const toast = useToast();
  const [data, setData] = useState<Data>(() => ({ orders: loadOrders(), products: loadProducts() }));
  const [now, setNow] = useState(() => new Date());
  const lastNumber = useRef(Math.max(0, ...data.orders.map((order) => order.number)));
  const notices = useRef(new Map<string, number>());

  // "hace 6 min" y lo cobrado hoy se ponen al día solos.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const change = useCallback((update: (current: Data) => Data) => {
    animate(() => {
      setNow(new Date());
      setData(update);
    });
  }, []);

  const value = useMemo<Store>(() => {
    const step = (id: string, status: OrderStatus) =>
      change((current) => {
        const order = current.orders.find((o) => o.id === id);
        return order ? replaceOrder(current, id, stepOrder(order, status, new Date().toISOString())) : current;
      });
    return {
      ...data,
      now,
      moveOrder(order, status) {
        step(order.id, status);
        // Un solo aviso por pedido: el nuevo reemplaza al anterior.
        const before = notices.current.get(order.id);
        if (before !== undefined) toast.dismiss(before);
        notices.current.set(
          order.id,
          toast.show({ message: `${order.customer}: ${t.orders.moved[status]}`, action: { label: t.undo, onAction: () => step(order.id, order.status) } }),
        );
      },
      createOrder({ customer, city, note, lines }) {
        const items = buildOrderItems(lines, data.products);
        const number = ++lastNumber.current;
        const stamp = new Date().toISOString();
        const order: Order = { id: `order-${number}`, number, customer, city, note, items, total: orderTotal(items), status: 'payment', createdAt: stamp, updatedAt: stamp };
        change((current) => replaceOrder(current, order.id, order));
        return order;
      },
      removeOrder(order) {
        change((current) => replaceOrder(current, order.id, null));
        toast.show({ message: t.orders.removed(order.customer), action: { label: t.undo, onAction: () => change((current) => replaceOrder(current, order.id, order)) } });
      },
      createProduct: (input) =>
        change((current) => ({ ...current, products: [...current.products, { ...input, id: `product-${input.code}`, stockFull: Math.max(0, input.stock ?? 0) }] })),
      updateProduct: (id, patch) =>
        change((current) => ({
          ...current,
          products: current.products.map((p) => (p.id === id ? { ...p, ...patch, stockFull: patch.stock == null ? p.stockFull : Math.max(patch.stock, p.stockFull) } : p)),
        })),
      removeProduct(product) {
        change((current) => ({ ...current, products: current.products.filter((p) => p.id !== product.id) }));
        toast.show({ message: t.products.removed(product.name), action: { label: t.undo, onAction: () => change((current) => ({ ...current, products: [...current.products, product] })) } });
      },
    };
  }, [data, now, change, toast, t]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore() debe usarse dentro de <StoreProvider>');
  return value;
}
