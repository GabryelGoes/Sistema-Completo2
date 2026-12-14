import React from 'react';
import {
  LoadingSpinner,
  loadingSpinnerSizeFromIconClass,
  type LoadingSpinnerSize,
  type LoadingSpinnerTone,
} from './LoadingSpinner';

/** @deprecated Use `LoadingSpinnerSize`. Mantido para call sites antigos. */
export type TractionControlSize = 'compact' | 'default' | 'lg';

type TractionControlLoaderProps = {
  /** compact 16px · default 20px · lg 36px (mapeados para o Arco Elástico) */
  size?: TractionControlSize;
  className?: string;
  label?: string;
  decorative?: boolean;
  tone?: LoadingSpinnerTone;
};

const SIZE_MAP: Record<TractionControlSize, LoadingSpinnerSize> = {
  compact: 'sm',
  default: 'md',
  lg: 'xl',
};

/**
 * @deprecated Use `LoadingSpinner`. Alias de compatibilidade para o Arco Elástico.
 */
export function TractionControlLoader({
  size = 'default',
  className = '',
  label = 'Carregando',
  decorative,
  tone,
}: TractionControlLoaderProps) {
  return (
    <LoadingSpinner
      size={SIZE_MAP[size]}
      className={className}
      label={label}
      decorative={decorative}
      tone={tone ?? (size === 'lg' ? 'accent' : 'secondary')}
    />
  );
}

/** Inferência de tamanho a partir de classes Lucide antigas. */
export function tractionControlSizeFromIconClass(className: string): TractionControlSize {
  const mapped = loadingSpinnerSizeFromIconClass(className);
  if (mapped === 'xl' || mapped === '2xl' || mapped === 'lg') return 'lg';
  if (mapped === 'md') return 'default';
  return 'compact';
}
