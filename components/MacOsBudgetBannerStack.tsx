import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Notification } from '../services/apiService';
import { softSlideDismissMany, softSlideDismissOne } from '../utils/softSlideDismiss';
import {
  MacOsNotificationCard,
  type MacOsNotificationCardModel,
} from './MacOsNotificationCard';

/** Soft-cap visual; novos banners sempre entram (mais recente no topo). */
const MAX_VISIBLE = 48;

export type MacOsBudgetBannerBoardScope = 'patio' | 'lab';

export type MacOsBudgetBannerItem = {
  id: string;
  kind:
    | 'budget_created'
    | 'budget_edited'
    | 'budget_verified'
    | 'budget_items_approved'
    | 'comment'
    | 'lab_sem_conserto'
    | 'agenda_day_before'
    | 'agenda_soon'
    | 'rda_management_alert'
    | 'rda_productivity_task';
  serviceOrderId: string;
  /** Obrigatório para orçamentos; ausente em comentários / Sem conserto. */
  budgetId?: string;
  /** Id do agendamento (banners da Agenda). */
  appointmentId?: string;
  vehicleModel?: string | null;
  vehiclePlate?: string | null;
  customerName?: string | null;
  authorName?: string | null;
  authorPhotoUrl?: string | null;
  /** ID do autor (usuário do sistema) — evita banner para o próprio ator. */
  authorUserId?: string | null;
  budgetNumber?: number | null;
  /** Contagem de itens aprovados (banner de aprovação). */
  approvedItemsCount?: number | null;
  /** Prévia do texto do comentário. */
  commentText?: string | null;
  /** Snapshot para abrir o CommentPopUp ao ativar o banner. */
  commentNotification?: Notification | null;
  /** Nº da OS (banner Sem conserto). */
  osNumber?: number | null;
  /** Minutos de antecedência (banner agenda_soon). */
  soonMinutes?: number | null;
  /** Horário do agendamento (HH:mm). */
  appointmentTime?: string | null;
  /** Id do alerta em `rda_management_alerts` (banner RDA). */
  rdaAlertId?: string | null;
  /** Id da tarefa de produtividade (banner Fase 6). */
  rdaTaskId?: string | null;
  /** Severidade do alerta RDA. */
  rdaSeverity?: 'info' | 'warning' | 'critical' | string | null;
  /** Título/corpo do alerta RDA. */
  rdaTitle?: string | null;
  rdaBody?: string | null;
  /**
   * Origem da OS: Pátio (vehicle) ou Laboratório (module).
   * Se omitido, infere por `kind` / payload.
   */
  boardScope?: MacOsBudgetBannerBoardScope | null;
};

/** Resolve Pátio vs Laboratório a partir do item / order_type. */
export function resolveBannerBoardScope(
  item: Pick<MacOsBudgetBannerItem, 'kind' | 'boardScope'> & {
    orderType?: string | null;
  }
): MacOsBudgetBannerBoardScope {
  if (item.boardScope === 'lab' || item.boardScope === 'patio') return item.boardScope;
  if (item.kind === 'lab_sem_conserto') return 'lab';
  const ot = typeof item.orderType === 'string' ? item.orderType.trim().toLowerCase() : '';
  if (ot === 'module') return 'lab';
  return 'patio';
}

function plateLabel(plate: string | null | undefined): string | null {
  const p = typeof plate === 'string' ? plate.trim().toUpperCase() : '';
  return p || null;
}

function vehicleLine(item: MacOsBudgetBannerItem): string {
  const model =
    (item.vehicleModel && item.vehicleModel.trim()) ||
    (item.kind === 'lab_sem_conserto' ? 'Módulo' : 'Veículo');
  const plate = plateLabel(item.vehiclePlate);
  const customer = (item.customerName && item.customerName.trim()) || '';
  if (item.kind === 'comment' || item.kind === 'lab_sem_conserto') {
    const os =
      item.kind === 'lab_sem_conserto' && item.osNumber != null ? `OS #${item.osNumber}` : null;
    const parts = [model, customer || null, plate, os].filter(Boolean);
    return parts.join(' · ') || model;
  }
  return plate ? `${model} · ${plate}` : model;
}

