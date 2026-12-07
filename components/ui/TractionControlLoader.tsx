import React from 'react';

export type TractionControlSize = 'compact' | 'default' | 'lg';

type TractionControlLoaderProps = {
  /** compact 24px · default 40px · lg 64px */
  size?: TractionControlSize;
  className?: string;
  label?: string;
};

const SIZE_PX: Record<TractionControlSize, number> = {
  compact: 24,
  default: 40,
  lg: 64,
};

const SIZE_CLASS: Record<TractionControlSize, string> = {
  compact: 'traction-control--compact',
  default: 'traction-control--default',
  lg: 'traction-control--lg',
};

/** Cinco raios — ângulos em graus a partir do topo. */
const SPOKE_ANGLES = [0, 72, 144, 216, 288] as const;

/**
 * Indicador padrão de carregamento — Traction Control (roda + traço de accent).
 * Usar onde NÃO houver Skeleton Shimmer.
 */
export function TractionControlLoader({
  size = 'default',
  className = '',
  label = 'Carregando',
}: TractionControlLoaderProps) {
  const px = SIZE_PX[size];
  return (
    <span
      className={`traction-control ${SIZE_CLASS[size]} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      style={{ width: px, height: px }}
    >
      <span className="sr-only">{label}</span>
      <span className="traction-control__stage" aria-hidden>
        <span className="traction-control__wheel-wrap">
          <svg
            className="traction-control__wheel"
            viewBox="0 0 40 40"
            width="100%"
            height="100%"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="20" cy="20" r="15.2" className="traction-control__tire" strokeWidth="4.2" />
            <circle cx="20" cy="20" r="11.4" className="traction-control__rim" strokeWidth="1.35" />
            {SPOKE_ANGLES.map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1="20"
                  y1="20"
                  x2={20 + Math.sin(rad) * 9.2}
                  y2={20 - Math.cos(rad) * 9.2}
                  className="traction-control__spoke"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                />
              );
            })}
            <circle cx="20" cy="20" r="3.6" className="traction-control__hub-ring" strokeWidth="1.1" />
            <circle cx="20" cy="20" r="2.35" className="traction-control__hub" />
          </svg>
        </span>
        <span className="traction-control__dash" />
      </span>
    </span>
  );
}

/** Inferência de tamanho a partir de classes Lucide antigas. */
export function tractionControlSizeFromIconClass(className: string): TractionControlSize {
  if (/\bh-(?:[89]|1[0-6]|\[)|w-(?:[89]|1[0-6]|\[)|w-16\b/.test(className)) return 'lg';
  if (/\bh-(?:[234]|2\.5|3\.5)\b/.test(className)) return 'compact';
  if (/\bh-[56]\b/.test(className)) return 'default';
  return 'compact';
}
