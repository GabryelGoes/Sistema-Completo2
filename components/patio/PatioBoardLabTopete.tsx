import React from 'react';

type PatioBoardLabTopeteProps = {
  /** Quadro panorâmico / compacto. */
  compact?: boolean;
  /**
   * Cantos superiores espelhando o radius do card
   * (ex.: `rounded-t-[2rem] sm:rounded-t-[2.25rem]`).
   */
  topRadiusClass?: string;
  className?: string;
};

/**
 * Topete full-bleed do card (mesma largura / cantos superiores).
 * Chapado, sem gradiente/sombra — tipografia do botão de etapa.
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
      className={`relative z-[2] box-border flex w-full shrink-0 items-center justify-center self-stretch bg-violet-600 ${
        compact ? 'h-6' : 'h-7 sm:h-8'
      } ${topRadiusClass} ${className}`}
    >
      <span
        className={`min-w-0 max-w-full truncate px-3 text-center font-semibold uppercase leading-none tracking-wide text-white ${
          compact
            ? 'text-[12px] sm:text-[13px] portrait:text-[10px]'
            : 'text-[14px] sm:text-[15px] portrait:text-[11.5px] portrait:sm:text-[12px]'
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
      if (/(?:^|:)rounded-t-/.test(token)) return token;
      if (/(?:^|:)rounded-/.test(token)) {
        return token.replace(/((?:^|:)rounded)-/, '$1-t-');
      }
      return token;
    })
    .join(' ');
}