function titleFor(item: MacOsBudgetBannerItem): string {
  if (item.kind === 'agenda_day_before') {
    if ((item.vehicleModel || '').toLowerCase().includes('segunda')) {
      return 'Agenda de segunda';
    }
    return 'Agenda de amanhã';
  }
  if (item.kind === 'agenda_soon') {
    const m = item.soonMinutes;
    if (typeof m === 'number' && m > 0) return `Agendamento em ${m} min`;
    return 'Agendamento em breve';
  }
  if (item.kind === 'rda_management_alert') {
    const t = (item.rdaTitle || '').trim();
    return t || 'Alerta do RDA';
  }
  if (item.kind === 'rda_productivity_task') {
    const t = (item.rdaTitle || '').trim();
    return t || 'Tarefa do RDA';
  }
  if (item.kind === 'comment') return 'Novo comentário';
  if (item.kind === 'lab_sem_conserto') return 'Sem conserto';
  if (item.kind === 'budget_items_approved') {
    const count = item.approvedItemsCount;
    if (typeof count === 'number' && count >= 1) {
      return count === 1 ? '1 item aprovado' : `${count} itens aprovados`;
    }
    return 'Itens aprovados';
  }
  if (item.kind === 'budget_verified') {
    const n = item.budgetNumber;
    if (n != null && n >= 2) return `${n}º orçamento verificado`;
    return 'Orçamento verificado';
  }
  if (item.kind === 'budget_edited') {
    const n = item.budgetNumber;
    if (n != null && n >= 2) return `${n}º orçamento editado`;
    return 'Orçamento editado';
  }
  const n = item.budgetNumber;
  if (n != null && n >= 2) return `${n}º orçamento criado`;
  return 'Orçamento criado';
}

function authorLabel(item: MacOsBudgetBannerItem): string {
  if (item.kind === 'rda_management_alert' || item.kind === 'rda_productivity_task') return 'RDA';
  const name = item.authorName?.trim();
  return name || 'Usuário';
}

function commentPreview(text: string | null | undefined): string | null {
  const t = typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : '';
  if (!t) return null;
  return t.length > 120 ? `${t.slice(0, 117)}…` : t;
}

export function budgetBannerToCardModel(item: MacOsBudgetBannerItem): MacOsNotificationCardModel {
  const boardScope = resolveBannerBoardScope(item);
  if (item.kind === 'agenda_day_before' || item.kind === 'agenda_soon') {
    const body =
      item.kind === 'agenda_day_before'
        ? [item.vehicleModel, item.customerName].filter(Boolean).join(' · ')
        : vehicleLine(item);
    const hint =
      item.kind === 'agenda_soon' && item.appointmentTime
        ? `Horário ${item.appointmentTime}`
        : 'Toque para abrir a Agenda';
    return {
      id: item.id,
      authorName: authorLabel(item),
      authorPhotoUrl: item.authorPhotoUrl,
      title: titleFor(item),
      body,
      hint,
      timeLabel: 'agora',
      accent: item.kind === 'agenda_soon' ? 'amber' : 'rose',
      icon: 'calendar',
      unread: true,
      boardScope: null,
    };
  }
  if (item.kind === 'comment') {
    return {
      id: item.id,
      authorName: authorLabel(item),
      authorPhotoUrl: item.authorPhotoUrl,
      title: titleFor(item),
      body: commentPreview(item.commentText) || vehicleLine(item),
      hint: commentPreview(item.commentText) ? vehicleLine(item) : null,
      timeLabel: 'agora',
      accent: 'violet',
      icon: 'comment',
      unread: true,
      boardScope,
    };
  }
  if (item.kind === 'lab_sem_conserto') {
    return {
      id: item.id,
      authorName: authorLabel(item),
      authorPhotoUrl: item.authorPhotoUrl,
      title: titleFor(item),
      body: vehicleLine(item),
      hint: null,
      timeLabel: 'agora',
      accent: 'amber',
      icon: 'alert',
      unread: true,
      boardScope: 'lab',
    };
  }
  if (item.kind === 'rda_management_alert' || item.kind === 'rda_productivity_task') {
    const sev = String(item.rdaSeverity || '').toLowerCase();
    const body =
      commentPreview(item.rdaBody) ||
      (sev === 'critical' ? 'Alerta crítico' : sev === 'warning' ? 'Atenção' : 'Informativo');
    return {
      id: item.id,
      authorName: authorLabel(item),
      authorPhotoUrl: item.authorPhotoUrl,
      title: titleFor(item),
      body,
      hint:
        item.kind === 'rda_productivity_task'
          ? 'Toque para abrir a tarefa'
          : 'Toque para abrir o alerta',
      timeLabel: 'agora',
      accent: sev === 'critical' ? 'rose' : sev === 'info' ? 'blue' : 'amber',
      icon: item.kind === 'rda_productivity_task' ? 'check' : 'alert',
      unread: true,
      boardScope: null,
    };
  }
  const scopeHint = boardScope === 'lab' ? 'desta OS' : 'deste veículo';
  const hint =
    (item.kind === 'budget_created' ||
      item.kind === 'budget_verified' ||
      item.kind === 'budget_items_approved') &&
    item.budgetNumber != null &&
    item.budgetNumber >= 2
      ? `${item.budgetNumber}º orçamento ${scopeHint}`
      : null;
  const accent: MacOsNotificationCardModel['accent'] =
    item.kind === 'budget_verified'
      ? 'emerald'
      : item.kind === 'budget_items_approved'
        ? 'amber'
        : item.kind === 'budget_edited'
          ? 'blue'
          : 'green';
  const icon: MacOsNotificationCardModel['icon'] =
    item.kind === 'budget_verified' || item.kind === 'budget_items_approved'
      ? 'check'
      : item.kind === 'budget_edited'
        ? 'pencil'
        : 'file';
  return {
    id: item.id,
    authorName: authorLabel(item),
    authorPhotoUrl: item.authorPhotoUrl,
    title: titleFor(item),
    body: vehicleLine(item),
    hint,
    timeLabel: 'agora',
    accent,
    icon,
    unread: true,
    boardScope,
  };
}

