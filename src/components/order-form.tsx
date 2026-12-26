import { useState, type FormEvent } from 'react';
import { useApp } from '../app-context';
import { usePanel } from '../panel';
import { useStore } from '../store';
import type { Order } from '../types';
import { Button, Dialog, Field, Input, Textarea } from '../ui';
import { Icon } from './icons';
import { Select } from './shared';

export function NewOrderDialog({ open, onClose, onCreated }: { open: boolean; onClose(): void; onCreated(order: Order): void }) {
  const { t } = useApp();
  return (
    <Dialog open={open} onClose={onClose} title={t.orders.new} size="md">
      <OrderForm onCancel={onClose} onCreated={onCreated} />
    </Dialog>
  );
}

type Line = { key: number; code: string; qty: string };
const isWhole = (qty: string) => Number.isInteger(Number(qty)) && Number(qty) >= 1;

function OrderForm({ onCancel, onCreated }: { onCancel(): void; onCreated(order: Order): void }) {
  const { t, formatMoney } = useApp();
  const { products, createOrder } = useStore();
  const { go } = usePanel();
  const [customer, setCustomer] = useState('');
  const [city, setCity] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([{ key: 1, code: '', qty: '1' }]);
  /** Los errores se muestran recién al intentar guardar. */
  const [checked, setChecked] = useState(false);

  const first = products[0];
  if (!first) {
    return (
      <div className="db-dialog-form">
        <p>{t.orders.form.noProducts}</p>
        <Button variant="primary" onClick={() => { onCancel(); go({ name: 'products' }); }}>
          {t.products.new}
        </Button>
      </div>
    );
  }

  // Sin elegir, cada renglón usa el primer producto de la lista.
  const codeOf = (line: Line) => line.code || first.code;
  const total = lines.reduce((sum, line) => sum + (products.find((p) => p.code === codeOf(line))?.price ?? 0) * (Number(line.qty) || 0), 0);
  const change = (key: number, patch: Partial<Line>) => setLines(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (!customer.trim() || !lines.every((line) => isWhole(line.qty))) return;
    onCreated(
      createOrder({
        customer: customer.trim(),
        city: city.trim() || undefined,
        note: note.trim() || undefined,
        lines: lines.map((line) => ({ code: codeOf(line), qty: Number(line.qty) })),
      }),
    );
  }

  return (
    <form className="db-task-form" onSubmit={submit} noValidate>
      <Field label={t.orders.form.customer} error={checked && !customer.trim() ? t.required : undefined}>
        <Input value={customer} onChange={(e) => setCustomer(e.target.value)} required maxLength={120} autoComplete="off" autoFocus />
      </Field>
      <Field label={`${t.orders.form.city} (${t.optional})`}>
        <Input value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} autoComplete="off" />
      </Field>
      <ul className="db-lines db-span-all">
        {lines.map((line) => (
          <li key={line.key}>
            <Field label={t.orders.form.product}>
              <Select value={codeOf(line)} onChange={(e) => change(line.key, { code: e.target.value })}>
                {products.map((p) => (
                  <option key={p.id} value={p.code}>
                    {`${p.name} (${formatMoney(p.price)}${p.stock === null ? '' : `, ${t.products.left(p.stock)}`})`}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.orders.form.qty} error={checked && !isWhole(line.qty) ? t.whole : undefined}>
              <Input type="number" inputMode="numeric" min={1} step={1} value={line.qty} onChange={(e) => change(line.key, { qty: e.target.value })} required />
            </Field>
            {lines.length > 1 ? (
              <button type="button" className="db-icon-button" aria-label={t.orders.form.removeLine} onClick={() => setLines(lines.filter((other) => other.key !== line.key))}>
                <Icon name="close" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {lines.length < products.length ? (
        <button
          type="button"
          className="db-link db-span-all"
          onClick={() => {
            const free = products.find((p) => !lines.some((line) => codeOf(line) === p.code));
            setLines([...lines, { key: Math.max(...lines.map((line) => line.key)) + 1, code: free?.code ?? '', qty: '1' }]);
          }}
        >
          {t.orders.form.addLine}
        </button>
      ) : null}
      <Field label={`${t.orders.form.note} (${t.optional})`} className="db-span-all">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder={t.orders.form.notePlaceholder} />
      </Field>
      <p className="db-form-total db-span-all">
        <span>{t.orders.form.total}</span>
        <strong>{formatMoney(total)}</strong>
      </p>
      <div className="ui-dialog-actions db-span-all">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" variant="primary">
          {t.orders.form.submit}
        </Button>
      </div>
    </form>
  );
}
