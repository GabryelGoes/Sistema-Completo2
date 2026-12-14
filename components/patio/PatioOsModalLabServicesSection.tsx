import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, ArrowRight, ChevronDown, ChevronRight, X, Check, CheckCircle2, Pencil, Paperclip, Tag, MoreHorizontal } from 'lucide-react';
import type { LabServiceLink } from '../../types';
import type { ServiceOrderDetail } from '../../services/apiService';
import {
  PatioOriginAttachmentsPicker,
  type PatioOriginAttachmentItem,
} from './PatioOriginAttachmentsPicker';
import { uiOsModalCardSectionTitle, uiOsModalSectionAppIcon } from '../ui/appTypography';
import { IosNotificationBadge } from '../ui/IosNotificationBadge';
import { ModalPortal } from '../ui/ModalPortal';
import { iosModalClose, iosModalShell } from '../ui/iosModalStyles';
import { patioOsSecModalPcClass, usePatioOsPcLayout } from './PatioOsPcLayoutContext';
import {
  getLabQuickServices,
  LAB_QUICK_SERVICES_CHANGED_EVENT,
  type LabQuickService,
} from '../../utils/labQuickServices';

import { DynamicPill } from '../ui/DynamicPill';
export type LabBudgetServiceOption = { key: string; label: string };

export type LabProductKindOption = { value: string; label: string };

export type PatioOsModalLabServicesSectionProps = {
  insetCardClass: string;
  inputClass: string;
  wrapClassName?: string;
  newLabServiceMode: 'budget' | 'manual';
  onLabServiceModeChange: (mode: 'budget' | 'manual') => void;
  newLabBudgetRef: string;
  onLabBudgetRefChange: (value: string) => void;
  newLabManualLabel: string;
  onLabManualLabelChange: (value: string) => void;
  newLabServiceDetails: string;
  onLabServiceDetailsChange: (value: string) => void;
  productKindOptions: LabProductKindOption[];
  newLabProductKind: string;
  onLabProductKindChange: (value: string) => void;
  newLabProductOther: string;
  onLabProductOtherChange: (value: string) => void;
  otherProductKindId: string;
  budgetServiceOptions: LabBudgetServiceOption[];
  onCreateLabService: () => void;
  creatingLabService: boolean;
  labServiceLinksSaving: boolean;
  labServiceLinksDraft: LabServiceLink[];
  labOrdersLookup: Record<string, ServiceOrderDetail>;
  /** Status rápido das OS lab (fallback quando o detalhe ainda não carregou). */
  labOrderStatusById?: Record<string, string>;
  getStageName: (status: string) => string;
  getStageStyleClass: (status: string) => string;
  onOpenLaboratoryOrder?: (laboratoryOrderId: string) => void;
  /** Abre impressão da etiqueta da OS do laboratório vinculada. */
  onPrintLabOsLabel?: (laboratoryOrderId: string) => void;
  /** Arquiva a OS do laboratório (Recebido) quando estiver em Pronto pra entrega. */
  onReceiveLabOrder?: (laboratoryOrderId: string) => void;
  receivingLabOrderId?: string | null;
  onRemoveLabServiceLink: (linkId: string) => void;
  /** Envio rápido com rótulo de um preset configurado. */
  onQuickSendService?: (preset: LabQuickService) => void;
  quickSendingServiceId?: string | null;
  /** Anexos da OS do pátio para copiar à OS do laboratório. */
  patioAttachments?: PatioOriginAttachmentItem[];
  selectedPatioAttachmentPaths?: string[];
  onSelectedPatioAttachmentPathsChange?: (paths: string[]) => void;
  /** Copia anexos selecionados para uma OS do laboratório já enviada. */
  onCopyPatioAttachmentsToLab?: (laboratoryOrderId: string, paths: string[]) => Promise<boolean | void> | boolean | void;
  copyingPatioAttachments?: boolean;
  /** Marca o serviço enviado ao laboratório como garantia. */
  newLabServiceGarantia?: boolean;
  onLabServiceGarantiaChange?: (value: boolean) => void;
  /** Em tablet/mobile: cabeçalho clicável, conteúdo recolhido por padrão. */
  collapsible?: boolean;
  defaultExpanded?: boolean;
  /** Layout PC (aba Serviços Laboratório): ritmo Fase 6 — não altera tablet/mobile. */
  pcLayout?: boolean;
};

