import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];

/** Célula do calendário mensal (dia + chips de agendamento). */
function AgendaDayCellBone({
  muted,
  chips = 0,
}: {
  muted?: boolean;
  chips?: number;
}) {
  return (
    <div
      className={`min-h-[88px] border border-zinc-200/40 p-2 dark:border-white/[0.06] sm:min-h-[110px] ${
        muted
          ? 'bg-zinc-100/40 dark:bg-zinc-950/30'
          : 'bg-white/50 dark:bg-white/[0.03]'
      }`}
    >
      <div className="mb-2 flex items-start justify-between">
        <SkeletonBone className="h-7 w-7 rounded-full" />
        {chips > 0 ? <SkeletonBone className="h-4 w-5 rounded-full" /> : null}
      </div>
      <div className="space-y-1">
        {Array.from({ length: chips }, (_, i) => (
          <SkeletonBone key={i} className="h-5 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

/**
 * Placeholder da Agenda — espelha o calendário mensal (header + grade 7 colunas).
 */
export function AgendaSkeleton() {
  /** 5 semanas × 7 dias — padrão visual do mês. */
  const cells: { muted: boolean; chips: number }[] = [];
  const chipPattern = [0, 1, 0, 2, 0, 1, 0, 0, 2, 1, 0, 0, 1, 0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
  for (let i = 0; i < 35; i += 1) {
    cells.push({
      muted: i < 2 || i > 32,
      chips: chipPattern[i] ?? 0,
    });
  }

  return (
    <Skeleton
      className="relative min-h-[70vh] w-full overflow-x-hidden"
      label="Carregando agenda"
    >
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-zinc-200/90 via-zinc-100 to-zinc-200/85 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950" />
      <div className="relative z-0 mx-auto w-full max-w-none px-3 pb-10 pt-3 sm:px-4 md:px-6 md:pb-12 md:pt-6">
        {/* Header — ícone + título + navegação do mês */}
        <header className="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="ml-[8%] flex min-w-0 items-center gap-3 sm:gap-4">
            <SkeletonBone className="h-12 w-12 shrink-0 rounded-[1.15rem] sm:h-14 sm:w-14" />
            <div className="min-w-0 space-y-2">
              <SkeletonBone className="h-6 w-28 sm:h-7 sm:w-32" variant="text" />
              <SkeletonBone className="h-3.5 w-36" variant="text" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <SkeletonBone className="h-11 w-44 rounded-2xl sm:w-52" />
            <SkeletonBone className="h-11 w-11 rounded-2xl" />
            <SkeletonBone className="h-12 w-40 rounded-2xl sm:w-52" />
          </div>
        </header>

        {/* Dias da semana */}
        <div className="mb-2 grid grid-cols-7 border-b border-zinc-200/60 pb-1 dark:border-white/[0.08]">
          {WEEKDAYS.map((d, i) => (
            <div
              key={d}
              className={`py-4 text-center text-[10px] font-bold uppercase tracking-wider sm:text-xs ${
                i === 0 || i === 6
                  ? 'text-red-500/70'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Grade do mês */}
        <div className="grid grid-cols-7 overflow-hidden rounded-b-xl">
          {cells.map((cell, i) => (
            <AgendaDayCellBone key={i} muted={cell.muted} chips={cell.chips} />
          ))}
        </div>

        {/* Painel do dia selecionado (abaixo no mobile) */}
        <div className="mt-6 space-y-3 rounded-[22px] border border-zinc-200/70 bg-white/60 p-4 dark:border-white/[0.08] dark:bg-zinc-950/40 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <SkeletonBone className="h-5 w-40" variant="text" />
            <SkeletonBone className="h-9 w-28 rounded-2xl" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-2xl border border-zinc-200/60 bg-white/80 px-3 py-3 dark:border-white/[0.07] dark:bg-zinc-900/50"
              >
                <SkeletonBone className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
                  <SkeletonBone className="h-3 w-[35%]" variant="text" />
                </div>
                <SkeletonBone className="h-8 w-8 rounded-2xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Skeleton>
  );
}
