import { flushSync } from 'react-dom';

/**
 * Qué cambia en la pantalla:
 * - `update`: se queda en la misma pantalla (una fila cambia de lugar o se va).
 * - `screen`: se pasa a otra pantalla.
 * - `mode`: claro u oscuro; se abre en círculo desde el botón.
 */
export type ChangeKind = 'update' | 'screen' | 'mode';

let running = 0;

/** Solo se animan por separado las filas que se ven completas; las demás cambian con el resto. */
function nameRows(on: boolean) {
  const body = document.querySelector('.db-body')?.getBoundingClientRect();
  const top = Math.max(0, body?.top ?? 0);
  const end = Math.min(window.innerHeight, body?.bottom ?? window.innerHeight);
  for (const row of document.querySelectorAll<HTMLElement>('.db [data-vt]')) {
    const box = row.getBoundingClientRect();
    const visible = on && box.height > 0 && box.top >= top && box.bottom <= end && !row.closest('[data-closed]');
    row.style.setProperty('view-transition-name', visible ? (row.dataset.vt ?? 'none') : 'none');
    row.style.setProperty('view-transition-class', 'db-lift');
  }
}

/** Aplica un cambio con una transición suave. Si el navegador no sabe animar, cambia al instante. */
export function animate(change: () => void, kind: ChangeKind = 'update') {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || calm || document.hidden) {
    change();
    return;
  }
  const root = document.documentElement;
  const id = ++running;
  const lift = kind === 'update';
  nameRows(lift);
  root.dataset.dbChange = kind;
  const transition = document.startViewTransition(() => {
    const focused = document.activeElement;
    flushSync(change);
    nameRows(lift);
    // Si el botón que se tocó ya no está, el foco pasa al título para no perderse.
    if (lift && focused && focused !== document.body && !focused.isConnected) {
      document.querySelector<HTMLElement>('[data-view-focus]')?.focus({ preventScroll: true });
    }
  });
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (id !== running) return; // ya empezó otra
      nameRows(false);
      delete root.dataset.dbChange;
    });
}
