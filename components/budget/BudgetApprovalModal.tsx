import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { BudgetPartStockBadge } from '../ui/BudgetPartStockBadge';
import { BudgetServiceOutsourcedBadge } from '../ui/BudgetServiceOutsourcedBadge';
import type { BudgetPartFields } from '../../utils/budgetPartStock';
import { formatLaborLabel } from '../../utils/workshopLaborFormat';
import {
  updateServiceOrderBudget,
  type SavedBudgetFromApi,
  type ServiceOrderUpdateActor,
} from '../../services/apiService';
import { patioOsSecModalPcClass, usePatioOsPcLayout } from '../patio/PatioOsPcLayoutContext';
import { useDeviceTypeOptional } from '../ui/DeviceTypeContext';
import { RdaNativeButton } from '../rdaNative';

export type BudgetApprovalModalBudget = {
  id: string;
  cardName: string;
  diagnosis: string;
  services: {
    description: string;
    approved?: boolean;
    labor_hours?: number | null;
    outsourced?: boolean;
    suggested_value?: number | null;
    lab_preset_id?: string | null;
    pre_approved?: boolean;
    source?: string;
    line_observations?: string;
  }[];
  parts: BudgetPartFields[];
  observations: string;
};

export type BudgetApprovalModalProps = {
  open: boolean;
  budget: BudgetApprovalModalBudget | null;
  serviceOrderId: string;
  onClose: () => void;
  onSaved: (updated: SavedBudgetFromApi) => void;
  actorOptions?: ServiceOrderUpdateActor;
  headerIcon?: React.ReactNode;
  /** Exige ao menos um item aprovado antes de salvar (ex.: mudança para etapa Orçamento aprovado). */
  requireAtLeastOneApproved?: boolean;
  /** Texto de apoio quando `requireAtLeastOneApproved` (substitui o hint padrão). */
  gateHint?: string;
  /** Origem da OS (banners Pátio vs Laboratório). */
  orderType?: 'vehicle' | 'module' | null;
};

