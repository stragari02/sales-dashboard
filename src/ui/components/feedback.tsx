'use client';
/**
 * Avisos, ventanas de confirmación y formas de carga.
 *
 * - Toast: aviso corto abajo de la pantalla ("Pedido borrado · Deshacer"). Se va solo, pero
 *   espera mientras la persona tiene el mouse o el foco encima. Los lectores de pantalla lo leen.
 * - Dialog: ventana que bloquea la página hasta que se responde. Usa la ventana propia del
 *   navegador, que ya maneja el foco, la tecla Esc y el botón Atrás del celular.
 * - Skeleton: formas grises mientras algo carga, para que la página no salte al llegar los datos.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cx, withVars } from '../utils';

/* ------------------------------------------------------------- Toast */

export type ToastOptions = {
  message: string;
  /** Un botón de acción, por ejemplo "Deshacer". */
  action?: { label: string; onAction(): void };
  /** Milisegundos antes de irse solo. Por defecto 6000. */
  duration?: number;
  /** Se llama si el aviso se va sin que se toque la acción (se cerró o pasó el tiempo). */
  onExpire?(): void;
  tone?: 'neutral' | 'success' | 'danger';
};

type ToastItem = ToastOptions & { id: number };

export type ToastApi = {
  show(options: ToastOptions): number;
  dismiss(id: number): void;
};

const ToastContext = createContext<ToastApi | null>(null);

export type ToastLabels = {
  /** Nombre de la zona de avisos ("Avisos"). */
  region: string;
  close: string;
  /** Se agrega a lo que se lee en voz alta cuando el aviso trae un botón ("Hay una acción disponible"). */
  actionsAvailable: string;
};

export type ToastProviderProps = { labels: ToastLabels; children: ReactNode };

/**
 * Pone la zona de avisos y deja usar `useToast()` adentro.
 * Si la página se cierra con avisos pendientes, se dan por aceptados (se llama a `onExpire`).
 */
