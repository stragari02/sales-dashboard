import type { ElementType, ReactNode } from 'react';
import { cx, flag, type PolymorphicProps } from '../utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'glow' | 'glass' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonOwnProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** `theme` usa la forma del tema; pill (redondeado) y square (recto) la fuerzan. */
  shape?: 'theme' | 'pill' | 'square';
  fullWidth?: boolean;
  loading?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  children?: ReactNode;
};
export type ButtonProps<E extends ElementType = 'button'> = PolymorphicProps<E, ButtonOwnProps>;

/**
 * Botón. También puede ser un enlace: `<Button as="a" href>`.
 * Se puede ajustar con variables: --ui-button-bg (fondo), --ui-button-fg (texto),
 * --ui-button-border-color, --ui-button-radius, --ui-button-shadow, --ui-button-pad-block,
 * --ui-button-pad-inline y --ui-button-font.
 */
export function Button<E extends ElementType = 'button'>({
  as,
  variant,
  size,
  shape,
  fullWidth,
  loading,
  startIcon,
  endIcon,
  className,
  children,
  ...rest
}: ButtonProps<E>) {
  const Comp: ElementType = as ?? 'button';
  const nativeType = Comp === 'button' ? ((rest as { type?: string }).type ?? 'button') : undefined;
  return (
    <Comp
      className={cx('ui-button', className)}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      data-full={flag(fullWidth)}
      aria-busy={loading || undefined}
      {...rest}
      type={nativeType}
    >
      {startIcon ? (
        <span className="ui-button-icon" aria-hidden="true">
          {startIcon}
        </span>
      ) : null}
      <span className="ui-button-label">{children}</span>
      {endIcon ? (
        <span className="ui-button-icon" aria-hidden="true">
          {endIcon}
        </span>
      ) : null}
    </Comp>
  );
}

export type LinkButtonProps = Omit<ButtonProps<'a'>, 'as'> & { href: string };

/** Atajo: botón que lleva a otra página o sección. */
export function LinkButton(props: LinkButtonProps) {
  return <Button as="a" {...props} />;
}
