import type { Section } from '../panel';

const paths = {
  summary: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z',
  orders: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0',
  payments: 'M4 6h16v12H4zM4 10h16M8 15h3',
  products: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4 4',
  fold: 'M11 6l-6 6 6 6M19 6l-6 6 6 6',
  chevron: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v1M12 21v1M2 12h1M21 12h1M5 5l.7.7M18.3 18.3l.7.7M5 19l.7-.7M18.3 5.7L19 5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
} satisfies Record<Section, string> & Record<string, string>;

export type IconName = keyof typeof paths;

/** Íconos de línea, solo de adorno: el texto o la etiqueta siempre va aparte. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="db-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
