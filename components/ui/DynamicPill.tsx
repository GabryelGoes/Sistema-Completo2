import React from 'react';
import {
  TractionControlLoader,
  tractionControlSizeFromIconClass,
  type TractionControlSize,
} from './TractionControlLoader';

/** @deprecated Use `TractionControlLoader`. Mantido como alias de compatibilidade. */
export type DynamicPillSize = TractionControlSize;

type DynamicPillProps = {
  size?: DynamicPillSize;
  className?: string;
  label?: string;
};

/**
 * Alias estável → Traction Control (substitui a Dynamic Pill).
 * Preferir importar `TractionControlLoader` em código novo.
 */
export function DynamicPill({ size = 'default', className = '', label = 'Carregando' }: DynamicPillProps) {
  return <TractionControlLoader size={size} className={className} label={label} />;
}

export const dynamicPillSizeFromIconClass = tractionControlSizeFromIconClass;
