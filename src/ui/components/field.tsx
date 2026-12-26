import {
  cloneElement,
  isValidElement,
  useId,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx, type PolymorphicProps } from '../utils';

type ControlVariant = 'outline' | 'filled' | 'glass';
type ControlSize = 'sm' | 'md' | 'lg';

/* -------------------------------------------------------------- Field */

export type FieldOwnProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** id del campo; si falta, se crea uno solo. */
  controlId?: string;
  /** El campo en sí (Input, Textarea, select…); queda unido a su etiqueta, ayuda y error. */
  children: ReactElement;
};
export type FieldProps<E extends ElementType = 'div'> = PolymorphicProps<E, FieldOwnProps>;

/** Etiqueta + campo + texto de ayuda + mensaje de error, conectados entre sí. */
export function Field<E extends ElementType = 'div'>({
  as,
  label,
  hint,
  error,
  controlId,
  className,
  children,
  ...rest
}: FieldProps<E>) {
  const Comp: ElementType = as ?? 'div';
  const autoId = useId();
  const id = controlId ?? `ui-field-${autoId}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
      })
    : children;

  return (
    <Comp className={cx('ui-field', className)} data-invalid={error ? '' : undefined} {...rest}>
      <label className="ui-field-label" htmlFor={id}>
        {label}
      </label>
      {control}
      {hint ? (
        <p className="ui-field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="ui-field-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </Comp>
  );
}

/* -------------------------------------------------------------- Input */

export type InputProps = ComponentPropsWithRef<'input'> & {
  variant?: ControlVariant;
  /** Tamaño en pantalla. */
  fieldSize?: ControlSize;
};

export function Input({ variant, fieldSize, className, ...rest }: InputProps) {
  return <input className={cx('ui-input', className)} data-variant={variant} data-size={fieldSize} {...rest} />;
}

/* ----------------------------------------------------------- Textarea */

export type TextareaProps = ComponentPropsWithRef<'textarea'> & {
  variant?: ControlVariant;
  fieldSize?: ControlSize;
};

export function Textarea({ variant, fieldSize, className, ...rest }: TextareaProps) {
  return <textarea className={cx('ui-input', className)} data-variant={variant} data-size={fieldSize} {...rest} />;
}
