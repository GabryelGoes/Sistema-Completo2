import React from 'react';

export type LoadingSpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export type LoadingSpinnerTone = 'current' | 'accent' | 'secondary' | 'onPrimary';

type LoadingSpinnerProps = {
  /** xs 12 · sm 16 · md 20 · lg 28 · xl 36 · 2xl 44 — ou valor numérico em px. */
  size?: LoadingSpinnerSize | number;
  className?: string;
  label?: string;
  /** Quando o spinner acompanha texto visível, oculta-o da árvore de acessibilidade. */
  decorative?: boolean;
  /**
   * current: herda a cor do texto (padrão).
   * accent: azul de ação do sistema (páginas e seções).
   * secondary: cor secundária do tema (carregamentos internos).
   * onPrimary: branco (botões primários).
   */
  tone?: LoadingSpinnerTone;
};

const SIZE_PX: Record<LoadingSpinnerSize, number> = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 28,
  xl: 36,
  '2xl': 44,
};

const TONE_CLASS: Record<LoadingSpinnerTone, string> = {
  current: 'loading-spinner--current',
  accent: 'loading-spinner--accent',
  secondary: 'loading-spinner--secondary',
  onPrimary: 'loading-spinner--on-primary',
};

function resolveSizePx(size: LoadingSpinnerSize | number): number {
  if (typeof size === 'number' && Number.isFinite(size) && size > 0) return size;
  if (typeof size === 'string' && size in SIZE_PX) return SIZE_PX[size];
  return SIZE_PX.md;
}

/**
 * Spinner global «Arco Elástico» — um único arco SVG que gira e expande/contrai.
 * Animação só em CSS (sem timers nem frames em JS).
 */
export const LoadingSpinner = React.memo(function LoadingSpinner({
  size = 'md',
  className = '',
  label = 'Carregando',
  decorative = false,
  tone = 'current',
}: LoadingSpinnerProps) {
  const px = resolveSizePx(size);
  const a11y = decorative
    ? { 'aria-hidden': true as const }
    : {
        role: 'status' as const,
        'aria-live': 'polite' as const,
        'aria-busy': true as const,
        'aria-label': label,
      };

  return (
    <span
      className={`loading-spinner ${TONE_CLASS[tone]} ${className}`.trim()}
      style={{ width: px, height: px }}
      {...a11y}
    >
      {decorative ? null : <span className="sr-only">{label}</span>}
      <svg
        className="loading-spinner__svg"
        viewBox="0 0 24 24"
        width="100%"
        height="100%"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
        focusable="false"
      >
        <circle
          className="loading-spinner__arc"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
});

/** Inferência de tamanho a partir de classes Lucide antigas. */
export function loadingSpinnerSizeFromIconClass(className: string): LoadingSpinnerSize {
  if (/\bh-(?:1[2-6]|\[)|w-(?:1[2-6]|\[)|w-16\b/.test(className)) return 'xl';
  if (/\bh-(?:9|10|11)\b/.test(className)) return 'lg';
  if (/\bh-[78]\b/.test(className)) return 'lg';
  if (/\bh-[56]\b/.test(className)) return 'md';
  if (/\bh-(?:3|3\.5|4)\b/.test(className)) return 'sm';
  if (/\bh-(?:2|2\.5)\b/.test(className)) return 'xs';
  return 'sm';
}
