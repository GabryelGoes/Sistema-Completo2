import React from 'react';

type PatioBoardLabTopeteProps = {
  /** Quadro panorâmico / compacto — faixa um pouco mais baixa. */
  compact?: boolean;
  /**
   * Cantos superiores espelhando o `border-radius` do card
   * (ex.: `rounded-t-[2rem] sm:rounded-t-[2.25rem]`).
   */
  topRadiusClass?: string;
  className?: string;
};

/**
 * Faixa superior (“topete”) nos cards do Pátio com peças no laboratório.
 * Chapado (sem gradiente/sombra/brilho), tipografia igual ao botão de etapa.
 */
export const PatioBoardLabTopete: React.FC<PatioBoardLabTopeteProps> = ({
  compact = false,
  topRadiusClass = '',
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-label="Há peças deste veículo no laboratório"
      title="Há peças deste veículo no laboratório"
      className={`relative z-[2] flex w-full shrink-0 items-center justify-center bg-violet-600 ${
        compact ? 'min-h-[2.35rem] px-2.5 py-1.5' : 'min-h-[2.85rem] px-3 py-2 sm:min-h-[3.1rem]'
      } ${topRadiusClass} ${className}`}
    >
      <span
        className={`min-w-0 truncate text-center font-semibold uppercase leading-snug tracking-wide text-white ${
          compact
            ? 'text-[15px] sm:text-[16px] portrait:text-[12px]'
            : 'text-[17.6px] sm:text-[18.7px] portrait:text-[12.67px] portrait:sm:text-[13.46px]'
        }`}
      >
        Laboratório
      </span>
    </div>
  );
};

/** Converte classes `rounded-*` do card em `rounded-t-*` para o topete. */
export function patioBoardTopeteTopRadiusClass(cardRadiusClass: string): string {
  return String(cardRadiusClass || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      // Já é canto superior (com ou sem breakpoint: `sm:rounded-t-…`).
      if (/(?:^|:)rounded-t-/.test(token)) return token;
      // `rounded-2xl` → `rounded-t-2xl`; `sm:rounded-[2.25rem]` → `sm:rounded-t-[2.25rem]`.
      if (/(?:^|:)rounded-/.test(token)) {
        return token.replace(/((?:^|:)rounded)-/, '$1-t-');
      }
      return token;
    })
    .join(' ');
}
