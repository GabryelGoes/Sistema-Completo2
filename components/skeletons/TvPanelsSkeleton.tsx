import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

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

/** Placeholder dos Painéis de TV — formulário + preview do quadro. */
export function TvPanelsSkeleton() {
  return (
    <Skeleton
      className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,40%)] lg:gap-0"
      label="Carregando painéis de TV"
    >
      <div className="tv-admin-stack">
        <section className="tv-admin-card">
          <SkeletonBone className="mb-3 h-4 w-28" variant="text" />
          <div className="tv-admin-row">
            <SkeletonBone className="h-3.5 w-24" variant="text" />
            <SkeletonBone className="h-7 w-11 rounded-full" />
          </div>
          <div className="tv-admin-grid-3" style={{ marginTop: 12 }}>
            {['Rótulo', 'Atual', 'Meta'].map((label) => (
              <div key={label}>
                <p className="tv-admin-label">{label}</p>
                <SkeletonBone className="h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </section>

        <section className="tv-admin-card">
          <div className="flex items-center justify-between gap-3">
            <SkeletonBone className="h-4 w-40" variant="text" />
            <SkeletonBone className="h-7 w-11 rounded-full" />
          </div>
        </section>

        <section className="tv-admin-card">
          <SkeletonBone className="mb-3 h-4 w-20" variant="text" />
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="tv-admin-slide">
                <SkeletonBone className="h-10 w-14 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
                  <SkeletonBone className="h-3 w-[35%]" variant="text" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="border-t border-[var(--rda-separator)] pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
        <div className="tv-admin-preview-head">
          <h2>Preview</h2>
        </div>
        <div className="tv-admin-preview-tabs" style={{ marginBottom: 12 }}>
          <SkeletonBone className="h-8 rounded-lg" />
          <SkeletonBone className="h-8 rounded-lg" />
          <SkeletonBone className="h-8 rounded-lg" />
        </div>
        <div className="overflow-hidden rounded-[12px] border border-zinc-800 bg-[#0b1220]">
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
