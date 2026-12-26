import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate } from './animate';
import { AppProvider, useApp } from './app-context';
import { CommandSearch } from './components/command-search';
import { NewOrderDialog } from './components/order-form';
import { OrdersPanel, PaymentsPanel } from './components/orders-panel';
import { ProductsPanel } from './components/products-panel';
import { Shell } from './components/shell';
import { SummaryPanel } from './components/summary-panel';
import { PanelProvider, sections, useMedia, type PanelApi, type Section, type ViewState } from './panel';
import { StoreProvider } from './store';
import { orderStatuses, type OrderStatus } from './types';
import { ToastProvider, useToast } from './ui';

/** Cada pantalla tiene su dirección (#/orders?status=…): funciona el botón Atrás y se puede compartir. */
export function parseHash(hash: string): ViewState {
  const [name = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  if (name === 'orders') {
    const status = new URLSearchParams(query).get('status') as OrderStatus | null;
    return status && orderStatuses.includes(status) ? { name, status } : { name };
  }
  return { name: sections.includes(name as Section) ? name : 'summary' } as ViewState;
}

const toHash = (view: ViewState) => (view.name === 'orders' && view.status ? `#/orders?status=${view.status}` : `#/${view.name}`);

export function App() {
  return (
    <AppProvider>
      <Root />
    </AppProvider>
  );
}

function Root() {
  const { t } = useApp();
  return (
    <div className="db">
      <ToastProvider labels={t.toasts}>
        <StoreProvider>
          <Dashboard />
        </StoreProvider>
      </ToastProvider>
    </div>
  );
}

function Dashboard() {
  const { t, appearance, setAppearance } = useApp();
  const toast = useToast();
  const [view, setView] = useState<ViewState>(() => parseHash(window.location.hash));
  const [selected, selectOrder] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const docked = useMedia('(min-width: 62rem)');
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const scheme = appearance === 'system' ? (systemDark ? 'dark' : 'light') : appearance;
  const current = useRef(view.name);

  useEffect(() => {
    const onHash = () => {
      const next = parseHash(window.location.hash);
      // Cambiar solo el filtro de la lista no es cambiar de pantalla.
      const sameScreen = next.name === current.current;
      current.current = next.name;
      if (!docked) selectOrder(null);
      animate(
        () => {
          setView(next);
          if (!sameScreen) window.scrollTo(0, 0);
        },
        sameScreen ? 'update' : 'screen',
      );
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [docked]);

  const go = useCallback((next: ViewState) => {
    window.location.hash = toHash(next); // esto cambia la pantalla
  }, []);

  const toggleScheme = useCallback(
    (from?: { x: number; y: number }) => {
      const root = document.documentElement;
      root.style.setProperty('--db-x', from ? `${from.x}px` : '50%');
      root.style.setProperty('--db-y', from ? `${from.y}px` : '0px');
      animate(() => setAppearance(scheme === 'dark' ? 'light' : 'dark'), 'mode');
    },
    [scheme, setAppearance],
  );

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        // Con otra ventana abierta (un formulario a medias) no se abre encima.
        if (searching || !document.querySelector('dialog[open]')) setSearching(!searching);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [searching]);

  // Al cambiar de pantalla, el foco pasa al título nuevo (útil para lectores de pantalla y teclado).
  const focused = useRef(view.name);
  useEffect(() => {
    if (focused.current === view.name) return;
    focused.current = view.name;
    document.querySelector<HTMLElement>('[data-view-focus]')?.focus({ preventScroll: true });
  }, [view.name]);

  const panel = useMemo<PanelApi>(
    () => ({ view, go, scheme, toggleScheme, openSearch: () => setSearching(true), selected, selectOrder, newOrder: () => setOrdering(true) }),
    [view, go, scheme, toggleScheme, selected],
  );

  return (
    <PanelProvider value={panel}>
      <div className="db-router">
        <Shell>
          {view.name === 'summary' ? <SummaryPanel /> : null}
          {view.name === 'orders' ? <OrdersPanel status={view.status} /> : null}
          {view.name === 'payments' ? <PaymentsPanel /> : null}
          {view.name === 'products' ? <ProductsPanel /> : null}
        </Shell>
        <CommandSearch open={searching} onClose={() => setSearching(false)} />
        <NewOrderDialog
          open={ordering}
          onClose={() => setOrdering(false)}
          onCreated={(order) => {
            setOrdering(false);
            toast.show({ message: t.orders.form.created(order.number), tone: 'success', action: { label: t.orders.see, onAction: () => selectOrder(order.id) } });
          }}
        />
      </div>
    </PanelProvider>
  );
}
