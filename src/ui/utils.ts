import type { ComponentPropsWithRef, CSSProperties, ElementType } from 'react';

/**
 * Permite elegir qué etiqueta usa un componente con `as` (por ejemplo, un botón que en realidad
 * es un enlace). Los demás atributos pasan tal cual a esa etiqueta.
 */
export type PolymorphicProps<E extends ElementType, Own extends object = object> = Own & {
  as?: E;
  className?: string;
  style?: CSSProperties;
} & Omit<ComponentPropsWithRef<E>, keyof Own | 'as' | 'className' | 'style'>;

/** Junta varias clases en una, saltando las vacías. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** Convierte sí/no en un atributo que está o no está. */
export function flag(value: boolean | undefined): '' | undefined {
  return value ? '' : undefined;
}

/** Estilo que acepta variables propias (`--ui-*`). */
export type CSSVars = CSSProperties & Record<`--${string}`, string | number | undefined>;

/** Junta nuestras variables con el estilo que se pase (el que se pase tiene prioridad). */
export function withVars(vars: Record<`--${string}`, string | number | undefined>, style?: CSSProperties): CSSVars {
  const clean: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(vars)) {
    if (value !== undefined) clean[key] = value;
  }
  return { ...clean, ...style } as CSSVars;
}

export type Space = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
