import React from 'react';

type SkeletonBoneProps = {
  className?: string;
  /** Forma: bloco (padrão), linha de texto ou círculo. */
  variant?: 'block' | 'text' | 'circle';
};

/**
 * Bloco base do Skeleton Shimmer — animação CSS leve (ver `.skeleton-shimmer` em index.css).
 * Sem texto “Carregando…” e sem spinners.
 */
export function SkeletonBone({ className = '', variant = 'block' }: SkeletonBoneProps) {
  const shape =
    variant === 'circle'
      ? 'rounded-full'
      : variant === 'text'
        ? 'rounded-md'
        : 'rounded-xl';
  return <div className={`skeleton-shimmer ${shape} ${className}`.trim()} aria-hidden />;
}

type SkeletonProps = {
  className?: string;
  children: React.ReactNode;
  label?: string;
};

/** Região de skeleton com acessibilidade (status busy, sem texto visual). */
export function Skeleton({ className = '', children, label = 'Carregando conteúdo' }: SkeletonProps) {
  return (
    <div
      className={className}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
