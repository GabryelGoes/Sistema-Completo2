import React from 'react';

type PatioBoardLabTopeteProps = {
  /** Quadro panorâmico / compacto — faixa um pouco mais baixa. */
  compact?: boolean;
  className?: string;
};

/**
 * Faixa superior (“topete”) nos cards do Pátio com peças no laboratório.
 * Só texto — sem ícone. Pensado para cards com `overflow-hidden` + cantos arredondados.
 */
export const PatioBoardLabTopete: React.FC<PatioBoardLabTopeteProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-label="Há peças deste veículo no laboratório"
      title="Há peças deste veículo no laboratório"
      className={`relative z-[2] flex w-full shrink-0 items-center justify-center overflow-hidden bg-gradient-to-b from-[#9B6CFF] via-[#8B5CF6] to-[#7C3AED] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.18)] ${
        compact ? 'h-[1.35rem] sm:h-[1.45rem]' : 'h-[1.55rem] sm:h-7'
      } ${className}`}
    >
      <span
        className={`select-none font-bold uppercase tracking-[0.2em] text-white ${
          compact ? 'text-[9px] leading-none sm:text-[10px]' : 'text-[10px] leading-none sm:text-[11px]'
        }`}
        style={{ textShadow: '0 1px 1px rgba(0,0,0,0.28)' }}
      >
        Laboratório
      </span>
    </div>
  );
};
