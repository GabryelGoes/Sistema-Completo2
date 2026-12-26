import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import {
  fetchRdaProactiveSummary,
  transitionRdaProactiveAlert,
  type RdaProactiveAlert,
  type RdaProactiveSummary,
} from '../../services/apiService';
import { useBrowserBackLayer } from '../ui/BackNavigationContext';
import { useRegisterModalOpen } from '../ui/ModalLayerContext';
import { DynamicPill } from '../ui/DynamicPill';

const CATEGORY_LABEL: Record<RdaProactiveAlert['category'], string> = {
  patio: 'Pátio',
  laboratorio: 'Laboratório',
  estoque: 'Estoque',
  produtividade: 'Produtividade',
};

const CATEGORY_ICON: Record<RdaProactiveAlert['category'], string> = {
  patio: '/icons/patio-ios.png',
  laboratorio: '/icons/laboratorio-ios.png',
  estoque: '/icons/estoque-ios.png',
  produtividade: '/icons/checklist-patio-ios.png',
};

const SEVERITY_LABEL: Record<RdaProactiveAlert['severity'], string> = {
  info: 'Informativo',
  warning: 'Atenção',
  critical: 'Crítico',
};

const SEVERITY_ORDER: RdaProactiveAlert['severity'][] = ['critical', 'warning', 'info'];

function CategoryModuleIcon({ category }: { category: RdaProactiveAlert['category'] }) {
  return (
    <span className="rda-intel-card__icon" title={CATEGORY_LABEL[category]} aria-hidden>
      <img src={CATEGORY_ICON[category]} alt="" draggable={false} />
    </span>
  );
}

function relativeWhen(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, nowMs - t);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

function alertTimeMs(a: Pick<RdaProactiveAlert, 'lastSeenAt' | 'updatedAt' | 'createdAt'>): number {
  const raw = a.lastSeenAt || a.updatedAt || a.createdAt;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? t : 0;
}

function sortBySeverityThenRecent(items: RdaProactiveAlert[]): RdaProactiveAlert[] {
  return [...items].sort((a, b) => {
    const bySev = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (bySev !== 0) return bySev;
    return alertTimeMs(b) - alertTimeMs(a);
  });
}

type PanelTab = 'avisos' | 'recomendacoes';

export type RdaHeaderAlertsControlProps = {
  enabled: boolean;
  theme?: 'light' | 'dark';
  placement?: 'desktopTopbar' | 'headerInline';
  /** Abre o painel completo do Monitoramento Proativo. */
  onOpenFullPanel?: (focusAlertId?: string | null) => void;
  /** Poll interval ms (default 45s). */
  pollMs?: number;
  /** Força recarregar (ex.: após banner). */
  refreshToken?: number;
};