export function ToastProvider({ labels, children }: ToastProviderProps) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [spoken, setSpoken] = useState('');
  const nextId = useRef(1);
  const itemsRef = useRef<ToastItem[]>([]);
  const timers = useRef(new Map<number, { left: number; started: number; handle?: number }>());
  const paused = useRef(false);
  const regionRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  itemsRef.current = items;

  const remove = useCallback((id: number, expired: boolean) => {
    const item = itemsRef.current.find((entry) => entry.id === id);
    const timer = timers.current.get(id);
    if (timer?.handle) window.clearTimeout(timer.handle);
    timers.current.delete(id);
    if (!item) return;
    // Si el foco estaba en este aviso, pasa al siguiente o vuelve a donde estaba.
    const region = regionRef.current;
    if (region && region.contains(document.activeElement)) {
      const others = [...region.querySelectorAll<HTMLElement>('[data-toast-id]')].filter((el) => el.dataset.toastId !== String(id));
      const target = others[0]?.querySelector<HTMLElement>('button') ?? (returnFocus.current?.isConnected ? returnFocus.current : null);
      target?.focus();
    }
    setItems((current) => current.filter((entry) => entry.id !== id));
    if (expired) item.onExpire?.();
  }, []);

  const start = useCallback(
    (id: number) => {
      const timer = timers.current.get(id);
      if (!timer || paused.current) return;
      timer.started = Date.now();
      timer.handle = window.setTimeout(() => remove(id, true), timer.left);
    },
    [remove],
  );

  const pause = useCallback((value: boolean) => {
    if (paused.current === value) return;
    paused.current = value;
    for (const [id, timer] of timers.current) {
      if (value) {
        if (timer.handle) window.clearTimeout(timer.handle);
        timer.handle = undefined;
        timer.left = Math.max(1000, timer.left - (Date.now() - timer.started));
      } else start(id);
    }
  }, [start]);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      if (!(regionRef.current?.contains(document.activeElement))) returnFocus.current = document.activeElement as HTMLElement | null;
      setItems((current) => [...current, { ...options, id }]);
      timers.current.set(id, { left: options.duration ?? 6000, started: Date.now() });
      start(id);
      // Se lee en voz alta solo el texto; si hay un botón, se avisa que existe.
      const text = options.action ? `${options.message}. ${labels.actionsAvailable}` : options.message;
      const notify = (document as Document & { ariaNotify?: (message: string) => void }).ariaNotify;
      if (typeof notify === 'function') notify.call(document, text);
      else setSpoken((previous) => (previous === text ? `${text} ` : text));
      return id;
    },
    [labels.actionsAvailable, start],
  );

  const dismiss = useCallback((id: number) => remove(id, true), [remove]);

  // La zona se muestra encima de todo solo cuando hay avisos.
  useEffect(() => {
    const region = regionRef.current as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!region?.showPopover) return;
    const open = region.matches(':popover-open');
    if (items.length > 0 && !open) region.showPopover();
    if (items.length === 0 && open) region.hidePopover?.();
    if (items.length === 0) pause(false);
  }, [items.length, pause]);

  // Al cerrar la página (o salir del panel) con avisos pendientes, se dan por aceptados.
  useEffect(() => {
    const flush = () => {
      for (const item of itemsRef.current) item.onExpire?.();
      itemsRef.current = [];
      for (const timer of timers.current.values()) if (timer.handle) window.clearTimeout(timer.handle);
      timers.current.clear();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <p className="ui-visually-hidden" role="status" aria-live="polite">
        {spoken}
      </p>
      <section
        ref={regionRef}
        className="ui-toasts"
        aria-label={labels.region}
        popover="manual"
        onPointerEnter={() => pause(true)}
        onPointerLeave={() => pause(regionRef.current?.contains(document.activeElement) ?? false)}
        onFocus={() => pause(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) pause(false);
        }}
        onKeyDown={(event) => {
          const id = (event.target as HTMLElement).closest<HTMLElement>('[data-toast-id]')?.dataset.toastId;
          if (event.key === 'Escape' && id) {
            event.preventDefault();
            remove(Number(id), true);
          }
        }}
      >
        <ol className="ui-toast-list">
          {items.map((item) => (
            <li key={item.id} className="ui-toast" data-toast-id={item.id} data-tone={item.tone ?? 'neutral'}>
              <p className="ui-toast-message">{item.message}</p>
              {item.action ? (
                <button
                  type="button"
                  className="ui-toast-action"
                  onClick={() => {
                    item.action?.onAction();
                    remove(item.id, false);
                  }}
                >
                  {item.action.label}
                </button>
              ) : null}
              <button type="button" className="ui-toast-close" onClick={() => remove(item.id, true)}>
                <span aria-hidden="true">×</span>
                <span className="ui-visually-hidden">{labels.close}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast() debe usarse dentro de <ToastProvider>');
  return api;
}

/* ------------------------------------------------------------ Dialog */

export type DialogProps = {
  open: boolean;
  /**
   * Se llama al cerrarse. `value` es el `value` del botón que lo cerró (dentro de un
   * `<form method="dialog">`), o '' si se cerró con Esc, Atrás o tocando afuera.
   */
  onClose(value: string): void;
  title: ReactNode;
  description?: ReactNode;
  /** `any`: también se cierra tocando afuera. `closerequest` (por defecto): solo con Esc o Atrás. */
  closedBy?: 'any' | 'closerequest' | 'none';
  size?: 'sm' | 'md';
  className?: string;
  children?: ReactNode;
};

/**
 * Ventana que bloquea la página. Para una confirmación, los botones van dentro de
 * `<form method="dialog">` con un `value` cada uno; el botón seguro lleva `autoFocus`.
 */
export function Dialog({ open, onClose, title, description, closedBy = 'closerequest', size = 'sm', className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      onCloseRef.current(value);
    };
    dialog.addEventListener('close', handleClose);
    // Donde el navegador todavía no sabe cerrar tocando afuera, se hace a mano.
    let pressedOutside = false;
    const outside = (event: PointerEvent) => {
      const box = dialog.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    const down = (event: PointerEvent) => (pressedOutside = outside(event));
    const up = (event: PointerEvent) => {
      if (pressedOutside && outside(event)) dialog.close();
    };
    const needsHelp = closedBy === 'any' && !('closedBy' in HTMLDialogElement.prototype);
    if (needsHelp) {
      dialog.addEventListener('pointerdown', down);
      dialog.addEventListener('pointerup', up);
    }
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', down);
      dialog.removeEventListener('pointerup', up);
    };
  }, [closedBy]);

  return (
    <dialog
      ref={ref}
      className={cx('ui-dialog', className)}
      data-size={size}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      {...({ closedby: closedBy } as Record<string, string>)}
    >
      <h1 id={titleId} className="ui-dialog-title">
        {title}
      </h1>
      {description ? (
        <p id={descriptionId} className="ui-dialog-description">
          {description}
        </p>
      ) : null}
      {open ? children : null}
    </dialog>
  );
}

/* ---------------------------------------------------------- Skeleton */

export type SkeletonProps = {
  /** `text`: renglones; `block`: rectángulo; `circle`: avatar; `pill`: chip o botón. */
  shape?: 'text' | 'block' | 'circle' | 'pill';
  width?: string;
  height?: string;
  /** Renglones (solo `text`). */
  lines?: number;
  className?: string;
  style?: CSSProperties;
};

/** Forma gris de carga. Va dentro de `<SkeletonGroup>`, que la esconde de los lectores de pantalla. */
export function Skeleton({ shape = 'text', width, height, lines = 1, className, style }: SkeletonProps) {
  if (shape === 'text' && lines > 1) {
    return (
      <span className={cx('ui-skeleton-lines', className)} style={style}>
        {Array.from({ length: lines }, (_, index) => (
          <span key={index} className="ui-skeleton" data-shape="text" style={withVars({ '--ui-skeleton-width': index === lines - 1 ? '68%' : width })} />
        ))}
      </span>
    );
  }
  return (
    <span
      className={cx('ui-skeleton', className)}
      data-shape={shape}
      style={withVars({ '--ui-skeleton-width': width, '--ui-skeleton-height': height }, style)}
    />
  );
}

export type SkeletonGroupProps = {
  /** Texto que se anuncia una vez mientras carga ("Cargando pedidos…"). */
  label: string;
  className?: string;
  children: ReactNode;
};

/**
 * Agrupa las formas de carga. Los lectores de pantalla no las recorren: escuchan una sola vez
 * el texto de `label`.
 */
export function SkeletonGroup({ label, className, children }: SkeletonGroupProps) {
  const [message, setMessage] = useState('');
  // El aviso se pone un instante después, para que se lea (los avisos solo se leen al cambiar).
  useEffect(() => {
    const id = window.setTimeout(() => setMessage(label), 100);
    return () => window.clearTimeout(id);
  }, [label]);
  return (
    <>
      <p className="ui-visually-hidden" role="status">
        {message}
      </p>
      <div className={cx('ui-skeleton-group', className)} aria-busy="true" aria-hidden="true" inert>
        {children}
      </div>
    </>
  );
}
