import { useMemo, useState } from 'react';
import { animate } from '../animate';
import { useApp } from '../app-context';
import { usePanel } from '../panel';
import { isActiveOrder, productSales, salesByCity, salesPeriods, salesSummary, type SalesPeriod } from '../sales';
import { useStore } from '../store';
import { orderStatuses } from '../types';
import { withVars } from '../ui';
import { Icon } from './icons';
import { OrderRows, WaitingOrders } from './orders-panel';
import { BigMoney, Block, Ranking, SalesCurve, Segments } from './pieces';
import { View } from './shared';

/** Lo primero que se ve al entrar: cómo va el negocio y qué espera una respuesta. */
export function SummaryPanel() {
  const { t, locale } = useApp();
  const { now } = useStore();
  const panel = usePanel();
  const date = new Intl.DateTimeFormat(locale === 'es' ? 'es-BO' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return (
    <View title={t.summary.title} subtitle={<span className="db-date">{date}</span>} action={{ label: t.orders.new, onClick: panel.newOrder }}>
      <SummaryBlocks />
    </View>
  );
}

function SummaryBlocks() {
  const { t, formatMoney } = useApp();
  const { orders, products, now } = useStore();
  const panel = usePanel();
  const [period, setPeriod] = useState<SalesPeriod>('today');

  const sales = useMemo(() => salesSummary(orders, period, now), [orders, period, now]);
  const selling = useMemo(() => productSales(products, orders, now), [products, orders, now]);
  // Primero el que se acaba antes.
  const low = selling.filter((row) => row.low && row.sold > 0).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))[0];
  const active = orders.filter((order) => isActiveOrder(order, now));
  const waiting = orders.filter((order) => order.status === 'payment');

  const cities = useMemo(() => salesByCity(orders, period, now), [orders, period, now]);

  const change = sales.previous ? Math.round((sales.total / sales.previous - 1) * 100) : null;
  const versus = t.summary.versus[period];
  const sentence = change === null || change === 0 ? null : change > 0 ? t.summary.more(change, versus) : t.summary.less(-change, versus);
  const steps = orderStatuses.map((status) => {
    const list = active.filter((order) => order.status === status);
    return { status, count: list.length, money: list.reduce((sum, order) => sum + order.total, 0) };
  });

  return (
    <div className="db-two">
      <Block
        title={t.summary.cashed}
        action={
          <Segments small label={t.summary.period} value={period} options={salesPeriods.map((key) => ({ key, label: t.summary.periods[key] }))} onChange={(key) => animate(() => setPeriod(key))} />
        }
      >
        <div className="db-lead">
          <div>
            <BigMoney amount={sales.total} />
            <p className="db-versus" data-direction={change !== null && change < 0 ? 'down' : undefined}>
              {sentence ? (
                <>
                  <strong>{sentence[0]}</strong>
                  {sentence[1]}
                </>
              ) : change === 0 ? (
                t.summary.same(versus)
              ) : (
                t.summary.noPrevious
              )}
            </p>
          </div>
          <dl className="db-facts">
            <div>
              <dt>{t.summary.paidOrders}</dt>
              <dd>{sales.count}</dd>
            </div>
            <div>
              <dt>{t.summary.average}</dt>
              <dd>{sales.count ? formatMoney(sales.average) : '–'}</dd>
            </div>
            <div>
              <dt>{t.summary.units}</dt>
              <dd>{sales.units}</dd>
            </div>
          </dl>
        </div>
        <SalesCurve summary={sales} period={period} />
        {low && low.product.stock !== null ? (
          <div className="db-alert">
            <Icon name="alert" />
            <p>
              <strong>{low.product.name}</strong>: {t.summary.lowStock(low.product.stock, low.daysLeft)}
            </p>
            <button type="button" className="db-soft-button" onClick={() => panel.go({ name: 'products' })}>
              {t.summary.seeStock}
            </button>
          </div>
        ) : null}
      </Block>

      <div className="db-stack">
        <Block
          title={t.summary.waiting}
          action={
            <button type="button" className="db-link" onClick={() => panel.go({ name: 'payments' })}>
              {t.summary.all}
            </button>
          }
        >
          <WaitingOrders orders={waiting.slice(0, 3)} />
        </Block>
      </div>

      <Block wide title={t.summary.active}>
        <div className="db-route">
          <div className="db-pipe" aria-hidden="true">
            {steps.map((step) => (
              <i key={step.status} data-step={step.status} style={withVars({ '--db-share': step.money || 1 })} />
            ))}
          </div>
          <ol className="db-route-steps">
            {steps.map((step) => (
              <li key={step.status} data-step={step.status}>
                <button type="button" onClick={() => panel.go({ name: 'orders', status: step.status })}>
                  <span className="db-dot" />
                  <span>{t.orders.status[step.status]}</span>
                  <strong>{step.count}</strong>
                  <small>{formatMoney(step.money)}</small>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </Block>

      <Block
        title={t.summary.selling}
        action={
          <button type="button" className="db-link" onClick={() => panel.go({ name: 'products' })}>
            {t.products.title}
          </button>
        }
      >
        {selling.length === 0 ? <p className="db-nothing">{t.products.empty}</p> : null}
        <ul className="db-selling">
          {selling.slice(0, 5).map((row) => {
            const max = Math.max(1, ...row.daily);
            return (
              <li key={row.product.id}>
                <p>
                  <strong>{row.product.name}</strong>
                  <small>{t.summary.sold(row.sold)}</small>
                </p>
                <span className="db-spark" aria-hidden="true">
                  {row.daily.map((units, index) => (
                    <i key={index} style={withVars({ '--db-value': units / max })} />
                  ))}
                </span>
                <span className="db-selling-money">{formatMoney(row.money)}</span>
                {row.product.stock === null ? null : (
                  <span className="db-tag" data-step={row.low ? 'payment' : 'delivered'}>
                    {row.low ? t.products.left(row.product.stock) : t.products.inStock(row.product.stock)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Block>

      <Block title={t.summary.cities}>
        {cities.length === 0 ? <p className="db-nothing">{t.summary.noSales}</p> : null}
        <Ranking label={t.summary.cities} rows={cities.slice(0, 5).map((row) => ({ key: row.city, label: row.city, value: formatMoney(row.total), amount: row.total }))} />
      </Block>

      <Block
        wide
        title={t.summary.recent}
        action={
          <button type="button" className="db-link" onClick={() => panel.go({ name: 'orders' })}>
            {t.summary.all}
          </button>
        }
      >
        <OrderRows orders={orders.slice(0, 5)} empty={t.orders.emptyAll} />
      </Block>
    </div>
  );
}
