import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Car, Check, ChevronDown, Clock, Package, User } from 'lucide-react';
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
import { capitalizeFirst, firstTwoNames } from '../../utils/personNameFormat';
import { LAB_BENCH_FIRST_SLOT, LAB_BENCH_LAST_SLOT } from '../../constants/labBench';
import { vehicleCardTitleShadow } from '../../utils/patioBoardGlassCard';
import { getPatioBoardModelTitleClass } from '../../utils/patioBoardModelTitle';
import { useDeviceTypeContext } from '../ui/DeviceTypeContext';
import { MercosulPlateMockup } from '../ui/MercosulPlateMockup';
import { VehicleBrandLogo } from '../ui/VehicleBrandLogo';
import { MechanicIcon } from '../ui/MechanicIcon';
import { technicianAccentTextClass } from '../patio/ArchivedHistoryListaBoard';

import { DynamicPill } from '../ui/DynamicPill';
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
  /** `lab` = peças/localização; `patio` = veículos (mesma UX de tabela). */
  variant?: 'lab' | 'patio';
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
  blurPlates?: boolean;
  resolveTechnicianAccent?: (memberId: string | null | undefined, fullName: string) => string | null;
  /** Incrementa a cada visita à aba — dispara a cascata de entrada (igual ao quadro padrão). */
  cascadeGen?: number;
  /** Pátio (touch): abrir seletor de técnico no lugar da localização do lab. */
  canAssignTechnician?: boolean;
  onAssignTechnician?: (card: TrelloCard) => void;
};

function formatListaWaitLabel(sinceIso: string | null | undefined, nowMs: number): string | null {
  if (!sinceIso) return null;
  const start = new Date(sinceIso).getTime();
  if (!Number.isFinite(start)) return null;
  const totalMin = Math.max(0, Math.floor((nowMs - start) / 60_000));
  const totalH = Math.floor(totalMin / 60);
  if (totalH < 24) {
    const m = totalMin % 60;
    return `${totalH}h ${String(m).padStart(2, '0')}m`;
  }
  const days = Math.floor(totalH / 24);
  const remH = totalH % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
}

function ListaWaitChip({
  sinceIso,
  showIcon = true,
  plain = false,
  className = '',
}: {
  sinceIso: string | null | undefined;
  showIcon?: boolean;
  /** Sem fundo cinza — igual ao cronômetro do card padrão. */
  plain?: boolean;
  className?: string;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!sinceIso) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [sinceIso]);
  const label = formatListaWaitLabel(sinceIso, nowMs);
  if (!label) return null;
  return (
    <span
      className={
        plain
          ? `inline-flex shrink-0 items-center gap-1.5 tabular-nums font-semibold text-zinc-500 dark:text-zinc-400 ${className}`.trim()
          : `inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100/95 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300 ${className}`.trim()
      }
    >
      {showIcon ? (
        <Clock
          className={plain ? 'h-[18px] w-[18px]' : 'h-3 w-3'}
          strokeWidth={2.25}
          aria-hidden
        />
      ) : null}
      {label}
    </span>
  );
}

