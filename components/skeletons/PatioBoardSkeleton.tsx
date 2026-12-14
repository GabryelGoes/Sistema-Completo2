import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getServiceOrderStages } from '../../constants/serviceOrderStages';
import {
  getPatioBoardCardRadiusClass,
  getPatioBoardColumnHeaderTopClass,
  getPatioBoardColumnShellClass,
} from '../../utils/patioBoardGlassCard';
import {
  patioBoardGridClassName,
  patioBoardGridTemplateStyle,
  readPatioBoardLayoutSnapshot,
  type PatioBoardLayoutSnapshot,
} from '../../utils/patioBoardLayoutSnapshot';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

type PatioBoardSkeletonProps = {
  /** Laboratório inicia em Lista; Pátio em grade padrão. */
  isModuleMode?: boolean;
  onClosePage?: () => void;
  desktopShell?: boolean;
};

function usePatioBoardLayoutSnapshot(isModuleMode: boolean): PatioBoardLayoutSnapshot {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('resize', bump);
    window.addEventListener('orientationchange', bump);
    window.addEventListener('storage', bump);
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia('(orientation: portrait)');
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', bump);
      else mq.addListener(bump);
    } catch {
      mq = null;
    }
    return () => {
      window.removeEventListener('resize', bump);
      window.removeEventListener('orientationchange', bump);
      window.removeEventListener('storage', bump);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', bump);
        else mq.removeListener(bump);
      }
    };
  }, []);
  return useMemo(() => readPatioBoardLayoutSnapshot(isModuleMode), [isModuleMode, tick]);
}

