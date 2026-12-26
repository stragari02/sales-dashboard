import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { withVars } from '../ui';
import { isActiveOrder, isPaid, salesSummary } from '../sales';
import { orderStatuses } from '../types';
import { useStore } from '../store';
import { useApp } from '../app-context';
import { sections, useMedia, usePanel, type Section, type ViewState } from '../panel';
import { Icon } from './icons';
import { OrderDetail, OrderDialog } from './orders-panel';

const PANELS_KEY = 'sales-dashboard-panels';
/** Anchos en rem: mínimo, máximo y el de fábrica. */
const limits = { left: [11, 20, 14], right: [17, 32, 21] } as const;
type Side = keyof typeof limits;
type Panels = { left: number; right: number; folded: boolean };

const clamp = (side: Side, value: number) => Math.min(limits[side][1], Math.max(limits[side][0], value));

function readPanels(): Panels {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PANELS_KEY) ?? '{}') as Partial<Panels>;
    return { left: clamp('left', Number(saved.left) || limits.left[2]), right: clamp('right', Number(saved.right) || limits.right[2]), folded: saved.folded === true };
  } catch {
    return { left: limits.left[2], right: limits.right[2], folded: false };
  }
}

/**
 * Estructura del panel: menú a la izquierda, contenido al centro y el detalle del pedido a la
 * derecha. Los anchos se cambian arrastrando y se recuerdan. En el celular el menú va abajo.
 */