function ApprovalCheck({ checked, compact }: { checked: boolean; compact: boolean }) {
  return (
    <span
      className={`budget-approval-check${compact ? ' budget-approval-check--compact' : ''}${
        checked ? ' is-on' : ''
      }`}
      aria-hidden
    >
      <svg className="budget-approval-check__mark" viewBox="0 0 16 16" fill="none">
        <path
          d="M3.15 8.2 6.45 11.4 12.85 4.45"
          stroke="currentColor"
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export const BudgetApprovalModal: React.FC<BudgetApprovalModalProps> = ({
  open,
  budget,
  serviceOrderId,
  onClose,
  onSaved,
  actorOptions,
  requireAtLeastOneApproved = false,
  gateHint,
  orderType = null,
}) => {
  const patioOsPcLayout = usePatioOsPcLayout();
  const { deviceType } = useDeviceTypeOptional();
  const isDesktop = deviceType === 'desktop';
  const [approvalServices, setApprovalServices] = useState<boolean[]>([]);
  const [approvalParts, setApprovalParts] = useState<boolean[]>([]);
  const [saving, setSaving] = useState(false);
  const [checksLive, setChecksLive] = useState(false);

  useEffect(() => {
    if (!open || !budget) {
      setApprovalServices([]);
      setApprovalParts([]);
      setChecksLive(false);
      return;
    }
    setApprovalServices(budget.services.map((s) => s.approved === true));
    setApprovalParts(budget.parts.map((p) => p.approved === true));
    setChecksLive(false);
    const frame = window.requestAnimationFrame(() => setChecksLive(true));
    return () => window.cancelAnimationFrame(frame);
  }, [open, budget?.id]);

  const approvedCount = useMemo(() => {
    const s = approvalServices.filter(Boolean).length;
    const p = approvalParts.filter(Boolean).length;
    return { services: s, parts: p, total: s + p };
  }, [approvalServices, approvalParts]);

  if (!open || !budget) return null;

  const hasAtLeastOneApproved = approvedCount.total > 0;
  const totalItems = budget.services.length + budget.parts.length;
  const saveLabel = saving
    ? 'Salvando…'
    : requireAtLeastOneApproved
      ? 'Aprovar e mudar etapa'
      : 'Salvar';
  const saveDisabled = saving || (requireAtLeastOneApproved && !hasAtLeastOneApproved);
  const checksLiveClass = checksLive ? ' is-checks-live' : '';

  const handleSave = async () => {
    if (requireAtLeastOneApproved && !hasAtLeastOneApproved) {
      alert('Aprove pelo menos um serviço ou peça para continuar.');
      return;
    }
    setSaving(true);
    try {
      // Só altera `approved` — não reescreve campos opcionais (evita invalidar verificação
      // por diferença null vs ausente na assinatura de conteúdo).
      const services = budget.services.map((s, i) => ({
        ...s,
        approved: approvalServices[i] ?? false,
      }));
      const parts = budget.parts.map((p, i) => ({
        ...p,
        approved: approvalParts[i] ?? false,
      }));
      const updated = await updateServiceOrderBudget(
        serviceOrderId,
        budget.id,
        {
          cardName: budget.cardName,
          diagnosis: budget.diagnosis,
          services,
          parts,
          observations: budget.observations,
        },
        actorOptions
      );
      onSaved(updated);
      onClose();
      const approvedItemsCount =
        services.filter((s) => s.approved === true).length +
        parts.filter((p) => p.approved === true).length;
      const authorName =
        (typeof actorOptions?.actorDisplayName === 'string' && actorOptions.actorDisplayName.trim()) ||
        (typeof actorOptions?.actorTechnicianName === 'string' && actorOptions.actorTechnicianName.trim()) ||
        null;
      window.dispatchEvent(
        new CustomEvent('rda-budget-items-approved', {
          detail: {
            serviceOrderId,
            budgetId: budget.id,
            cardName: budget.cardName,
            approvedItemsCount,
            authorName,
            orderType: orderType === 'module' ? 'module' : orderType === 'vehicle' ? 'vehicle' : null,
          },
        })
      );
      window.dispatchEvent(new CustomEvent('rda-patio-budgets-changed'));
    } catch (err: unknown) {
      alert((err as Error)?.message ?? 'Erro ao salvar aprovação.');
    } finally {
      setSaving(false);
    }
  };

  const approveAll = () => {
    setApprovalServices(budget.services.map(() => true));
    setApprovalParts(budget.parts.map(() => true));
  };

  const rejectAll = () => {
    setApprovalServices(budget.services.map(() => false));
    setApprovalParts(budget.parts.map(() => false));
  };

  const toggleService = (index: number) => {
    setApprovalServices((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  const togglePart = (index: number) => {
    setApprovalParts((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  const toolbar =
    totalItems > 0 ? (
      <div className="budget-approval-toolbar">
        <p className="budget-approval-count">
          {approvedCount.total} de {totalItems} aprovado{approvedCount.total === 1 ? '' : 's'}
        </p>
        <div className="budget-approval-toolbar__actions">
          <button type="button" className="budget-approval-text-btn" onClick={approveAll}>
            Aprovar todos
          </button>
          <button type="button" className="budget-approval-text-btn" onClick={rejectAll}>
            Reprovar todos
          </button>
        </div>
      </div>
    ) : null;

  const lists = (
    <>
      {budget.services.length > 0 ? (
        <section className="budget-approval-section">
          <div className="budget-approval-section__head">
            <h3 className="budget-approval-section__title">Serviços</h3>
            <span className="budget-approval-section__meta">
              {approvedCount.services}/{budget.services.length}
            </span>
          </div>
          <ul className="budget-approval-group">
            {budget.services.map((s, i) => {
              const on = approvalServices[i] === true;
              return (
                <li key={i}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${on ? 'Reprovar' : 'Aprovar'} serviço ${i + 1}`}
                    className={`budget-approval-row${on ? ' is-approved' : ''}`}
                    onClick={() => toggleService(i)}
                  >
                    <ApprovalCheck compact={isDesktop} checked={on} />
                    <div className="budget-approval-row__body">
                      <span className="budget-approval-row__title">
                        <span className="budget-approval-row__name">{s.description}</span>
                        {s.outsourced ? <BudgetServiceOutsourcedBadge className="shrink-0" /> : null}
                      </span>
                      {s.labor_hours != null && Number.isFinite(Number(s.labor_hours)) ? (
                        <span className="budget-approval-row__sub">{formatLaborLabel(Number(s.labor_hours))}</span>
                      ) : null}
                    </div>
                    <span className={`budget-approval-status${on ? ' is-approved' : ''}`}>
                      {on ? 'Aprovado' : 'Reprovado'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {budget.parts.length > 0 ? (
        <section className="budget-approval-section">
          <div className="budget-approval-section__head">
            <h3 className="budget-approval-section__title">Peças</h3>
            <span className="budget-approval-section__meta">
              {approvedCount.parts}/{budget.parts.length}
            </span>
          </div>
          <ul className="budget-approval-group">
            {budget.parts.map((p, i) => {
              const on = approvalParts[i] === true;
              return (
                <li key={i}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${on ? 'Reprovar' : 'Aprovar'} peça ${i + 1}`}
                    className={`budget-approval-row${on ? ' is-approved' : ''}`}
                    onClick={() => togglePart(i)}
                  >
                    <ApprovalCheck compact={isDesktop} checked={on} />
                    <div className="budget-approval-row__body">
                      <span className="budget-approval-row__title">
                        <span className="budget-approval-row__name">
                          <span className="budget-approval-row__qty">({p.quantity}x)</span> {p.description}
                        </span>
                        {p.fromStock ? <BudgetPartStockBadge className="shrink-0" /> : null}
                      </span>
                    </div>
                    <span className={`budget-approval-status${on ? ' is-approved' : ''}`}>
                      {on ? 'Aprovado' : 'Reprovado'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {totalItems === 0 ? (
        <p className="budget-approval-empty">Este orçamento não tem serviços nem peças para aprovar.</p>
      ) : null}
    </>
  );

  if (isDesktop) {
    return (
      <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            patioOsPcLayout,
            'rda-native-overlay rda-native-budget-approval-overlay patio-os-sec-overlay'
          )}
          data-patio-os-sec-role={patioOsPcLayout ? 'overlay' : undefined}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-approval-title"
            className={patioOsSecModalPcClass(
              patioOsPcLayout,
              `rda-native-modal budget-approval-modal-shell rda-native-budget-approval patio-os-sec-shell${checksLiveClass}`
            )}
            data-patio-os-sec-role={patioOsPcLayout ? 'shell' : undefined}
            style={{ ['--rda-modal-width' as string]: '720px' }}
          >
            <header className="rda-native-modal__header patio-os-sec-header">
              <h2 id="budget-approval-title" className="rda-native-modal__title patio-os-sec-title">
                Aprovar orçamento
              </h2>
              <button type="button" className="rda-native-modal__close" onClick={onClose} aria-label="Fechar">
                <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
              </button>
            </header>

            <div className="rda-native-modal__body budget-approval-modal-scroll patio-os-sec-body rda-native-budget-approval__body">
              {gateHint ? <p className="budget-approval-hint">{gateHint}</p> : null}
              {toolbar}
              {lists}
            </div>

            <footer className="rda-native-modal__footer patio-os-sec-footer">
              <div className="rda-native-form-actions">
                <RdaNativeButton variant="secondary" formSized onClick={onClose} disabled={saving}>
                  Cancelar
                </RdaNativeButton>
                <RdaNativeButton
                  variant="primary"
                  formSized={!requireAtLeastOneApproved}
                  className="rda-native-budget-approval__save"
                  onClick={() => void handleSave()}
                  disabled={saveDisabled}
                  aria-busy={saving || undefined}
                >
                  {saveLabel}
                </RdaNativeButton>
              </div>
            </footer>
          </div>
        </div>
      </ModalPortal>
    );
  }

  return (
    <ModalPortal>
      <div className="budget-approval-touch-overlay" role="presentation">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-approval-title"
          className={`budget-approval-modal-shell budget-approval-touch${checksLiveClass}`}
        >
          <header className="budget-approval-touch__header">
            <h2 id="budget-approval-title" className="budget-approval-touch__title">
              Aprovar orçamento
            </h2>
            <button
              type="button"
              className="budget-approval-touch__close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden />
            </button>
          </header>

          <div className="budget-approval-modal-scroll budget-approval-touch__body">
            {gateHint ? <p className="budget-approval-hint">{gateHint}</p> : null}
            {toolbar}
            {lists}
          </div>

          <footer className="budget-approval-touch__footer">
            <button type="button" className="budget-approval-touch__cancel" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button
              type="button"
              className="budget-approval-touch__save"
              onClick={() => void handleSave()}
              disabled={saveDisabled}
              aria-busy={saving || undefined}
            >
              {saveLabel}
            </button>
          </footer>
        </div>
      </div>
    </ModalPortal>
  );
};