function technicianIconWrapClass(accent: string | null | undefined): string {
  const c = (accent || '').toLowerCase().trim();
  const map: Record<string, string> = {
    blue: 'bg-blue-600 text-white',
    emerald: 'bg-emerald-600 text-white',
    violet: 'bg-violet-600 text-white',
    amber: 'bg-amber-500 text-white',
    rose: 'bg-rose-600 text-white',
    cyan: 'bg-cyan-600 text-white',
    orange: 'bg-orange-500 text-white',
    zinc: 'bg-zinc-600 text-white',
  };
  return map[c] ?? 'bg-zinc-500 text-white';
}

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
  variant = 'lab',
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
  blurPlates = false,
  resolveTechnicianAccent,
  cascadeGen = 0,
  canAssignTechnician = false,
  onAssignTechnician,
}) => {
  const isPatioVariant = variant === 'patio';
  const { isTablet, isSmartphone } = useDeviceTypeContext();
  /** Tablet / smartphone: cards iguais à foto; desktop: tabela. */
  const useCardLayout = isTablet || isSmartphone;
  const cascadeActive = cascadeGen > 0;
  const cascadeStepMs = isSmartphone ? 28 : 36;
  const cascadeStyleForIndex = (index: number): React.CSSProperties | undefined =>
    cascadeActive
      ? ({
          animationDelay: `${Math.min(Math.max(index, 0), 18) * cascadeStepMs}ms`,
        } as React.CSSProperties)
      : undefined;
  const cascadeClass = cascadeActive ? 'animate-patio-board-card-in' : '';
  const [, bumpKinds] = useState(0);
  useEffect(() => {
    const onChange = () => bumpKinds((n) => n + 1);
    window.addEventListener(LAB_PRODUCT_KINDS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(LAB_PRODUCT_KINDS_CHANGED_EVENT, onChange);
  }, []);

  const locationIconClass = useCardLayout
    ? 'h-5 w-5 shrink-0 overflow-hidden rounded-[0.4rem] shadow-[0_3px_10px_-6px_rgba(0,0,0,0.35)]'
    : 'h-8 w-8 shrink-0 overflow-hidden rounded-[0.6rem] shadow-[0_4px_12px_-6px_rgba(0,0,0,0.35)]';
  const locationLabel = (id: LabListaUiLocation | null) =>
    id === 'oficina' ? 'Pátio' : id === 'laboratorio' ? 'Laboratório' : 'Definir';
  const locationTriggerNode = (id: LabListaUiLocation | null) => {
    if (id === 'oficina' || id === 'laboratorio') {
      const src = id === 'oficina' ? '/icons/patio-ios.png' : '/icons/laboratorio-ios.png';
      return (
        <span className={`inline-flex min-w-0 flex-1 items-center ${useCardLayout ? 'gap-1.5' : 'gap-2.5'}`}>
          <span className={locationIconClass}>
            <img src={src} alt="" className="h-full w-full object-cover" />
          </span>
          <span
            className={`min-w-0 truncate font-semibold tracking-[-0.01em] text-zinc-900 dark:text-white ${
              useCardLayout ? 'text-[12px]' : 'whitespace-nowrap text-[13px]'
            }`}
          >
            {locationLabel(id)}
          </span>
        </span>
      );
    }
    return (
      <span
        className={`min-w-0 flex-1 font-semibold tracking-wide text-zinc-400 ${
          useCardLayout ? 'truncate text-[11px]' : 'whitespace-nowrap text-[12px]'
        }`}
      >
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

  const buildRowModel = (card: TrelloCard, rowIndex: number) => {
    const titleParts = parsePatioCardTitle(card.name);
    const vehicle = titleParts.vehicle || '—';
    const customerRaw = titleParts.customer || '—';
    const customer =
      customerRaw === '—' ? customerRaw : capitalizeFirst(customerRaw);
    const plate = (titleParts.plateOrModule || '').trim() || '—';
    const technicianRaw = card.members?.[0]?.fullName?.trim() || '';
    const technician = technicianRaw ? capitalizeFirst(technicianRaw) : '—';
    const technicianId = card.members?.[0]?.id ?? null;
    const technicianAccent = technicianRaw
      ? resolveTechnicianAccent?.(technicianId, technicianRaw) ?? null
      : null;
    const brand = (card.vehicleBrand || '').trim();
    const color = (card.vehicleColor || '').trim();
    const garantia = card.garantiaTag === true;
    const waitSince = card.createdAt || card.dateLastActivity || null;
    const moduleId = (card.moduleIdentification || titleParts.plateOrModule || '').trim();
    const partLabel = labProductDisplayLabel(card.moduleKind, card.moduleProductOther);
    const photoRaw = getLabProductKindPhotoUrl(card.moduleKind);
    const photoUrl = photoRaw
      ? storageThumbnailUrl(photoRaw, { maxWidth: 160, maxHeight: 160, resize: 'cover' }) ||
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
      (card.idList === 'FINALIZADO' ||
        card.idList === 'ORCAMENTO_NAO_APROVADO' ||
        card.idList === 'PRONTO_PRA_RETIRADA' ||
        listNameLower.includes('finalizado') ||
        listNameLower.includes('pronto pra entrega') ||
        listNameLower.includes('pronto pra retirada') ||
        listNameLower.includes('não aprovado') ||
        listNameLower.includes('nao aprovado'));
    const isStripeRow = rowIndex % 2 === 1;
    return {
      card,
      vehicle,
      customer,
      plate,
      technician,
      technicianAccent,
      brand,
      color,
      garantia,
      waitSince,
      moduleId,
      partLabel,
      photoUrl,
      fromPatio,
      listName,
      listNameLower,
      statusConfig,
      uiLoc,
      compLabel,
      busyLoc,
      busyStage,
      isNewEntry,
      showDeliver,
      isStripeRow,
    };
  };

  const openCardUnlessControl = (
    e: React.MouseEvent | React.KeyboardEvent,
    card: TrelloCard
  ) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, [role="button"], [data-no-row-open]'
      )
    ) {
      return;
    }
    onOpenCard(card);
  };

  const renderDeliverAction = (
    card: TrelloCard,
    listNameLower: string,
    compact: boolean
  ) => (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (archivingId === card.id) return;
        const notApproved =
          card.idList === 'ORCAMENTO_NAO_APROVADO' ||
          listNameLower.includes('não aprovado') ||
          listNameLower.includes('nao aprovado');
        const unit = isPatioVariant ? 'veículo' : 'peça';
        const msg = notApproved
          ? `Confirmar entrega deste ${unit} não aprovado? Ele será arquivado e irá para o histórico.`
          : isPatioVariant
            ? 'Confirmar entrega deste veículo finalizado? Ele será arquivado e irá para o histórico.'
            : `Confirmar entrega deste ${unit}? Ele será arquivado e irá para o histórico.`;
        if (window.confirm(msg)) onDeliver?.(card);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        if (archivingId === card.id) return;
        const notApproved =
          card.idList === 'ORCAMENTO_NAO_APROVADO' ||
          listNameLower.includes('não aprovado') ||
          listNameLower.includes('nao aprovado');
        const unit = isPatioVariant ? 'veículo' : 'peça';
        const msg = notApproved
          ? `Confirmar entrega deste ${unit} não aprovado? Ele será arquivado e irá para o histórico.`
          : isPatioVariant
            ? 'Confirmar entrega deste veículo finalizado? Ele será arquivado e irá para o histórico.'
            : `Confirmar entrega deste ${unit}? Ele será arquivado e irá para o histórico.`;
        if (window.confirm(msg)) onDeliver?.(card);
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-zinc-300/80 bg-zinc-900/90 font-semibold text-white shadow-sm hover:bg-zinc-800 dark:border-white/15 dark:bg-zinc-800/90 ${
        isPatioVariant
          ? compact
            ? 'min-h-[36px] gap-1.5 px-3 py-1.5 text-[14px]'
            : 'min-h-[38px] min-w-[8.25rem] gap-1.5 px-4 py-1.5 text-[15px]'
          : compact
            ? 'gap-0.5 px-2 py-0.5 text-[9px]'
            : 'min-w-[5.75rem] gap-1 px-3.5 py-1 text-[10px]'
      }`}
      aria-label="Entregar — arquivar OS"
    >
      {archivingId === card.id ? (
        <DynamicPill size="compact" />
      ) : (
        <ArrowRight className={isPatioVariant ? 'h-4 w-4' : 'h-3 w-3'} strokeWidth={2.5} aria-hidden />
      )}
      {isPatioVariant || !compact ? 'Entregar' : 'OK'}
    </span>
  );

  if (useCardLayout) {
    return (
      <div
        data-lab-lista-scroll={fillHeight ? 'true' : undefined}
        data-lab-lista-cards="true"
        className={`min-w-0 custom-scrollbar ${
          fillHeight
            ? 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pb-8'
            : 'overflow-x-hidden pb-8'
        }`}
      >
        <ul className="flex flex-col gap-2.5">
          {cards.map((card, rowIndex) => {
            const m = buildRowModel(card, rowIndex);
            if (isPatioVariant) {
              const vehicleTitle = firstTwoNames(m.vehicle) || m.vehicle;
              const customerLine =
                m.customer !== '—' ? firstTwoNames(m.customer) || m.customer : null;
              const techFirst =
                m.technician !== '—' ? firstTwoNames(m.technician) : null;
              const hasTech = !!techFirst;
              const hasBrandLogo = Boolean(m.brand);
              const hasColor = Boolean(m.color);
              return (
                <li
                  key={`${card.id}-g${cascadeGen}`}
                  style={cascadeStyleForIndex(rowIndex)}
                  className={cascadeClass}
                >
                  <div
                    role="link"
                    tabIndex={0}
                    data-apple-board-card={card.id}
                    onClick={(e) => openCardUnlessControl(e, card)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      if (e.target !== e.currentTarget) return;
                      e.preventDefault();
                      onOpenCard(card);
                    }}
                    className={`relative flex min-w-0 gap-2.5 rounded-[1.15rem] border border-zinc-200/80 bg-white px-2.5 pb-2.5 pt-2.5 shadow-[0_8px_22px_-16px_rgba(0,0,0,0.35)] transition-colors hover:bg-zinc-50 active:bg-zinc-100/80 dark:border-white/[0.1] dark:bg-zinc-900 dark:shadow-none dark:hover:bg-zinc-900 dark:active:bg-zinc-800/90 ${
                      isSmartphone ? 'flex-col' : 'items-stretch gap-3 px-3'
                    } ${
                      m.garantia
                        ? 'ring-1 ring-red-500/40 dark:ring-red-400/35'
                        : ''
                    }`}
                  >
                    {(hasBrandLogo || hasColor) ? (
                      <div className="pointer-events-none absolute right-2.5 top-2.5 z-20 flex max-w-[46%] items-start justify-end gap-2">
                        {hasColor ? (
                          <p
                            className="min-w-0 flex-1 truncate pt-1 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400/75 dark:text-zinc-500/85"
                            title={`Cor: ${m.color}`}
                          >
                            {m.color}
                          </p>
                        ) : null}
                        {hasBrandLogo ? (
                          <VehicleBrandLogo
                            brand={m.brand}
                            size="card"
                            className="shrink-0"
                          />
                        ) : null}
                      </div>
                    ) : null}

                    <div
                      className={`flex min-w-0 flex-1 flex-col justify-between gap-2 ${
                        isSmartphone ? 'min-h-[5.25rem]' : 'self-stretch py-0.5'
                      } ${hasBrandLogo || hasColor ? 'pr-[6.5rem]' : ''}`}
                    >
                      <div className="min-w-0">
                        <h3
                          className={`font-vehicle min-w-0 font-bold uppercase leading-[0.9] tracking-tight text-zinc-900 break-words dark:text-white portrait:inline-block portrait:w-full portrait:origin-top-left portrait:scale-[0.85] ${getPatioBoardModelTitleClass(vehicleTitle, false, true)} ${vehicleCardTitleShadow}`}
                        >
                          {vehicleTitle}
                        </h3>
                        <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[11.5px] leading-snug text-zinc-600 dark:text-zinc-300 sm:text-[12px]">
                          <User
                            className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
                            strokeWidth={2}
                            aria-hidden
                          />
                          <span className="min-w-0 truncate">
                            {customerLine || '—'}
                          </span>
                        </div>
                      </div>
                      <div className="mt-auto flex items-end">
                        {m.plate && m.plate !== '—' ? (
                          <MercosulPlateMockup
                            plate={m.plate}
                            blurPlates={blurPlates}
                            size="cardGrid"
                            bandMode={m.garantia ? 'garantia' : 'brasil'}
                          />
                        ) : (
                          <span className="text-[12px] text-zinc-400">—</span>
                        )}
                      </div>
                    </div>

                    <div
                      data-no-row-open
                      className={`flex flex-col justify-end gap-1.5 ${
                        isSmartphone
                          ? 'w-full'
                          : 'w-[15.25rem] shrink-0 self-stretch'
                      } ${hasBrandLogo || hasColor ? (isSmartphone ? 'pt-1' : 'pt-10') : ''}`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {m.waitSince ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-zinc-100 px-2 py-1 text-[10px] font-bold leading-none tabular-nums text-zinc-700 dark:bg-white/[0.1] dark:text-zinc-200">
                            <ListaWaitChip
                              sinceIso={m.waitSince}
                              showIcon
                              plain
                              className="!gap-1 text-[10px] !font-bold !text-inherit dark:!text-inherit [&_svg]:!h-3 [&_svg]:!w-3"
                            />
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-zinc-100 px-2 py-1 text-[10px] font-bold leading-none text-zinc-500 dark:bg-white/[0.1] dark:text-zinc-400">
                            —
                          </span>
                        )}
                        <span
                          className="h-5 w-px shrink-0 bg-zinc-300 dark:bg-white/25"
                          aria-hidden
                        />
                        <button
                          type="button"
                          disabled={!canAssignTechnician}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!canAssignTechnician) return;
                            onAssignTechnician?.(card);
                          }}
                          className={`inline-flex min-h-[2rem] min-w-0 flex-1 items-center gap-1 rounded-xl border-0 px-1.5 py-1 text-left shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_8px_18px_-14px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-[background-color,transform,box-shadow] duration-150 ease-out disabled:opacity-55 dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.14),0_10px_24px_-14px_rgba(0,0,0,0.65)] ${
                            canAssignTechnician
                              ? 'bg-zinc-100/95 hover:bg-zinc-100 active:scale-[0.97] active:bg-zinc-200/80 dark:bg-white/[0.1] dark:hover:bg-white/[0.14] dark:active:bg-white/[0.18]'
                              : 'cursor-default bg-zinc-100/80 dark:bg-white/[0.05]'
                          }`}
                          aria-label={
                            hasTech
                              ? `Técnico: ${techFirst}`
                              : canAssignTechnician
                                ? 'Adicionar técnico'
                                : 'Sem técnico'
                          }
                        >
                          {hasTech ? (
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${technicianIconWrapClass(
                                m.technicianAccent
                              )}`}
                            >
                              <MechanicIcon className="h-3 w-3" />
                            </span>
                          ) : null}
                          <span
                            className={`min-w-0 flex-1 truncate text-[12px] font-semibold tracking-[-0.01em] ${
                              hasTech
                                ? technicianAccentTextClass(m.technicianAccent)
                                : canAssignTechnician
                                  ? 'text-brand-yellow'
                                  : 'text-zinc-400 dark:text-zinc-500'
                            }`}
                          >
                            {hasTech
                              ? techFirst
                              : canAssignTechnician
                                ? '+ Técnico'
                                : 'Sem técnico'}
                          </span>
                        </button>
                      </div>
                      <ListaSuggestionPicker
                        busy={m.busyStage}
                        currentId={card.idList}
                        ariaLabel={`Etapa: ${m.statusConfig.label}`}
                        optionRoundedClass="rounded-2xl"
                        menuMinWidth={200}
                        options={stageOptions.map((s) => ({
                          id: s.id,
                          label: s.name,
                          style: s.style,
                        }))}
                        triggerClassName={`inline-flex w-full min-w-0 items-center gap-1 rounded-xl border-0 px-2.5 py-1.5 text-left shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-55 ${
                          isPatioVariant && m.showDeliver ? 'min-h-[2.85rem]' : 'min-h-[2.35rem]'
                        } ${m.statusConfig.style}`}
                        triggerLabel={
                          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase leading-tight tracking-[0.03em] !text-inherit">
                            {m.statusConfig.label}
                          </span>
                        }
                        onPick={(stageId) => onChangeStage(card, stageId)}
                        trailingAction={
                          m.showDeliver
                            ? renderDeliverAction(card, m.listNameLower, true)
                            : null
                        }
                      />
                    </div>
                  </div>
                </li>
              );
            }
            return (
              <li
                key={`${card.id}-g${cascadeGen}`}
                style={cascadeStyleForIndex(rowIndex)}
                className={cascadeClass}
              >
                <div
                  role="link"
                  tabIndex={0}
                  data-apple-board-card={card.id}
                  onClick={(e) => openCardUnlessControl(e, card)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    if (e.target !== e.currentTarget) return;
                    e.preventDefault();
                    onOpenCard(card);
                  }}
                  className={`flex min-w-0 gap-2.5 rounded-[1.15rem] border border-zinc-200/80 bg-white px-2.5 py-2.5 shadow-[0_8px_22px_-16px_rgba(0,0,0,0.35)] transition-colors hover:bg-zinc-50 active:bg-zinc-100/80 dark:border-white/[0.1] dark:bg-[#1c1c1e] dark:shadow-none dark:hover:bg-[#232326] dark:active:bg-[#2a2a2e] ${
                    isSmartphone
                      ? 'flex-col'
                      : 'items-stretch gap-3 px-3'
                  } ${m.isNewEntry ? 'ring-1 ring-[#FF3B30]/30 dark:ring-[#FF453A]/35' : ''}`}
                >
                  <div
                    className={`flex min-w-0 gap-2.5 ${
                      isSmartphone ? 'items-start' : 'contents'
                    }`}
                  >
                  <div
                    className={`relative shrink-0 ${
                      isSmartphone
                        ? 'h-[4.5rem] w-[4.5rem]'
                        : 'h-[5.25rem] w-[5.25rem] self-center'
                    }`}
                  >
                    <div className="flex h-full w-full overflow-hidden rounded-[0.85rem] border border-zinc-200/90 bg-white dark:border-white/[0.12] dark:bg-white">
                      {m.photoUrl ? (
                        <img src={m.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-zinc-400">
                          <Package className="h-7 w-7" strokeWidth={1.7} aria-hidden />
                        </span>
                      )}
                    </div>
                    {m.isNewEntry ? (
                      <span
                        className="pointer-events-none absolute left-1 top-1 z-10 inline-flex items-center rounded-full bg-[#FF3B30] px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-[0.04em] text-white shadow-[0_4px_10px_-2px_rgba(255,59,48,0.55)] dark:bg-[#FF453A]"
                        title="Entrada nas últimas 24 horas"
                      >
                        NOVO
                      </span>
                    ) : null}
                    {m.compLabel ? (
                      <span className="pointer-events-none absolute bottom-1 left-1 z-10 inline-flex min-w-[1.35rem] items-center justify-center rounded-md bg-white px-1 py-0.5 text-[11px] font-black tabular-nums leading-none text-zinc-950 shadow-sm ring-1 ring-black/10">
                        {m.compLabel}
                      </span>
                    ) : null}
                  </div>

                  <div className={`min-w-0 flex-1 py-0.5 ${isSmartphone ? '' : 'self-center'}`}>
                    <div className="truncate text-[15px] font-bold leading-tight tracking-[-0.02em] text-zinc-900 dark:text-white sm:text-[16px]">
                      {m.partLabel}
                    </div>
                    <div className="mt-0.5 truncate text-[11.5px] leading-snug text-zinc-500 dark:text-zinc-400 sm:text-[12px]">
                      {m.moduleId || '—'}
                    </div>
                    <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[11.5px] leading-snug text-zinc-600 dark:text-zinc-300 sm:text-[12px]">
                      <User className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" strokeWidth={2} aria-hidden />
                      <span className="min-w-0 truncate">{m.customer}</span>
                    </div>
                    <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11.5px] leading-snug text-zinc-600 dark:text-zinc-300 sm:text-[12px]">
                      <Car className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" strokeWidth={2} aria-hidden />
                      <span className="min-w-0 truncate">{m.vehicle}</span>
                    </div>
                  </div>
                  </div>

                  <div
                    data-no-row-open
                    className={`flex flex-col justify-center gap-1.5 ${
                      isSmartphone
                        ? 'w-full'
                        : 'w-[15.25rem] shrink-0 self-stretch'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {m.fromPatio ? (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-[#F5D00B] px-2 py-1 text-[10px] font-bold leading-none text-black">
                          Pátio
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-sky-200 px-2 py-1 text-[10px] font-bold leading-none text-sky-950 dark:bg-sky-300/90">
                          Cliente
                        </span>
                      )}
                      <span
                        className="h-5 w-px shrink-0 bg-zinc-300 dark:bg-white/25"
                        aria-hidden
                      />
                      <ListaSuggestionPicker
                        busy={m.busyLoc}
                        currentId={m.uiLoc}
                        ariaLabel={`Localização: ${locationLabel(m.uiLoc)}`}
                        optionRoundedClass="rounded-xl"
                        menuMinWidth={180}
                        options={locationOptions}
                        triggerClassName="inline-flex min-h-[2rem] min-w-0 flex-1 items-center gap-1 rounded-xl border-0 bg-zinc-100/95 px-1.5 py-1 text-left shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_8px_18px_-14px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-zinc-100 active:scale-[0.97] active:bg-zinc-200/80 disabled:opacity-55 dark:bg-white/[0.1] dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.14),0_10px_24px_-14px_rgba(0,0,0,0.65)] dark:hover:bg-white/[0.14] dark:active:bg-white/[0.18]"
                        triggerLabel={locationTriggerNode(m.uiLoc)}
                        onPick={(id) => onChangeLocation(card, id as LabListaUiLocation)}
                      />
                    </div>
                    <ListaSuggestionPicker
                      busy={m.busyStage}
                      currentId={card.idList}
                      ariaLabel={`Etapa: ${m.statusConfig.label}`}
                      optionRoundedClass="rounded-2xl"
                      menuMinWidth={200}
                      options={stageOptions.map((s) => ({
                        id: s.id,
                        label: s.name,
                        style: s.style,
                      }))}
                      triggerClassName={`inline-flex w-full min-h-[2.35rem] min-w-0 items-center gap-1 rounded-xl border-0 px-2.5 py-1.5 text-left shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-55 ${m.statusConfig.style}`}
                      triggerLabel={
                        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase leading-tight tracking-[0.03em] !text-inherit">
                          {m.statusConfig.label}
                        </span>
                      }
                      onPick={(stageId) => onChangeStage(card, stageId)}
                      trailingAction={
                        m.showDeliver
                          ? renderDeliverAction(card, m.listNameLower, true)
                          : null
                      }
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const cellPad = 'px-3 py-3.5 sm:px-4';
  const headPad = 'px-3 py-3 text-[10px] tracking-[0.14em] sm:px-4';
  const columns = isPatioVariant
    ? [
        { key: 'placa', label: 'Placa', className: 'w-[8.5rem]' },
        { key: 'veiculo', label: 'Veículo', className: 'min-w-[14rem]' },
        { key: 'cliente', label: 'Cliente', className: 'min-w-[12rem]' },
        { key: 'tecnico', label: 'Técnico', className: 'min-w-[11rem]' },
        { key: 'etapa', label: 'Etapa', className: 'min-w-[18.5rem] pl-2 pr-3 text-right sm:pr-4' },
      ]
    : [
        { key: 'comp', label: 'Comp.', className: 'w-[4.5rem]' },
        { key: 'peca', label: 'Peça', className: 'min-w-[15rem]' },
        { key: 'origem', label: 'Origem', className: 'w-[8.5rem]' },
        { key: 'veiculo', label: 'Veículo / Cliente', className: 'min-w-[13rem]' },
        { key: 'local', label: 'Localização', className: 'min-w-[13.75rem] w-[13.75rem]' },
        { key: 'etapa', label: 'Etapa', className: 'min-w-[18.5rem] pl-2 pr-3 text-right sm:pr-4' },
      ];

  return (
    <div
      data-lab-lista-scroll={fillHeight ? 'true' : undefined}
      className={`lab-lista-scroll${isPatioVariant ? '' : ' lab-lista-lab'} rounded-[1.35rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none custom-scrollbar ${
        fillHeight
          ? /* overflow-auto (não overflow-y-auto): a regra do shell zera [class*=overflow-y-auto].flex-1 */
            'h-full min-h-0 flex-1 overflow-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pb-8'
          : 'min-w-0 overflow-x-auto overscroll-x-contain pb-8 [-webkit-overflow-scrolling:touch]'
      }`}
    >
      <table
        className={`w-full border-collapse text-left ${
          isPatioVariant ? 'min-w-[56rem]' : 'min-w-[72rem]'
        }`}
      >
        <thead className="sticky top-0 z-20">
          <tr className="border-b border-zinc-200/80 dark:border-white/[0.08]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`bg-white/95 font-bold uppercase text-zinc-400 backdrop-blur-md dark:bg-zinc-950/90 dark:text-zinc-500 ${headPad} ${col.className}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cards.map((card, rowIndex) => {
            const m = buildRowModel(card, rowIndex);
            return (
              <tr
                key={`${card.id}-g${cascadeGen}`}
                role="link"
                tabIndex={0}
                data-apple-board-card={card.id}
                style={cascadeStyleForIndex(rowIndex)}
                onClick={(e) => openCardUnlessControl(e, card)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  if (e.target !== e.currentTarget) return;
                  e.preventDefault();
                  onOpenCard(card);
                }}
                className={`group cursor-pointer border-b border-zinc-100/90 transition-colors last:border-b-0 hover:bg-zinc-200/60 dark:border-white/[0.05] dark:hover:bg-white/[0.1] ${cascadeClass} ${
                  m.isStripeRow
                    ? m.isNewEntry
                      ? 'bg-[#007AFF]/[0.1] dark:bg-[#0A84FF]/[0.16]'
                      : 'bg-zinc-200/85 dark:bg-black/40'
                    : m.isNewEntry
                      ? 'bg-[#007AFF]/[0.03] dark:bg-[#0A84FF]/[0.05]'
                      : 'bg-white dark:bg-white/[0.035]'
                }`}
              >
                {isPatioVariant ? (
                  <>
                    <td className={cellPad}>
                      <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-1 font-mono text-[12px] font-bold tracking-wide text-zinc-800 dark:bg-white/[0.08] dark:text-zinc-100">
                        {m.plate}
                      </span>
                    </td>
                    <td className={cellPad}>
                      <span className="block truncate text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white sm:text-[16px]">
                        {m.vehicle}
                      </span>
                    </td>
                    <td className={cellPad}>
                      <span className="block truncate text-[14px] font-medium text-zinc-700 dark:text-zinc-200">
                        {m.customer}
                      </span>
                    </td>
                    <td className={cellPad}>
                      <span className="block truncate text-[14px] font-medium text-zinc-700 dark:text-zinc-200">
                        {m.technician}
                      </span>
                    </td>
                  </>
                ) : (
                  <>
                    <td className={cellPad}>
                      {m.compLabel ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-950 bg-zinc-950 text-[13px] font-black tabular-nums leading-none text-white shadow-sm dark:border-white dark:bg-white dark:text-zinc-950">
                          {m.compLabel}
                        </span>
                      ) : (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-100 text-[11px] font-bold text-zinc-400 dark:border-white/[0.14] dark:bg-zinc-900 dark:text-zinc-500">
                          —
                        </span>
                      )}
                    </td>
                    <td className={cellPad}>
                      <div className="flex max-w-[20rem] items-center gap-3 text-left">
                        <span className="relative h-12 w-12 shrink-0">
                          <span className="relative flex h-12 w-12 overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-100 dark:border-white/[0.1] dark:bg-zinc-900">
                            {m.photoUrl ? (
                              <img src={m.photoUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-zinc-400 dark:text-zinc-600">
                                <Package className="h-5 w-5" strokeWidth={1.8} aria-hidden />
                              </span>
                            )}
                          </span>
                          {m.isNewEntry ? (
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
                            {m.partLabel}
                          </span>
                          <span className="mt-0.5 block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                            {m.moduleId || '—'}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className={cellPad}>
                      {m.fromPatio ? (
                        <span className="inline-flex items-center rounded-md bg-[#F5D00B] px-2.5 py-1 text-[11px] font-bold text-black">
                          Pátio
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md bg-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-950 dark:bg-sky-300/90 dark:text-sky-950">
                          Cliente
                        </span>
                      )}
                    </td>
                    <td className={cellPad}>
                      <div className="max-w-[18rem] text-left">
                        <span className="block truncate text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white sm:text-[16px]">
                          {m.vehicle}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                          {m.customer}
                        </span>
                      </div>
                    </td>
                    <td className={`relative ${cellPad}`}>
                      <ListaSuggestionPicker
                        busy={m.busyLoc}
                        currentId={m.uiLoc}
                        ariaLabel={`Localização: ${locationLabel(m.uiLoc)}`}
                        optionRoundedClass="rounded-xl"
                        menuMinWidth={200}
                        options={locationOptions}
                        triggerClassName="inline-flex w-full min-h-[2.75rem] items-center gap-2 rounded-[0.9rem] border-0 bg-zinc-100/90 px-2.5 py-1.5 text-left shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_8px_18px_-14px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-zinc-100 active:scale-[0.97] active:bg-zinc-200/80 disabled:opacity-55 dark:bg-white/[0.09] dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.14),0_10px_24px_-14px_rgba(0,0,0,0.65)] dark:hover:bg-white/[0.13] dark:active:bg-white/[0.16]"
                        triggerLabel={locationTriggerNode(m.uiLoc)}
                        onPick={(id) => onChangeLocation(card, id as LabListaUiLocation)}
                      />
                    </td>
                  </>
                )}
                <td className="relative py-3.5 pl-2 pr-3 text-right sm:pr-4">
                  <ListaSuggestionPicker
                    busy={m.busyStage}
                    currentId={card.idList}
                    ariaLabel={`Etapa: ${m.statusConfig.label}`}
                    optionRoundedClass="rounded-2xl"
                    menuMinWidth={220}
                    options={stageOptions.map((s) => ({
                      id: s.id,
                      label: s.name,
                      style: s.style,
                    }))}
                    triggerClassName={`ml-auto inline-flex w-full min-w-[17.5rem] min-w-0 items-center gap-2 rounded-2xl border-0 px-3.5 py-2 text-left shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-55 ${
                      isPatioVariant && m.showDeliver ? 'min-h-[3.15rem]' : 'min-h-[2.65rem]'
                    } ${m.statusConfig.style}`}
                    triggerLabel={
                      <span className="min-w-0 flex-1 whitespace-nowrap text-[13px] font-semibold uppercase tracking-[0.04em] !text-inherit">
                        {m.statusConfig.label}
                      </span>
                    }
                    onPick={(stageId) => onChangeStage(card, stageId)}
                    trailingAction={
                      m.showDeliver
                        ? renderDeliverAction(card, m.listNameLower, false)
                        : null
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
