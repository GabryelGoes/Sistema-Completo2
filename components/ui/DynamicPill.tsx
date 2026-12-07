import React from 'react';

export type DynamicPillSize = 'compact' | 'default' | 'lg';

type DynamicPillProps = {
  /** `compact` = botões / chips; `default` ≈ 90×6; `lg` = overlays. */
  size?: DynamicPillSize;
  className?: string;
  /** Rótulo acessível (só leitores de tela). */
  label?: string;
};

const SIZE_CLASS: Record<DynamicPillSize, string> = {
  compact: 'dynamic-pill--compact',
  default: 'dynamic-pill--default',
  lg: 'dynamic-pill--lg',
};

/**
 * Indicador universal de carregamento — Dynamic Pill (trilho + barra elástica).
 * Usar onde NÃO houver Skeleton Shimmer.
 */
export function DynamicPill({
  size = 'default',
  className = '',
  label = 'Carregando',
}: DynamicPillProps) {
  return (
    <span
      className={`dynamic-pill ${SIZE_CLASS[size]} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      <span className="dynamic-pill__track" aria-hidden>
        <span className="dynamic-pill__bar" />
      </span>
    </span>
  );
}

/** Inferência de tamanho a partir de classes Lucide antigas (h-3…h-16). */
export function dynamicPillSizeFromIconClass(className: string): DynamicPillSize {
  if (/\bh-(?:[89]|1[0-6]|\[)|w-(?:[89]|1[0-6]|\[)|w-16\b/.test(className)) return 'lg';
  if (/\bh-(?:[234]|2\.5|3\.5)\b/.test(className)) return 'compact';
  if (/\bh-[56]\b/.test(className)) return 'default';
  return 'compact';
}