export function Shell({ children }: { children: ReactNode }) {
  const { t, formatMoney } = useApp();
  const { orders, now } = useStore();
  const { view, go, openSearch, selected, selectOrder } = usePanel();
  const [panels, setPanels] = useState(readPanels);
  const [dragging, setDragging] = useState<Side | null>(null);
  const [tree, setTree] = useState(true);
  const docked = useMedia('(min-width: 62rem)');
  const phone = useMedia('(max-width: 48rem)');
  const current = view.name;
  const order = orders.find((o) => o.id === selected);

  useEffect(() => {
    if (dragging) return;
    try {
      window.localStorage.setItem(PANELS_KEY, JSON.stringify(panels));
    } catch {
      /* sin espacio o modo privado: vale solo hasta cerrar */
    }
  }, [panels, dragging]);

  const fold = (folded: boolean) => setPanels((p) => ({ ...p, folded }));
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        setPanels((p) => ({ ...p, folded: !p.folded }));
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);

  /** Cierra el detalle y devuelve el foco a la fila de donde salió. */
  const closeDetail = () => {
    const id = selected;
    selectOrder(null);
    document.querySelector<HTMLElement>(`.db-order[data-order="${id}"] .db-cover`)?.focus();
  };

  // El detalle se sigue viendo mientras el panel se cierra.
  const lastOrder = useRef(order);
  if (order) lastOrder.current = order;
  const shownOrder = order ?? lastOrder.current;

  const active = orders.filter((o) => isActiveOrder(o, now));
  const pending = orders.filter((o) => !isPaid(o)).length;
  const cashed = salesSummary(orders, 'today', now).total;

  /* -------------------------------------------------- Marcador del menú */
  const navRef = useRef<HTMLUListElement>(null);
  const markerRef = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const marker = markerRef.current;
    if (!nav || !marker) return;
    const place = () => {
      const target = [...nav.querySelectorAll<HTMLElement>('[aria-current="page"]')].map((el) => el.parentElement!).find((li) => li.offsetHeight > 0);
      marker.hidden = !target;
      if (target) marker.style.cssText = `translate:${target.offsetLeft}px ${target.offsetTop}px;inline-size:${target.offsetWidth}px;block-size:${target.offsetHeight}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(nav);
    return () => watch.disconnect();
  }, [view, tree, phone, panels.folded]);

  /* ---------------------------------------------- Divisores que se arrastran */
  function startDrag(side: Side, event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const from = event.clientX;
    const width = side === 'left' && panels.folded ? 4 : panels[side];
    setDragging(side);
    const move = (e: globalThis.PointerEvent) => {
      const next = width + ((e.clientX - from) / rem) * (side === 'left' ? 1 : -1);
      // Si el menú se arrastra muy chico, se contrae y recuerda el ancho que tenía.
      if (side === 'left' && next < 8) setPanels((p) => ({ ...p, folded: true }));
      else setPanels((p) => ({ ...p, [side]: clamp(side, next), folded: side === 'left' ? false : p.folded }));
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener(
      'lostpointercapture',
      () => {
        handle.removeEventListener('pointermove', move);
        setDragging(null);
      },
      { once: true },
    );
  }
  const splitter = (side: Side, label: string) => (
    <div
      className="db-split"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={limits[side][0]}
      aria-valuemax={limits[side][1]}
      aria-valuenow={Math.round(panels[side])}
      tabIndex={0}
      data-side={side}
      data-dragging={dragging === side ? '' : undefined}
      onPointerDown={(event) => startDrag(side, event)}
      onDoubleClick={() => setPanels((p) => ({ ...p, [side]: limits[side][2] }))}
      onKeyDown={(event: KeyboardEvent) => {
        const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        if (!step) return;
        event.preventDefault();
        setPanels((p) => ({ ...p, [side]: clamp(side, p[side] + step * (side === 'left' ? 1 : -1)), folded: side === 'left' ? false : p.folded }));
      }}
    />
  );

  const status = view.name === 'orders' ? view.status : undefined;
  const showTree = tree || !!status;

  const link = (section: Section) => {
    const target: ViewState = { name: section };
    const isCurrent = current === section && !(status && showTree && !panels.folded && !phone);
    return (
      <a
        className="db-go"
        href={`#/${section}`}
        aria-current={isCurrent ? 'page' : undefined}
        aria-label={section === 'payments' && pending ? `${t.nav.payments}: ${t.panel.paymentsPending(pending)}` : t.nav[section]}
        data-within={current === section ? '' : undefined}
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey) return; // abrir en otra pestaña
          event.preventDefault();
          go(target);
        }}
      >
        <Icon name={section} />
        <span className="db-go-text">{t.nav[section]}</span>
        {section === 'payments' && pending ? <b data-hot="">{pending}</b> : null}
      </a>
    );
  };

  return (
    <div
      className="db-app"
      data-folded={panels.folded ? '' : undefined}
      data-detail={docked && order ? '' : undefined}
      data-dragging={dragging ? '' : undefined}
      style={withVars({ '--db-left': `${panels.left}rem`, '--db-right': `${panels.right}rem` })}
    >
      <a
        className="db-skip"
        href="#db-main"
        onClick={(event) => {
          event.preventDefault(); // la dirección con # ya se usa para las pantallas
          document.getElementById('db-main')?.focus();
        }}
      >
        {t.skipToContent}
      </a>

      <aside className="db-side">
        <div className="db-logo">
          <i aria-hidden="true" />
          <span className="db-when-open">
            {t.appName}
            <small>{t.subtitle}</small>
          </span>
        </div>
        <button type="button" className="db-find" onClick={openSearch} aria-label={t.panel.search} aria-keyshortcuts="Control+K">
          <Icon name="search" />
          <span className="db-when-open">{t.panel.search}</span>
          <kbd className="db-when-open">Ctrl K</kbd>
        </button>
        <nav aria-label={t.nav.label}>
          <ul className="db-nav" ref={navRef}>
            {sections.map((section) => (
              <NavItem key={section} tip={t.nav[section]}>
                {link(section)}
                {section === 'orders' ? (
                  <>
                    <button type="button" className="db-tree" aria-expanded={showTree} aria-label={t.panel.orderStates} onClick={() => setTree(!showTree)}>
                      <Icon name="chevron" />
                    </button>
                    <ul className="db-subnav" hidden={!showTree}>
                      {orderStatuses.map((step) => (
                        <li key={step}>
                          <a
                            className="db-go"
                            href={`#/orders?status=${step}`}
                            aria-current={status === step ? 'page' : undefined}
                            onClick={(event) => {
                              if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                              event.preventDefault();
                              go({ name: 'orders', status: step });
                            }}
                          >
                            {t.orders.status[step]}
                            <b>{active.filter((o) => o.status === step).length}</b>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </NavItem>
            ))}
            <li className="db-marker" role="presentation" ref={markerRef} />
          </ul>
        </nav>
        <ul className="db-foot">
          <NavItem tip={t.panel.expand}>
            <button
              type="button"
              className="db-go db-fold"
              aria-expanded={!panels.folded}
              aria-label={panels.folded ? t.panel.expand : t.panel.collapse}
              aria-keyshortcuts="Control+B"
              onClick={() => fold(!panels.folded)}
            >
              <Icon name="fold" />
              <span className="db-go-text">{t.panel.collapse}</span>
              <kbd className="db-when-open">Ctrl B</kbd>
            </button>
          </NavItem>
        </ul>
        {splitter('left', t.panel.menuWidth)}
      </aside>

      <main className="db-main" id="db-main" tabIndex={-1}>
        {children}
      </main>

      <aside
        className="db-dock"
        aria-label={t.orders.detail}
        inert={!(docked && order)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') closeDetail();
        }}
      >
        <div className="db-dock-panel">
          {docked && shownOrder ? (
            <>
              <header className="db-dock-head">
                <h2>{t.orders.number(shownOrder.number)}</h2>
                <button type="button" className="db-icon-button" onClick={closeDetail} aria-label={t.orders.closeDetail}>
                  <Icon name="close" />
                </button>
              </header>
              <OrderDetail key={shownOrder.id} order={shownOrder} />
            </>
          ) : null}
        </div>
        {splitter('right', t.panel.detailWidth)}
      </aside>

      <footer className="db-status">
        <button type="button" onClick={() => go({ name: 'payments' })}>
          <span className="db-dot" data-step={pending ? 'payment' : 'delivered'} />
          {pending ? t.panel.paymentsPending(pending) : t.panel.paymentsClear}
        </button>
        <span>{t.panel.cashedToday(formatMoney(cashed))}</span>
        <span>{t.panel.onTheWay(active.filter((o) => o.status === 'shipping').length)}</span>
        <span>{t.panel.sampleData}</span>
      </footer>

      {docked ? null : <OrderDialog order={order} onClose={() => selectOrder(null)} />}
    </div>
  );
}

/** Opción del menú; con el menú contraído, el nombre sale al costado al pasar el mouse o llegar con el teclado. */
function NavItem({ tip, children }: { tip: string; children: ReactNode }) {
  return (
    <li className="db-nav-item">
      {children}
      <span className="db-tip" aria-hidden="true">
        {tip}
      </span>
    </li>
  );
}
