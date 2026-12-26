import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useApp } from '../app-context';
import { usePanel } from '../panel';
import { Button, cx } from '../ui';
import { Icon } from './icons';

/** Lista desplegable con el mismo aspecto que los demás campos (la del navegador es la más cómoda en celular). */
export function Select({ className, ...rest }: ComponentPropsWithRef<'select'>) {
  return <select className={cx('ui-input', 'db-select', className)} {...rest} />;
}

export type ViewProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Botón principal de la pantalla; en el celular se ve como un "+". */
  action?: { label: string; onClick(): void };
  className?: string;
  children: ReactNode;
};

/** Cada pantalla: título fijo arriba y contenido que se desplaza. Al cambiar de pantalla, el foco llega al título. */
export function View({ title, subtitle, action, className, children }: ViewProps) {
  const { t, toggleLocale, locale } = useApp();
  const panel = usePanel();
  return (
    <section className="db-screen">
      <header className="db-top">
        <div className="db-top-title">
          <h1 className="db-h1" tabIndex={-1} data-view-focus="">
            {title}
          </h1>
          {subtitle ? <div className="db-subtitle">{subtitle}</div> : null}
        </div>
        <button type="button" className="db-icon-button db-phone-only" onClick={panel.openSearch} aria-label={t.panel.search}>
          <Icon name="search" />
        </button>
        <button
          type="button"
          className="db-icon-button"
          aria-label={panel.scheme === 'dark' ? t.toLight : t.toDark}
          title={panel.scheme === 'dark' ? t.toLight : t.toDark}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            panel.toggleScheme({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
          }}
        >
          <Icon name={panel.scheme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <button type="button" className="db-icon-button db-lang" onClick={toggleLocale} aria-label={t.otherLanguage} title={t.otherLanguage}>
          {locale === 'es' ? 'EN' : 'ES'}
        </button>
        {action ? (
          <Button variant="primary" className="db-add" onClick={action.onClick} aria-label={action.label}>
            <Icon name="plus" />
            <span>{action.label}</span>
          </Button>
        ) : null}
      </header>
      <div className="db-body">
        <div className={cx('db-view', className)}>{children}</div>
      </div>
    </section>
  );
}
