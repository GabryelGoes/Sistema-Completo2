import React from 'react';
import {
  LoadingSpinner,
  loadingSpinnerSizeFromIconClass,
  type LoadingSpinnerSize,
  type LoadingSpinnerTone,
} from './LoadingSpinner';

/** Tamanhos legados do Traction Control, mantidos nos call sites existentes. */
export type DynamicPillSize = 'compact' | 'default' | 'lg' | LoadingSpinnerSize;

type DynamicPillProps = {
  size?: DynamicPillSize | number;
  className?: string;
  label?: string;
  decorative?: boolean;
  tone?: LoadingSpinnerTone;
};

function mapLegacySize(size: DynamicPillSize | number | undefined): LoadingSpinnerSize | number {
  if (typeof size === 'number') return size;
  if (size === 'compact') return 'sm';
  if (size === 'lg') return 'xl';
  if (size === 'default' || size == null) return 'md';
  return size;
}

function toneForSize(size: DynamicPillSize | number | undefined, tone?: LoadingSpinnerTone): LoadingSpinnerTone {
  if (tone) return tone;
  if (size === 'lg' || size === 'xl' || size === '2xl') return 'accent';
  if (typeof size === 'number' && size >= 28) return 'accent';
  return 'secondary';
}

/**
 * Alias estável → Arco Elástico (substitui Traction Control / Dynamic Pill).
 * Preferir importar `LoadingSpinner` em código novo.
 */
export function DynamicPill({
  size = 'default',
  className = '',
  label = 'Carregando',
  decorative,
  tone,
}: DynamicPillProps) {
  return (
    <LoadingSpinner
      size={mapLegacySize(size)}
      className={className}
      label={label}
      decorative={decorative}
      tone={toneForSize(size, tone)}
    />
  );
}

export const dynamicPillSizeFromIconClass = loadingSpinnerSizeFromIconClass;
