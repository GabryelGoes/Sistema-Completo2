import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

type ArchivedHistorySkeletonProps = {
  rows?: number;
  /** Lista em cards (touch/recepção) vs tabela (PC). */
  variant?: 'table' | 'cards';
};

/**
 * Placeholder do Histórico de veículos/módulos arquivados.
 */
export function ArchivedHistorySkeleton({
  rows = 8,
  variant = 'table',
}: ArchivedHistorySkeletonProps) {
  if (variant === 'cards') {
    return (
      <Skeleton className="mx-auto max-w-3xl space-y-3 px-4 py-5 sm:px-6" label="Carregando histórico">
        {Array.from({ length: Math.min(rows, 6) }, (_, i) => (
          <div
            key={i}
            className="rounded-[1.35rem] border border-zinc-200/80 bg-white/90 p-4 shadow-[0_8px_22px_-14px_rgba(0,0,0,0.16)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <SkeletonBone className="h-6 w-14 rounded-md" />
              <SkeletonBone className="h-7 w-[5.75rem] rounded-lg" />
            </div>
            <SkeletonBone className="mb-2 h-3.5 w-[70%]" variant="text" />
            <SkeletonBone className="mb-3 h-3 w-[45%]" variant="text" />
            <div className="flex items-center justify-between gap-2">
              <SkeletonBone className="h-3 w-28" variant="text" />
              <SkeletonBone className="h-3 w-20" variant="text" />
            </div>
          </div>
        ))}
      </Skeleton>
    );
  }

  return (
    <Skeleton
      className="min-h-[200px] min-w-0 flex-1 overflow-hidden rounded-[1.15rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none"
      label="Carregando histórico"
    >
      <div className="sticky top-0 z-10 flex gap-2 border-b border-zinc-200/80 bg-white/95 px-2.5 py-3 backdrop-blur-md dark:border-white/[0.08] dark:bg-zinc-950/95 sm:px-3">
        <SkeletonBone className="h-2.5 w-8" variant="text" />
        <SkeletonBone className="h-2.5 w-[22%]" variant="text" />
        <SkeletonBone className="h-2.5 w-[18%]" variant="text" />
        <SkeletonBone className="hidden h-2.5 w-[14%] sm:block" variant="text" />
        <SkeletonBone className="h-2.5 w-16" variant="text" />
        <SkeletonBone className="ml-auto h-2.5 w-20" variant="text" />
      </div>
      <div className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 px-2.5 py-3.5 sm:px-3 ${
              i % 2 === 1 ? 'bg-zinc-100/70 dark:bg-black/25' : ''
            }`}
          >
            <SkeletonBone className="h-5 w-10 rounded-md" />
            <SkeletonBone className="h-3.5 min-w-0 flex-1" variant="text" />
            <SkeletonBone className="hidden h-3.5 w-[18%] sm:block" variant="text" />
            <SkeletonBone className="hidden h-3.5 w-[12%] md:block" variant="text" />
            <SkeletonBone className="h-3 w-16" variant="text" />
            <SkeletonBone className="h-7 w-[5.5rem] rounded-lg" />
          </div>
        ))}
      </div>
    </Skeleton>
  );
}
