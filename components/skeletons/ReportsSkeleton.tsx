import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Placeholder da seção ativa de Relatórios — espelha a tabela de Ordens. */
export function ReportsSkeleton() {
  const headers = ['OS', 'Cliente', 'Placa / ID', 'Veículo / Módulo', 'Status'];

  return (
    <Skeleton className="reports-stack" label="Carregando relatórios">
      <div className="reports-section-head">
        <div className="flex items-center gap-2">
          <SkeletonBone className="h-5 w-44" variant="text" />
          <SkeletonBone className="h-5 w-10 rounded-full" />
        </div>
        <div className="reports-section-actions">
          <SkeletonBone className="h-8 w-[4.75rem] rounded-lg" />
          <SkeletonBone className="h-8 w-[5.75rem] rounded-lg" />
        </div>
      </div>
      <SkeletonBone className="h-3.5 w-[min(100%,22rem)]" variant="text" />

      <div className="reports-table-wrap">
        <table className="reports-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td>
                  <SkeletonBone className="h-3.5 w-12" variant="text" />
                </td>
                <td>
                  <SkeletonBone className="h-3.5 w-[70%]" variant="text" />
                </td>
                <td>
                  <SkeletonBone className="h-3.5 w-20" variant="text" />
                </td>
                <td>
                  <SkeletonBone className="h-3.5 w-[75%]" variant="text" />
                </td>
                <td>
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
