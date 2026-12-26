import { useEffect, useState, type KeyboardEvent } from 'react';
import { animate } from '../animate';
import { useApp } from '../app-context';
import { usePanel } from '../panel';
import { isActiveOrder, nextOrderStatus } from '../sales';
import { useStore } from '../store';
import { orderStatuses, type Order, type OrderStatus } from '../types';
import { Button, Dialog } from '../ui';
import { Icon } from './icons';
import { Avatar, BigMoney, itemsText, OrderTag, Segments } from './pieces';
import { View } from './shared';

const PAGE = 50;

/** Pedidos en curso (y los entregados hoy); los anteriores se piden con un botón. */
export function OrdersPanel({ status }: { status?: OrderStatus }) {
  const { t } = useApp();
  const { orders, now } = useStore();
  const panel = usePanel();
  const [older, setOlder] = useState(0);
  useEffect(() => setOlder(0), [status]);

  const active = orders.filter((order) => isActiveOrder(order, now));
  const inStep = (list: Order[]) => (status ? list.filter((order) => order.status === status) : list);
  const past = older || !status || status === 'delivered' ? inStep(orders.filter((order) => !isActiveOrder(order, now))) : [];
  const rows = [...inStep(active), ...past.slice(0, older)];

  return (
    <View title={t.orders.title} subtitle={t.orders.subtitle(active.length)} action={{ label: t.orders.new, onClick: panel.newOrder }}>
      <Segments
        label={t.orders.filter}
        value={status ?? 'all'}
        options={[
          { key: 'all' as const, label: t.orders.all, count: active.length },
          ...orderStatuses.map((key) => ({ key, label: t.orders.status[key], count: active.filter((order) => order.status === key).length })),
        ]}
        onChange={(key) => panel.go({ name: 'orders', status: key === 'all' ? undefined : key })}
      />
      <OrderRows orders={rows} empty={orders.length === 0 ? t.orders.emptyAll : t.orders.empty} />
      {past.length > older ? (
        <Button variant="secondary" className="db-center" onClick={() => animate(() => setOlder(older + PAGE))}>
          {older ? t.orders.more : t.orders.older}
        </Button>
      ) : null}
    </View>
  );
}

