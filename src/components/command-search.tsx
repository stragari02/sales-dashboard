import { useEffect, useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Dialog } from '../ui';
import { useStore } from '../store';
import { useApp } from '../app-context';
import { sections, usePanel } from '../panel';
import { Icon } from './icons';
import { Avatar, itemsText } from './pieces';

type Hit = { key: string; text: string; also?: string; hint: string; icon: ReactNode; run(): void };

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Buscador rápido (Ctrl K): secciones, pedidos y acciones, sin soltar el teclado. */
export function CommandSearch({ open, onClose }: { open: boolean; onClose(): void }) {
  const { t } = useApp();
  return (
    <Dialog open={open} onClose={onClose} closedBy="any" size="md" className="db-command" title={<span className="db-visually-hidden">{t.panel.search}</span>}>
      <Search onDone={onClose} />
    </Dialog>
  );
}

function Search({ onDone }: { onDone(): void }) {
  const { t, formatMoney } = useApp();
  const { orders } = useStore();
  const panel = usePanel();
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const id = useId();

  const all = useMemo<Hit[]>(
    () => [
      ...sections.map((name) => ({ key: name, text: t.nav[name], hint: t.panel.goTo, icon: <Icon name={name} />, run: () => panel.go({ name }) })),
      { key: 'new-order', text: t.orders.new, hint: t.panel.action, icon: <Icon name="plus" />, run: panel.newOrder },
      { key: 'mode', text: t.panel.switchMode, hint: t.panel.action, icon: <Icon name="moon" />, run: () => panel.toggleScheme() },
      ...orders.map((order) => ({
        key: order.id,
        text: order.customer,
        also: `${order.number} ${itemsText(order)} ${order.city ?? ''} ${t.orders.status[order.status]}`,
        hint: `${t.orders.number(order.number)}, ${formatMoney(order.total)}`,
        icon: <Avatar name={order.customer} />,
        run: () => panel.selectOrder(order.id),
      })),
    ],
    [t, panel, orders, formatMoney],
  );
  const hits = useMemo(() => {
    const needle = plain(query.trim());
    if (!needle) return all.slice(0, sections.length + 1);
    const found = all.filter((hit) => plain(`${hit.text} ${hit.also ?? ''}`).includes(needle));
    // Lo que empieza con lo escrito va primero.
    const rank = (hit: Hit) => (plain(hit.text).startsWith(needle) ? 0 : 1);
    return found.sort((a, b) => rank(a) - rank(b)).slice(0, 8);
  }, [all, query]);

  useEffect(() => setAt(0), [query]);
  useEffect(() => {
    document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [at, id]);

  function choose(hit: Hit | undefined) {
    if (!hit) return;
    onDone();
    // Se espera a que la ventana se cierre, para que el foco pase al lugar nuevo.
    window.requestAnimationFrame(() => hit.run());
  }

  function keys(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (hits.length) setAt((at + (event.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(hits[at]);
    }
  }

  return (
    <>
      <label className="db-command-field">
        <Icon name="search" />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={hits.length ? `${id}-${at}` : undefined}
          aria-label={t.panel.searchLabel}
          placeholder={t.panel.searchPlaceholder}
          autoComplete="off"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={keys}
        />
        <kbd>Esc</kbd>
      </label>
      <ul id={`${id}-list`} role="listbox" aria-label={t.panel.results} className="db-hits">
        {hits.map((hit, index) => (
          <li key={hit.key} id={`${id}-${index}`} role="option" aria-selected={index === at} onClick={() => choose(hit)} onPointerMove={() => index !== at && setAt(index)}>
            <span className="db-hit-icon">{hit.icon}</span>
            <span>{hit.text}</span>
            <small>{hit.hint}</small>
          </li>
        ))}
      </ul>
      <p className="db-nothing" role="status" hidden={hits.length > 0}>
        {hits.length === 0 ? t.panel.noResults : ''}
      </p>
    </>
  );
}
