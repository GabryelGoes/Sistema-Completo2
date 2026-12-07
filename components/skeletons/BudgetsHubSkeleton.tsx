import React from 'react';
import { BUDGET_HUB_KANBAN_STAGES } from '../../utils/budgetsHubViews';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';

/** Card de veículo no quadro Trello de orçamentos. */
function BudgetTrelloCardBone() {
  return (
    <div className="rounded-[1.15rem] border-0 bg-white/90 p-2.5 shadow-[0_8px_22px_-14px_rgba(0,0,0,0.2)] dark:bg-zinc-950/55 dark:shadow-none">
      <div className="mb-2 flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <SkeletonBone className="h-3.5 w-[85%]" variant="text" />
          <SkeletonBone className="h-2.5 w-[45%]" variant="text" />
        </div>
        <SkeletonBone className="h-7 w-[4.75rem] shrink-0 rounded-lg" />
      </div>
      <div className="mb-2 flex items-center gap-1.5 rounded-xl bg-zinc-100/90 px-2 py-1.5 dark:bg-white/[0.06]">
        <SkeletonBone className="h-3 w-3 rounded-md" />
        <SkeletonBone className="h-3 flex-1" variant="text" />
      </div>
      <div className="space-y-1">
        <SkeletonBone className="h-8 w-full rounded-xl" />
        <SkeletonBone className="h-8 w-full rounded-xl" />
      </div>
    </div>
  );
}

type BudgetsHubSkeletonProps = {
  /** Só a área do quadro (header da página já montado). */
  boardOnly?: boolean;
};

/**
 * Placeholder do hub de Orçamentos — colunas Trello por etapa (modo padrão `by_stage`).
 */
export function BudgetsHubSkeleton({ boardOnly = false }: BudgetsHubSkeletonProps) {
  const stages = BUDGET_HUB_KANBAN_STAGES;
  const cardsPerCol = [2, 3, 2, 1, 2, 1, 2, 1, 1, 1];

  const board = (
    <div
      className="budgets-hub-trello-board flex h-[min(55vh,560px)] min-h-[280px] gap-2.5 overflow-hidden overscroll-x-contain px-0.5"
      aria-hidden
    >
      {stages.map((stage, i) => (
        <div
          key={stage.id}
          className="flex h-full min-h-0 w-[13.25rem] shrink-0 flex-col overflow-hidden rounded-[1.35rem] bg-zinc-100/90 dark:bg-zinc-900/40 lg:w-[15.5rem]"
        >
          <div
            className={`z-[1] shrink-0 rounded-t-[1.35rem] border-b border-zinc-200/80 px-2.5 py-2.5 dark:border-white/[0.08] ${stage.style}`}
          >
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.06em] opacity-95">
              {stage.name}
            </p>
          </div>
          <div className="min-h-0 flex-1 space-y-1.5 overflow-hidden p-1.5">
            {Array.from({ length: cardsPerCol[i] ?? 1 }, (_, j) => (
              <BudgetTrelloCardBone key={j} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  if (boardOnly) {
    return (
      <Skeleton className="w-full min-w-0" label="Carregando orçamentos">
        {board}
      </Skeleton>
    );
  }

  return (
    <Skeleton
      className="flex min-h-[70vh] w-full flex-col bg-light-page dark:bg-black"
      label="Carregando orçamentos"
    >
      <header className="shrink-0 border-b border-zinc-200/50 bg-amber-500/[0.06] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl dark:bg-amber-500/10 lg:px-6">
        <div className="mx-auto w-full space-y-3 lg:mx-0">
          <div className="ml-[6.5%] flex min-w-0 items-start gap-3 pt-0.5 lg:ml-0">
            <SkeletonBone className="h-12 w-12 shrink-0 rounded-[1.15rem] sm:h-14 sm:w-14" />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBone className="h-2.5 w-16" variant="text" />
              <SkeletonBone className="h-6 w-36" variant="text" />
              <SkeletonBone className="h-3.5 w-48" variant="text" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SkeletonBone className="h-9 w-28 rounded-full" />
            <SkeletonBone className="h-9 w-36 rounded-full" />
            <SkeletonBone className="ml-auto h-9 w-9 rounded-full" />
            <SkeletonBone className="h-9 w-9 rounded-full" />
          </div>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden px-4 pb-3 pt-3 lg:px-6">{board}</div>
    </Skeleton>
  );
}
