import React, { useEffect, useMemo, useState } from "react";
import { Calculator, CheckCircle2, Printer, X, ArrowRightCircle } from 'lucide-react';
import { ModalPortal } from "./ui/ModalPortal";
import {
  budgetChronologicalNumber,
  budgetLastActivityMs,
  getServiceOrderBudgets,
  getServiceOrderById,
  getServiceOrderServiceTechnicians,
  getSystemUserTechnicians,
  isBudgetVerified,
  updateServiceOrderStatus,
  type SavedBudgetFromApi,
  type ServiceOrderDetail,
  type ServiceOrderUpdateActor,
  type SystemUserTechnician,
} from "../services/apiService";
import { buildBudgetServiceTechnicians } from "../utils/budgetServiceTechnicians";
import { printBudgetMechanicWithDetail, printBudgetWithDetail } from "../utils/budgetPrintWithDetail";
import { BudgetReadModalBody } from "./budget/BudgetReadModalBody";
import { BudgetVerifiedSeal } from "./budget/BudgetVerifiedSeal";
import { UnverifiedBudgetFrost } from "./budget/UnverifiedBudgetFrost";
import { BudgetApprovalModal } from "./budget/BudgetApprovalModal";
import {
  budgetReadFooterBtnClass,
  budgetReadModalBackdropClass,
  budgetReadModalBackdropStackedClass,
  budgetReadModalFooterClass,
  budgetReadModalHeaderClass,
  budgetReadModalScrollClass,
  budgetReadModalShellClass,
} from "./budget/budgetReadModalTheme";

import { DynamicPill } from './ui/DynamicPill';
import { useDeviceTypeOptional } from './ui/DeviceTypeContext';
export interface BudgetHubViewerModalProps {
  serviceOrderId: string;
  budgetId: string;
  onClose: () => void;
  canApproveBudgetItems?: boolean;
  actorOptions?: ServiceOrderUpdateActor;
  /** Use quando o modal abre sobre outro diálogo (ex.: detalhe da OS em relatórios). */
  stacked?: boolean;
  /** Embaça conteúdo se o orçamento ainda não foi verificado. */
  blurUnverifiedBudgets?: boolean;
}