export const RdaHeaderAlertsControl: React.FC<RdaHeaderAlertsControlProps> = ({
  enabled,
  theme = 'light',
  placement = 'headerInline',
  onOpenFullPanel,
  pollMs = 45_000,
  refreshToken = 0,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RdaProactiveSummary | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>('avisos');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});

  useRegisterModalOpen(open);
  useBrowserBackLayer(open, () => setOpen(false));

  const load = useCallback(async (silent = false) => {
    if (!enabled) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetchRdaProactiveSummary();
      setData(res);
      setNowMs(Date.now());
      setError(null);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Falha ao carregar alertas.';
      // Não desmonta o botão do cabeçalho (ex.: 403/rede) — o painel mostra o erro.
      setData(null);
      if (!silent) setError(msg);
      else setError(msg);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    void load(true);
    const id = window.setInterval(() => void load(true), pollMs);
    const onVis = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled, load, pollMs, refreshToken]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setExpandedId(null);
      setTab('avisos');
      return;
    }
    const place = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const width = Math.min(384, Math.max(300, window.innerWidth - 24));
      let left = Math.min(r.right - width, window.innerWidth - width - 12);
      left = Math.max(12, left);
      const top = Math.min(r.bottom + 8, window.innerHeight - 120);
      setPanelStyle({
        position: 'fixed',
        top,
        left,
        width,
        zIndex: 220,
        maxHeight: Math.min(560, window.innerHeight - top - 16),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (ev: MouseEvent) => {
      const t = ev.target as Node;
      if (rootRef.current?.contains(t)) return;
      if (panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeSorted = useMemo(() => {
    if (!data) return [];
    return sortBySeverityThenRecent(
      data.activeAlerts.filter(
        (a) => (a.status === 'active' || a.status === 'acknowledged') && a.severity !== 'critical'
      )
    ).slice(0, 10);
  }, [data]);

  const criticalSorted = useMemo(() => {
    if (!data) return [];
    return sortBySeverityThenRecent(data.criticalAlerts).slice(0, 6);
  }, [data]);

  if (!enabled) return null;

  const criticalCount = data?.summary.critical ?? 0;
  const activeCount = data?.summary.active ?? 0;
  const recCount = data?.recommendations.length ?? 0;
  const isDesktopTopbar = placement === 'desktopTopbar';
  const isDark = theme === 'dark';

  const act = async (alertId: string, status: RdaProactiveAlert['status']) => {
    setBusyId(alertId);
    setError(null);
    try {
      await transitionRdaProactiveAlert(alertId, status);
      await load(true);
      if (expandedId === alertId && (status === 'resolved' || status === 'dismissed')) {
        setExpandedId(null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Falha ao atualizar alerta.');
    } finally {
      setBusyId(null);
    }
  };

  const btnClass = isDesktopTopbar
    ? 'desktop-shell-topbar-btn relative !w-auto min-w-8 gap-1 px-1.5'
    : `relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-0 transition-colors active:scale-95 ${
        isDark
          ? 'bg-zinc-900/75 text-zinc-200 hover:bg-zinc-800 hover:text-sky-300'
          : 'bg-white text-zinc-600 hover:bg-zinc-100 hover:text-[#007AFF] shadow-[0_2px_10px_-3px_rgba(0,0,0,0.1)]'
      }`;

  const panel = open
    ? createPortal(
        <div
          ref={panelRef}
          style={panelStyle}
          className="rda-intel-center"
          role="dialog"
          aria-label="Alertas do RDA Intelligence"
        >
          <header className="rda-intel-center__header">
            <div className="rda-intel-center__heading">
              <p className="rda-intel-center__title">RDA Intelligence</p>
              <p className="rda-intel-center__meta">
                {criticalCount > 0 ? (
                  <>
                    <strong>
                      {criticalCount} crítico{criticalCount === 1 ? '' : 's'}
                    </strong>
                    {' · '}
                  </>
                ) : null}
                {activeCount} ativo{activeCount === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              className="rda-intel-center__close"
              aria-label="Fechar"
              onClick={() => setOpen(false)}
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          </header>

          <div className="rda-intel-center__tabs" role="tablist" aria-label="Seções rápidas">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'avisos'}
              onClick={() => setTab('avisos')}
              className="rda-intel-center__tab"
              id="rda-intel-tab-avisos"
              aria-controls="rda-intel-panel"
            >
              Avisos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'recomendacoes'}
              id="rda-intel-tab-recomendacoes"
              aria-controls="rda-intel-panel"
              onClick={() => setTab('recomendacoes')}
              className="rda-intel-center__tab"
            >
              Recomendações
              {recCount > 0 ? <span>{recCount}</span> : null}
            </button>
          </div>

          <div
            className="rda-intel-center__body"
            id="rda-intel-panel"
            role="tabpanel"
            aria-labelledby={tab === 'avisos' ? 'rda-intel-tab-avisos' : 'rda-intel-tab-recomendacoes'}
          >
            {loading && !data ? (
              <div aria-busy="true">
                <div className="rda-intel-center__skeleton" />
                <div className="rda-intel-center__skeleton" />
                <div className="rda-intel-center__skeleton" />
              </div>
            ) : null}

            {error ? <p className="rda-intel-center__error">{error}</p> : null}

            {data && tab === 'avisos' ? (
              criticalSorted.length === 0 && activeSorted.length === 0 ? (
                <EmptyState text="Nenhum alerta ativo." />
              ) : (
                <div className="rda-intel-center__stack">
                  {criticalSorted.length > 0 ? (
                    <QuickSection title="Críticos" count={criticalSorted.length} empty="Nenhum alerta crítico ativo.">
                      {criticalSorted.map((a) => (
                        <QuickAlertCard
                          key={a.id}
                          alert={a}
                          nowMs={nowMs}
                          busyId={busyId}
                          expanded={expandedId === a.id}
                          onToggle={() => setExpandedId(expandedId === a.id ? null : a.id)}
                          onAcknowledge={(id) => void act(id, 'acknowledged')}
                          onResolve={(id) => void act(id, 'resolved')}
                          onDismiss={(id) => void act(id, 'dismissed')}
                        />
                      ))}
                    </QuickSection>
                  ) : null}

                  {activeSorted.length > 0 ? (
                    <QuickSection title="Ativos" count={activeSorted.length} empty="Nenhum alerta ativo.">
                      {activeSorted.map((a) => (
                        <QuickAlertCard
                          key={a.id}
                          alert={a}
                          nowMs={nowMs}
                          busyId={busyId}
                          expanded={expandedId === a.id}
                          onToggle={() => setExpandedId(expandedId === a.id ? null : a.id)}
                          onAcknowledge={(id) => void act(id, 'acknowledged')}
                          onResolve={(id) => void act(id, 'resolved')}
                          onDismiss={(id) => void act(id, 'dismissed')}
                        />
                      ))}
                    </QuickSection>
                  ) : null}
                </div>
              )
            ) : null}

            {data && tab === 'recomendacoes' ? (
              data.recommendations.length === 0 ? (
                <EmptyState text="Sem recomendações no momento." />
              ) : (
                <ul className="rda-intel-center__list">
                  {data.recommendations.slice(0, 8).map((r) => (
                    <li key={r.alertId}>
                      <button
                        type="button"
                        className="rda-intel-reco"
                        data-severity={r.severity}
                        onClick={() => {
                          setTab('avisos');
                          setExpandedId(r.alertId);
                        }}
                      >
                        <div className="rda-intel-card__meta">
                          <span className="rda-intel-card__dot" aria-hidden />
                          <span>
                            {SEVERITY_LABEL[r.severity]} · {CATEGORY_LABEL[r.category]}
                          </span>
                        </div>
                        <p className="rda-intel-card__title">{r.title}</p>
                        <p className="rda-intel-reco__text">{r.recommendation}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </div>

          <footer className="rda-intel-center__footer">
            <button
              type="button"
              className="rda-intel-center__footer-btn"
              onClick={() => {
                setOpen(false);
                onOpenFullPanel?.(expandedId);
              }}
            >
              Monitoramento completo
            </button>
          </footer>
        </div>,
        document.body
      )
    : null;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        className={btnClass}
        aria-label={
          criticalCount > 0
            ? `RDA Intelligence, ${criticalCount} alerta${criticalCount === 1 ? '' : 's'} crítico${criticalCount === 1 ? '' : 's'}`
            : 'RDA Intelligence'
        }
        title="Central de avisos · RDA Intelligence"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Sparkles className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2} aria-hidden />
        {isDesktopTopbar ? (
          <span className="hidden text-[11px] font-semibold tracking-wide text-current sm:inline">
            RDA
          </span>
        ) : null}
        {criticalCount > 0 ? (
          <span
            className={`absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white shadow-sm ${
              isDesktopTopbar ? 'right-0 top-0' : ''
            }`}
            aria-hidden
          >
            {criticalCount > 99 ? '99+' : criticalCount}
          </span>
        ) : null}
      </button>
      {panel}
    </div>
  );
};

function EmptyState({ text }: { text: string }) {
  return <div className="rda-intel-center__empty">{text}</div>;
}

function QuickSection(props: {
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={props.title}>
      <div className="rda-intel-center__section-head">
        <h3 className="rda-intel-center__section-title">{props.title}</h3>
        <span className="rda-intel-center__section-count">{props.count}</span>
      </div>
      {props.count === 0 ? (
        <EmptyState text={props.empty} />
      ) : (
        <ul className="rda-intel-center__list">{props.children}</ul>
      )}
    </section>
  );
}

function QuickAlertCard(props: {
  alert: RdaProactiveAlert;
  nowMs: number;
  busyId: string | null;
  expanded: boolean;
  onToggle: () => void;
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  const a = props.alert;
  const when = relativeWhen(a.lastSeenAt || a.updatedAt, props.nowMs);
  const busy = props.busyId === a.id;
  const canAct = a.status === 'active' || a.status === 'acknowledged';

  return (
    <li>
      <article className="rda-intel-card" data-severity={a.severity} data-expanded={props.expanded ? 'true' : 'false'}>
        <button
          type="button"
          onClick={props.onToggle}
          className="rda-intel-card__toggle"
          aria-expanded={props.expanded}
        >
          <CategoryModuleIcon category={a.category} />
          <div className="rda-intel-card__copy">
            <div className="rda-intel-card__meta">
              <span className="rda-intel-card__dot" aria-hidden />
              <span className="truncate">
                {SEVERITY_LABEL[a.severity]} · {CATEGORY_LABEL[a.category]}
                {when ? ` · ${when}` : ''}
                {a.status === 'acknowledged' ? ' · reconhecido' : ''}
              </span>
            </div>
            <p className="rda-intel-card__title">{a.title}</p>
          </div>
          <ChevronDown className="rda-intel-card__chevron h-3.5 w-3.5" />
        </button>

        {props.expanded ? (
          <div className="rda-intel-card__detail">
            {a.body ? <p className="rda-intel-card__text">{a.body}</p> : null}
            {a.recommendation ? (
              <p className="rda-intel-card__text">
                <strong>Ação: </strong>
                {a.recommendation}
              </p>
            ) : null}
            {a.evidence ? (
              <p className="rda-intel-card__text rda-intel-card__text--muted">Evidência: {a.evidence}</p>
            ) : null}
          </div>
        ) : null}

        {canAct ? (
          <div className="rda-intel-card__actions">
            {a.status === 'active' ? (
              <ActionChip
                primary
                disabled={busy}
                onClick={() => props.onAcknowledge(a.id)}
                label={busy ? '…' : 'Reconhecer'}
              />
            ) : null}
            <ActionChip disabled={busy} onClick={() => props.onResolve(a.id)} label="Resolver" />
            {props.expanded ? (
              <ActionChip quiet disabled={busy} onClick={() => props.onDismiss(a.id)} label="Descartar" />
            ) : null}
          </div>
        ) : null}
      </article>
    </li>
  );
}

function ActionChip(props: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  quiet?: boolean;
}) {
  const tone = props.primary
    ? 'rda-intel-card__action rda-intel-card__action--primary'
    : props.quiet
      ? 'rda-intel-card__action rda-intel-card__action--quiet'
      : 'rda-intel-card__action';
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={(e) => {
        e.stopPropagation();
        props.onClick();
      }}
      className={tone}
    >
      {props.disabled && props.primary ? <DynamicPill size="compact" decorative /> : null}
      {props.label}
    </button>
  );
}
