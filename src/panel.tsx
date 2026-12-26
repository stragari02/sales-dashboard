import { createContext, useContext, useEffect, useState } from 'react';
import type { OrderStatus } from './types';

export const sections = ['summary', 'orders', 'payments', 'products'] as const;
export type Section = (typeof sections)[number];
export type ViewState = { name: 'orders'; status?: OrderStatus } | { name: Exclude<Section, 'orders'> };

/** Lo que cualquier pantalla puede pedirle al panel. */
export type PanelApi = {
  view: ViewState;
  go(view: ViewState): void;
  scheme: 'light' | 'dark';
  /** El punto es el centro del botón: desde ahí se abre el cambio de color. */
  toggleScheme(from?: { x: number; y: number }): void;
  openSearch(): void;
  /** Pedido abierto en el detalle. */
  selected: string | null;
  selectOrder(id: string | null): void;
  newOrder(): void;
};

const PanelContext = createContext<PanelApi | null>(null);
export const PanelProvider = PanelContext.Provider;

export function usePanel(): PanelApi {
  const value = useContext(PanelContext);
  if (!value) throw new Error('usePanel() debe usarse dentro de <Dashboard>');
  return value;
}

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const read = () => setMatch(media.matches);
    read();
    media.addEventListener('change', read);
    return () => media.removeEventListener('change', read);
  }, [query]);
  return match;
}
