import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Linha do quadro ao vivo da TV (placa · modelo · etapa · mecânico). */
function TvBoardRowBone() {
  return (
    <div className="grid grid-cols-[0.9fr_1.4fr_1.1fr_1fr] gap-1 border-b border-white/10 px-2 py-1.5 last:border-b-0">
      <SkeletonBone className="h-3 w-[90%] bg-white/15" variant="text" />
      <SkeletonBone className="h-3 w-[85%] bg-white/15" variant="text" />
      <SkeletonBone className="h-3 w-[70%] bg-white/15" variant="text" />
      <SkeletonBone className="h-3 w-[65%] bg-white/15" variant="text" />
    </div>
  );
}

/**
 * Placeholder dos Painéis de TV — formulário (meta / avisos) + preview do quadro.
 */
export function TvPanelsSkeleton() {
  return (
    <Skeleton
      className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,40%)] lg:gap-0"
      label="Carregando painéis de TV"
    >
      <div className="space-y-4 lg:pr-4">
        {/* Meta semanal */}
        <section className="rounded-[1.35rem] border border-zinc-200/80 bg-white/85 p-4 shadow-[0_10px_28px_-18px_rgba(0,0,0,0.2)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none sm:p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
            Meta semanal · barra superior na TV
          </p>
          <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-zinc-100/80 p-3 dark:bg-zinc-800/50 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBone className="h-3.5 w-36" variant="text" />
              <SkeletonBone className="h-3 w-[90%] max-w-sm" variant="text" />
            </div>
            <SkeletonBone className="h-8 w-[51px] shrink-0 rounded-full" />
          </div>
          <div className="mb-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {['Rótulo', 'Atual (R$)', 'Meta (R$)'].map((label) => (
              <div key={label}>
                <p className="mb-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">{label}</p>
                <SkeletonBone className="h-11 w-full rounded-xl" />
              </div>
            ))}
          </div>
          <SkeletonBone className="h-4 w-36" variant="text" />
        </section>

        {/* Avisos por horário */}
        <section className="rounded-[1.35rem] border border-zinc-200/80 bg-white/85 p-4 dark:border-white/[0.08] dark:bg-zinc-950/45 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <SkeletonBone className="h-4 w-44" variant="text" />
              <SkeletonBone className="h-3 w-56" variant="text" />
            </div>
            <SkeletonBone className="h-8 w-8 rounded-full" />
          </div>
        </section>

        {/* Slides / mídia */}
        <section className="rounded-[1.35rem] border border-zinc-200/80 bg-white/85 p-4 dark:border-white/[0.08] dark:bg-zinc-950/45 sm:p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
            Conteúdo da TV
          </p>
          <div className="space-y-2.5">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/80 px-3 py-3 dark:border-white/[0.07] dark:bg-zinc-900/40"
              >
                <SkeletonBone className="h-12 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
                  <SkeletonBone className="h-3 w-[35%]" variant="text" />
                </div>
                <SkeletonBone className="h-8 w-8 rounded-full" />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Preview ao vivo */}
      <div className="border-t border-zinc-200/60 pt-4 dark:border-white/[0.08] lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
        <div className="mb-3 flex items-center gap-2">
          <SkeletonBone className="h-4 w-4 rounded-md" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
            Preview ao vivo
          </span>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100/80 p-1 dark:bg-zinc-800/50">
          <SkeletonBone className="h-9 rounded-xl" />
          <SkeletonBone className="h-9 rounded-xl" />
          <SkeletonBone className="h-9 rounded-xl" />
        </div>
        <div className="overflow-hidden rounded-[1.25rem] border border-zinc-800 bg-[#0b1220] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.55)]">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <SkeletonBone className="h-3 w-24 bg-white/20" variant="text" />
            <SkeletonBone className="h-3 w-16 bg-white/15" variant="text" />
          </div>
          <div className="grid grid-cols-[0.9fr_1.4fr_1.1fr_1fr] gap-1 border-b border-white/10 px-2 py-1.5 text-[9px] font-bold uppercase tracking-wider text-white/40">
            <span>Placa</span>
            <span>Modelo</span>
            <span>Etapa</span>
            <span>Mecânico</span>
          </div>
          {Array.from({ length: 8 }, (_, i) => (
            <TvBoardRowBone key={i} />
          ))}
        </div>
      </div>
    </Skeleton>
  );
}
