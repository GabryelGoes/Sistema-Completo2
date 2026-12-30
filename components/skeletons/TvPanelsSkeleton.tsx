import React from 'react';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Placeholder dos Painéis de TV — lista de slides, meta e preview ao vivo. */
export function TvPanelsSkeleton() {
  return (
    <Skeleton
      className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,40%)] lg:gap-0"
      label="Carregando painéis de TV"
    >
      <div className="tv-admin-stack">
        <section className="tv-admin-card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <SkeletonBone className="h-4 w-20" variant="text" />
            <SkeletonBone className="ml-auto h-8 w-24 rounded-lg" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="tv-admin-slide">
                <SkeletonBone className="tv-admin-thumb" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonBone className="h-3.5 w-[55%]" variant="text" />
                  <SkeletonBone className="h-3 w-[35%]" variant="text" />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="tv-admin-card">
          <SkeletonBone className="mb-3 h-4 w-16" variant="text" />
          <div className="tv-admin-grid-3">
            {['Rótulo', 'Atual', 'Objetivo'].map((label) => (
              <div key={label}>
                <p className="tv-admin-label">{label}</p>
                <SkeletonBone className="h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="border-t border-[var(--rda-separator)] pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
        <div className="tv-admin-live__bar">
          <h2>Preview</h2>
          <div className="tv-admin-live__arrows">
            <SkeletonBone className="h-9 w-9 rounded-lg" />
            <SkeletonBone className="h-9 w-9 rounded-lg" />
          </div>
        </div>
        <SkeletonBone className="aspect-video w-full rounded-[12px]" />
      </div>
    </Skeleton>
  );
}
