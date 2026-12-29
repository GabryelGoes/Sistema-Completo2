import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, FileText, Printer, Trash2 } from 'lucide-react';
import { endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { DeleteServiceOrderModal } from '../DeleteServiceOrderModal';
import { ReportServiceOrderDetailModal } from '../ReportServiceOrderDetailModal';
import { FinalizedVehicleServicesReportBlock } from '../reports/FinalizedVehicleServicesReportBlock';
import { ReportsActionsMenu } from '../reports/ReportsActionsMenu';
import { ReportsPeriodPicker, type ReportsPeriodValue } from '../reports/ReportsPeriodPicker';
import { ReportsSectionHelp } from '../reports/ReportsSectionHelp';
import { ReportsSkeleton } from '../skeletons/ReportsSkeleton';
import { getServiceOrders, getTechnicianServicesReport, deleteTechnicianServiceReportLine, type ServiceOrderListItem, type TechnicianServiceReportItem } from '../../services/apiService';
import { getStageConfig, getStageStyle, CANCELLED_STATUS } from '../../constants/serviceOrderStages';
import {
  type ReportWeekStart,
  filterVehicleOrders,
  filterModuleOrders,
  isModuleOrder,
  getPeriodRange,
  getCustomPeriodRange,
  ordersEnteredAndArchivedInPeriod,
  ordersEnteredInPeriod,
  ordersWarrantyInPeriod,
  reportTechnicianResponsibility,
  buildTechnicianServicesReport,
  buildFinalizedVehicleServicesReport,
  formatTechnicianServiceOsLabel,
  formatTechnicianServiceVehicleLabel,
  formatPlateDisplay,
  type TechnicianServicesReportGroup,
} from '../../utils/workshopReports';
import {
  downloadFullWorkshopReportPdf,
  downloadOrdersReportPdf,
  downloadTechniciansReportPdf,
  printOrdersReportPdf,
  printTechniciansReportPdf,
  printFullWorkshopReportPdf,
} from '../../utils/workshopReportsPdf';

const REPORTS_SETTINGS_KEY = 'app_reports_settings_v1';
const REPORTS_HIDDEN_ORDERS_KEY = 'app_reports_hidden_order_ids_v1';

type ReportsSettings = {
  weekStartsOn: ReportWeekStart;
};

const DEFAULT_SETTINGS: ReportsSettings = {
  weekStartsOn: 'monday',
};

type ReportSection = 'entradas' | 'fluxo' | 'tecnicos' | 'servicos_tecnico' | 'veiculos_entregues' | 'garantia' | 'laboratorio';

const SECTION_HELP = {
  entradas:
    'Lista as ordens de serviço de veículos cuja data de criação cai neste período. Inclui veículos que já foram entregues.',
  fluxo:
    'Lista as ordens de serviço de veículos já arquivadas (entregues) cuja data de arquivamento cai neste período. A data usada é a da última atualização da ordem. Também entram veículos que chegaram em períodos anteriores.',
  tecnicos:
    'Agrupa as ordens de serviço de veículos criadas neste período pelo técnico responsável atribuído na entrada. A data usada é a de criação da ordem. Ordens sem técnico aparecem em um grupo à parte.',
  servicos:
    'Lista os serviços registrados no fechamento da ordem, ao finalizar o veículo no Pátio. A data usada é a do registro de cada serviço. A coluna Entrega mostra a data de arquivamento quando o veículo já foi entregue.',
  veiculosEntregues:
    'Mostra cada veículo com os serviços executados e o técnico indicado no fechamento da ordem. Entra o veículo arquivado cuja data de arquivamento cai neste período, ou o veículo ainda finalizado cujos serviços foram registrados neste período.',
  garantia:
    'Lista as ordens de serviço de veículos criadas neste período que estão marcadas como garantia ou na etapa Garantia. A data usada é a de criação da ordem.',
  laboratorio:
    'Esta aba reúne as ordens de serviço de módulos do laboratório, em três listas: entradas, entregas e garantias. Cada lista usa o mesmo critério da aba correspondente de veículos.',
  labEntradas:
    'Lista os módulos do laboratório cuja ordem de serviço foi criada neste período. Inclui módulos que já foram entregues.',
  labEntregas:
    'Lista os módulos do laboratório já arquivados (entregues) cuja data de arquivamento cai neste período. A data usada é a da última atualização da ordem. Também entram módulos que chegaram em períodos anteriores.',
  labGarantia:
    'Lista os módulos do laboratório criados neste período que estão marcados como garantia ou na etapa Garantia. A data usada é a de criação da ordem.',
} as const;

const SECTIONS: { id: ReportSection; label: string; hint: string }[] = [
  { id: 'entradas', label: 'Entradas no período', hint: 'Veículos cuja OS foi criada neste período' },
  {
    id: 'fluxo',
    label: 'Entregas no período',
    hint: 'Ordens arquivadas neste período, pela data de arquivamento',
  },
  { id: 'tecnicos', label: 'Por técnico', hint: 'Ordens do período agrupadas pelo técnico da entrada' },
  {
    id: 'servicos_tecnico',
    label: 'Serviços',
    hint: 'Serviços registrados no fechamento da OS',
  },
  {
    id: 'veiculos_entregues',
    label: 'Veículos entregues',
    hint: 'Veículos entregues ou finalizados, com serviço e técnico',
  },
  { id: 'garantia', label: 'Garantias', hint: 'Ordens de garantia criadas neste período' },
  {
    id: 'laboratorio',
    label: 'Laboratório',
    hint: 'Módulos do laboratório neste período',
  },
];

function loadSettings(): ReportsSettings {
  try {
    const raw = localStorage.getItem(REPORTS_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<ReportsSettings>;
    return {
      weekStartsOn: p.weekStartsOn === 'sunday' ? 'sunday' : 'monday',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(s: ReportsSettings): void {
  try {
    localStorage.setItem(REPORTS_SETTINGS_KEY, JSON.stringify(s));
  } catch (_) {}
}

function loadHiddenOrderIds(): Set<string> {
  try {
    const raw = localStorage.getItem(REPORTS_HIDDEN_ORDERS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0));
  } catch {
    return new Set();
  }
}

function saveHiddenOrderIds(ids: Set<string>): void {
  try {
    localStorage.setItem(REPORTS_HIDDEN_ORDERS_KEY, JSON.stringify([...ids]));
  } catch (_) {}
}

function orderDeleteLabel(o: ServiceOrderListItem, blurPlates: boolean): string {
  const num = o.os_number != null ? `#${o.os_number}` : o.id.slice(0, 8);
  const plate = formatPlateDisplay(o.plate, blurPlates);
  return plate && plate !== '—' ? `${num} · ${plate}` : num;
}

export const ReportsView: React.FC<{ blurPlates?: boolean; canDeleteOrders?: boolean }> = ({
  blurPlates = false,
  canDeleteOrders = false,
}) => {
  const [settings, setSettings] = useState<ReportsSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [period, setPeriod] = useState<ReportsPeriodValue>(() => {
    const now = new Date();
    return { mode: 'month', start: startOfMonth(now), end: endOfMonth(now) };
  });
  const [activeSection, setActiveSection] = useState<ReportSection>('entradas');
  const [rawOrders, setRawOrders] = useState<ServiceOrderListItem[] | null>(null);
  const [techServicesRaw, setTechServicesRaw] = useState<TechnicianServiceReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceOrderListItem | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingServiceLineId, setDeletingServiceLineId] = useState<string | null>(null);
  const [detailOrder, setDetailOrder] = useState<ServiceOrderListItem | null>(null);
  const [hiddenOrderIds, setHiddenOrderIds] = useState<Set<string>>(() => loadHiddenOrderIds());

  const range = useMemo(() => {
    if (period.mode === 'custom') return getCustomPeriodRange(period.start, period.end);
    return getPeriodRange(period.mode, period.start, settings.weekStartsOn);
  }, [period.mode, period.start, period.end, settings.weekStartsOn]);

  useEffect(() => {
    if (period.mode !== 'week') return;
    const next = getPeriodRange('week', period.start, settings.weekStartsOn);
    if (
      format(next.start, 'yyyy-MM-dd') === format(period.start, 'yyyy-MM-dd') &&
      format(next.end, 'yyyy-MM-dd') === format(period.end, 'yyyy-MM-dd')
    ) {
      return;
    }
    setPeriod({ mode: 'week', start: next.start, end: next.end });
  }, [period.mode, period.start, period.end, settings.weekStartsOn]);

  const visibleOrders = useMemo(() => {
    const list = rawOrders ?? [];
    if (hiddenOrderIds.size === 0) return list;
    return list.filter((o) => !hiddenOrderIds.has(o.id));
  }, [rawOrders, hiddenOrderIds]);

  const vehicleOrders = useMemo(() => filterVehicleOrders(visibleOrders, false), [visibleOrders]);
  const moduleOrders = useMemo(() => filterModuleOrders(visibleOrders), [visibleOrders]);

  const entradas = useMemo(
    () => ordersEnteredInPeriod(vehicleOrders, range.start, range.end),
    [vehicleOrders, range.start, range.end]
  );

  const fluxo = useMemo(
    () => ordersEnteredAndArchivedInPeriod(vehicleOrders, range.start, range.end),
    [vehicleOrders, range.start, range.end]
  );

  const tecnicos = useMemo(
    () => reportTechnicianResponsibility(vehicleOrders, range.start, range.end),
    [vehicleOrders, range.start, range.end]
  );

  const servicosTecnico = useMemo(
    () => buildTechnicianServicesReport(techServicesRaw, range.start, range.end, hiddenOrderIds),
    [techServicesRaw, range.start, range.end, hiddenOrderIds]
  );

  const veiculosEntregues = useMemo(
    () => buildFinalizedVehicleServicesReport(techServicesRaw, range.start, range.end, hiddenOrderIds),
    [techServicesRaw, range.start, range.end, hiddenOrderIds]
  );

  const garantia = useMemo(
    () => ordersWarrantyInPeriod(vehicleOrders, range.start, range.end),
    [vehicleOrders, range.start, range.end]
  );

  const modulosEntradas = useMemo(
    () => ordersEnteredInPeriod(moduleOrders, range.start, range.end),
    [moduleOrders, range.start, range.end]
  );

  const modulosFluxo = useMemo(
    () => ordersEnteredAndArchivedInPeriod(moduleOrders, range.start, range.end),
    [moduleOrders, range.start, range.end]
  );

  const modulosGarantia = useMemo(
    () => ordersWarrantyInPeriod(moduleOrders, range.start, range.end),
    [moduleOrders, range.start, range.end]
  );

  const sectionCounts = useMemo<Record<ReportSection, number>>(
    () => ({
      entradas: entradas.length,
      fluxo: fluxo.length,
      tecnicos: tecnicos.reduce((sum, t) => sum + t.count, 0),
      servicos_tecnico: servicosTecnico.reduce((sum, t) => sum + t.count, 0),
      veiculos_entregues: veiculosEntregues.length,
      garantia: garantia.length,
      laboratorio: modulosEntradas.length + modulosFluxo.length + modulosGarantia.length,
    }),
    [entradas.length, fluxo.length, tecnicos, servicosTecnico, veiculosEntregues.length, garantia.length, modulosEntradas.length, modulosFluxo.length, modulosGarantia.length]
  );

  const pdfMeta = useMemo(
    () => ({
      periodLong: range.longLabel,
      periodShort: range.shortLabel,
      scopeNote: 'Veículos nas secções principais; módulos do laboratório na aba Laboratório.',
    }),
    [range.longLabel, range.shortLabel]
  );

  const fullReportPayload = useMemo(
    () => ({
      meta: pdfMeta,
      blurPlates,
      kpis: {
        entradas: entradas.length,
        fluxo: fluxo.length,
        garantia: garantia.length,
        modulosEntradas: modulosEntradas.length,
      },
      entradas,
      fluxo,
      garantia,
      tecnicos,
      modulosEntradas,
      modulosFluxo,
    }),
    [pdfMeta, blurPlates, entradas, fluxo, garantia, tecnicos, modulosEntradas, modulosFluxo]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, techSvc] = await Promise.all([
        getServiceOrders(),
        getTechnicianServicesReport().catch(() => ({ items: [] as TechnicianServiceReportItem[] })),
      ]);
      setRawOrders(data);
      setTechServicesRaw(techSvc.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar as ordens.');
      setRawOrders([]);
      setTechServicesRaw([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const applyPeriod = useCallback((next: ReportsPeriodValue) => {
    if (next.mode === 'custom') {
      const custom = getCustomPeriodRange(next.start, next.end);
      setPeriod({ mode: 'custom', start: custom.start, end: custom.end });
      return;
    }
    const resolved = getPeriodRange(next.mode, next.start, settings.weekStartsOn);
    setPeriod({ mode: next.mode, start: resolved.start, end: resolved.end });
  }, [settings.weekStartsOn]);

  const persistSettings = (next: ReportsSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const requestDeleteOrder = useCallback((order: ServiceOrderListItem) => {
    setDeleteError(null);
    setDeleteTarget(order);
  }, []);

  const openOrderDetail = useCallback((order: ServiceOrderListItem) => {
    setDetailOrder(order);
  }, []);

  const openOrderById = useCallback(
    (serviceOrderId: string) => {
      const fromList = visibleOrders.find((o) => o.id === serviceOrderId);
      if (fromList) {
        setDetailOrder(fromList);
        return;
      }
      setDetailOrder({ id: serviceOrderId } as ServiceOrderListItem);
    },
    [visibleOrders]
  );

  const handleDeleteTechnicianService = useCallback(
    async (service: Pick<TechnicianServiceReportItem, 'lineId' | 'description'>) => {
      const label = service.description?.trim() || 'este serviço';
      const ok = window.confirm(
        `Excluir “${label}” do relatório de serviços por técnico?\n\nIsso remove o registro do fechamento. O orçamento da OS não é alterado.`
      );
      if (!ok) return;
      setDeletingServiceLineId(service.lineId);
      try {
        await deleteTechnicianServiceReportLine(service.lineId);
        setTechServicesRaw((prev) => prev.filter((row) => row.lineId !== service.lineId));
      } catch (e) {
        alert(e instanceof Error ? e.message : 'Não foi possível excluir o serviço do relatório.');
      } finally {
        setDeletingServiceLineId(null);
      }
    },
    []
  );

  const handleConfirmHideFromReports = useCallback(() => {
    if (!deleteTarget) return;
    setDeleteSaving(true);
    setDeleteError(null);
    const targetId = deleteTarget.id;
    setHiddenOrderIds((prev) => {
      const next = new Set(prev);
      next.add(targetId);
      saveHiddenOrderIds(next);
      return next;
    });
    setDeleteTarget(null);
    setDeleteSaving(false);
  }, [deleteTarget]);

  const restoreHiddenOrders = useCallback(() => {
    setHiddenOrderIds(new Set());
    try {
      localStorage.removeItem(REPORTS_HIDDEN_ORDERS_KEY);
    } catch (_) {}
  }, []);

  return (
    <div data-reports-print-root className="reports-view">
      {settingsOpen ? (
        <div className="reports-settings">
          <p className="reports-settings__label">Início da semana</p>
          <div className="reports-seg" role="group" aria-label="Início da semana">
            <button
              type="button"
              className="reports-seg__btn apple-press"
              aria-pressed={settings.weekStartsOn === 'monday'}
              onClick={() => persistSettings({ ...settings, weekStartsOn: 'monday' })}
            >
              Segunda
            </button>
            <button
              type="button"
              className="reports-seg__btn apple-press"
              aria-pressed={settings.weekStartsOn === 'sunday'}
              onClick={() => persistSettings({ ...settings, weekStartsOn: 'sunday' })}
            >
              Domingo
            </button>
          </div>
          {hiddenOrderIds.size > 0 ? (
            <div className="reports-hidden-banner">
              <p>
                {hiddenOrderIds.size} OS oculta(s) só neste relatório (permanecem no sistema).
              </p>
              <button type="button" onClick={restoreHiddenOrders}>
                Mostrar todas novamente
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="reports-summary" aria-label="Movimento do período">
      <div className="reports-flow">
        <div className="reports-flow__main">
          <button
            type="button"
            className="reports-flow__stop apple-press"
            data-tone="in"
            aria-current={activeSection === 'entradas'}
            onClick={() => setActiveSection('entradas')}
          >
            <span className="reports-flow__kicker">Entraram</span>
            <span className="reports-flow__value">{loading ? '—' : entradas.length}</span>
            <span className="reports-flow__caption">veículos criados no período</span>
          </button>
          <div className="reports-flow__track" aria-hidden>
            <ArrowRight />
          </div>
          <button
            type="button"
            className="reports-flow__stop apple-press"
            data-tone="out"
            aria-current={activeSection === 'fluxo'}
            onClick={() => setActiveSection('fluxo')}
          >
            <span className="reports-flow__kicker">Entregues</span>
            <span className="reports-flow__value">{loading ? '—' : fluxo.length}</span>
            <span className="reports-flow__caption">arquivadas neste período</span>
          </button>
        </div>
        <div className="reports-flow__asides">
          <button
            type="button"
            className="reports-flow__aside apple-press"
            data-tone="warranty"
            aria-current={activeSection === 'garantia'}
            onClick={() => setActiveSection('garantia')}
          >
            <span className="reports-flow__aside-copy">
              <span className="reports-flow__kicker">Garantia</span>
              <span className="reports-flow__caption">entre as entradas</span>
            </span>
            <span className="reports-flow__value">{loading ? '—' : garantia.length}</span>
          </button>
          <button
            type="button"
            className="reports-flow__aside apple-press"
            data-tone="lab"
            aria-current={activeSection === 'laboratorio'}
            onClick={() => setActiveSection('laboratorio')}
          >
            <span className="reports-flow__aside-copy">
              <span className="reports-flow__kicker">Laboratório</span>
              <span className="reports-flow__caption">módulos no período</span>
            </span>
            <span className="reports-flow__value">{loading ? '—' : modulosEntradas.length}</span>
          </button>
        </div>
      </div>
        <div className="reports-summary__tools">
          <ReportsPeriodPicker
            value={{ mode: period.mode, start: range.start, end: range.end }}
            weekStartsOn={settings.weekStartsOn}
            onApply={applyPeriod}
          />
          <ReportsActionsMenu
            loading={loading}
            ordersReady={Boolean(rawOrders)}
            settingsOpen={settingsOpen}
            onPrintAll={() => printFullWorkshopReportPdf(fullReportPayload)}
            onPdfFull={() => downloadFullWorkshopReportPdf(fullReportPayload)}
            onRefresh={() => void load()}
            onToggleSettings={() => setSettingsOpen((v) => !v)}
          />
        </div>
      </section>

      <nav className="reports-sections" aria-label="Seções do relatório">
        <div className="reports-sections__scroller">
          {SECTIONS.map((s) => {
            const active = activeSection === s.id;
            return (
              <button
                key={s.id}
                type="button"
                title={s.hint}
                aria-current={active}
                onClick={() => setActiveSection(s.id)}
                className="reports-sections__btn apple-press"
              >
                <span>{s.label}</span>
                <span className="reports-sections__count">{loading ? '—' : sectionCounts[s.id]}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {error ? <div className="reports-error">{error}</div> : null}

      <section className="reports-panel">
        {loading && !rawOrders ? (
          <ReportsSkeleton />
        ) : activeSection === 'entradas' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Entradas no período
                <span className="reports-count-pill">{entradas.length}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.entradas} />
                <button
                  type="button"
                  onClick={() =>
                    downloadOrdersReportPdf(
                      'Entradas',
                      'Critério: data de criação da OS de veículo dentro do período.',
                      entradas,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--pdf apple-press"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printOrdersReportPdf(
                      'Entradas',
                      'Critério: data de criação da OS de veículo dentro do período.',
                      entradas,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--ghost reports-btn--section apple-press"
                >
                  <Printer className="h-3.5 w-3.5" /> Imprimir
                </button>
              </div>
            </div>
            <OrderTable
              orders={entradas}
              blurPlates={blurPlates}
              empty="Nenhuma entrada neste período."
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
          </div>
        ) : activeSection === 'fluxo' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Entregas no período
                <span className="reports-count-pill">{fluxo.length}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.fluxo} />
                <button
                  type="button"
                  onClick={() =>
                    downloadOrdersReportPdf(
                      'Entrada_e_saida',
                      'OS arquivadas (entregues) com data de arquivamento (atualização) no período.',
                      fluxo,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--pdf apple-press"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printOrdersReportPdf(
                      'Entrada_e_saida',
                      'OS arquivadas (entregues) com data de arquivamento (atualização) no período.',
                      fluxo,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--ghost reports-btn--section apple-press"
                >
                  <Printer className="h-3.5 w-3.5" /> Imprimir
                </button>
              </div>
            </div>
            <OrderTable
              orders={fluxo}
              blurPlates={blurPlates}
              empty="Nenhum veículo com esse perfil no período."
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
          </div>
        ) : activeSection === 'tecnicos' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Por técnico
                <span className="reports-count-pill">{sectionCounts.tecnicos}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.tecnicos} />
                <button
                  type="button"
                  onClick={() => downloadTechniciansReportPdf(tecnicos, pdfMeta, blurPlates)}
                  className="reports-btn reports-btn--pdf apple-press"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => printTechniciansReportPdf(tecnicos, pdfMeta, blurPlates)}
                  className="reports-btn reports-btn--ghost reports-btn--section apple-press"
                >
                  <Printer className="h-3.5 w-3.5" /> Imprimir
                </button>
              </div>
            </div>
            <div className="reports-stack">
              {tecnicos.length === 0 ? (
                <p className="reports-empty">Nenhuma OS com entrada no período.</p>
              ) : (
                tecnicos.map((t) => (
                  <div key={t.technicianKey} className="reports-group">
                    <div className="reports-group__head">
                      <span className="reports-group__title">{t.displayName}</span>
                      <span className="reports-count-pill">
                        {t.count} {t.count === 1 ? 'OS' : 'OS'}
                      </span>
                    </div>
                    <OrderTable
                      orders={t.orders}
                      blurPlates={blurPlates}
                      empty=""
                      canDelete={canDeleteOrders}
                      onDelete={requestDeleteOrder}
                      onOpenDetail={openOrderDetail}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        ) : activeSection === 'servicos_tecnico' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Serviços
                <span className="reports-count-pill">{sectionCounts.servicos_tecnico}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.servicos} />
              </div>
            </div>
            <TechnicianServicesReportBlock
              groups={servicosTecnico}
              blurPlates={blurPlates}
              onOpenOrder={openOrderById}
              canDelete={canDeleteOrders}
              deletingLineId={deletingServiceLineId}
              onDeleteService={handleDeleteTechnicianService}
            />
          </div>
        ) : activeSection === 'veiculos_entregues' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Veículos entregues
                <span className="reports-count-pill">{sectionCounts.veiculos_entregues}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.veiculosEntregues} />
              </div>
            </div>
            <FinalizedVehicleServicesReportBlock
              groups={veiculosEntregues}
              blurPlates={blurPlates}
              onOpenOrder={openOrderById}
              canDelete={canDeleteOrders}
              deletingLineId={deletingServiceLineId}
              onDeleteService={handleDeleteTechnicianService}
            />
          </div>
        ) : activeSection === 'garantia' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>
                Garantias no período
                <span className="reports-count-pill">{garantia.length}</span>
              </h2>
              <div className="reports-section-actions">
                <ReportsSectionHelp text={SECTION_HELP.garantia} />
                <button
                  type="button"
                  onClick={() =>
                    downloadOrdersReportPdf(
                      'Garantia',
                      'OS com tag de garantia ou em etapa Garantia, entre as entradas do período.',
                      garantia,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--pdf apple-press"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printOrdersReportPdf(
                      'Garantia',
                      'OS com tag de garantia ou em etapa Garantia, entre as entradas do período.',
                      garantia,
                      pdfMeta,
                      blurPlates
                    )
                  }
                  className="reports-btn reports-btn--ghost reports-btn--section apple-press"
                >
                  <Printer className="h-3.5 w-3.5" /> Imprimir
                </button>
              </div>
            </div>
            <OrderTable
              orders={garantia}
              blurPlates={blurPlates}
              empty="Nenhuma OS de garantia neste período."
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
          </div>
        ) : activeSection === 'laboratorio' ? (
          <div key={activeSection} className="reports-stack reports-panel-enter">
            <div className="reports-section-head">
              <h2>Laboratório — módulos</h2>
              <div className="reports-section-actions">
                <span className="reports-count-pill">
                  {modulosEntradas.length} entradas · {modulosFluxo.length} entrega · {modulosGarantia.length} garantia
                </span>
                <ReportsSectionHelp text={SECTION_HELP.laboratorio} />
              </div>
            </div>

            <LabReportBlock
              title="Entradas no período"
              count={modulosEntradas.length}
              orders={modulosEntradas}
              pdfSlug="Lab_entradas"
              pdfNote="Módulos: data de criação no período."
              helpText={SECTION_HELP.labEntradas}
              empty="Nenhum módulo com entrada neste período."
              pdfMeta={pdfMeta}
              blurPlates={blurPlates}
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
            <LabReportBlock
              title="Entregas no período"
              count={modulosFluxo.length}
              orders={modulosFluxo}
              pdfSlug="Lab_entrada_saida"
              pdfNote="Módulos arquivados com criação e arquivamento no período."
              helpText={SECTION_HELP.labEntregas}
              empty="Nenhum módulo com esse perfil no período."
              pdfMeta={pdfMeta}
              blurPlates={blurPlates}
              bordered
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
            <LabReportBlock
              title="Garantias no período"
              count={modulosGarantia.length}
              orders={modulosGarantia}
              pdfSlug="Lab_garantia"
              pdfNote="Módulos com tag de garantia ou etapa Garantia."
              helpText={SECTION_HELP.labGarantia}
              empty="Nenhum módulo de garantia neste período."
              pdfMeta={pdfMeta}
              blurPlates={blurPlates}
              bordered
              canDelete={canDeleteOrders}
              onDelete={requestDeleteOrder}
              onOpenDetail={openOrderDetail}
            />
          </div>
        ) : null}
      </section>

      <ReportServiceOrderDetailModal
        order={detailOrder}
        blurPlates={blurPlates}
        onClose={() => setDetailOrder(null)}
      />

      <DeleteServiceOrderModal
        open={deleteTarget != null}
        orderLabel={deleteTarget ? orderDeleteLabel(deleteTarget, blurPlates) : ''}
        saving={deleteSaving}
        error={deleteError}
        onClose={() => {
          if (deleteSaving) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={handleConfirmHideFromReports}
      />
    </div>
  );
};

type LabReportBlockProps = {
  title: string;
  count: number;
  orders: ServiceOrderListItem[];
  pdfSlug: string;
  pdfNote: string;
  helpText: string;
  empty: string;
  pdfMeta: { periodLong: string; periodShort: string; scopeNote: string };
  blurPlates: boolean;
  bordered?: boolean;
  canDelete?: boolean;
  onDelete?: (order: ServiceOrderListItem) => void;
  onOpenDetail?: (order: ServiceOrderListItem) => void;
};

function LabReportBlock({
  title,
  count,
  orders,
  pdfSlug,
  pdfNote,
  helpText,
  empty,
  pdfMeta,
  blurPlates,
  bordered = false,
  canDelete,
  onDelete,
  onOpenDetail,
}: LabReportBlockProps) {
  return (
    <div className={`reports-stack reports-lab-block${bordered ? ' reports-lab-block--split' : ''}`}>
      <div className="reports-section-head">
        <h3>
          {title}
          <span className="reports-count-pill">{count}</span>
        </h3>
        <div className="reports-section-actions">
          <ReportsSectionHelp text={helpText} />
          <button
            type="button"
            onClick={() => downloadOrdersReportPdf(pdfSlug, pdfNote, orders, pdfMeta, blurPlates)}
            className="reports-btn reports-btn--pdf apple-press"
          >
            <FileText className="h-3.5 w-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => printOrdersReportPdf(pdfSlug, pdfNote, orders, pdfMeta, blurPlates)}
            className="reports-btn reports-btn--ghost reports-btn--section apple-press"
          >
            <Printer className="h-3.5 w-3.5" /> Imprimir
          </button>
        </div>
      </div>
      <OrderTable
        orders={orders}
        blurPlates={blurPlates}
        empty={empty}
        canDelete={canDelete}
        onDelete={onDelete}
        onOpenDetail={onOpenDetail}
      />
    </div>
  );
}

function OrderTable({
  orders,
  blurPlates,
  empty,
  canDelete,
  onDelete,
  onOpenDetail,
}: {
  orders: ServiceOrderListItem[];
  blurPlates: boolean;
  empty: string;
  canDelete?: boolean;
  onDelete?: (order: ServiceOrderListItem) => void;
  onOpenDetail?: (order: ServiceOrderListItem) => void;
}) {
  if (orders.length === 0 && empty) {
    return <p className="reports-empty">{empty}</p>;
  }
  if (orders.length === 0) return null;
  return (
    <div className="reports-stack">
      <div className="reports-table-wrap">
        <table className="reports-table">
          <thead>
            <tr>
              <th>OS</th>
              <th>Cliente</th>
              <th>Placa / ID</th>
              <th>Veículo / Módulo</th>
              <th>Status</th>
              {canDelete ? <th style={{ textAlign: 'right' }}>Ações</th> : null}
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const stName =
                getStageConfig(o.status, isModuleOrder(o) ? 'module' : 'vehicle')?.name ??
                (o.status === CANCELLED_STATUS ? 'Arquivado' : o.status);
              const stCls = getStageStyle(o.status);
              const vehicle = [o.vehicle_brand, o.vehicle_model].filter(Boolean).join(' ') || o.module_identification || '—';
              return (
                <tr
                  key={o.id}
                  data-clickable={onOpenDetail ? 'true' : undefined}
                  tabIndex={onOpenDetail ? 0 : undefined}
                  onClick={onOpenDetail ? () => onOpenDetail(o) : undefined}
                  onKeyDown={
                    onOpenDetail
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenDetail(o);
                          }
                        }
                      : undefined
                  }
                  title={onOpenDetail ? 'Ver queixa, anexos e orçamentos' : undefined}
                >
                  <td className="reports-mono">{o.os_number != null ? `#${o.os_number}` : o.id.slice(0, 8)}</td>
                  <td>{o.customer_name ?? o.customers?.name ?? '—'}</td>
                  <td className="reports-mono">{formatPlateDisplay(o.plate, blurPlates)}</td>
                  <td>{vehicle}</td>
                  <td>
                    <span className={`reports-status ${stCls}`}>{stName}</span>
                  </td>
                  {canDelete && onDelete ? (
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(o);
                        }}
                        className="reports-icon-danger apple-press"
                        title="Remover deste relatório (não apaga do banco)"
                        aria-label="Remover ordem deste relatório"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatReportDeliveryDate(iso: string | null): string {
  if (!iso) return 'Em aberto';
  try {
    return format(parseISO(iso), 'dd/MM/yyyy', { locale: ptBR });
  } catch {
    return '—';
  }
}

function TechnicianServicesReportBlock({
  groups,
  blurPlates,
  onOpenOrder,
  canDelete = false,
  deletingLineId = null,
  onDeleteService,
}: {
  groups: TechnicianServicesReportGroup[];
  blurPlates: boolean;
  onOpenOrder: (serviceOrderId: string) => void;
  canDelete?: boolean;
  deletingLineId?: string | null;
  onDeleteService?: (service: Pick<TechnicianServiceReportItem, 'lineId' | 'description'>) => void;
}) {
  if (groups.length === 0) {
    return <p className="reports-empty">Nenhum serviço registrado no período.</p>;
  }

  return (
    <div className="reports-stack">
      {groups.map((group) => (
        <div key={group.technicianId} className="reports-group">
          <div className="reports-group__head">
            <span className="reports-group__title">{group.displayName}</span>
            <span className="reports-count-pill">
              {group.count} {group.count === 1 ? 'serviço' : 'serviços'}
            </span>
          </div>
          <div className="reports-table-wrap">
            <table className="reports-table" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Veículo</th>
                  <th>Placa</th>
                  <th>OS</th>
                  <th>Entrega</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {group.services.map((service) => {
                  const isDeleting = deletingLineId === service.lineId;
                  return (
                    <tr key={service.lineId}>
                      <td>{service.description || '—'}</td>
                      <td>{formatTechnicianServiceVehicleLabel(service)}</td>
                      <td className="reports-mono">{formatPlateDisplay(service.plate, blurPlates)}</td>
                      <td className="reports-mono">{formatTechnicianServiceOsLabel(service)}</td>
                      <td>{formatReportDeliveryDate(service.archivedAt)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="reports-section-actions" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => onOpenOrder(service.serviceOrderId)}
                            className="reports-btn reports-btn--soft apple-press"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Abrir OS
                          </button>
                          {canDelete && onDeleteService ? (
                            <button
                              type="button"
                              onClick={() => onDeleteService(service)}
                              disabled={isDeleting || deletingLineId != null}
                              title="Excluir do relatório"
                              aria-label={`Excluir serviço ${service.description || ''} do relatório`}
                              className="reports-btn reports-btn--ghost apple-press"
                            >
                              <Trash2 className={`h-3.5 w-3.5 ${isDeleting ? 'animate-pulse' : ''}`} />
                              Excluir
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
