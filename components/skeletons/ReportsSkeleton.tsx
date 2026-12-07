import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Placeholder da seção ativa de Relatórios — espelha OrderTable (Entradas). */
export function ReportsSkeleton() {
  const headers = ['OS', 'Cliente', 'Placa / ID', 'Veículo / Módulo', 'Status'];

  return (
    <Skeleton className="space-y-4" label="Carregando relatórios">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SkeletonBone className="h-6 w-44" variant="text" />
          <SkeletonBone className="h-6 w-10 rounded-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <SkeletonBone className="h-9 w-[4.75rem] rounded-xl" />
          <SkeletonBone className="h-9 w-[5.75rem] rounded-xl" />
        </div>
      </div>
      <SkeletonBone className="h-3.5 w-[min(100%,22rem)]" variant="text" />
      <SkeletonBone className="h-3 w-64" variant="text" />

      <div className="max-h-[min(70vh,560px)] overflow-hidden rounded-xl border border-zinc-200/60 dark:border-white/[0.06]">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm dark:bg-zinc-900/95">
            <tr className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {headers.map((h) => (
                <th
                  key={h}
                  className="border-b border-zinc-200/80 px-3 pb-2 pt-2 dark:border-white/[0.08]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td className="border-b border-zinc-100/90 px-3 py-2.5 dark:border-white/[0.06]">
                  <SkeletonBone className="h-3.5 w-12" variant="text" />
                </td>
                <td className="border-b border-zinc-100/90 px-3 py-2.5 dark:border-white/[0.06]">
                  <SkeletonBone className="h-3.5 w-[70%]" variant="text" />
                </td>
                <td className="border-b border-zinc-100/90 px-3 py-2.5 dark:border-white/[0.06]">
                  <SkeletonBone className="h-3.5 w-20" variant="text" />
                </td>
                <td className="border-b border-zinc-100/90 px-3 py-2.5 dark:border-white/[0.06]">
                  <SkeletonBone className="h-3.5 w-[75%]" variant="text" />
                </td>
                <td className="border-b border-zinc-100/90 px-3 py-2.5 dark:border-white/[0.06]">
                  <SkeletonBone className="h-6 w-28 rounded-lg" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Skeleton>
  );
}
