import React, { useMemo } from 'react';
import { Check, X } from 'lucide-react';
import type { BudgetPartFields } from '../../utils/budgetPartStock';
import type { BudgetServiceLine } from '../../services/apiService';
import { formatSuggestedValueBrl } from '../../utils/budgetServiceFields';
import { budgetHasExplicitApprovalDecisions, budgetReadRowClass } from '../../utils/budgetItemDisplay';
import { technicianAccentFlatClass } from '../../utils/technicianAccentStyles';
import { BudgetPartStockBadge } from '../ui/BudgetPartStockBadge';
import { BudgetServiceOutsourcedBadge } from '../ui/BudgetServiceOutsourcedBadge';
import { formatLaborLabel } from '../../utils/workshopLaborFormat';
import { budgetReadBodyTextClass, budgetReadSectionTitleClass } from './budgetReadModalTheme';

export type BudgetReadServiceTechnician = {
  name: string;
  /** Cor do perfil do técnico (blue, emerald, …). */
  accentColor?: string | null;
};

export type BudgetReadModalBodyProps = {
  diagnosis: string;
  services: BudgetServiceLine[];
  parts: BudgetPartFields[];
  observations: string;
  /** Exibe valor sugerido e flags internas (hub / orçamentista). */
  showInternalFields?: boolean;
  /** Técnico executor abaixo de cada serviço (fechamento da OS). */
  serviceTechnicians?: (BudgetReadServiceTechnician | null)[];
  /** @deprecated Use serviceTechnicians. */
  serviceTechnicianNames?: (string | null)[];
};

export const BudgetReadModalBody: React.FC<BudgetReadModalBodyProps> = ({
  diagnosis,
  services,
  parts,
  observations,
  showInternalFields = false,
  serviceTechnicians,
  serviceTechnicianNames,
}) => {
  const approvalContrast = useMemo(
    () => budgetHasExplicitApprovalDecisions(services, parts),
    [services, parts]
  );

  const techForIndex = (i: number): BudgetReadServiceTechnician | null => {
    const fromNew = serviceTechnicians?.[i];
    if (fromNew && fromNew.name.trim()) return fromNew;
    const legacy = (serviceTechnicianNames?.[i] ?? '').trim();
    return legacy ? { name: legacy } : null;
  };

  return (
    <div className="budget-read-body budget-read-body--zoom-out space-y-6">
      {diagnosis ? (
        <section className="budget-read-section">
          <h3 className={`${budgetReadSectionTitleClass} budget-read-section-title`}>Diagnóstico</h3>
          <div className={`${budgetReadBodyTextClass} budget-read-section-body whitespace-pre-wrap`}>{diagnosis}</div>
        </section>
      ) : null}
      {services.length > 0 ? (
        <section className="budget-read-section">
          <h3 className={`${budgetReadSectionTitleClass} budget-read-section-title`}>Serviços</h3>
          <ul className="budget-read-list list-none space-y-3 text-sm">
            {services.map((s, i) => {
              const tech = techForIndex(i);
              return (
                <li
                  key={i}
                  className={`budget-read-row text-slate-800 ${budgetReadRowClass(s.approved, 'paper', approvalContrast)}`}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    {s.approved === true ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Aprovado" />
                    ) : null}
                    {s.approved === false ? (
                      <X className="h-4 w-4 shrink-0 text-red-600" aria-label="Reprovado" />
                    ) : null}
                    {s.approved !== true && s.approved !== false ? (
                      <span className="h-4 w-4 shrink-0 font-bold text-slate-400" aria-label="Pendente">
                        —
                      </span>
                    ) : null}
                    <span className={approvalContrast && s.approved === true ? 'font-medium' : ''}>
                      {s.description}
                    </span>
                    {showInternalFields &&
                    s.suggested_value != null &&
                    Number.isFinite(Number(s.suggested_value)) ? (
                      <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-500/20 dark:text-violet-200">
                        Sugestão: {formatSuggestedValueBrl(Number(s.suggested_value))}
                      </span>
                    ) : null}
                    {s.outsourced ? <BudgetServiceOutsourcedBadge /> : null}
                    {s.labor_hours != null && Number.isFinite(Number(s.labor_hours)) ? (
                      <span className="text-[13px] font-semibold tabular-nums text-slate-600">
                        ({formatLaborLabel(Number(s.labor_hours))})
                      </span>
                    ) : null}
                  </div>
                  {tech ? (
                    <div className="mt-1.5 pl-6">
                      <span
                        className={`inline-flex max-w-full items-center truncate rounded-md px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide ${technicianAccentFlatClass(tech.accentColor)}`}
                      >
                        {tech.name}
                      </span>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {parts.length > 0 ? (
        <section className="budget-read-section">
          <h3 className={`${budgetReadSectionTitleClass} budget-read-section-title`}>Peças</h3>
          <ul className="budget-read-list space-y-2 text-sm">
            {parts.map((p, i) => (
              <li
                key={i}
                className={`budget-read-row flex items-center gap-2 text-slate-800 ${budgetReadRowClass(p.approved, 'paper', approvalContrast)}`}
              >
                {p.approved === true ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Aprovado" />
                ) : null}
                {p.approved === false ? (
                  <X className="h-4 w-4 shrink-0 text-red-600" aria-label="Reprovado" />
                ) : null}
                {p.approved !== true && p.approved !== false ? (
                  <span className="h-4 w-4 shrink-0 font-bold text-slate-400" aria-label="Pendente">
                    —
                  </span>
                ) : null}
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className={approvalContrast && p.approved === true ? 'font-semibold' : 'font-medium'}>
                    ({p.quantity}x) {p.description}
                  </span>
                  {p.fromStock ? <BudgetPartStockBadge /> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {observations ? (
        <section className="budget-read-section">
          <h3 className={`${budgetReadSectionTitleClass} budget-read-section-title`}>Observações</h3>
          <div className={`${budgetReadBodyTextClass} budget-read-section-body whitespace-pre-wrap`}>{observations}</div>
        </section>
      ) : null}
    </div>
  );
};
