import React from 'react';
import { X } from 'lucide-react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

type PatioBoardSkeletonProps = {
  /** Laboratório usa colunas semelhantes; só muda a densidade visual. */
  isModuleMode?: boolean;
  /** Fecha a página no touch (mesmo slot do loader antigo). */
  onClosePage?: () => void;
  desktopShell?: boolean;
};

function BoardCardBone() {
  return (
    <div className="rounded-[1.15rem] border border-zinc-200/70 bg-white/80 p-3 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/50 dark:shadow-none">
      <SkeletonBone className="mb-2 h-3.5 w-[72%]" variant="text" />
      <SkeletonBone className="mb-3 h-3 w-[48%]" variant="text" />
      <div className="flex items-center justify-between gap-2">
        <SkeletonBone className="h-7 w-7" variant="circle" />
        <SkeletonBone className="h-6 w-[5.5rem] rounded-lg" />
      </div>
    </div>
  );
}

function BoardColumnBone({ cards }: { cards: number }) {
  return (
    <div className="flex min-w-[min(100%,17.5rem)] max-w-[20rem] flex-1 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <SkeletonBone className="h-3 w-24" variant="text" />
        <SkeletonBone className="h-5 w-8 rounded-full" />
      </div>
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: cards }, (_, i) => (
          <BoardCardBone key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Placeholder do quadro Pátio / Laboratório — colunas + cards, sem spinner.
 */
export function PatioBoardSkeleton({
  isModuleMode = false,
  onClosePage,
  desktopShell,
}: PatioBoardSkeletonProps) {
  const columns = isModuleMode ? [3, 2, 3, 2] : [2, 3, 2, 3, 2];
  return (
    <Skeleton
      className="relative flex min-h-[70vh] w-full flex-col px-3 pb-6 pt-3 sm:px-4 sm:pt-4"
      label={isModuleMode ? 'Carregando laboratório' : 'Carregando pátio'}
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

      <div className="mb-4 flex items-center justify-between gap-3 pt-10 sm:pt-2">
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonBone className="h-5 w-36 sm:w-44" variant="text" />
          <SkeletonBone className="h-3 w-24" variant="text" />
        </div>
        <div className="flex shrink-0 gap-2">
          <SkeletonBone className="h-9 w-9 rounded-full" />
          <SkeletonBone className="h-9 w-9 rounded-full" />
        </div>
      </div>

      <div className="flex gap-3 overflow-hidden pb-2">
        {columns.map((n, i) => (
          <BoardColumnBone key={i} cards={n} />
        ))}
      </div>
    </Skeleton>
  );
}
