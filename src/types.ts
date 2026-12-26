/** Pasos de un pedido: falta confirmar el pago → preparar → en camino → entregado. */
export const orderStatuses = ['payment', 'preparing', 'shipping', 'delivered'] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export type Product = {
  id: string;
  code: string;
  name: string;
  price: number;
  /** Unidades que quedan; null si no se lleva la cuenta. En negativo es lo que falta entregar. */
  stock: number | null;
  /** Cuántas había al reponer; sirve para dibujar la barra de stock. */
  stockFull: number;
};

/** Nombre y precio se copian al hacer el pedido: si después cambia el precio, el pedido no cambia. */
export type OrderItem = { code: string; name: string; price: number; qty: number };

export type Order = {
  id: string;
  number: number;
  customer: string;
  city?: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
  /** Mientras no esté, el pedido no cuenta como venta. */
  paidAt?: string;
  deliveredAt?: string;
};
