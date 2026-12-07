import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Placeholder da área de conteúdo de Relatórios (KPI + lista). */
export function ReportsSkeleton() {
  return (
    <Skeleton className="space-y-5" label="Carregando relatórios">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 dark:border-white/[0.08] dark:bg-zinc-950/40"
          >
            <SkeletonBone className="mb-3 h-2.5 w-16" variant="text" />
            <SkeletonBone className="h-7 w-12" variant="text" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <SkeletonBone className="h-8 w-28 rounded-full" />
        <SkeletonBone className="h-8 w-24 rounded-full" />
        <SkeletonBone className="h-8 w-32 rounded-full" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-2xl border border-zinc-200/70 bg-white/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-zinc-950/35"
          >
            <SkeletonBone className="h-10 w-10 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
              <SkeletonBone className="h-3 w-[35%]" variant="text" />
            </div>
            <SkeletonBone className="h-3 w-14" variant="text" />
          </div>
        ))}
      </div>
    </Skeleton>
  );
}
