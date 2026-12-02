import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, ChevronDown, Package, RefreshCw } from 'lucide-react';
import type { TrelloCard } from '../../types';
import { parsePatioCardTitle } from '../../utils/patioCardTitle';
import { isLabModuleFromPatio } from '../../utils/externalRepair';
import {
  labProductDisplayLabel,
  getLabProductKindPhotoUrl,
  LAB_PRODUCT_KINDS_CHANGED_EVENT,
} from '../../utils/moduleMetadata';
import { resolveLabLocation, type LabLocationKind } from '../../utils/labLocation';
import { storageThumbnailUrl } from '../../utils/storageThumbnailUrl';
import { LAB_BENCH_FIRST_SLOT, LAB_BENCH_LAST_SLOT } from '../../constants/labBench';

export type LabListaUiLocation = 'oficina' | 'laboratorio';

export type LabListaStageConfig = {
  style: string;
  label: string;
};

export type LabListaStageOption = {
  id: string;
  name: string;
  style: string;
};

type LabListaBoardProps = {
  cards: TrelloCard[];
  getStatusConfig: (listName: string, listId?: string) => LabListaStageConfig;
  lists: { id: string; name: string }[];
  stageOptions: LabListaStageOption[];
  locationBusyId: string | null;
  stageBusyId: string | null;
  onOpenCard: (card: TrelloCard) => void;
  onChangeStage: (card: TrelloCard, stageId: string) => void;
  onChangeLocation: (card: TrelloCard, target: LabListaUiLocation) => void;
  /** Preenche a altura do pai e rola a tabela por dentro (lista do lab). */
  fillHeight?: boolean;
  /** Permite arquivar (Entregue) na etapa Pronto pra entrega. */
  canDeliver?: boolean;
  archivingId?: string | null;
  onDeliver?: (card: TrelloCard) => void;
};

function uiLocationFromKind(kind: LabLocationKind): LabListaUiLocation | null {
  if (kind === 'oficina') return 'oficina';
  if (kind === 'deposito' || kind === 'fila') return 'laboratorio';
  return null;
}

function formatBenchComp(slot: number | null | undefined): string | null {
  if (typeof slot !== 'number') return null;
  if (slot < LAB_BENCH_FIRST_SLOT || slot > LAB_BENCH_LAST_SLOT) return null;
  return String(slot).padStart(2, '0');
}

/** Peças recém-entradas no laboratório (últimas 24h), ainda na etapa de entrada. */
const LAB_LISTA_NEW_BADGE_MS = 24 * 60 * 60 * 1000;
const LAB_LISTA_NEW_BADGE_STAGES = new Set(['AGUARDANDO_AVALIACAO', 'GARANTIA']);

function shouldShowLabListaNewBadge(
  createdAt: string | null | undefined,
  stageId: string | null | undefined
): boolean {
  if (!createdAt) return false;
  const stage = String(stageId ?? '').trim();
  if (!LAB_LISTA_NEW_BADGE_STAGES.has(stage)) return false;
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return false;
  const age = Date.now() - t;
  return age >= 0 && age < LAB_LISTA_NEW_BADGE_MS;
}

function getScrollParent(el: HTMLElement | null): HTMLElement | Window {
  let node = el?.parentElement ?? null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const oy = style.overflowY;
    if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return window;
}

function readScrollTop(target: HTMLElement | Window): number {
  return target === window ? window.scrollY : (target as HTMLElement).scrollTop;
}

function writeScrollTop(target: HTMLElement | Window, top: number, smooth: boolean) {
  if (target === window) {
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  } else {
    (target as HTMLElement).scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }
}

/** Folga do fundo sólido além dos botões (px). */
const SUGGESTION_PANEL_PAD_X = 12;
const SUGGESTION_PANEL_PAD_Y = 12;

type MenuPlacement = {
  top: number;
  left: number;
  width: number;
  optionHeight: number;
  openUp: boolean;
};

function computeMenuPlacement(
  trigger: HTMLElement,
  optionCount: number,
  minWidth = 0
): MenuPlacement {
  const rect = trigger.getBoundingClientRect();
  const gap = 6;
  const edge = 12;
  const itemGap = 4;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const preferred = Math.max(rect.width, minWidth);
  const width = Math.min(preferred, vw - edge * 2 - SUGGESTION_PANEL_PAD_X * 2);
  const optionHeight = Math.max(rect.height, 40);
  const optionsHeight =
    optionCount * optionHeight + Math.max(0, optionCount - 1) * itemGap;
  const panelHeight = optionsHeight + SUGGESTION_PANEL_PAD_Y * 2;
  let left = Math.max(
    edge + SUGGESTION_PANEL_PAD_X,
    Math.min(rect.left, vw - width - edge - SUGGESTION_PANEL_PAD_X)
  );
  const spaceBelow = vh - rect.bottom - gap - edge;
  const spaceAbove = rect.top - gap - edge;
  const openUp = spaceBelow < panelHeight && spaceAbove >= spaceBelow;
  let top = openUp ? rect.top - gap - optionsHeight : rect.bottom + gap;
  top = Math.max(
    edge + SUGGESTION_PANEL_PAD_Y,
    Math.min(top, vh - optionsHeight - edge - SUGGESTION_PANEL_PAD_Y)
  );
  return { top, left, width, optionHeight, openUp };
}

