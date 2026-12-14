import React from 'react';
import { X } from 'lucide-react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

type PatioBoardSkeletonProps = {
  /** Laboratório inicia em Lista; Pátio em grade padrão. */
  isModuleMode?: boolean;
  onClosePage?: () => void;
  desktopShell?: boolean;
};

/** Card do quadro padrão (Pátio) — modelo, cliente, técnico + placa. */
function PatioGridCardBone({ moduleMode = false }: { moduleMode?: boolean }) {
  return (
    <div className="rounded-[1.15rem] border-0 bg-white/90 p-3.5 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.22)] dark:bg-zinc-950/55 dark:shadow-none sm:p-4">
      <div className="mb-2.5 flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <SkeletonBone className="h-5 w-[88%]" variant="text" />
          {!moduleMode ? <SkeletonBone className="h-2.5 w-16" variant="text" /> : null}
        </div>
        {!moduleMode ? <SkeletonBone className="h-9 w-9 shrink-0 rounded-xl" /> : null}
      </div>
      <div className="mb-3 flex items-center gap-2 rounded-2xl bg-zinc-100/90 px-2.5 py-2 dark:bg-white/[0.06]">
        <SkeletonBone className="h-3.5 w-3.5 rounded-md" />
        <SkeletonBone className="h-3.5 flex-1" variant="text" />
        <SkeletonBone className="h-3 w-12" variant="text" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
        <div className="flex items-center gap-1.5">
          <SkeletonBone className="h-7 w-7 rounded-xl" />
          <SkeletonBone className="h-3.5 w-16" variant="text" />
        </div>
        <SkeletonBone className="h-5 w-5 rounded-md" />
        <SkeletonBone className="ml-auto h-8 w-[5.75rem] rounded-lg" />
      </div>
    </div>
  );
}

/** Linha da Lista do Lab (Comp · Peça · Origem · Veículo/Cliente · Local · Etapa). */
function LabListaRowBone({ stripe }: { stripe?: boolean }) {
  return (
    <div
      className={`lab-lista-lab-row flex items-center gap-2 border-b border-zinc-100/90 px-2.5 py-3.5 dark:border-white/[0.05] sm:px-3 ${
        stripe ? 'lab-lista-lab-stripe bg-zinc-100/80 dark:bg-black/30' : 'bg-white dark:bg-white/[0.03]'
      }`}
    >
      <SkeletonBone className="h-8 w-8 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-[1.4] space-y-1.5">
        <SkeletonBone className="h-3.5 w-[70%]" variant="text" />
        <SkeletonBone className="h-2.5 w-[40%]" variant="text" />
      </div>
      <SkeletonBone className="hidden h-7 w-16 shrink-0 rounded-lg sm:block" />
      <div className="hidden min-w-0 flex-1 space-y-1.5 md:block">
        <SkeletonBone className="h-3.5 w-[65%]" variant="text" />
        <SkeletonBone className="h-2.5 w-[45%]" variant="text" />
      </div>
      <SkeletonBone className="hidden h-8 w-[7.5rem] shrink-0 rounded-xl lg:block" />
      <SkeletonBone className="ml-auto h-8 w-[9.5rem] shrink-0 rounded-xl" />
    </div>
  );
}

/**
 * Placeholder do quadro:
 * - Pátio → grade de cards (modo padrão)
 * - Lab → tabela Lista (modo padrão do laboratório)
 */
export function PatioBoardSkeleton({
  isModuleMode = false,
  onClosePage,
  desktopShell,
}: PatioBoardSkeletonProps) {
  if (isModuleMode) {
    return (
      <Skeleton
        className="relative flex min-h-[70vh] w-full flex-col px-3 pb-6 pt-3 sm:px-4 sm:pt-4"
        label="Carregando laboratório"
      >
        {onClosePage && !desktopShell ? (
          <button
            type="button"
            onClick={onClosePage}
            className="absolute left-3 top-[max(0.65rem,env(safe-area-inset-top))] z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border-0 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 active:scale-[0.97] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:left-4 sm:h-10 sm:w-10"
            aria-label="Fechar"
            title="Fechar"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.25} aria-hidden />
          </button>
        ) : null}

        <div className="mb-3 flex items-center justify-between gap-3 pt-10 sm:pt-1">
          <SkeletonBone className="h-5 w-40" variant="text" />
          <div className="flex gap-2">
            <SkeletonBone className="h-9 w-24 rounded-xl" />
            <SkeletonBone className="h-9 w-9 rounded-full" />
          </div>
        </div>

        <div className="lab-lista-scroll lab-lista-lab min-h-0 flex-1 overflow-hidden rounded-[1.15rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none">
          <div className="lab-lista-lab-head sticky top-0 z-10 flex gap-2 border-b border-zinc-200/80 bg-white/95 px-2.5 py-3 backdrop-blur-md dark:border-white/[0.08] dark:bg-zinc-950/95 sm:px-3">
            <span className="w-[4.5rem] text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              Comp.
            </span>
            <span className="min-w-0 flex-[1.4] text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              Peça
            </span>
            <span className="hidden w-16 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500 sm:block">
              Origem
            </span>
            <span className="hidden min-w-0 flex-1 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500 md:block">
              Veículo / Cliente
            </span>
            <span className="hidden w-[7.5rem] text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500 lg:block">
              Localização
            </span>
            <span className="ml-auto w-[9.5rem] text-right text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              Etapa
            </span>
          </div>
          {Array.from({ length: 9 }, (_, i) => (
            <LabListaRowBone key={i} stripe={i % 2 === 1} />
          ))}
        </div>
      </Skeleton>
    );
  }

  return (
    <Skeleton
      className="relative flex min-h-[70vh] w-full flex-col px-3 pb-6 pt-3 sm:px-4 sm:pt-4"
      label="Carregando pátio"
    >
      {onClosePage && !desktopShell ? (
        <button
          type="button"
          onClick={onClosePage}
          className="absolute left-3 top-[max(0.65rem,env(safe-area-inset-top))] z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border-0 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 active:scale-[0.97] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:left-4 sm:h-10 sm:w-10"
          aria-label="Fechar"
          title="Fechar"
        >
          <X className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.25} aria-hidden />
        </button>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-3 pt-10 sm:pt-1">
        <div className="space-y-1.5">
          <SkeletonBone className="h-5 w-28" variant="text" />
          <SkeletonBone className="h-3 w-20" variant="text" />
        </div>
        <div className="flex gap-2">
          <SkeletonBone className="h-9 w-9 rounded-full" />
          <SkeletonBone className="h-9 w-9 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <PatioGridCardBone key={i} />
        ))}
      </div>
    </Skeleton>
  );
}
