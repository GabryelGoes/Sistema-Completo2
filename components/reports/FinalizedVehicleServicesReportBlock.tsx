import React from 'react';
import { ExternalLink, Trash2, User } from 'lucide-react';
import type { TechnicianServiceReportItem } from '../../services/apiService';
import type { FinalizedVehicleReportGroup } from '../../utils/workshopReports';
import {
  formatFinalizedVehicleTitle,
  formatPlateDisplay,
} from '../../utils/workshopReports';

function formatDeliveryLabel(archivedAt: string | null, orderStatus: string): string {
  if (archivedAt) {
    try {
      return new Date(archivedAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '—';
    }
  }
  if (orderStatus === 'FINALIZADO') return 'Finalizado (não arquivado)';
  return '—';
}

export function FinalizedVehicleServicesReportBlock({
  groups,
  blurPlates,
  onOpenOrder,
  canDelete = false,
  deletingLineId = null,
  onDeleteService,
}: {
  groups: FinalizedVehicleReportGroup[];
  blurPlates: boolean;
  onOpenOrder: (serviceOrderId: string) => void;
  canDelete?: boolean;
  deletingLineId?: string | null;
  onDeleteService?: (service: Pick<TechnicianServiceReportItem, 'lineId' | 'description'>) => void;
}) {
  if (groups.length === 0) {
    return (
      <p className="reports-empty">
        Nenhum veículo entregue ou finalizado com serviços registrados neste período.
      </p>
    );
  }

  return (
    <div className="reports-stack">
      {groups.map((group) => {
        const title = formatFinalizedVehicleTitle(group);
        const plate = formatPlateDisplay(group.plate, blurPlates);
        const osLabel =
          group.osNumber != null && Number.isFinite(group.osNumber)
            ? `#${group.osNumber}`
            : group.serviceOrderId.slice(0, 8).toUpperCase();
        const delivery = formatDeliveryLabel(group.archivedAt, group.orderStatus);

        return (
          <article key={group.serviceOrderId} className="reports-vehicle">
            <header className="reports-vehicle__head">
              <div className="min-w-0">
                <p className="reports-vehicle__title">{title}</p>
                <div className="reports-vehicle__meta">
                  <span className="reports-mono">{plate}</span>
                  <span>OS {osLabel}</span>
                  <span>
                    Entrega: <strong>{delivery}</strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenOrder(group.serviceOrderId)}
                className="reports-btn reports-btn--soft apple-press"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir OS e orçamentos
              </button>
            </header>

            <div className="reports-vehicle__body">
              <p className="reports-vehicle__services-label">
                Serviços executados ({group.services.length})
              </p>
              <ul className="reports-vehicle__list">
                {group.services.map((svc) => {
                  const isDeleting = deletingLineId === svc.lineId;
                  return (
                    <li key={svc.lineId} className="reports-vehicle__item">
                      <p className="min-w-0 flex-1 text-[14px] font-medium leading-snug">
                        {svc.description || '—'}
                      </p>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <span className="reports-tech-chip">
                          <User className="h-3.5 w-3.5 opacity-80" />
                          {svc.technicianName || 'Técnico'}
                        </span>
                        {canDelete && onDeleteService ? (
                          <button
                            type="button"
                            onClick={() => onDeleteService(svc)}
                            disabled={isDeleting || deletingLineId != null}
                            title="Excluir do relatório"
                            aria-label={`Excluir serviço ${svc.description || ''} do relatório`}
                            className="reports-btn reports-btn--ghost apple-press"
                          >
                            <Trash2 className={`h-3.5 w-3.5 ${isDeleting ? 'animate-pulse' : ''}`} />
                            Excluir
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
}