/** Lista de pedidos. Con las flechas ↑ ↓ se pasa de uno a otro. */
export function OrderRows({ orders, empty }: { orders: Order[]; empty: string }) {
  const { t, formatRelative, formatMoney } = useApp();
  const { moveOrder } = useStore();
  const { selected, selectOrder } = usePanel();
  if (orders.length === 0) return <p className="db-nothing">{empty}</p>;

  function walk(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const row = (event.target as HTMLElement).closest('li');
    const next = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
    const button = next?.querySelector<HTMLElement>('.db-cover');
    if (!button) return;
    event.preventDefault();
    button.focus();
    if (selected) selectOrder((next as HTMLElement).dataset.order ?? null);
  }

  return (
    <ul className="db-orders" onKeyDown={walk}>
      {orders.map((order) => (
        <li key={order.id} className="db-order" data-order={order.id} data-selected={selected === order.id ? '' : undefined} data-vt={`ui-order-${order.id}`}>
          <Avatar name={order.customer} />
          <p className="db-order-who">
            <button type="button" className="db-cover" aria-expanded={selected === order.id} onClick={() => selectOrder(selected === order.id ? null : order.id)}>
              {order.customer}
            </button>
            <small>
              <time dateTime={order.createdAt}>{formatRelative(order.createdAt)}</time>
            </small>
          </p>
          <p className="db-order-what">{itemsText(order)}</p>
          <OrderTag status={order.status} />
          <span className="db-order-quick">
            {nextOrderStatus[order.status] ? (
              <button type="button" onClick={() => moveOrder(order, nextOrderStatus[order.status]!)}>
                {t.orders.advance[order.status]}
              </button>
            ) : null}
          </span>
          <span className="db-order-money">{formatMoney(order.total)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pedidos que esperan que se confirme el pago. */
export function WaitingOrders({ orders }: { orders: Order[] }) {
  const { t, formatRelative, formatMoney } = useApp();
  const { moveOrder } = useStore();
  const { selectOrder } = usePanel();
  if (orders.length === 0) return <p className="db-box db-nothing">{t.summary.waitingClear}</p>;
  return (
    <ul className="db-box db-waits">
      {orders.map((order) => (
        <li key={order.id} data-order={order.id} data-vt={`ui-wait-${order.id}`}>
          <Avatar name={order.customer} />
          <p>
            <strong>{order.customer}</strong>
            <small>
              {itemsText(order)}, {formatRelative(order.createdAt)}
            </small>
          </p>
          <span className="db-order-money">{formatMoney(order.total)}</span>
          <div className="db-actions">
            <Button variant="primary" size="sm" onClick={() => moveOrder(order, 'preparing')}>
              {t.orders.advance.payment}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => selectOrder(order.id)} aria-label={`${t.orders.see}: ${order.customer}`}>
              {t.orders.see}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PaymentsPanel() {
  const { t } = useApp();
  const { orders } = useStore();
  return (
    <View title={t.orders.paymentsTitle} subtitle={t.orders.paymentsHint} className="db-narrow">
      <WaitingOrders orders={orders.filter((order) => order.status === 'payment')} />
    </View>
  );
}

/* ------------------------------------------------------------- Detalle */

export function OrderDetail({ order }: { order: Order }) {
  const { t, formatRelative } = useApp();
  const { moveOrder, removeOrder } = useStore();
  const { selectOrder } = usePanel();
  const at = orderStatuses.indexOf(order.status);
  const next = nextOrderStatus[order.status];
  const previous = orderStatuses[at - 1];

  return (
    <div className="db-order-detail">
      <div className="db-who">
        <Avatar name={order.customer} />
        <p>
          <strong>{order.customer}</strong>
          <span>{[order.city, formatRelative(order.createdAt)].filter(Boolean).join(', ')}</span>
        </p>
      </div>
      <div className="db-box db-sum">
        <ul>
          {order.items.map((item) => (
            <li key={item.code}>{itemsText({ items: [item] })}</li>
          ))}
        </ul>
        <BigMoney amount={order.total} />
      </div>
      {order.note ? <p className="db-order-note">{order.note}</p> : null}
      <ol className="db-steps">
        {orderStatuses.map((step, index) => (
          <li key={step} data-state={index < at || order.status === 'delivered' ? 'done' : index === at ? 'now' : undefined} aria-current={index === at ? 'step' : undefined}>
            {t.orders.status[step]}
          </li>
        ))}
      </ol>
      <div className="db-actions">
        {next ? (
          <Button variant="primary" onClick={() => moveOrder(order, next)}>
            {t.orders.advance[order.status]}
          </Button>
        ) : null}
      </div>
      <div className="db-quiet-actions">
        {previous ? (
          <button type="button" onClick={() => moveOrder(order, previous)}>
            {t.orders.backTo(t.orders.status[previous])}
          </button>
        ) : null}
        <button type="button" data-kind="danger" onClick={() => { selectOrder(null); removeOrder(order); }}>
          {t.orders.remove}
        </button>
      </div>
    </div>
  );
}

/** El detalle como ventana, para pantallas donde no entra al costado. */
export function OrderDialog({ order, onClose }: { order: Order | undefined; onClose(): void }) {
  const { t } = useApp();
  return (
    <Dialog open={!!order} onClose={onClose} title={order ? t.orders.number(order.number) : t.orders.detail} closedBy="any" className="db-order-dialog">
      <button type="button" className="db-icon-button db-dialog-close" onClick={onClose} aria-label={t.orders.closeDetail}>
        <Icon name="close" />
      </button>
      {order ? <OrderDetail key={order.id} order={order} /> : null}
    </Dialog>
  );
}
