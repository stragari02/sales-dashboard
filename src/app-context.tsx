import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getDictionary, type Dictionary, type Locale } from './i18n';

export const CURRENCY = 'USD';
export type Appearance = 'light' | 'dark' | 'system';
type Prefs = { locale: Locale; appearance: Appearance };

const PREFS_KEY = 'sales-dashboard-prefs';

function readPrefs(): Prefs {
  const locale: Locale = navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
  try {
    const saved = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    return {
      locale: saved.locale === 'es' || saved.locale === 'en' ? saved.locale : locale,
      appearance: saved.appearance === 'light' || saved.appearance === 'dark' ? saved.appearance : 'system',
    };
  } catch {
    return { locale, appearance: 'system' };
  }
}

/** El símbolo y el número por separado. Los centavos solo se muestran si los hay. */
function splitMoney(amount: number, locale: Locale) {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const number = new Intl.NumberFormat(locale === 'es' ? 'es-BO' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
  return { symbol: locale === 'es' ? 'US$' : '$', number };
}

export type AppContextValue = {
  t: Dictionary;
  locale: Locale;
  toggleLocale(): void;
  appearance: Appearance;
  setAppearance(value: Appearance): void;
  /** Aviso que leen los lectores de pantalla. */
  announce(message: string): void;
  /** "hace 3 días", "hace 2 h". */
  formatRelative(iso: string): string;
  formatMoney(amount: number): string;
  moneyParts(amount: number): { symbol: string; number: string };
};

const AppContext = createContext<AppContextValue | null>(null);

/** Idioma, modo claro u oscuro y formatos de fecha y dinero. */
export function AppProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(readPrefs);
  const [liveMessage, setLiveMessage] = useState('');
  const { locale, appearance } = prefs;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.mode = appearance;
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* modo privado: vale solo hasta cerrar */
    }
  }, [prefs, locale, appearance]);

  const announce = useCallback((message: string) => {
    // Se borra y se vuelve a poner para que se lea aunque el aviso sea el mismo.
    setLiveMessage('');
    window.setTimeout(() => setLiveMessage(message), 50);
  }, []);

  const value = useMemo<AppContextValue>(() => {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
    return {
      t: getDictionary(locale),
      locale,
      toggleLocale: () => setPrefs((p) => ({ ...p, locale: p.locale === 'es' ? 'en' : 'es' })),
      appearance,
      setAppearance: (next) => setPrefs((p) => ({ ...p, appearance: next })),
      announce,
      formatRelative(iso) {
        const minutes = Math.round((Date.parse(iso) - Date.now()) / 60_000);
        if (Math.abs(minutes) < 60) return relative.format(Math.min(minutes, 0), 'minute');
        const hours = Math.round(minutes / 60);
        if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
        return relative.format(Math.round(hours / 24), 'day');
      },
      formatMoney(amount) {
        const { symbol, number } = splitMoney(amount, locale);
        return locale === 'es' ? `${symbol}\u00a0${number}` : `${symbol}${number}`;
      },
      moneyParts: (amount) => splitMoney(amount, locale),
    };
  }, [locale, appearance, announce]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="db-live" role="status" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp() debe usarse dentro de <AppProvider>');
  return value;
}