export const PatioOsModalLabServicesSection: React.FC<PatioOsModalLabServicesSectionProps> = ({
  insetCardClass,
  inputClass,
  wrapClassName = 'mt-3',
  newLabServiceMode,
  onLabServiceModeChange,
  newLabBudgetRef,
  onLabBudgetRefChange,
  newLabManualLabel,
  onLabManualLabelChange,
  newLabServiceDetails,
  onLabServiceDetailsChange,
  productKindOptions,
  newLabProductKind,
  onLabProductKindChange,
  newLabProductOther,
  onLabProductOtherChange,
  otherProductKindId,
  budgetServiceOptions,
  onCreateLabService,
  creatingLabService,
  labServiceLinksSaving,
  labServiceLinksDraft,
  labOrdersLookup,
  labOrderStatusById,
  getStageName,
  getStageStyleClass,
  onOpenLaboratoryOrder,
  onPrintLabOsLabel,
  onReceiveLabOrder,
  receivingLabOrderId = null,
  onRemoveLabServiceLink,
  onQuickSendService,
  quickSendingServiceId = null,
  patioAttachments = [],
  selectedPatioAttachmentPaths = [],
  onSelectedPatioAttachmentPathsChange,
  onCopyPatioAttachmentsToLab,
  copyingPatioAttachments = false,
  newLabServiceGarantia = false,
  onLabServiceGarantiaChange,
  collapsible = false,
  defaultExpanded = false,
  pcLayout = false,
}) => {
  const patioOsPcLayout = usePatioOsPcLayout() || pcLayout;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [manualProductName, setManualProductName] = useState(false);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [quickServices, setQuickServices] = useState<LabQuickService[]>(() => getLabQuickServices());
  const [quickSendModalOpen, setQuickSendModalOpen] = useState(false);
  const [attachToLabOrderId, setAttachToLabOrderId] = useState<string | null>(null);
  const [attachToLabPaths, setAttachToLabPaths] = useState<string[]>([]);
  /** Arquivos do pátio só abrem ao clicar no botão — não ficam expostos por padrão. */
  const [patioFilesPanelOpen, setPatioFilesPanelOpen] = useState(false);
  /** Menu ⋮ do card de serviço enviado (etiqueta / anexar / excluir). */
  const [cardMenuLinkId, setCardMenuLinkId] = useState<string | null>(null);
  const [cardMenuPos, setCardMenuPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const cardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const cardMenuRef = useRef<HTMLDivElement | null>(null);
  const isOpen = !collapsible || expanded;
  const listProductKindOptions = productKindOptions.filter((opt) => opt.value !== otherProductKindId);
  const linkedCount = labServiceLinksDraft.length;
  const busy = creatingLabService || labServiceLinksSaving || quickSendingServiceId != null;
  /** Mais recentes primeiro — ficam logo abaixo do título. */
  const sentLinksNewestFirst = useMemo(() => {
    return [...labServiceLinksDraft].sort((a, b) => {
      const ta = Date.parse(a.createdAt ?? '') || 0;
      const tb = Date.parse(b.createdAt ?? '') || 0;
      if (ta !== tb) return tb - ta;
      return String(b.id).localeCompare(String(a.id));
    });
  }, [labServiceLinksDraft]);

  const selectedItemLabel = manualProductName
    ? newLabProductOther.trim() || 'Item não está na lista'
    : listProductKindOptions.find((opt) => opt.value === newLabProductKind)?.label ?? '';

  const reloadQuickServices = useCallback(() => {
    setQuickServices(getLabQuickServices());
  }, []);

  useEffect(() => {
    reloadQuickServices();
    const onChange = () => reloadQuickServices();
    window.addEventListener(LAB_QUICK_SERVICES_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(LAB_QUICK_SERVICES_CHANGED_EVENT, onChange);
  }, [reloadQuickServices]);

  const quickSendingPrevRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = quickSendingPrevRef.current;
    quickSendingPrevRef.current = quickSendingServiceId;
    // Fecha o modal só quando o envio rápido termina (loading → idle).
    if (prev != null && quickSendingServiceId == null) {
      setQuickSendModalOpen(false);
    }
  }, [quickSendingServiceId]);

  useEffect(() => {
    if (newLabProductKind === otherProductKindId) {
      setManualProductName(true);
      return;
    }
    if (!newLabProductKind && !newLabProductOther.trim()) {
      setManualProductName(false);
    }
  }, [newLabProductKind, newLabProductOther, otherProductKindId]);

  /** Após envio bem-sucedido o pai zera a seleção — fecha o painel de arquivos. */
  useEffect(() => {
    if (selectedPatioAttachmentPaths.length === 0) {
      setPatioFilesPanelOpen(false);
    }
  }, [selectedPatioAttachmentPaths.length]);

  const handleSelectListedItem = (value: string) => {
    setManualProductName(false);
    onLabProductKindChange(value);
    onLabProductOtherChange('');
    setItemPickerOpen(false);
  };

  const handleSelectItemNotInList = () => {
    setManualProductName(true);
    onLabProductKindChange(otherProductKindId);
    setItemPickerOpen(false);
  };

  useEffect(() => {
    if (!itemPickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setItemPickerOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [itemPickerOpen]);

  const updateCardMenuPosition = useCallback(() => {
    const el = cardMenuTriggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const estimatedHeight = 148;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const right = Math.max(margin, window.innerWidth - rect.right);
    if (openAbove) {
      setCardMenuPos({
        bottom: window.innerHeight - rect.top + 6,
        right,
      });
    } else {
      setCardMenuPos({
        top: rect.bottom + 6,
        right,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!cardMenuLinkId) {
      setCardMenuPos(null);
      return;
    }
    updateCardMenuPosition();
  }, [cardMenuLinkId, updateCardMenuPosition]);

  useEffect(() => {
    if (!cardMenuLinkId) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (cardMenuRef.current?.contains(t) || cardMenuTriggerRef.current?.contains(t)) return;
      setCardMenuLinkId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setCardMenuLinkId(null);
    };
    const onReposition = () => updateCardMenuPosition();
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [cardMenuLinkId, updateCardMenuPosition]);

  const handleSelectQuickService = (preset: LabQuickService) => {
    if (!onQuickSendService || busy) return;
    onQuickSendService(preset);
  };

  const itemPickerOverlay =
    itemPickerOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className={patioOsSecModalPcClass(
              patioOsPcLayout,
              'fixed inset-0 z-[350] flex items-end justify-center bg-black/50 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[12px] sm:items-center sm:p-6 patio-os-sec-overlay'
            )}
            data-patio-os-sec-role={patioOsPcLayout ? 'overlay' : undefined}
            onClick={() => setItemPickerOpen(false)}
            role="presentation"
            data-lab-item-picker=""
          >
            <div
              className={patioOsSecModalPcClass(
                patioOsPcLayout,
                'relative mb-1 flex max-h-[min(70dvh,32rem)] w-full max-w-sm min-h-[16rem] flex-col overflow-hidden rounded-[1.5rem] border-0 bg-white shadow-none dark:bg-zinc-900 sm:mb-0 sm:rounded-[1.75rem] patio-os-sec-shell'
              )}
              data-patio-os-sec-role={patioOsPcLayout ? 'shell' : undefined}
              role="dialog"
              aria-modal="true"
              aria-labelledby="lab-item-picker-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setItemPickerOpen(false)}
                className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/15"
                aria-label="Fechar lista de itens"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="shrink-0 border-b border-zinc-200/70 px-5 pb-3.5 pt-5 dark:border-white/[0.07]">
                <h2
                  id="lab-item-picker-title"
                  className="pr-10 text-[18px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white"
                >
                  Item a enviar
                </h2>
                <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                  Escolha na lista ou informe um item que não está cadastrado.
                </p>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F2F2F7] px-3 py-3 dark:bg-black/25 [-webkit-overflow-scrolling:touch]">
                <ul className="space-y-1.5 pb-1">
                  {listProductKindOptions.map((opt) => {
                    const selected = !manualProductName && newLabProductKind === opt.value;
                    return (
                      <li key={opt.value}>
                        <button
                          type="button"
                          onClick={() => handleSelectListedItem(opt.value)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${
                            selected
                              ? 'border-[#007AFF]/45 bg-[#007AFF]/10 shadow-sm dark:border-[#007AFF]/40 dark:bg-[#007AFF]/18'
                              : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-white/[0.1] dark:bg-zinc-950/70 dark:hover:border-white/[0.16]'
                          }`}
                        >
                          <span
                            className={`min-w-0 flex-1 text-[15px] font-semibold leading-snug ${
                              selected ? 'text-[#007AFF] dark:text-[#7ab8ff]' : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {opt.label}
                          </span>
                          {selected ? (
                            <Check className="h-5 w-5 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.5} />
                          ) : (
                            <ChevronRight className="h-5 w-5 shrink-0 text-zinc-300 dark:text-zinc-600" aria-hidden />
                          )}
                        </button>
                      </li>
                    );
                  })}

                  <li className="pt-1.5">
                    <button
                      type="button"
                      onClick={handleSelectItemNotInList}
                      className={`flex w-full items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 text-left transition active:scale-[0.99] ${
                        manualProductName
                          ? 'border-[#007AFF]/50 bg-[#007AFF]/10 dark:border-[#007AFF]/40 dark:bg-[#007AFF]/18'
                          : 'border-zinc-300/90 bg-white/90 hover:border-zinc-400 dark:border-white/[0.14] dark:bg-zinc-950/50 dark:hover:border-white/[0.22]'
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
                        <Pencil className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[15px] font-semibold leading-snug ${
                            manualProductName ? 'text-[#007AFF] dark:text-[#7ab8ff]' : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          Item não está na lista
                        </span>
                        <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
                          Digitar o nome manualmente
                        </span>
                      </span>
                      {manualProductName ? (
                        <Check className="h-5 w-5 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.5} />
                      ) : (
                        <ChevronRight className="h-5 w-5 shrink-0 text-zinc-300 dark:text-zinc-600" aria-hidden />
                      )}
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  const headerInner = (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
        <div className={uiOsModalSectionAppIcon}>
          <img src="/icons/laboratorio-ios.png" alt="" className="h-full w-full object-cover" />
        </div>
        <div className="relative min-w-0">
          <p className={uiOsModalCardSectionTitle}>Serviços Laboratório</p>
          {pcLayout && linkedCount > 0 ? (
            <p className="mt-0.5 text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
              {linkedCount} {linkedCount === 1 ? 'serviço enviado' : 'serviços enviados'}
            </p>
          ) : null}
          {/* No PC o badge fica só na barra de abas; aqui só tablet/mobile (collapsible). */}
          {collapsible ? (
            <IosNotificationBadge
              count={linkedCount}
              className="-right-4 -top-2"
              ariaLabel={`${linkedCount} peça${linkedCount === 1 ? '' : 's'} no laboratório`}
            />
          ) : null}
        </div>
      </div>
      {collapsible ? (
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 dark:text-zinc-400 ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden
        />
      ) : null}
    </>
  );

  const card = (
    <div
      className={`${insetCardClass} min-w-0 overflow-hidden${
        pcLayout ? ' patio-vm-lab-v6 shadow-none' : ''
      } ${
        pcLayout
          ? ''
          : 'shadow-[0_8px_30px_-8px_rgba(0,0,0,0.12),0_2px_12px_-6px_rgba(0,0,0,0.06)] dark:shadow-[0_14px_38px_-12px_rgba(0,0,0,0.5),0_4px_14px_-8px_rgba(0,0,0,0.28)]'
      }`}
      {...(pcLayout ? { 'data-patio-vm-tab-panel': '' } : {})}
    >
      <div className="relative min-w-0">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={isOpen}
            className="relative flex w-full items-center justify-between gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 py-2 pl-3 text-left backdrop-blur-[2px] transition-colors hover:bg-white/95 dark:border-white/[0.08] dark:bg-zinc-950/35 dark:hover:bg-zinc-950/50 sm:gap-3 sm:px-3 sm:py-2.5 sm:pl-4"
          >
            {headerInner}
          </button>
        ) : (
          <div
            className={`patio-vm-lab-section-head relative flex items-center gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 pl-3 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 sm:gap-3 sm:px-3 sm:pl-4 ${
              pcLayout ? 'patio-vm-tab-section-head' : 'py-2 sm:py-2.5'
            }`}
          >
            {headerInner}
          </div>
        )}

        {isOpen ? (
        <div
          className={`patio-vm-lab-body border-t border-zinc-200/60 bg-zinc-50/90 dark:border-white/[0.06] dark:bg-white/[0.02] ${
            pcLayout
              ? 'patio-vm-tab-section-body space-y-4 px-3 pb-3 sm:px-3.5 sm:pb-3.5'
              : 'space-y-3 px-3 py-3 sm:px-4 sm:py-4'
          }`}
        >
          {/* 1. Serviços já enviados — logo abaixo do título */}
          {sentLinksNewestFirst.length > 0 ? (
          <div className={`space-y-2${pcLayout ? ' patio-vm-lab-sent' : ''}`}>
            {pcLayout ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Enviados
                </p>
                <span className="text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                  {sentLinksNewestFirst.length}{' '}
                  {sentLinksNewestFirst.length === 1 ? 'serviço' : 'serviços'}
                </span>
              </div>
            ) : null}
            {sentLinksNewestFirst.map((link) => {
                const linkedOrder = labOrdersLookup[link.laboratoryOrderId];
                const linkedStatus = String(
                  linkedOrder?.status ?? labOrderStatusById?.[link.laboratoryOrderId] ?? ''
                ).trim();
                const statusLabel = linkedStatus
                  ? getStageName(linkedStatus)
                  : 'Não localizado';
                const statusStyle = linkedStatus
                  ? getStageStyleClass(linkedStatus)
                  : 'bg-zinc-500 text-white border-zinc-600';
                const statusLower = statusLabel.toLowerCase();
                const canReceive =
                  typeof onReceiveLabOrder === 'function' &&
                  linkedStatus !== 'CANCELLED' &&
                  (linkedStatus === 'PRONTO_PRA_RETIRADA' ||
                    statusLower.includes('pronto pra entrega') ||
                    statusLower.includes('pronto pra retirada'));
                const receiving = receivingLabOrderId === link.laboratoryOrderId;
                const menuOpen = cardMenuLinkId === link.id;
                const canAttach =
                  typeof onCopyPatioAttachmentsToLab === 'function' && patioAttachments.length > 0;
                const statusBadge = (
                  <span
                    className={`inline-flex max-w-full items-center truncate rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${statusStyle}`}
                  >
                    {statusLabel}
                  </span>
                );
                return (
                  <div
                    key={link.id}
                    className={
                      pcLayout
                        ? 'patio-vm-lab-link-row flex items-start gap-3 rounded-[11px] border-0 bg-[var(--rda-surface,#fff)] p-3 dark:bg-[var(--rda-surface,#242426)]'
                        : 'patio-vm-lab-link-row flex items-start gap-3 rounded-xl border border-zinc-200/70 bg-white/95 p-3 dark:border-white/[0.1] dark:bg-zinc-950/60'
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">
                        {link.serviceLabel}
                      </p>
                      {link.serviceDetails?.trim() ? (
                        <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {link.serviceDetails.trim()}
                        </p>
                      ) : null}
                      <div className="mt-1.5">{statusBadge}</div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 self-start pt-0.5">
                      {canReceive ? (
                        <button
                          type="button"
                          onClick={() => onReceiveLabOrder?.(link.laboratoryOrderId)}
                          disabled={busy || receiving}
                          title="Confirmar recebimento e arquivar a OS do laboratório"
                          aria-label={`Recebido — arquivar OS de ${link.serviceLabel}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-600 px-2 text-[11px] font-semibold text-white transition-[transform,filter] hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-60"
                        >
                          {receiving ? (
                            <DynamicPill size="compact" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                          )}
                          Recebido
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onOpenLaboratoryOrder?.(link.laboratoryOrderId)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#007AFF]/25 bg-[#007AFF]/10 px-2.5 text-[12px] font-semibold text-[#007AFF] transition-[transform,background-color] hover:bg-[#007AFF]/15 active:scale-[0.98]"
                      >
                        Abrir <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        ref={menuOpen ? cardMenuTriggerRef : undefined}
                        onClick={() => setCardMenuLinkId(menuOpen ? null : link.id)}
                        disabled={busy}
                        aria-expanded={menuOpen}
                        aria-haspopup="menu"
                        aria-label={`Mais opções de ${link.serviceLabel}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-[#007AFF] active:scale-[0.97] disabled:opacity-60 dark:border-white/[0.12] dark:bg-zinc-950/70 dark:text-zinc-300 dark:hover:bg-zinc-900"
                      >
                        <MoreHorizontal className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                      </button>
                      {menuOpen && cardMenuPos && typeof document !== 'undefined'
                        ? createPortal(
                            <div
                              ref={cardMenuRef}
                              role="menu"
                              className="fixed z-[360] min-w-[11rem] overflow-hidden rounded-xl border border-zinc-200/80 bg-white py-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] dark:border-white/[0.1] dark:bg-zinc-900 dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.7)]"
                              style={{
                                top: cardMenuPos.top,
                                bottom: cardMenuPos.bottom,
                                right: cardMenuPos.right,
                              }}
                            >
                              {onPrintLabOsLabel ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={busy}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-55 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                  onClick={() => {
                                    setCardMenuLinkId(null);
                                    onPrintLabOsLabel(link.laboratoryOrderId);
                                  }}
                                >
                                  <Tag className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2.5} aria-hidden />
                                  Etiqueta
                                </button>
                              ) : null}
                              {canAttach ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={busy || copyingPatioAttachments}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-55 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                  onClick={() => {
                                    setCardMenuLinkId(null);
                                    setAttachToLabOrderId(link.laboratoryOrderId);
                                    setAttachToLabPaths([]);
                                  }}
                                >
                                  <Paperclip className="h-3.5 w-3.5 text-[#007AFF]" aria-hidden />
                                  Anexar
                                </button>
                              ) : null}
                              <button
                                type="button"
                                role="menuitem"
                                disabled={labServiceLinksSaving}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-55 dark:text-red-400 dark:hover:bg-red-950/40"
                                onClick={() => {
                                  setCardMenuLinkId(null);
                                  onRemoveLabServiceLink(link.id);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                Excluir
                              </button>
                            </div>,
                            document.body
                          )
                        : null}
                    </div>
                  </div>
                );
              })}
          </div>
          ) : pcLayout ? (
            <div className="rounded-[11px] border-0 bg-[var(--rda-group,#f5f5f7)] px-3.5 py-4 text-center dark:bg-[var(--rda-group,#2c2c2f)]">
              <p className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                Nenhum serviço enviado ainda
              </p>
              <p className="mt-1 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                Escolha o item e o serviço abaixo para enviar ao laboratório.
              </p>
            </div>
          ) : null}

          <div
            className={
              pcLayout
                ? 'patio-vm-lab-new space-y-3 rounded-[11px] border-0 bg-[var(--rda-group,#f5f5f7)] p-3.5 dark:bg-[var(--rda-group,#2c2c2f)] sm:p-4'
                : 'contents'
            }
          >
          {pcLayout ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold tracking-tight text-[color:var(--rda-text,#1c1c1e)] dark:text-[color:var(--rda-text,#f5f5f7)]">
                Novo envio
              </p>
              {busy ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[color:var(--rda-text-secondary,#777780)]">
                  <DynamicPill size="compact" decorative />
                  Processando…
                </span>
              ) : null}
            </div>
          ) : null}

          {pcLayout ? (
            <>
              {/* PC: Item + Garantia */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0 space-y-1.5">
                  <label className="block text-[11px] font-medium text-[color:var(--rda-text-secondary,#777780)]">
                    Item a enviar
                  </label>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setItemPickerOpen(true);
                    }}
                    disabled={busy}
                    className={`${inputClass} relative z-[1] !flex !h-[34px] min-w-0 w-full !cursor-pointer items-center justify-between gap-2 !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] !px-2.5 !py-0 text-left text-[12px] dark:!bg-[var(--rda-input,#363639)] disabled:opacity-55`}
                  >
                    <span
                      className={`min-w-0 flex-1 truncate ${
                        selectedItemLabel
                          ? 'font-medium text-zinc-900 dark:text-zinc-100'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {selectedItemLabel || 'Selecione o item'}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden />
                  </button>
                  {manualProductName ? (
                    <input
                      value={newLabProductOther}
                      onChange={(e) => onLabProductOtherChange(e.target.value)}
                      placeholder="Nome do item"
                      className={`${inputClass} !h-[34px] !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] !py-0 text-[12px] dark:!bg-[var(--rda-input,#363639)]`}
                      autoFocus
                    />
                  ) : null}
                </div>
                {typeof onLabServiceGarantiaChange === 'function' ? (
                  <button
                    type="button"
                    onClick={() => onLabServiceGarantiaChange(!newLabServiceGarantia)}
                    disabled={busy}
                    aria-pressed={newLabServiceGarantia}
                    title={
                      newLabServiceGarantia
                        ? 'Garantia ativa — a OS nasce com etiqueta Garantia'
                        : 'Marcar envio como garantia'
                    }
                    className={`inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] border-0 px-3 text-[11px] font-semibold transition-[background-color,color,filter] disabled:opacity-55 ${
                      newLabServiceGarantia
                        ? 'bg-red-600 text-white hover:brightness-110 dark:bg-red-500'
                        : 'bg-[var(--rda-danger-soft,rgba(255,59,48,0.12))] text-[color:var(--rda-danger,#ff3b30)] hover:brightness-95'
                    }`}
                  >
                    <Tag className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                    Garantia
                  </button>
                ) : null}
              </div>

              {/* PC: Origem + Serviço */}
              <div className="patio-vm-lab-compose grid grid-cols-1 gap-2 sm:grid-cols-[148px_minmax(0,1fr)]">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-[color:var(--rda-text-secondary,#777780)]">
                    Origem
                  </label>
                  <select
                    value={newLabServiceMode}
                    onChange={(e) => onLabServiceModeChange(e.target.value === 'manual' ? 'manual' : 'budget')}
                    className={`${inputClass} !h-[34px] !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] !py-0 text-[12px] dark:!bg-[var(--rda-input,#363639)]`}
                  >
                    <option value="budget">Do orçamento</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <label className="block text-[11px] font-medium text-[color:var(--rda-text-secondary,#777780)]">
                    Serviço
                  </label>
                  {newLabServiceMode === 'budget' ? (
                    <select
                      value={newLabBudgetRef}
                      onChange={(e) => onLabBudgetRefChange(e.target.value)}
                      className={`${inputClass} !h-[34px] w-full !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] !py-0 text-[12px] dark:!bg-[var(--rda-input,#363639)]`}
                    >
                      <option value="">Selecione o serviço do orçamento</option>
                      {budgetServiceOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={newLabManualLabel}
                      onChange={(e) => onLabManualLabelChange(e.target.value)}
                      placeholder="Descrição do serviço"
                      className={`${inputClass} !h-[34px] w-full !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] !py-0 text-[12px] dark:!bg-[var(--rda-input,#363639)]`}
                    />
                  )}
                </div>
              </div>

              {/* PC: Detalhes */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-lab-service-details"
                  className="block text-[11px] font-medium text-[color:var(--rda-text-secondary,#777780)]"
                >
                  Detalhes{' '}
                  <span className="font-normal text-zinc-400 dark:text-zinc-500">(opcional)</span>
                </label>
                <textarea
                  id="new-lab-service-details"
                  value={newLabServiceDetails}
                  onChange={(e) => onLabServiceDetailsChange(e.target.value)}
                  placeholder="Observações"
                  rows={2}
                  maxLength={2000}
                  disabled={busy}
                  className={`${inputClass} min-h-[64px] resize-y !rounded-[7px] !border-0 !bg-[var(--rda-input,#eaeaf0)] text-[12px] leading-relaxed dark:!bg-[var(--rda-input,#363639)] disabled:opacity-55`}
                />
              </div>

              {/* PC: Arquivos + Enviar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {onSelectedPatioAttachmentPathsChange && patioAttachments.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPatioFilesPanelOpen((v) => !v)}
                    disabled={busy}
                    aria-expanded={patioFilesPanelOpen}
                    className="inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[8px] border-0 bg-[var(--rda-input,#eaeaf0)] px-3 text-[12px] font-semibold text-zinc-700 transition-[transform,background-color] hover:brightness-95 active:scale-[0.98] disabled:opacity-55 dark:bg-[var(--rda-input,#363639)] dark:text-zinc-200"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#007AFF]" strokeWidth={2.25} aria-hidden />
                    Arquivos
                    {selectedPatioAttachmentPaths.length > 0 ? (
                      <span className="rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#007AFF] dark:bg-[#007AFF]/20 dark:text-[#9ec9ff]">
                        {selectedPatioAttachmentPaths.length}
                      </span>
                    ) : null}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={onCreateLabService}
                  disabled={busy}
                  className="inline-flex h-[34px] min-w-[108px] items-center justify-center gap-1.5 rounded-[8px] border-0 bg-[var(--rda-action,#007AFF)] px-4 text-[12px] font-semibold text-white transition-[transform,background-color] hover:bg-[var(--rda-action-hover,#0066d6)] active:scale-[0.98] disabled:opacity-55"
                >
                  {creatingLabService ? <DynamicPill size="compact" /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
                  Enviar
                  {newLabServiceGarantia ? (
                    <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                      Garantia
                    </span>
                  ) : null}
                </button>
              </div>

              {onSelectedPatioAttachmentPathsChange && patioAttachments.length > 0 && patioFilesPanelOpen ? (
                <div className="rounded-[8px] border-0 bg-[var(--rda-surface,#fff)] p-3 dark:bg-[var(--rda-surface,#242426)]">
                  <PatioOriginAttachmentsPicker
                    attachments={patioAttachments}
                    selectedPaths={selectedPatioAttachmentPaths}
                    onChange={onSelectedPatioAttachmentPathsChange}
                    disabled={busy}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <>
          {/* 1. Item a enviar + Enviar como garantia */}
          <div className="space-y-2">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Item a enviar
            </label>
            <div
              className={
                !collapsible
                  ? 'flex flex-row items-stretch gap-2'
                  : 'flex flex-col gap-2'
              }
            >
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setItemPickerOpen(true);
                }}
                disabled={busy}
                className={`${inputClass} relative z-[1] !flex min-w-0 flex-1 !cursor-pointer items-center justify-between gap-2 text-left disabled:opacity-55 ${
                  !collapsible
                    ? '!h-9 !rounded-lg !px-2.5 !py-0 text-[12px]'
                    : '!h-11 !py-0 text-[13px]'
                }`}
              >
                <span
                  className={`min-w-0 flex-1 truncate ${
                    selectedItemLabel
                      ? 'font-medium text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {selectedItemLabel || 'Selecione o item'}
                </span>
                <ChevronDown
                  className={`shrink-0 text-zinc-400 dark:text-zinc-500 ${!collapsible ? 'h-3.5 w-3.5' : 'h-4 w-4'}`}
                  aria-hidden
                />
              </button>

              {typeof onLabServiceGarantiaChange === 'function' ? (
                <button
                  type="button"
                  onClick={() => onLabServiceGarantiaChange(!newLabServiceGarantia)}
                  disabled={busy}
                  aria-pressed={newLabServiceGarantia}
                  title={
                    newLabServiceGarantia
                      ? 'Garantia ativa — a OS nasce com etiqueta Garantia'
                      : 'Marcar envio como garantia'
                  }
                  className={`inline-flex shrink-0 items-center justify-center gap-1.5 border font-bold uppercase tracking-[0.05em] transition-[background-color,filter,border-color] disabled:opacity-55 ${
                    !collapsible
                      ? 'h-9 rounded-lg px-2.5 text-[10px]'
                      : 'h-11 w-full rounded-xl px-3 text-[12px]'
                  } ${
                    newLabServiceGarantia
                      ? 'border-red-600 bg-red-600 text-white hover:brightness-110 dark:border-red-500 dark:bg-red-500'
                      : 'border-red-500/40 bg-red-500/[0.08] text-red-700 hover:bg-red-500/[0.14] dark:border-red-400/35 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20'
                  }`}
                >
                  <Tag className={!collapsible ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={2.5} aria-hidden />
                  Enviar como garantia
                </button>
              ) : null}
            </div>

            {manualProductName ? (
              <input
                value={newLabProductOther}
                onChange={(e) => onLabProductOtherChange(e.target.value)}
                placeholder="Nome do item"
                className={`${inputClass} !h-11 !py-0 text-[13px]`}
                autoFocus
              />
            ) : null}
          </div>

          {/* 2. Serviço (orçamento / manual) */}
          <div className="patio-vm-lab-compose grid grid-cols-1 gap-2 sm:grid-cols-[180px_minmax(0,1fr)]">
            <select
              value={newLabServiceMode}
              onChange={(e) => onLabServiceModeChange(e.target.value === 'manual' ? 'manual' : 'budget')}
              className={`${inputClass} !h-11 !py-0 text-[13px]`}
            >
              <option value="budget">Do orçamento</option>
              <option value="manual">Manual</option>
            </select>
            {newLabServiceMode === 'budget' ? (
              <select
                value={newLabBudgetRef}
                onChange={(e) => onLabBudgetRefChange(e.target.value)}
                className={`${inputClass} !h-11 !py-0 text-[13px]`}
              >
                <option value="">Selecione o serviço do orçamento</option>
                {budgetServiceOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={newLabManualLabel}
                onChange={(e) => onLabManualLabelChange(e.target.value)}
                placeholder="Descrição do serviço"
                className={`${inputClass} !h-11 !py-0 text-[13px]`}
              />
            )}
          </div>

          {/* 3. Detalhes */}
          <div>
            <label
              htmlFor="new-lab-service-details"
              className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
            >
              Detalhes do serviço{' '}
              <span className="font-normal normal-case tracking-normal text-zinc-400 dark:text-zinc-500">
                (opcional)
              </span>
            </label>
            <textarea
              id="new-lab-service-details"
              value={newLabServiceDetails}
              onChange={(e) => onLabServiceDetailsChange(e.target.value)}
              placeholder="Observações"
              rows={3}
              maxLength={2000}
              disabled={busy}
              className={`${inputClass} min-h-[88px] resize-y text-[13px] leading-relaxed disabled:opacity-55`}
            />
          </div>

          {/* 4. Arquivos do pátio (abaixo dos detalhes) + prévia selecionada */}
          {onSelectedPatioAttachmentPathsChange && patioAttachments.length > 0 ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setPatioFilesPanelOpen((v) => !v)}
                disabled={busy}
                aria-expanded={patioFilesPanelOpen}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-3 text-[13px] font-semibold text-zinc-700 transition-[transform,background-color] hover:bg-zinc-50 active:scale-[0.98] disabled:opacity-55 dark:border-white/[0.12] dark:bg-zinc-950/70 dark:text-zinc-200 dark:hover:bg-zinc-900"
              >
                <Paperclip className="h-3.5 w-3.5 text-[#007AFF]" strokeWidth={2.25} aria-hidden />
                Arquivos do Pátio
                {selectedPatioAttachmentPaths.length > 0 ? (
                  <span className="rounded-md bg-[#007AFF]/12 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#007AFF] dark:bg-[#007AFF]/20 dark:text-[#9ec9ff]">
                    {selectedPatioAttachmentPaths.length}
                  </span>
                ) : null}
              </button>

              {patioFilesPanelOpen ? (
                <div className="rounded-xl border border-zinc-200/80 bg-white/95 p-3 dark:border-white/[0.1] dark:bg-zinc-950/60">
                  <PatioOriginAttachmentsPicker
                    attachments={patioAttachments}
                    selectedPaths={selectedPatioAttachmentPaths}
                    onChange={onSelectedPatioAttachmentPathsChange}
                    disabled={busy}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 5. Enviar — abaixo de tudo do formulário */}
          <button
            type="button"
            onClick={onCreateLabService}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-lg bg-[#007AFF] px-4 text-[13px] font-semibold text-white transition-[transform,filter] hover:brightness-105 active:scale-[0.98] disabled:opacity-55"
          >
            {creatingLabService ? <DynamicPill size="compact" /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
            Enviar
            {newLabServiceGarantia ? (
              <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                Garantia
              </span>
            ) : null}
          </button>
            </>
          )}
          </div>

          {/* 6. Envios rápidos → abre modal com lista */}
          {onQuickSendService && quickServices.length > 0 ? (
            <button
              type="button"
              onClick={() => setQuickSendModalOpen(true)}
              disabled={busy}
              className={`patio-vm-lab-quick group flex w-full items-center gap-3 rounded-xl border-0 px-3.5 py-3 text-left shadow-none transition-[background-color,transform] hover:bg-zinc-50 active:scale-[0.995] disabled:opacity-55 ${
                pcLayout
                  ? 'bg-[var(--rda-group,#f5f5f7)] dark:bg-[var(--rda-group,#2c2c2f)] dark:hover:brightness-110'
                  : 'bg-white dark:bg-zinc-950/55 dark:hover:bg-zinc-900'
              }`}
            >
              <span className="h-10 w-10 shrink-0 overflow-hidden rounded-[0.65rem]">
                <img src="/icons/envio-rapido-ios.png" alt="" className="h-full w-full object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-zinc-900 dark:text-white">
                  Envios rápidos
                </span>
                <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
                  {quickServices.length} {quickServices.length === 1 ? 'serviço' : 'serviços'} · selecione o item antes
                </span>
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007AFF] dark:text-zinc-500"
                strokeWidth={2.25}
                aria-hidden
              />
            </button>
          ) : null}
        </div>
        ) : null}
      </div>
    </div>
  );

  return (
  <>
    {wrapClassName ? <div className={wrapClassName}>{card}</div> : card}

    {itemPickerOverlay}

    {quickSendModalOpen && onQuickSendService ? (
      <ModalPortal manageBackLayer={false}>
        <div
          className={patioOsSecModalPcClass(
            patioOsPcLayout,
            'fixed inset-0 z-[350] flex items-center justify-center bg-black/45 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] sm:p-6 patio-os-sec-overlay'
          )}
          data-patio-os-sec-role={patioOsPcLayout ? 'overlay' : undefined}
          onClick={() => !busy && setQuickSendModalOpen(false)}
          role="presentation"
        >
          <div
            className={patioOsSecModalPcClass(
              patioOsPcLayout,
              `relative flex max-h-[min(88dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-md min-h-0 flex-col overflow-hidden ${iosModalShell} patio-os-sec-shell`
            )}
            data-patio-os-sec-role={patioOsPcLayout ? 'shell' : undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lab-quick-send-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQuickSendModalOpen(false)}
              className={iosModalClose}
              aria-label="Fechar envios rápidos"
              disabled={busy}
            >
              <X className="h-5 w-5" />
            </button>

            <div className="patio-os-sec-header shrink-0 border-b border-zinc-200/70 px-6 pb-5 pt-7 dark:border-white/[0.07] sm:px-8 sm:pt-8">
              <div className="flex items-start gap-3 pr-10">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-[0.7rem]">
                  <img src="/icons/envio-rapido-ios.png" alt="" className="h-full w-full object-cover" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2
                    id="lab-quick-send-title"
                    className="patio-os-sec-title text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white"
                  >
                    Envios rápidos
                  </h2>
                  <p className="patio-os-sec-subtitle mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                    Toque em um serviço da lista para enviar ao laboratório.
                  </p>
                </div>
              </div>
            </div>

            <div className="patio-os-sec-body min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F2F2F7] px-4 py-4 dark:bg-black/25 custom-scrollbar sm:px-6">
              {quickServices.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-300/90 bg-white/80 p-4 text-center text-[13px] text-zinc-500 dark:border-white/[0.12] dark:bg-zinc-900/50 dark:text-zinc-400">
                  Nenhum envio rápido configurado.
                </p>
              ) : (
                <ul className="space-y-2">
                  {quickServices.map((preset) => {
                    const isLoading = quickSendingServiceId === preset.id;
                    return (
                      <li key={preset.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectQuickService(preset)}
                          disabled={busy && !isLoading}
                          className="flex w-full items-center gap-3 rounded-xl border border-zinc-200/90 bg-white px-3.5 py-3.5 text-left shadow-sm transition active:scale-[0.99] hover:bg-zinc-50 disabled:opacity-55 dark:border-white/[0.1] dark:bg-zinc-900 dark:hover:bg-zinc-800"
                        >
                          <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-zinc-900 dark:text-white">
                            {preset.label}
                          </span>
                          {isLoading ? (
                            <DynamicPill className="shrink-0" />
                          ) : (
                            <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </ModalPortal>
    ) : null}

    {attachToLabOrderId && onCopyPatioAttachmentsToLab ? (
      <ModalPortal manageBackLayer={false}>
        <div
          className={patioOsSecModalPcClass(
            patioOsPcLayout,
            'fixed inset-0 z-[350] flex items-center justify-center bg-black/45 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] sm:p-6 patio-os-sec-overlay'
          )}
          data-patio-os-sec-role={patioOsPcLayout ? 'overlay' : undefined}
          onClick={() => !copyingPatioAttachments && setAttachToLabOrderId(null)}
          role="presentation"
        >
          <div
            className={patioOsSecModalPcClass(
              patioOsPcLayout,
              `relative flex max-h-[min(88dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-lg min-h-0 flex-col overflow-hidden ${iosModalShell} patio-os-sec-shell`
            )}
            data-patio-os-sec-role={patioOsPcLayout ? 'shell' : undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lab-attach-patio-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setAttachToLabOrderId(null)}
              className={iosModalClose}
              aria-label="Fechar anexos da OS do pátio"
              disabled={copyingPatioAttachments}
            >
              <X className="h-5 w-5" />
            </button>
            <div className="patio-os-sec-header shrink-0 border-b border-zinc-200/70 px-6 pb-5 pt-7 dark:border-white/[0.07] sm:px-8 sm:pt-8">
              <h2
                id="lab-attach-patio-title"
                className="patio-os-sec-title pr-10 text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white"
              >
                Anexar da OS do pátio
              </h2>
              <p className="patio-os-sec-subtitle mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                Selecione fotos ou documentos desta OS para copiar ao produto no laboratório.
              </p>
            </div>
            <div className="patio-os-sec-body min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F2F2F7] px-4 py-4 dark:bg-black/25 custom-scrollbar sm:px-6">
              <PatioOriginAttachmentsPicker
                attachments={patioAttachments}
                selectedPaths={attachToLabPaths}
                onChange={setAttachToLabPaths}
                disabled={copyingPatioAttachments}
              />
            </div>
            <div className="patio-os-sec-footer shrink-0 border-t border-zinc-200/70 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-zinc-900 sm:px-6">
              <button
                type="button"
                disabled={copyingPatioAttachments || attachToLabPaths.length === 0}
                onClick={async () => {
                  const ok = await onCopyPatioAttachmentsToLab(attachToLabOrderId, attachToLabPaths);
                  if (ok !== false) {
                    setAttachToLabOrderId(null);
                    setAttachToLabPaths([]);
                  }
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#007AFF] px-3 py-2.5 text-[14px] font-semibold text-white disabled:opacity-55"
              >
                {copyingPatioAttachments ? <DynamicPill size="compact" /> : <Paperclip className="h-4 w-4" />}
                Copiar {attachToLabPaths.length > 0 ? `${attachToLabPaths.length} ` : ''}anexo{attachToLabPaths.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    ) : null}
  </>
  );
};