type BannerCardProps = {
  item: MacOsBudgetBannerItem;
  theme: 'dark' | 'light';
  onActivate: (item: MacOsBudgetBannerItem) => void;
  slotRef?: (el: HTMLDivElement | null) => void;
  cardRef?: (el: HTMLDivElement | null) => void;
  busy?: boolean;
  onDismissRequest: (item: MacOsBudgetBannerItem) => void;
};

function BannerCard({
  item,
  theme,
  onActivate,
  slotRef,
  cardRef,
  busy,
  onDismissRequest,
}: BannerCardProps) {
  return (
    <div ref={slotRef} className="banner-soft-slide-slot pointer-events-auto w-full">
      <MacOsNotificationCard
        model={budgetBannerToCardModel(item)}
        theme={theme}
        cardRef={cardRef}
        busy={busy}
        onActivate={() => {
          if (busy) return;
          onActivate(item);
        }}
        onDismiss={() => onDismissRequest(item)}
      />
    </div>
  );
}

export type MacOsBudgetBannerStackProps = {
  items: MacOsBudgetBannerItem[];
  /** Segue o tema do app: claro = vidro iOS + sombra; escuro = vidro escuro. */
  theme?: 'dark' | 'light';
  /**
   * Remove o banner da tela e guarda na central do sino.
   * Usado pelo X de cada card e por “Limpar todas”.
   */
  onMinimize: (items: MacOsBudgetBannerItem[]) => void;
  onActivate: (item: MacOsBudgetBannerItem) => void;
};