export const BudgetHubViewerModal: React.FC<BudgetHubViewerModalProps> = ({
  serviceOrderId,
  budgetId,
  onClose,
  canApproveBudgetItems = false,
  actorOptions,
  stacked = false,
  blurUnverifiedBudgets = true,
}) => {
  const { deviceType } = useDeviceTypeOptional();
  const isRdaDesktop = deviceType === 'desktop';
  const [detail, setDetail] = useState<ServiceOrderDetail | null>(null);
  const [budgets, setBudgets] = useState<SavedBudgetFromApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [markingApproved, setMarkingApproved] = useState(false);
  const [serviceTechLines, setServiceTechLines] = useState<
    Awaited<ReturnType<typeof getServiceOrderServiceTechnicians>>["lines"]
  >([]);
  const [systemTechnicians, setSystemTechnicians] = useState<SystemUserTechnician[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);
    setBudgets([]);
    setServiceTechLines([]);
    void (async () => {
      try {
        const [d, list, techs] = await Promise.all([
          getServiceOrderById(serviceOrderId),
          getServiceOrderBudgets(serviceOrderId),
          getSystemUserTechnicians().catch(() => [] as SystemUserTechnician[]),
        ]);
        if (cancelled) return;
        setDetail(d);
        setBudgets(list);
        setSystemTechnicians(techs);
        if (d.order_type !== "module") {
          try {
            const tech = await getServiceOrderServiceTechnicians(serviceOrderId);
            if (!cancelled) setServiceTechLines(tech.lines);
          } catch {
            if (!cancelled) setServiceTechLines([]);
          }
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setError((e as Error)?.message ?? "Não foi possível carregar o orçamento.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [serviceOrderId, budgetId]);

  useEffect(() => {
    setApprovalOpen(false);
  }, [serviceOrderId, budgetId]);

  const budget = useMemo(
    () => budgets.find((b) => b.id === budgetId) ?? null,
    [budgets, budgetId]
  );

  const isModuleMode = detail?.order_type === "module";

  const serviceTechnicians = useMemo(() => {
    if (!budget || isModuleMode || serviceTechLines.length === 0) return undefined;
    return buildBudgetServiceTechnicians(serviceTechLines, budget.id, budget.services).map((t) => {
      if (!t) return null;
      const tech = systemTechnicians.find((x) => x.id === t.technicianId);
      return {
        name: t.name,
        accentColor: tech?.accent_color ?? null,
      };
    });
  }, [budget, isModuleMode, serviceTechLines, systemTechnicians]);

  const isVerified = budget ? isBudgetVerified(budget) : false;
  const mileageKm = detail?.mileage_km ?? null;

  const hasApprovedItems = useMemo(() => {
    if (!budget) return false;
    return (
      budget.services.some((s) => s.approved === true) || budget.parts.some((p) => p.approved === true)
    );
  }, [budget]);

  const canMarkOrderBudgetApproved =
    Boolean(detail) &&
    detail?.status === "AGUARDANDO_APROVACAO" &&
    hasApprovedItems &&
    canApproveBudgetItems;

  const handleMarkOrderBudgetApproved = async () => {
    if (!detail || !canMarkOrderBudgetApproved) return;
    if (
      !window.confirm(
        "Confirmar que o cliente aprovou o orçamento? A OS será movida para Orçamento aprovado."
      )
    ) {
      return;
    }
    setMarkingApproved(true);
    try {
      const updated = await updateServiceOrderStatus(serviceOrderId, "ORCAMENTO_APROVADO", actorOptions);
      setDetail((prev) => (prev ? { ...prev, status: updated.status } : prev));
      window.dispatchEvent(new CustomEvent("rda-patio-budgets-changed"));
    } catch (e: unknown) {
      alert((e as Error)?.message ?? "Não foi possível atualizar a etapa da OS.");
    } finally {
      setMarkingApproved(false);
    }
  };

  const backdropClass = stacked ? budgetReadModalBackdropStackedClass : budgetReadModalBackdropClass;
  const nativeClass = isRdaDesktop ? " rda-native-budget-view" : "";

  return (
    <ModalPortal>
      <div className={`${backdropClass}${nativeClass}${isRdaDesktop ? " rda-native-budget-view--overlay" : ""}`}>
        <div
          className={`${budgetReadModalShellClass}${nativeClass}${isRdaDesktop ? " rda-native-budget-view--shell" : ""}`}
          style={{ colorScheme: "light" }}
        >
          <div className={`${budgetReadModalHeaderClass}${isRdaDesktop ? " rda-native-budget-view__header" : ""}`}>
            <div className="min-w-0 flex-1 pr-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`text-lg font-bold text-slate-900${isRdaDesktop ? " rda-native-budget-view__title" : ""}`}>
                  {loading ? "Orçamento" : budget ? `Orçamento ${budgetChronologicalNumber(budgets, budget.id)}` : "Orçamento"}
                </h2>
                {!loading && budget && isVerified ? (
                  <BudgetVerifiedSeal
                    verifiedAt={budget.verifiedAt}
                    verifiedByName={budget.verifiedByName}
                  />
                ) : null}
              </div>
              {!loading && budget ? (
                <p className={`mt-0.5 text-sm font-medium text-slate-600${isRdaDesktop ? " rda-native-budget-view__meta" : ""}`}>
                  {new Date(budgetLastActivityMs(budget)).toLocaleDateString("pt-BR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              ) : null}
              {!loading && mileageKm ? (
                <p className={`mt-1 text-sm font-medium text-slate-600${isRdaDesktop ? " rda-native-budget-view__meta" : ""}`}>
                  <span className="font-semibold text-slate-800">Km</span> {mileageKm}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className={
                isRdaDesktop
                  ? "rda-native-modal__close"
                  : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-sky-100 hover:text-slate-900"
              }
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-slate-600">
                <DynamicPill size="lg" decorative />
                <p className="text-sm font-medium">Carregando orçamento…</p>
              </div>
            ) : error ? (
              <div className="p-6 text-sm font-medium text-red-700">{error}</div>
            ) : !budget ? (
              <div className="p-6 text-sm font-medium text-slate-700">Orçamento não encontrado.</div>
            ) : (
              <div className={`${budgetReadModalScrollClass}${isRdaDesktop ? " rda-native-budget-view__body" : ""}`}>
                <UnverifiedBudgetFrost active={blurUnverifiedBudgets && !isVerified} className="rounded-xl">
                  <BudgetReadModalBody
                    diagnosis={budget.diagnosis}
                    services={budget.services}
                    parts={budget.parts}
                    observations={budget.observations}
                    showInternalFields
                    serviceTechnicians={serviceTechnicians}
                  />
                </UnverifiedBudgetFrost>
              </div>
            )}

            {!loading && !error && budget ? (
              <div className={`${budgetReadModalFooterClass}${isRdaDesktop ? " rda-native-budget-view__footer" : ""}`}>
                <div className="flex min-w-0 flex-nowrap items-center justify-end gap-1 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => printBudgetWithDetail(budget, detail, { isModuleMode, mileageKm })}
                    className={`${budgetReadFooterBtnClass}${isRdaDesktop ? " rda-native-budget-view__btn" : ""}`}
                  >
                    <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Imprimir
                  </button>
                  <button
                    type="button"
                    onClick={() => printBudgetMechanicWithDetail(budget, detail, { isModuleMode, mileageKm })}
                    className={`${budgetReadFooterBtnClass}${isRdaDesktop ? " rda-native-budget-view__btn" : ""}`}
                  >
                    <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Via mecânico
                  </button>
                  {canApproveBudgetItems &&
                  (budget.services.length > 0 || budget.parts.length > 0) ? (
                    <button
                      type="button"
                      onClick={() => setApprovalOpen(true)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand-yellow/50 bg-brand-yellow/10 px-2 py-1.5 text-[11px] font-medium leading-none text-zinc-900 shadow-sm transition-colors hover:bg-brand-yellow/20 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-sm${isRdaDesktop ? " rda-native-budget-view__btn rda-native-budget-view__btn--accent" : ""}`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Aprovar itens
                    </button>
                  ) : null}
                  {canMarkOrderBudgetApproved ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkOrderBudgetApproved()}
                      disabled={markingApproved}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-orange-500/50 bg-orange-500 px-2 py-1.5 text-[11px] font-semibold leading-none text-white shadow-sm transition-colors hover:bg-orange-600 disabled:opacity-55 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-sm${isRdaDesktop ? " rda-native-budget-view__btn rda-native-budget-view__btn--primary" : ""}`}
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      {markingApproved ? "Atualizando…" : "Orçamento aprovado"}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <BudgetApprovalModal
        open={approvalOpen}
        budget={budget}
        serviceOrderId={serviceOrderId}
        onClose={() => setApprovalOpen(false)}
        onSaved={(updated) => {
          setBudgets((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        }}
        actorOptions={actorOptions}
        orderType={detail?.order_type === 'module' ? 'module' : 'vehicle'}
        headerIcon={<Calculator className="h-5 w-5" />}
      />
    </ModalPortal>
  );
};