type SuggestionOption = {
  id: string;
  label: string;
  style?: string;
  /** Conteúdo custom (ex.: ícone) no lugar do texto puro. */
  labelNode?: React.ReactNode;
};

function ListaSuggestionPicker({
  triggerClassName,
  triggerLabel,
  options,
  currentId,
  busy,
  ariaLabel,
  optionRoundedClass = 'rounded-xl',
  onPick,
  trailingAction,
  hideChevron = false,
  menuMinWidth = 0,
}: {
  triggerClassName: string;
  triggerLabel: React.ReactNode;
  options: SuggestionOption[];
  currentId: string | null;
  busy?: boolean;
  ariaLabel: string;
  optionRoundedClass?: string;
  onPick: (id: string) => void;
  /** Ação aninhada no gatilho (ex.: Entregue em Pronto pra entrega). */
  trailingAction?: React.ReactNode;
  /** Gatilhos só com ícone (ex.: Localização). */
  hideChevron?: boolean;
  /** Largura mínima do menu (útil quando o gatilho é só ícone). */
  menuMinWidth?: number;
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const scrollRestoreRef = useRef<{ target: HTMLElement | Window; top: number } | null>(null);
  const optionCount = options.length;

  const restoreScroll = useCallback(() => {
    const saved = scrollRestoreRef.current;
    if (!saved) return;
    scrollRestoreRef.current = null;
    window.requestAnimationFrame(() => {
      writeScrollTop(saved.target, saved.top, true);
    });
  }, []);

  const closeMenu = useCallback(
    (restore: boolean) => {
      setOpen(false);
      setPlacement(null);
      setPickingId(null);
      if (restore) restoreScroll();
    },
    [restoreScroll]
  );

  const openMenu = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const scrollTarget = getScrollParent(trigger);
    scrollRestoreRef.current = {
      target: scrollTarget,
      top: readScrollTop(scrollTarget),
    };
    setOpen(true);
    trigger.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    window.setTimeout(() => {
      if (!triggerRef.current) return;
      setPlacement(computeMenuPlacement(triggerRef.current, optionCount, menuMinWidth));
    }, 180);
  }, [optionCount, menuMinWidth]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const update = () => {
      if (!triggerRef.current) return;
      setPlacement(computeMenuPlacement(triggerRef.current, optionCount, menuMinWidth));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, optionCount, menuMinWidth]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeMenu]);

  const handlePick = (id: string) => {
    if (id === currentId) {
      closeMenu(true);
      return;
    }
    setPickingId(id);
    window.setTimeout(() => {
      onPick(id);
      closeMenu(true);
    }, 220);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) closeMenu(true);
          else openMenu();
        }}
        className={triggerClassName}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        {triggerLabel}
        {trailingAction}
        {!hideChevron ? (
          <ChevronDown
            className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            strokeWidth={2.4}
            aria-hidden
          />
        ) : null}
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <>
              <button
                type="button"
                aria-label="Fechar sugestões"
                className="fixed inset-0 z-[99998] border-0 bg-zinc-950/25 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 dark:bg-black/35"
                onClick={() => closeMenu(true)}
              />
              {placement ? (
                <div
                  ref={menuRef}
                  role="listbox"
                  style={{
                    position: 'fixed',
                    top: placement.top - SUGGESTION_PANEL_PAD_Y,
                    left: placement.left - SUGGESTION_PANEL_PAD_X,
                    width: placement.width + SUGGESTION_PANEL_PAD_X * 2,
                    padding: `${SUGGESTION_PANEL_PAD_Y}px ${SUGGESTION_PANEL_PAD_X}px`,
                    zIndex: 99999,
                  }}
                  className={`relative rounded-2xl bg-zinc-100 dark:bg-black motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-200 ${
                    placement.openUp
                      ? 'motion-safe:slide-in-from-bottom-2 origin-bottom'
                      : 'motion-safe:slide-in-from-top-2 origin-top'
                  }`}
                >
                  {/* Degradê suave nas bordas → blur do fundo */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -inset-3 -z-10 rounded-[1.6rem] bg-gradient-to-b from-zinc-100 via-zinc-100/85 to-zinc-100/0 opacity-90 blur-[1px] dark:from-black dark:via-black/85 dark:to-black/0 dark:opacity-95"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 rounded-2xl
                      shadow-[0_0_28px_16px_rgba(244,244,245,0.75),0_0_56px_32px_rgba(244,244,245,0.35)]
                      dark:shadow-[0_0_28px_16px_rgba(0,0,0,0.85),0_0_56px_32px_rgba(0,0,0,0.45)]"
                  />
                  <div className="relative flex flex-col gap-1">
                    {options.map((opt, index) => {
                      const active = currentId === opt.id;
                      const picking = pickingId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          style={{
                            height: placement.optionHeight,
                            animationDelay: `${index * 24}ms`,
                          }}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handlePick(opt.id);
                          }}
                          className={`inline-flex w-full items-center gap-2 border-0 px-3.5 text-left text-[13px] font-semibold shadow-sm transition-all duration-200 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-1 motion-safe:duration-200 ${optionRoundedClass} ${
                            picking
                              ? 'scale-[1.03] brightness-110'
                              : active
                                ? ''
                                : 'hover:brightness-105 active:scale-[0.985]'
                          } ${
                            opt.style ??
                            (active
                              ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/18 dark:text-[#64B5FF]'
                              : 'border border-zinc-200/80 bg-white text-zinc-800 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100')
                          }`}
                        >
                          <span className="min-w-0 flex-1 truncate uppercase tracking-wide">
                            {opt.labelNode ?? opt.label}
                          </span>
                          {active || picking ? (
                            <Check
                              className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                                picking
                                  ? 'scale-125 animate-in zoom-in-50 duration-200'
                                  : 'scale-100'
                              }`}
                              strokeWidth={2.6}
                              aria-hidden
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>,
            document.body
          )
        : null}
    </>
  );
}

export const LabListaBoard: React.FC<LabListaBoardProps> = ({
  cards,
  getStatusConfig,
  lists,
  stageOptions,
  locationBusyId,
  stageBusyId,
  onOpenCard,
  onChangeStage,
  onChangeLocation,
  fillHeight = false,
  canDeliver = false,
  archivingId = null,
  onDeliver,
}) => {
  const [, bumpKinds] = useState(0);
  useEffect(() => {
    const onChange = () => bumpKinds((n) => n + 1);
    window.addEventListener(LAB_PRODUCT_KINDS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(LAB_PRODUCT_KINDS_CHANGED_EVENT, onChange);
  }, []);

  const locationIconClass =
    'h-8 w-8 shrink-0 overflow-hidden rounded-[0.6rem] shadow-[0_4px_12px_-6px_rgba(0,0,0,0.35)]';
  const locationLabel = (id: LabListaUiLocation | null) =>
    id === 'oficina' ? 'Pátio' : id === 'laboratorio' ? 'Laboratório' : 'Definir';
  const locationTriggerNode = (id: LabListaUiLocation | null) => {
    if (id === 'oficina' || id === 'laboratorio') {
      const src = id === 'oficina' ? '/icons/patio-ios.png' : '/icons/laboratorio-ios.png';
      return (
        <span className="inline-flex min-w-0 flex-1 items-center gap-2.5">
          <span className={locationIconClass}>
            <img src={src} alt="" className="h-full w-full object-cover" />
          </span>
          <span className="whitespace-nowrap text-[13px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-white">
            {locationLabel(id)}
          </span>
        </span>
      );
    }
    return (
      <span className="min-w-0 flex-1 whitespace-nowrap text-[12px] font-semibold tracking-wide text-zinc-400">
        Definir
      </span>
    );
  };
  const locationOptions: SuggestionOption[] = [
    {
      id: 'oficina',
      label: 'Pátio',
      style: 'border border-zinc-200/80 bg-white text-zinc-900 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-white',
      labelNode: (
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <span className={locationIconClass}>
            <img src="/icons/patio-ios.png" alt="" className="h-full w-full object-cover" />
          </span>
          <span className="whitespace-nowrap">Pátio</span>
        </span>
      ),
    },
    {
      id: 'laboratorio',
      label: 'Laboratório',
      style: 'border border-zinc-200/80 bg-white text-zinc-900 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-white',
      labelNode: (
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <span className={locationIconClass}>
            <img src="/icons/laboratorio-ios.png" alt="" className="h-full w-full object-cover" />
          </span>
          <span className="whitespace-nowrap">Laboratório</span>
        </span>
      ),
    },
  ];

  return (
    <div
      data-lab-lista-scroll={fillHeight ? 'true' : undefined}
      className={`rounded-[1.35rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none custom-scrollbar ${
        fillHeight
          ? 'min-h-0 flex-1 overflow-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pb-8'
          : 'min-w-0 overflow-x-auto overscroll-x-contain pb-8 [-webkit-overflow-scrolling:touch]'
      }`}
    >
      <table className="w-full min-w-[72rem] border-collapse text-left">
        <thead className="sticky top-0 z-20">
          <tr className="border-b border-zinc-200/80 dark:border-white/[0.08]">
            {[
              { key: 'comp', label: 'Comp.', className: 'w-[4.5rem]' },
              { key: 'peca', label: 'Peça', className: 'min-w-[15rem]' },
              { key: 'origem', label: 'Origem', className: 'w-[8.5rem]' },
              { key: 'veiculo', label: 'Veículo / Cliente', className: 'min-w-[13rem]' },
              { key: 'local', label: 'Localização', className: 'min-w-[13.75rem] w-[13.75rem]' },
              { key: 'etapa', label: 'Etapa', className: 'min-w-[18.5rem] pl-2 pr-3 text-right sm:pr-4' },
            ].map((col) => (
              <th
                key={col.key}
                className={`bg-white/95 px-3 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 backdrop-blur-md dark:bg-zinc-950/90 dark:text-zinc-500 sm:px-4 ${col.className}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cards.map((card, rowIndex) => {
            const titleParts = parsePatioCardTitle(card.name);
            const vehicle = titleParts.vehicle || '—';
            const customer = titleParts.customer || '—';
            const moduleId = (card.moduleIdentification || titleParts.plateOrModule || '').trim();
            const partLabel = labProductDisplayLabel(card.moduleKind, card.moduleProductOther);
            const photoRaw = getLabProductKindPhotoUrl(card.moduleKind);
            const photoUrl = photoRaw
              ? storageThumbnailUrl(photoRaw, { maxWidth: 128, maxHeight: 128, resize: 'cover' }) ||
                photoRaw
              : null;
            const fromPatio = isLabModuleFromPatio(card.desc);
            const listName = lists.find((l) => l.id === card.idList)?.name ?? '—';
            const statusConfig = getStatusConfig(listName, card.idList);
            const loc = resolveLabLocation(card);
            const uiLoc = uiLocationFromKind(loc.kind);
            const compLabel = formatBenchComp(card.benchSlot);
            const busyLoc = locationBusyId === card.id;
            const busyStage = stageBusyId === card.id;
            const isNewEntry = shouldShowLabListaNewBadge(card.createdAt, card.idList);
            const listNameLower = listName.toLowerCase();
            const showDeliver =
              canDeliver &&
              typeof onDeliver === 'function' &&
              (card.idList === 'PRONTO_PRA_RETIRADA' ||
                listNameLower.includes('pronto pra entrega') ||
                listNameLower.includes('pronto pra retirada') ||
                listNameLower.includes('não aprovado'));
            /** Listras a partir da 2ª peça: claras bem claras, escuras um pouco mais marcadas. */
            const isStripeRow = rowIndex % 2 === 1;

            return (
              <tr
                key={card.id}
                role="link"
                tabIndex={0}
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (
                    target?.closest(
                      'button, a, input, select, textarea, [role="button"], [data-no-row-open]'
                    )
                  ) {
                    return;
                  }
                  onOpenCard(card);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  const target = e.target as HTMLElement | null;
                  if (target !== e.currentTarget) return;
                  e.preventDefault();
                  onOpenCard(card);
                }}
                className={`group cursor-pointer border-b border-zinc-100/90 transition-colors last:border-b-0 hover:bg-zinc-200/60 dark:border-white/[0.05] dark:hover:bg-white/[0.1] ${
                  isStripeRow
                    ? isNewEntry
                      ? 'bg-[#007AFF]/[0.1] dark:bg-[#0A84FF]/[0.16]'
                      : 'bg-zinc-200/85 dark:bg-black/40'
                    : isNewEntry
                      ? 'bg-[#007AFF]/[0.03] dark:bg-[#0A84FF]/[0.05]'
                      : 'bg-white dark:bg-white/[0.035]'
                }`}
              >
                <td className="px-3 py-3.5 sm:px-4">
                  {compLabel ? (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-950 bg-zinc-950 text-[13px] font-black tabular-nums leading-none text-white shadow-sm dark:border-white dark:bg-white dark:text-zinc-950">
                      {compLabel}
                    </span>
                  ) : (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-100 text-[11px] font-bold text-zinc-400 dark:border-white/[0.14] dark:bg-zinc-900 dark:text-zinc-500">
                      —
                    </span>
                  )}
                </td>
                <td className="px-3 py-3.5 sm:px-4">
                  <div className="flex max-w-[20rem] items-center gap-3 text-left">
                    <span className="relative h-12 w-12 shrink-0">
                      <span className="relative flex h-12 w-12 overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-100 dark:border-white/[0.1] dark:bg-zinc-900">
                        {photoUrl ? (
                          <img src={photoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-zinc-400 dark:text-zinc-600">
                            <Package className="h-5 w-5" strokeWidth={1.8} aria-hidden />
                          </span>
                        )}
                      </span>
                      {isNewEntry ? (
                        <span
                          className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 inline-flex items-center rounded-md bg-[#FF3B30] px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-[0.06em] text-white shadow-[0_4px_10px_-2px_rgba(255,59,48,0.55)] ring-2 ring-white dark:bg-[#FF453A] dark:ring-zinc-950"
                          title="Entrada nas últimas 24 horas"
                        >
                          Novo
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white sm:text-[16px]">
                        {partLabel}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                        {moduleId || '—'}
                      </span>
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3.5 sm:px-4">
                  {fromPatio ? (
                    <span className="inline-flex items-center rounded-md bg-[#F5D00B] px-2.5 py-1 text-[11px] font-bold text-black">
                      Pátio
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-950 dark:bg-sky-300/90 dark:text-sky-950">
                      Cliente
                    </span>
                  )}
                </td>
                <td className="px-3 py-3.5 sm:px-4">
                  <div className="max-w-[18rem] text-left">
                    <span className="block truncate text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white sm:text-[16px]">
                      {vehicle}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                      {customer}
                    </span>
                  </div>
                </td>
                <td className="relative px-3 py-3.5 sm:px-4">
                  <ListaSuggestionPicker
                    busy={busyLoc}
                    currentId={uiLoc}
                    ariaLabel={`Localização: ${locationLabel(uiLoc)}`}
                    optionRoundedClass="rounded-xl"
                    menuMinWidth={200}
                    options={locationOptions}
                    triggerClassName="inline-flex min-h-[2.75rem] w-full items-center gap-2 rounded-[0.9rem] border-0 bg-zinc-100/90 px-2.5 py-1.5 text-left shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_8px_18px_-14px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-zinc-100 active:scale-[0.97] active:bg-zinc-200/80 disabled:opacity-55 dark:bg-white/[0.09] dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.14),0_10px_24px_-14px_rgba(0,0,0,0.65)] dark:hover:bg-white/[0.13] dark:active:bg-white/[0.16]"
                    triggerLabel={locationTriggerNode(uiLoc)}
                    onPick={(id) => onChangeLocation(card, id as LabListaUiLocation)}
                  />
                </td>
                <td className="relative py-3.5 pl-2 pr-3 text-right sm:pr-4">
                  <ListaSuggestionPicker
                    busy={busyStage}
                    currentId={card.idList}
                    ariaLabel={`Etapa: ${statusConfig.label}`}
                    optionRoundedClass="rounded-2xl"
                    menuMinWidth={220}
                    options={stageOptions.map((s) => ({
                      id: s.id,
                      label: s.name,
                      style: s.style,
                    }))}
                    triggerClassName={`ml-auto inline-flex min-h-[2.65rem] w-full min-w-[17.5rem] items-center gap-2 rounded-2xl border-0 px-3.5 py-2 text-left shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-55 ${statusConfig.style}`}
                    triggerLabel={
                      <span className="min-w-0 flex-1 whitespace-nowrap text-[13px] font-semibold uppercase tracking-[0.04em] !text-inherit">
                        {statusConfig.label}
                      </span>
                    }
                    onPick={(stageId) => onChangeStage(card, stageId)}
                    trailingAction={
                      showDeliver ? (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (archivingId === card.id) return;
                            const notApproved = listNameLower.includes('não aprovado');
                            const msg = notApproved
                              ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                              : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                            if (window.confirm(msg)) onDeliver(card);
                          }}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter' && e.key !== ' ') return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (archivingId === card.id) return;
                            const notApproved = listNameLower.includes('não aprovado');
                            const msg = notApproved
                              ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                              : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                            if (window.confirm(msg)) onDeliver(card);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/70 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50 hover:text-emerald-800"
                          aria-label="Entregue — arquivar OS"
                        >
                          {archivingId === card.id ? (
                            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" aria-hidden />
                          )}
                          Entregue
                        </span>
                      ) : null
                    }
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
