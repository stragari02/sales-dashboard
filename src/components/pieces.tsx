import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx, withVars } from '../ui';
import type { SalesPeriod, SalesSummary } from '../sales';
import type { Order } from '../types';
import { useApp } from '../app-context';
import { Icon } from './icons';

/* Piezas pequeñas que comparten el resumen, los pedidos y los productos. */

const letters = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();

/** Cuadro con las iniciales; el color sale del nombre, así cada persona tiene siempre el mismo. */
export function Avatar({ name }: { name: string }) {
  const tone = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3;
  return (
    <span className="db-avatar" data-tone={tone} aria-hidden="true">
      {letters(name)}
    </span>
  );
}

/** Lo que se pidió, en una línea: "Pulse Buds ×2, Pulse Bass Speaker". */
export const itemsText = (order: Pick<Order, 'items'>) => order.items.map((item) => (item.qty > 1 ? `${item.name} ×${item.qty}` : item.name)).join(', ');

export function OrderTag({ status }: { status: Order['status'] }) {
  const { t } = useApp();
  return (
    <span className="db-tag" data-step={status}>
      {t.orders.status[status]}
    </span>
  );
}

/** Número grande de dinero. Avanza desde el valor anterior hasta el nuevo. */
export function BigMoney({ amount, className }: { amount: number; className?: string }) {
  const { formatMoney, moneyParts } = useApp();
  const [shown, setShown] = useState(0);
  const reached = useRef(0);
  useEffect(() => {
    const show = (value: number) => {
      reached.current = value;
      setShown(value);
    };
    const from = reached.current;
    if (from === amount) return;
    if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return show(amount);
    const begin = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const progress = Math.min(1, Math.max(0, (time - begin) / 700));
      show(progress === 1 ? amount : Math.round(from + (amount - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // Con la pestaña oculta no hay cuadros: el número final se pone igual.
    const safety = window.setTimeout(() => show(amount), 900);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(safety);
    };
  }, [amount]);
  const { symbol, number } = moneyParts(shown);
  return (
    <p className={cx('db-big', className)}>
      <span className="db-visually-hidden">{formatMoney(amount)}</span>
      <span aria-hidden="true">
        <span className="db-big-symbol">{symbol}</span>
        {number}
      </span>
    </p>
  );
}

/** Bloque del resumen: se abre y se cierra tocando el título. */
export function Block({ title, action, wide, children }: { title: string; action?: ReactNode; wide?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <section className="db-block" data-wide={wide ? '' : undefined} data-closed={open ? undefined : ''} aria-labelledby={id}>
      <header className="db-block-head">
        <h2 className="db-block-title">
          <button type="button" id={id} aria-expanded={open} onClick={() => setOpen(!open)}>
            {title}
            <Icon name="chevron" />
          </button>
        </h2>
        {action}
      </header>
      <div className="db-fit" inert={!open}>
        <div>{children}</div>
      </div>
    </section>
  );
}

/** Botones pegados de los que se elige uno (periodo, estado). */
export function Segments<K extends string>({ label, value, options, onChange, small }: { label: string; value: K; options: ReadonlyArray<{ key: K; label: string; count?: number }>; onChange(key: K): void; small?: boolean }) {
  return (
    <div className="db-seg" data-size={small ? 'sm' : undefined} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.key} type="button" aria-pressed={option.key === value} onClick={() => onChange(option.key)}>
          {option.label}
          {option.count === undefined ? null : <small>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}

/** Texto debajo de cada punto de la curva. */
function usePointLabels(summary: SalesSummary, period: SalesPeriod): string[] {
  const { t, locale } = useApp();
  const tag = locale === 'es' ? 'es-BO' : 'en-US';
  const format = new Intl.DateTimeFormat(
    tag,
    period === 'today' ? { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' } : period === '7d' ? { weekday: 'short' } : { day: 'numeric', month: 'short' },
  );
  return summary.points.map((point, index) =>
    index < summary.points.length - 1 ? format.format(point.at).replace(/\.$/, '') : period === 'today' ? t.summary.now : period === '7d' ? t.summary.todayPoint : format.format(point.at).replace(/\.$/, ''),
  );
}

/** Curva de lo cobrado. El valor de cada punto se ve al pasar el mouse o tocarlo. */
export function SalesCurve({ summary, period }: { summary: SalesSummary; period: SalesPeriod }) {
  const { t, formatMoney } = useApp();
  const labels = usePointLabels(summary, period);
  const fade = useId();
  const { points } = summary;
  const max = Math.max(1, ...points.map((p) => p.value)) * 1.18;
  const at = points.map((p, i) => [((i + 0.5) / points.length) * 100, 100 - (p.value / max) * 100] as const);
  const line = at.reduce((path, [x, y], i) => {
    const before = at[i - 1];
    if (!before) return `M0 ${y}L${x} ${y}`;
    const middle = (before[0] + x) / 2;
    return `${path}C${middle} ${before[1]} ${middle} ${y} ${x} ${y}`;
  }, '');
  const path = `${line}L100 ${at.at(-1)?.[1] ?? 100}`;
  return (
    // La clave hace que la línea se vuelva a dibujar al cambiar de periodo.
    <div className="db-curve" key={period}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <stop className="db-curve-from" />
            <stop offset="1" className="db-curve-to" />
          </linearGradient>
        </defs>
        <path className="db-curve-area" fill={`url(#${fade})`} d={`${path}V100H0Z`} />
        <path className="db-curve-line" d={path} />
      </svg>
      <ol aria-label={t.summary.curve} style={withVars({ '--db-points': points.length })}>
        {points.map((point, i) => (
          <li key={point.at.getTime()} style={withVars({ '--db-y': (at[i]?.[1] ?? 100) / 100 })}>
            {labels[i]}
            <span>{formatMoney(point.value)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Lista con barras: nombre, valor y qué tan grande es frente al primero. */
export function Ranking({ label, rows }: { label: string; rows: Array<{ key: string; label: string; value: string; amount: number }> }) {
  const max = Math.max(1, ...rows.map((row) => row.amount));
  return (
    <ol className="db-rank" aria-label={label}>
      {rows.map((row) => (
        <li key={row.key}>
          <div>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
          <Meter value={row.amount / max} />
        </li>
      ))}
    </ol>
  );
}

export function Meter({ value, warn }: { value: number; warn?: boolean }) {
  return (
    <span className="db-meter" data-warn={warn ? '' : undefined} aria-hidden="true">
      <i style={withVars({ '--db-value': Math.min(1, Math.max(0, value)) })} />
    </span>
  );
}
