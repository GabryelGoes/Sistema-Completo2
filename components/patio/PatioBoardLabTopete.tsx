import React from 'react';
import { getStageConfig, getStageStyle } from '../../constants/serviceOrderStages';

type PatioBoardLabTopeteProps = {
  /** Quadro panorâmico / compacto. */
  compact?: boolean;
  /**
   * Cantos superiores espelhando o radius do card
   * (ex.: `rounded-t-[2rem] sm:rounded-t-[2.25rem]`).
   */
  topRadiusClass?: string;
  /**
   * Etapa atual da peça no laboratório (status id).
   * Bolinha some em `AGUARDANDO_AVALIACAO`; pulsa em `PRONTO_PRA_RETIRADA`.
   */
  labStageStatus?: string | null;
  className?: string;
};

/** Extrai a classe `bg-*` do style da etapa (cor da bolinha = cor do botão). */
export function patioBoardLabTopeteDotBgClass(stageStatus: string): string {
  const style = getStageStyle(stageStatus, 'module');
  const match = style.match(/(?:^|\s)(bg-\S+)/);
  return match?.[1] ?? 'bg-zinc-500';
}

/**
 * Escolhe a etapa a refletir no topete entre peças vinculadas:
 * - prioriza Pronto pra entrega;
 * - senão a etapa mais avançada que não seja Aguardando avaliação;
 * - só Aguardando avaliação → null (sem bolinha).
 */
export function pickPatioBoardLabTopeteStageStatus(
  statuses: Iterable<string | null | undefined>
): string | null {
  const active: string[] = [];
  for (const raw of statuses) {
    const s = String(raw ?? '').trim();
    if (!s || s === 'CANCELLED') continue;
    active.push(s);
  }
  if (active.length === 0) return null;
  if (active.includes('PRONTO_PRA_RETIRADA')) return 'PRONTO_PRA_RETIRADA';

  let best: string | null = null;
  let bestPos = Number.NEGATIVE_INFINITY;
  for (const s of active) {
    if (s === 'AGUARDANDO_AVALIACAO') continue;
    const pos = getStageConfig(s, 'module')?.pos ?? -1;
    if (pos > bestPos) {
      best = s;
      bestPos = pos;
    }
  }
  return best;
}

/**
 * Topete full-bleed do card (mesma largura / cantos superiores).
 * Chapado, sem gradiente/sombra — tipografia do botão de etapa.
 */
export const PatioBoardLabTopete: React.FC<PatioBoardLabTopeteProps> = ({
  compact = false,
  topRadiusClass = '',
  labStageStatus = null,
  className = '',
}) => {
  const stage = String(labStageStatus ?? '').trim();
  const showDot = Boolean(stage) && stage !== 'AGUARDANDO_AVALIACAO';
  const pulse = stage === 'PRONTO_PRA_RETIRADA';
  const stageLabel = showDot
    ? getStageConfig(stage, 'module')?.name ?? stage
    : null;
  const dotBg = showDot ? patioBoardLabTopeteDotBgClass(stage) : '';
  const dotSize = compact ? 'h-2.5 w-2.5' : 'h-3 w-3';

  return (
    <div
      role="status"
      aria-label={
        showDot && stageLabel
          ? pulse
            ? `Há peças deste veículo no laboratório — ${stageLabel}`
            : `Há peças deste veículo no laboratório — etapa ${stageLabel}`
          : 'Há peças deste veículo no laboratório'
      }
      title={
        showDot && stageLabel
          ? pulse
            ? `Laboratório: ${stageLabel}`
            : `Laboratório: ${stageLabel}`
          : 'Há peças deste veículo no laboratório'
      }
      className={`relative z-[2] box-border flex w-full shrink-0 items-center justify-center self-stretch bg-violet-600 ${
        compact ? 'h-6' : 'h-7 sm:h-8'
      } ${topRadiusClass} ${className}`}
    >
      <span
        className={`min-w-0 max-w-full truncate text-center font-semibold uppercase leading-none tracking-wide text-white ${
          showDot ? 'px-7' : 'px-3'
        } ${
          compact
            ? 'text-[12px] sm:text-[13px] portrait:text-[10px]'
            : 'text-[14px] sm:text-[15px] portrait:text-[11.5px] portrait:sm:text-[12px]'
        }`}
      >
        Laboratório
      </span>
      {showDot ? (
        <span
          className="pointer-events-none absolute right-2 top-1/2 z-[3] -translate-y-1/2"
          aria-hidden
        >
          <span className={`relative flex items-center justify-center ${dotSize}`}>
            {pulse ? (
              <>
                <span
                  className={`absolute inline-flex h-full w-full rounded-full animate-patio-lab-topete-dot-ping ${dotBg}`}
                />
                <span
                  className={`absolute inline-flex h-full w-full rounded-full animate-patio-lab-topete-dot-ping ${dotBg}`}
                  style={{ animationDelay: '0.52s' }}
                />
              </>
            ) : null}
            <span
              className={`relative inline-flex ${dotSize} rounded-full ring-2 ring-white/80 ${
                pulse ? 'animate-patio-lab-topete-dot-core shadow-[0_0_10px_rgba(74,222,128,0.85)]' : ''
              } ${dotBg}`}
            />
          </span>
        </span>
      ) : null}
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