/** Card do quadro — modelo, cliente, técnico + placa, botão de etapa. */
function PatioGridCardBone({
  moduleMode,
  snap,
}: {
  moduleMode: boolean;
  snap: PatioBoardLayoutSnapshot;
}) {
  const radius = getPatioBoardCardRadiusClass(snap.isPcLayout, snap.boardPanoramic);
  const pad = snap.boardPanoramic
    ? `${radius} px-3 py-[calc(0.75rem*1.6146)] sm:px-3.5 sm:py-[calc(0.875rem*1.6146)]`
    : `${radius} p-4 sm:p-5`;
  const customerPad = snap.boardPanoramic
    ? 'min-h-[2.35rem] px-2.5 py-2 portrait:min-h-[2.1rem] portrait:px-2 portrait:py-1.5'
    : 'min-h-[2.6rem] px-3 py-2.5 portrait:min-h-[2.35rem] portrait:px-2.5 portrait:py-2';
  const stageMin = snap.boardPanoramic
    ? 'min-h-[calc(50px*1.6146)]'
    : 'min-h-[57px]';

  return (
    <div
      data-patio-skeleton-card=""
      className={`flex w-full flex-col ${
        snap.isSmartphone ? 'bg-white dark:bg-zinc-900' : 'bg-white dark:bg-zinc-900/70'
      } ${pad}`}
    >
      <div className={`flex min-w-0 items-start gap-2 ${snap.boardPanoramic ? 'mb-[calc(0.25rem*1.6146)]' : 'mb-1.5'}`}>
        <div className="min-w-0 flex-1 space-y-1.5">
          <SkeletonBone className="h-6 w-[78%] sm:h-7" variant="text" />
          {!moduleMode ? <SkeletonBone className="h-2.5 w-14" variant="text" /> : null}
        </div>
        {!moduleMode ? (
          <SkeletonBone
            className={`${snap.isPcLayout ? 'h-9 w-9' : 'h-10 w-10'} shrink-0 rounded-xl`}
          />
        ) : null}
      </div>
      <div className={`mb-0 flex items-center gap-2 rounded-2xl bg-zinc-100/90 dark:bg-white/[0.06] ${customerPad}`}>
        <SkeletonBone className="h-4 w-4 shrink-0 rounded-md" />
        <SkeletonBone className="h-4 flex-1" variant="text" />
        <SkeletonBone className="h-5 w-12 shrink-0 rounded-lg" />
      </div>
      <div
        className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 ${
          snap.boardPanoramic ? 'mt-1.5' : 'mt-2'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <SkeletonBone className="h-7 w-7 rounded-xl" />
          <SkeletonBone className="h-4 w-16" variant="text" />
        </div>
        <SkeletonBone className="h-5 w-5 rounded-md" />
        {!moduleMode ? (
          <SkeletonBone className="ml-auto h-8 w-[5.75rem] rounded-lg" />
        ) : (
          <span className="ml-auto" />
        )}
      </div>
      <SkeletonBone className={`mt-2.5 w-full rounded-2xl ${stageMin}`} />
    </div>
  );
}

function LabListaRowBone({ stripe, patio }: { stripe?: boolean; patio?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 border-b border-zinc-100/90 px-2.5 py-3.5 dark:border-white/[0.05] sm:px-3 ${
        stripe ? 'bg-zinc-100/80 dark:bg-black/30' : 'bg-white dark:bg-white/[0.03]'
      }`}
    >
      {patio ? <SkeletonBone className="h-8 w-[7.5rem] shrink-0 rounded-lg" /> : (
        <SkeletonBone className="h-8 w-8 shrink-0 rounded-lg" />
      )}
      <div className="min-w-0 flex-[1.4] space-y-1.5">
        <SkeletonBone className="h-3.5 w-[70%]" variant="text" />
        <SkeletonBone className="h-2.5 w-[40%]" variant="text" />
      </div>
      <SkeletonBone className="hidden h-7 w-16 shrink-0 rounded-lg sm:block" />
      <div className="hidden min-w-0 flex-1 space-y-1.5 md:block">
        <SkeletonBone className="h-3.5 w-[65%]" variant="text" />
        <SkeletonBone className="h-2.5 w-[45%]" variant="text" />
      </div>
      <SkeletonBone className="hidden h-8 w-[7.5rem] shrink-0 rounded-xl lg:block" />
      <SkeletonBone className="ml-auto h-8 w-[9.5rem] shrink-0 rounded-xl" />
    </div>
  );
}

function ListaTouchCardBone() {
  return (
    <div
      data-patio-skeleton-card=""
      className="rounded-[1.15rem] border border-zinc-200/80 bg-white px-2.5 py-2.5 dark:border-white/[0.1] dark:bg-zinc-900"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <SkeletonBone className="h-5 w-[55%]" variant="text" />
        <SkeletonBone className="h-8 w-8 rounded-lg" />
      </div>
      <SkeletonBone className="mb-2 h-3.5 w-[40%]" variant="text" />
      <div className="flex items-center justify-between gap-2">
        <SkeletonBone className="h-8 w-24 rounded-xl" />
        <SkeletonBone className="h-8 w-[7.5rem] rounded-xl" />
      </div>
    </div>
  );
}

function CloseButton({ onClosePage }: { onClosePage: () => void }) {
  return (
    <button
      type="button"
      onClick={onClosePage}
      className="absolute left-3 top-[max(0.65rem,env(safe-area-inset-top))] z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border-0 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 active:scale-[0.97] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:left-4 sm:h-10 sm:w-10"
      aria-label="Fechar"
      title="Fechar"
    >
      <X className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.25} aria-hidden />
    </button>
  );
}

function DesktopPatioHeaderBones() {
  return (
    <div className="mb-3 grid w-full grid-cols-1 items-center gap-y-3 sm:mb-4 md:mb-5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-x-4 lg:mb-7">
      <SkeletonBone className="hidden h-10 w-[11.5rem] rounded-xl md:block" />
      <SkeletonBone className="mx-auto h-10 w-[7.5rem] rounded-xl" />
      <div className="flex items-center justify-end gap-1.5">
        <SkeletonBone className="h-10 w-[7.25rem] rounded-xl" />
        <SkeletonBone className="h-10 w-[6.75rem] rounded-xl" />
        <SkeletonBone className="h-11 w-11 rounded-xl" />
      </div>
    </div>
  );
}

function ZoomWrap({
  snap,
  variant,
  children,
}: {
  snap: PatioBoardLayoutSnapshot;
  variant: 'grid' | 'hscroll';
  children: React.ReactNode;
}) {
  const zoom = variant === 'hscroll' ? snap.zoomHscroll : snap.zoomGrid;
  return (
    <div
      className={`${snap.isSmartphone ? 'origin-top' : 'origin-top will-change-[zoom]'} isolate`}
      style={
        {
          zoom,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
        } as React.CSSProperties & { zoom?: number; WebkitBackfaceVisibility?: string }
      }
    >
      {children}
    </div>
  );
}

function KanbanColumnBone({
  snap,
  headerClass,
  title,
  cardCount,
  mechanic,
}: {
  snap: PatioBoardLayoutSnapshot;
  headerClass: string;
  title?: string;
  cardCount: number;
  mechanic?: boolean;
}) {
  const shell = getPatioBoardColumnShellClass(snap.isPcLayout, { opaquePaint: snap.isSmartphone });
  const headerTop = getPatioBoardColumnHeaderTopClass(snap.isPcLayout);
  return (
    <div
      data-patio-skeleton-kanban-column=""
      className={`flex shrink-0 snap-start snap-always flex-col ${shell}`}
      style={{
        width: `min(${snap.trelloColumnRem}rem, calc(100vw - 2.5rem))`,
        minWidth: `min(${Math.max(11, snap.trelloColumnRem - 2)}rem, calc(92vw - 1.25rem))`,
      }}
    >
      <div
        className={`flex shrink-0 items-center justify-between gap-2 ${headerTop} border-b border-zinc-200/60 px-3 py-2.5 dark:border-white/[0.08] sm:px-3.5 ${headerClass}`}
      >
        {mechanic ? (
          <>
            <SkeletonBone className="h-8 w-8 shrink-0 rounded-full" />
            <SkeletonBone className="h-3.5 min-w-0 flex-1" variant="text" />
          </>
        ) : (
          <span className="min-w-0 truncate text-[12px] font-bold uppercase tracking-wide opacity-80 sm:text-[13px]">
            {title}
          </span>
        )}
        <SkeletonBone className="h-5 w-7 shrink-0 rounded-full" />
      </div>
      <div className="flex min-h-[min(12rem,40vh)] flex-1 flex-col gap-3 p-2.5 portrait:gap-2.5 portrait:p-2 sm:min-h-[14rem] sm:gap-3.5 sm:p-3">
        {Array.from({ length: cardCount }, (_, i) => (
          <PatioGridCardBone key={i} moduleMode={snap.isModuleMode} snap={snap} />
        ))}
      </div>
    </div>
  );
}

function LabListaSkeleton({
  isModuleMode,
  snap,
  onClosePage,
  desktopShell,
}: {
  isModuleMode: boolean;
  snap: PatioBoardLayoutSnapshot;
  onClosePage?: () => void;
  desktopShell: boolean;
}) {
  const touchCards = snap.isTablet || snap.isSmartphone;
  return (
    <Skeleton
      className={`relative flex min-h-[70vh] w-full flex-col ${
        isModuleMode ? 'px-1 sm:px-1.5 md:px-2' : 'px-3 pb-6 pt-3 sm:px-5'
      }`}
      label={isModuleMode ? 'Carregando laboratório' : 'Carregando pátio'}
    >
      {onClosePage && !desktopShell ? <CloseButton onClosePage={onClosePage} /> : null}
      {desktopShell ? <DesktopPatioHeaderBones /> : <div className="h-10" />}
      {touchCards ? (
        <div className="flex flex-col gap-2.5 pb-8">
          {Array.from({ length: 7 }, (_, i) => (
            <ListaTouchCardBone key={i} />
          ))}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden rounded-[1.35rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none">
          <div className="sticky top-0 z-10 flex gap-2 border-b border-zinc-200/80 bg-white/95 px-3 py-3 backdrop-blur-md dark:border-white/[0.08] dark:bg-zinc-950/95 sm:px-4">
            {(isModuleMode
              ? ['Comp.', 'Peça', 'Origem', 'Veículo / Cliente', 'Localização', 'Etapa']
              : ['Placa', 'Veículo', 'Cliente', 'Técnico', 'Etapa']
            ).map((label) => (
              <span
                key={label}
                className="min-w-0 flex-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500"
              >
                {label}
              </span>
            ))}
          </div>
          {Array.from({ length: 9 }, (_, i) => (
            <LabListaRowBone key={i} stripe={i % 2 === 1} patio={!isModuleMode} />
          ))}
        </div>
      )}
    </Skeleton>
  );
}

/**
 * Placeholder do quadro — lê a mesma fonte de verdade do layout real
 * (localStorage + dispositivo + orientação), inclusive enquanto a API ainda carrega.
 */
export function PatioBoardSkeleton({
  isModuleMode = false,
  onClosePage,
  desktopShell: desktopShellProp,
}: PatioBoardSkeletonProps) {
  const snap = usePatioBoardLayoutSnapshot(isModuleMode);
  const desktopShell = desktopShellProp ?? snap.desktopShell;

  if (snap.layoutMode === 'lista') {
    return (
      <LabListaSkeleton
        isModuleMode={isModuleMode}
        snap={snap}
        onClosePage={onClosePage}
        desktopShell={desktopShell}
      />
    );
  }

  const stages = getServiceOrderStages(isModuleMode ? 'module' : 'vehicle').slice().sort((a, b) => a.pos - b.pos);
  const gridCards = Math.max(snap.gridColumnCount * 2, 6);
  const mechanicCols = 5;
  const cardsPerKanban = [2, 3, 2, 1, 2, 1, 2, 1, 2, 1, 1];

  return (
    <Skeleton
      className={`relative flex min-h-[70vh] w-full flex-col ${
        isModuleMode ? 'px-1 sm:px-1.5 md:px-2 lg:px-2.5' : 'max-w-[128rem] px-0.5 sm:px-1 md:px-2 lg:px-3'
      } ${desktopShell ? '' : 'pb-28'}`}
      label={isModuleMode ? 'Carregando laboratório' : 'Carregando pátio'}
    >
      {onClosePage && !desktopShell ? <CloseButton onClosePage={onClosePage} /> : null}

      {desktopShell ? (
        <div className={isModuleMode ? 'px-1 sm:px-1.5' : 'max-w-[100rem] px-3 sm:px-5 md:px-6'}>
          <DesktopPatioHeaderBones />
        </div>
      ) : (
        <div className={`${onClosePage ? 'h-12' : 'h-2'}`} />
      )}

      {snap.layoutMode === 'trello' ? (
        <ZoomWrap snap={snap} variant="hscroll">
          <div className="patio-board-hscroll flex max-w-full gap-3 overflow-x-auto overflow-y-hidden pb-2 pt-1 portrait:gap-2 sm:gap-4">
            {stages.map((stage, i) => (
              <KanbanColumnBone
                key={stage.id}
                snap={snap}
                headerClass={stage.style}
                title={stage.name}
                cardCount={cardsPerKanban[i] ?? 1}
              />
            ))}
          </div>
        </ZoomWrap>
      ) : snap.layoutMode === 'by_mechanic' ? (
        <ZoomWrap snap={snap} variant="hscroll">
          <div className="patio-board-hscroll flex max-w-full gap-3 overflow-x-auto overflow-y-hidden pb-2 pt-1 portrait:gap-2 sm:gap-4">
            {Array.from({ length: mechanicCols }, (_, i) => (
              <KanbanColumnBone
                key={i}
                snap={snap}
                headerClass="bg-white/60 dark:bg-zinc-950/50"
                cardCount={i === 0 ? 2 : 1}
                mechanic
              />
            ))}
          </div>
        </ZoomWrap>
      ) : (
        <ZoomWrap snap={snap} variant="grid">
          <div
            data-patio-skeleton-grid=""
            data-patio-skeleton-cols={String(snap.gridColumnCount)}
            className={patioBoardGridClassName(snap)}
            style={patioBoardGridTemplateStyle(snap)}
          >
            {Array.from({ length: gridCards }, (_, i) => (
              <PatioGridCardBone key={i} moduleMode={isModuleMode} snap={snap} />
            ))}
          </div>
        </ZoomWrap>
      )}
    </Skeleton>
  );
}
