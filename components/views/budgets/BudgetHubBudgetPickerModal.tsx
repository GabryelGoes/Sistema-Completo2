import React, { useMemo } from 'react';
import { ChevronRight, X } from 'lucide-react';
import {
  budgetChronologicalNumber,
  type PatioVehicleBudgetAggregateItem,
} from '../../../services/apiService';
import { ModalPortal } from '../../ui/ModalPortal';
import { MercosulPlateMockup } from '../../ui/MercosulPlateMockup';
import { UnverifiedBudgetFrost } from '../../budget/UnverifiedBudgetFrost';
import { useDeviceTypeOptional } from '../../ui/DeviceTypeContext';
import type { VehicleBudgetGroup } from '../../../utils/budgetsHubViews';

function formatBudgetCreated(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function budgetPreviewText(row: PatioVehicleBudgetAggregateItem): string {
  const diagnosis = (row.diagnosisPreview ?? '').trim();
  if (diagnosis) return diagnosis.slice(0, 80);
  const name = (row.cardName ?? '').trim();
  if (name) return name.slice(0, 80);
  return 'Orçamento';
}

export type BudgetHubBudgetPickerModalProps = {
  open: boolean;
  group: VehicleBudgetGroup | null;
  blurPlates?: boolean;
  blurUnverifiedBudgets?: boolean;
  onClose: () => void;
  onOpenBudget: (serviceOrderId: string, budgetId: string) => void;
};

/**
 * Modal compacto: lista os orçamentos do veículo/OS para o usuário escolher qual abrir.
 * Prévia alinhada à lista do modal do veículo.
 */
export function BudgetHubBudgetPickerModal({
  open,
  group,
  blurPlates = false,
  blurUnverifiedBudgets = true,
  onClose,
  onOpenBudget,
}: BudgetHubBudgetPickerModalProps) {
  const { deviceType } = useDeviceTypeOptional();
  const isDesktop = deviceType === 'desktop';

  const items = useMemo(() => {
    if (!group) return [] as PatioVehicleBudgetAggregateItem[];
    return [...group.items].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [group]);

  if (!open || !group) return null;

  const head = group.head;
  const isLab = head.orderType === 'module';
  const model =
    (head.vehicleModel ?? '').trim() ||
    (isLab ? (head.moduleIdentification ?? '').trim() || 'Módulo' : 'Veículo');
  const plate = (head.plate ?? '').trim() || '---';
  const moduleId = (head.moduleIdentification ?? head.vehicleModel ?? '').trim() || '—';
  const chrono = items.map((x) => ({ id: x.budgetId, createdAt: x.createdAt }));
  const countLabel = `${items.length} orçamento${items.length !== 1 ? 's' : ''}`;
  const metaLabel = head.osNumber != null ? `OS #${head.osNumber} · ${countLabel}` : countLabel;

  const identity = (
    <div className="budget-picker-identity">
      <div className="budget-picker-identity__row">
        <p className="budget-picker-identity__model">{model}</p>
        {!isLab ? (
          <MercosulPlateMockup plate={plate} blurPlates={blurPlates} size="cardCompact" />
        ) : (
          <span className="budget-picker-identity__module">{moduleId}</span>
        )}
      </div>
      <p className="budget-picker-identity__meta">{metaLabel}</p>
    </div>
  );

  const list =
    items.length === 0 ? (
      <p className="budget-picker-empty">Nenhum orçamento neste veículo.</p>
    ) : (
      <ul className="budget-picker-group">
        {items.map((row) => {
          const budgetNum = budgetChronologicalNumber(chrono, row.budgetId);
          const preview = budgetPreviewText(row);
          const services = row.servicesCount ?? 0;
          const parts = row.partsCount ?? 0;
          const frostActive = blurUnverifiedBudgets && !row.isVerified;
          return (
            <li key={row.budgetId}>
              <UnverifiedBudgetFrost active={frostActive} className="budget-picker-frost">
                <button
                  type="button"
                  onClick={() => {
                    onOpenBudget(row.serviceOrderId, row.budgetId);
                    onClose();
                  }}
                  className="budget-picker-row"
                >
                  <div className="budget-picker-row__body">
                    <div className="budget-picker-row__head">
                      <span className="budget-picker-row__title">Orçamento {budgetNum}</span>
                      {row.isVerified ? (
                        <span
                          className="budget-picker-row__status is-verified"
                          title={
                            row.verifiedByName
                              ? `Verificado por ${row.verifiedByName}${row.verifiedAt ? ` · ${formatBudgetCreated(row.verifiedAt)}` : ''}`
                              : undefined
                          }
                        >
                          Verificado
                        </span>
                      ) : (
                        <span className="budget-picker-row__status">Aguardando</span>
                      )}
                    </div>
                    <p className="budget-picker-row__preview">{preview}</p>
                    <span className="budget-picker-row__meta">
                      {services} serviço{services !== 1 ? 's' : ''} · {parts} peça{parts !== 1 ? 's' : ''}
                      {' · '}
                      {formatBudgetCreated(row.createdAt)}
                    </span>
                  </div>
                  <ChevronRight className="budget-picker-row__chevron" strokeWidth={2.2} aria-hidden />
                </button>
              </UnverifiedBudgetFrost>
            </li>
          );
        })}
      </ul>
    );

  if (isDesktop) {
    return (
      <ModalPortal>
        <div
          className="rda-native-overlay rda-native-budget-picker-overlay"
          role="presentation"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-hub-picker-title"
            className="rda-native-modal budget-picker-modal-shell rda-native-budget-picker"
            style={{ ['--rda-modal-width' as string]: '440px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="rda-native-modal__header">
              <h2 id="budget-hub-picker-title" className="rda-native-modal__title">
                Escolher orçamento
              </h2>
              <button type="button" className="rda-native-modal__close" onClick={onClose} aria-label="Fechar">
                <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
              </button>
            </header>
            <div className="rda-native-modal__body budget-picker-modal-scroll rda-native-budget-picker__body">
              {identity}
              {list}
            </div>
          </div>
        </div>
      </ModalPortal>
    );
  }

  return (
    <ModalPortal>
      <div className="budget-picker-touch-overlay" role="presentation" onClick={onClose}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-hub-picker-title"
          className="budget-picker-modal-shell budget-picker-touch"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="budget-picker-touch__header">
            <h2 id="budget-hub-picker-title" className="budget-picker-touch__title">
              Escolher orçamento
            </h2>
            <button
              type="button"
              className="budget-picker-touch__close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden />
            </button>
          </header>
          <div className="budget-picker-modal-scroll budget-picker-touch__body">
            {identity}
            {list}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
