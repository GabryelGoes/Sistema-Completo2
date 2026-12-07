import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

type ArchivedHistorySkeletonProps = {
  rows?: number;
  /** Lista em cards (touch/recepção) vs tabela (PC / modal Pátio). */
  variant?: 'table' | 'cards';
  isModuleMode?: boolean;
};

/**
 * Placeholder do Histórico — mesma grade tabular / cards do conteúdo real.
 */
export function ArchivedHistorySkeleton({
  rows = 8,
  variant = 'table',
  isModuleMode = false,
}: ArchivedHistorySkeletonProps) {
  if (variant === 'cards') {
    return (
      <Skeleton className="mx-auto max-w-3xl space-y-4 px-4 py-5 sm:px-6" label="Carregando histórico">
        {Array.from({ length: Math.min(rows, 5) }, (_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-[2rem] bg-white dark:bg-zinc-900/70 sm:rounded-[2.25rem]"
          >
            <div className="flex items-start gap-3 border-b border-zinc-200/70 px-4 py-4 dark:border-white/[0.06] sm:px-5">
              <SkeletonBone className="mt-0.5 h-10 w-10 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SkeletonBone className="h-4 w-24" variant="text" />
                  <SkeletonBone className="h-5 w-14 rounded-full" />
                  <SkeletonBone className="h-5 w-28 rounded-full" />
                </div>
                <SkeletonBone className="h-4 w-[70%]" variant="text" />
                <SkeletonBone className="h-3.5 w-[45%]" variant="text" />
                <div className="flex items-center gap-1.5">
                  <SkeletonBone className="h-3.5 w-3.5 rounded-md" />
                  <SkeletonBone className="h-3.5 w-28" variant="text" />
                </div>
                {isModuleMode ? <SkeletonBone className="h-3 w-40" variant="text" /> : null}
                <SkeletonBone className="h-3 w-56" variant="text" />
              </div>
              <SkeletonBone className="mt-1 h-5 w-5 shrink-0 rounded-md" />
            </div>
            <div className="border-t border-zinc-200/60 bg-zinc-50/90 px-4 py-3 dark:border-white/[0.06] dark:bg-zinc-950/35 sm:px-5">
              <SkeletonBone className="h-12 w-full rounded-2xl" />
            </div>
          </div>
        ))}
      </Skeleton>
    );
  }

  const headers = isModuleMode
    ? ['OS', 'Peça', 'Cliente', 'Técnico', 'Arquivado', '', 'Identificação']
    : ['OS', 'Veículo', 'Cliente', 'Técnico', 'Arquivado', '', 'Placa'];

  return (
    <Skeleton
      className="min-h-[200px] min-w-0 flex-1 overflow-hidden rounded-[1.15rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] custom-scrollbar dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none"
      label="Carregando histórico"
    >
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-20">
          <tr className="border-b border-zinc-200/80 dark:border-white/[0.08]">
            {headers.map((label, i) => (
              <th
                key={`${label}-${i}`}
                className={`bg-white/95 px-2 py-3 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 backdrop-blur-md dark:bg-zinc-950/95 dark:text-zinc-500 sm:px-2.5 ${
                  i === 0
                    ? 'w-[5%]'
                    : i === headers.length - 1
                      ? 'w-[7.5rem]'
                      : i === 5
                        ? 'w-[6.5rem] text-center'
                        : 'min-w-0'
                }`}
              >
                {label || '\u00a0'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, rowIndex) => (
            <tr
              key={rowIndex}
              className={`border-b border-zinc-100/90 last:border-b-0 dark:border-white/[0.05] ${
                rowIndex % 2 === 1
                  ? 'bg-zinc-200/85 dark:bg-black/40'
                  : 'bg-white dark:bg-white/[0.035]'
              }`}
            >
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-3.5 w-8" variant="text" />
              </td>
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-3.5 w-[80%]" variant="text" />
              </td>
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-3.5 w-[70%]" variant="text" />
              </td>
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-3.5 w-[60%]" variant="text" />
              </td>
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-3 w-14" variant="text" />
              </td>
              <td className="px-2 py-3.5 text-center sm:px-2.5">
                <SkeletonBone className="mx-auto h-5 w-14 rounded-md" />
              </td>
              <td className="px-2 py-3.5 sm:px-2.5">
                <SkeletonBone className="h-7 w-[5.5rem] rounded-lg" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Skeleton>
  );
}
