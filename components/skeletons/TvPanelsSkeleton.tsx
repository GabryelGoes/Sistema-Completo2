import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Placeholder das configurações / painéis de TV. */
export function TvPanelsSkeleton() {
  return (
    <Skeleton className="space-y-4 py-2" label="Carregando painéis de TV">
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className="rounded-[1.35rem] border border-zinc-200/80 bg-white/85 p-4 shadow-[0_10px_28px_-18px_rgba(0,0,0,0.2)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none sm:p-5"
        >
          <SkeletonBone className="mb-4 h-2.5 w-40" variant="text" />
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-zinc-100/80 p-3 dark:bg-zinc-800/50">
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
              <SkeletonBone className="h-3 w-[75%]" variant="text" />
            </div>
            <SkeletonBone className="h-8 w-[51px] rounded-full" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SkeletonBone className="h-11 w-full rounded-xl" />
            <SkeletonBone className="h-11 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}