/** Banners estilo macOS/iOS (canto superior direito) — X e “Limpar todas” (só com 2+) tiram da tela (vão para o sino). */
export function MacOsBudgetBannerStack({
  items,
  theme = 'light',
  onMinimize,
  onActivate,
}: MacOsBudgetBannerStackProps) {
  const slotElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [minimizing, setMinimizing] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const bannerTheme = theme === 'dark' ? 'dark' : 'light';
  const isDarkBanner = bannerTheme === 'dark';

  const setSlotRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) slotElsRef.current.set(id, el);
    else slotElsRef.current.delete(id);
  }, []);

  const setCardRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) cardElsRef.current.set(id, el);
    else cardElsRef.current.delete(id);
  }, []);

  useEffect(() => {
    setMinimizing(false);
  }, [items.length > 0 ? items[0]?.id : '']);

  if (typeof document === 'undefined') return null;
  const visible = items.slice(0, MAX_VISIBLE);
  if (visible.length === 0) return null;

  /** X: Soft Slide para a direita; permanece na central do sino. */
  const handleDismissOne = async (item: MacOsBudgetBannerItem) => {
    if (minimizing || busyIds.has(item.id)) return;
    setBusyIds((prev) => new Set(prev).add(item.id));
    const slot = slotElsRef.current.get(item.id) ?? null;
    const card = cardElsRef.current.get(item.id) ?? null;
    const index = visible.findIndex((v) => v.id === item.id);
    const followingSlots = visible
      .slice(index >= 0 ? index + 1 : visible.length)
      .map((v) => slotElsRef.current.get(v.id))
      .filter((el): el is HTMLDivElement => Boolean(el));
    try {
      if (slot && card) {
        await softSlideDismissOne({ slot, card, followingSlots });
      }
    } finally {
      onMinimize([item]);
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  /** Limpar todas: Soft Slide em sequência leve; mantém na central do sino. */
  const handleClearFromScreen = async () => {
    if (minimizing || visible.length === 0 || busyIds.size > 0) return;
    setMinimizing(true);
    const snapshot = [...visible];
    const entries = snapshot
      .map((item, index) => {
        const slot = slotElsRef.current.get(item.id);
        const card = cardElsRef.current.get(item.id);
        if (!slot || !card) return null;
        const followingSlots = snapshot
          .slice(index + 1)
          .map((v) => slotElsRef.current.get(v.id))
          .filter((el): el is HTMLDivElement => Boolean(el));
        return { slot, card, followingSlots };
      })
      .filter(
        (
          entry
        ): entry is {
          slot: HTMLDivElement;
          card: HTMLDivElement;
          followingSlots: HTMLDivElement[];
        } => Boolean(entry)
      );

    try {
      await softSlideDismissMany({ entries, staggerMs: 40 });
    } finally {
      onMinimize(snapshot);
      setMinimizing(false);
    }
  };

  return createPortal(
    <div
      className={`${isDarkBanner ? 'dark' : ''} pointer-events-none fixed right-1 top-[max(0.35rem,env(safe-area-inset-top))] z-[100050] flex max-h-[calc(100dvh-0.75rem)] w-[min(420px,calc(100vw-0.5rem))] origin-top-right scale-[0.85] flex-col sm:right-3 sm:top-3`}
      aria-live="polite"
      data-budget-banner-theme={bannerTheme}
    >
      {/*
        Overflow só no miolo, com padding generoso: box-shadow NÃO pode ser
        clipado (cantos vivos). Nunca overflow no shell externo.
        overflow-x-hidden evita rolagem horizontal do Soft Slide.
      */}
      <div className="flex max-h-full min-h-0 w-full flex-col items-stretch gap-3 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 custom-scrollbar">
        {visible.map((item) => (
          <BannerCard
            key={item.id}
            item={item}
            theme={bannerTheme}
            onActivate={onActivate}
            slotRef={(el) => setSlotRef(item.id, el)}
            cardRef={(el) => setCardRef(item.id, el)}
            busy={busyIds.has(item.id) || minimizing}
            onDismissRequest={(it) => void handleDismissOne(it)}
          />
        ))}

        {visible.length > 1 ? (
          <button
            type="button"
            disabled={minimizing || busyIds.size > 0}
            onClick={() => void handleClearFromScreen()}
            className={`pointer-events-auto mt-0.5 inline-flex w-fit self-end items-center justify-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-tight backdrop-blur-xl transition-[background-color,transform,opacity] active:scale-[0.98] disabled:opacity-50 ${
              isDarkBanner
                ? 'border-white/15 bg-zinc-900/90 text-zinc-100 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.65)] hover:bg-zinc-800'
                : 'border-black/[0.08] bg-white/80 text-zinc-800 shadow-[0_2px_8px_rgba(0,0,0,0.08),0_10px_24px_rgba(0,0,0,0.12)] hover:bg-white/95'
            }`}
            title="Limpar todas da tela (permanecem no sino)"
            aria-label="Limpar todas as notificações da tela"
          >
            Limpar todas
          </button>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
