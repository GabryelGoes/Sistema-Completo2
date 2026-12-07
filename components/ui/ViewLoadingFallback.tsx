import React from 'react';
import { AgendaSkeleton } from '../skeletons/AgendaSkeleton';
import { BudgetsHubSkeleton } from '../skeletons/BudgetsHubSkeleton';
import { PatioBoardSkeleton } from '../skeletons/PatioBoardSkeleton';
import { ReportsSkeleton } from '../skeletons/ReportsSkeleton';
import { Skeleton, SkeletonBone } from './Skeleton';

/** Fallback leve para `React.lazy` — espelha a view quando o rótulo é conhecido. */
export function ViewLoadingFallback({ label }: { label?: string }) {
  const key = (label || '').toLowerCase();

  if (key.includes('laborat') || key.includes('lab')) {
    return <PatioBoardSkeleton isModuleMode />;
  }
  if (key.includes('pátio') || key.includes('patio')) {
    return <PatioBoardSkeleton />;
  }
  if (key.includes('agenda')) {
    return <AgendaSkeleton />;
  }
  if (key.includes('orçamento') || key.includes('orcamento')) {
    return <BudgetsHubSkeleton />;
  }
  if (key.includes('relat')) {
    return (
      <div className="px-4 py-6 md:px-8">
        <ReportsSkeleton />
      </div>
    );
  }

  return (
    <Skeleton
      className="flex min-h-[40vh] w-full flex-col gap-4 px-4 py-8 sm:px-6"
      label={label ? `Carregando ${label}` : 'Carregando'}
    >
      <div className="flex items-center justify-between gap-3">
        <SkeletonBone className="h-5 w-40" variant="text" />
        <SkeletonBone className="h-9 w-9 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="rounded-[1.15rem] border border-zinc-200/70 bg-white/70 p-4 dark:border-white/[0.08] dark:bg-zinc-950/40"
          >
            <SkeletonBone className="mb-3 h-3.5 w-[65%]" variant="text" />
            <SkeletonBone className="mb-2 h-3 w-[40%]" variant="text" />
            <SkeletonBone className="h-24 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </Skeleton>
  );
}
