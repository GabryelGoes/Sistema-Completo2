import React, { useMemo } from 'react';
import { Eye } from 'lucide-react';
import type { BoardCard } from '../../types';
import { parsePatioCardTitle } from '../../utils/patioCardTitle';
import { labProductDisplayLabel, moduleVehicleKindLabel } from '../../utils/moduleMetadata';
import { capitalizeFirst } from '../../utils/personNameFormat';
import { MercosulPlateMockup } from '../ui/MercosulPlateMockup';

/** Data no formato xx/xx/xxxx. */
function formatArchivedDate(iso: string | null | undefined): string {
  if (!iso?.trim()) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

/** Cor do nome do técnico (accent do perfil), sem fundo/ícone. */
export function technicianAccentTextClass(accent: string | null | undefined): string {
  const c = (accent || '').toLowerCase().trim();
  const map: Record<string, string> = {
    blue: 'text-blue-600 dark:text-blue-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    violet: 'text-violet-600 dark:text-violet-400',
    amber: 'text-amber-600 dark:text-amber-400',
    rose: 'text-rose-600 dark:text-rose-400',
    cyan: 'text-cyan-600 dark:text-cyan-400',
    orange: 'text-orange-600 dark:text-orange-400',
    zinc: 'text-zinc-600 dark:text-zinc-400',
  };
  return map[c] ?? 'text-zinc-600 dark:text-zinc-400';
}

export type ArchivedHistoryListaBoardProps = {
  cards: BoardCard[];
  isModuleMode: boolean;
  blurPlates?: boolean;
  onOpenCard: (card: BoardCard) => void;
  /** Accent color do técnico (ex.: blue, emerald) a partir do member id / nome. */
  resolveTechnicianAccent?: (memberId: string | null | undefined, fullName: string) => string | null;
  /** Banner opcional (ex.: fallback de busca). */
  banner?: React.ReactNode;
};

/**
 * Lista tabular de veículos/módulos arquivados — largura total, sem scroll horizontal.
 * Ordem: mais recentemente arquivado no topo.
 * Colunas (veículo): OS · Veículo · Cliente · Técnico · Arquivado · Placa · (garantia) · ação
 */
export function ArchivedHistoryListaBoard({
  cards,
  isModuleMode,
  blurPlates = false,
  onOpenCard,
  resolveTechnicianAccent,
  banner,
}: ArchivedHistoryListaBoardProps) {
  const sorted = useMemo(
    () =>
      [...cards].sort((a, b) => {
        const ta = a.dateLastActivity ? new Date(a.dateLastActivity).getTime() : 0;
        const tb = b.dateLastActivity ? new Date(b.dateLastActivity).getTime() : 0;
        const aOk = Number.isNaN(ta) ? 0 : ta;
        const bOk = Number.isNaN(tb) ? 0 : tb;
        if (bOk !== aOk) return bOk - aOk;
        return (b.osNumber ?? 0) - (a.osNumber ?? 0);
      }),
    [cards]
  );

  const columns = isModuleMode
    ? [
        { key: 'os', label: 'OS', className: 'w-[4.25rem]' },
        { key: 'peca', label: 'Peça', className: 'min-w-0 w-[20%]' },
        { key: 'cliente', label: 'Cliente', className: 'min-w-0 w-[16%]' },
        { key: 'tech', label: 'Técnico', className: 'min-w-0 w-[13%]' },
        { key: 'arch', label: 'Arquivado', className: 'w-[6.5rem]' },
        { key: 'id', label: 'Identificação', className: 'min-w-0 w-[12%]' },
        { key: 'tag', label: '', className: 'w-[4.25rem]' },
        { key: 'act', label: '', className: 'w-[2.75rem] text-right' },
      ]
    : [
        { key: 'os', label: 'OS', className: 'w-[4.25rem]' },
        { key: 'veiculo', label: 'Veículo', className: 'min-w-0 w-[20%]' },
        { key: 'cliente', label: 'Cliente', className: 'min-w-0 w-[16%]' },
        { key: 'tech', label: 'Técnico', className: 'min-w-0 w-[13%]' },
        { key: 'arch', label: 'Arquivado', className: 'w-[6.5rem]' },
        { key: 'placa', label: 'Placa', className: 'w-[6.5rem]' },
        { key: 'tag', label: '', className: 'w-[4.25rem]' },
        { key: 'act', label: '', className: 'w-[2.75rem] text-right' },
      ];

  const cellPad = 'px-2 py-3 sm:px-2.5';

  return (
    <div className="min-w-0 w-full">
      {banner ? <div className="mb-2.5">{banner}</div> : null}
      <div className="w-full min-w-0 overflow-hidden rounded-[1.15rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none">
        <table className="w-full table-fixed border-collapse text-left">
          <thead className="sticky top-0 z-20">
            <tr className="border-b border-zinc-200/80 dark:border-white/[0.08]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`bg-white/95 px-2 py-2.5 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400 backdrop-blur-md dark:bg-zinc-950/90 dark:text-zinc-500 sm:px-2.5 ${col.className}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((card, rowIndex) => {
              const title = parsePatioCardTitle(card.name);
              const vehicle =
                [card.vehicleBrand, title.vehicle].filter(Boolean).join(' ').trim() ||
                title.vehicle ||
                '—';
              const customer = title.customer || '—';
              const plateOrModule = (title.plateOrModule || card.moduleIdentification || '').trim();
              const tech = card.members?.[0]?.fullName?.trim() || '';
              const techId = card.members?.[0]?.id ?? null;
              const techAccent = tech
                ? resolveTechnicianAccent?.(techId, tech) ?? null
                : null;
              const techClass = technicianAccentTextClass(techAccent);
              const garantia = card.garantiaTag === true;
              const isStripe = rowIndex % 2 === 1;
              const partLabel = isModuleMode
                ? labProductDisplayLabel(card.moduleKind, card.moduleProductOther)
                : null;
              const vehicleKind = isModuleMode ? moduleVehicleKindLabel(card.moduleVehicleKind) : null;

              return (
                <tr
                  key={card.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => onOpenCard(card)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    onOpenCard(card);
                  }}
                  className={`group cursor-pointer border-b border-zinc-100/90 transition-colors last:border-b-0 hover:bg-zinc-200/60 dark:border-white/[0.05] dark:hover:bg-white/[0.1] ${
                    garantia
                      ? isStripe
                        ? 'bg-red-50/90 dark:bg-red-950/25'
                        : 'bg-red-50/50 dark:bg-red-950/15'
                      : isStripe
                        ? 'bg-zinc-200/85 dark:bg-black/40'
                        : 'bg-white dark:bg-white/[0.035]'
                  }`}
                >
                  <td className={cellPad}>
                    <span className="inline-flex items-center rounded-md bg-zinc-950 px-1.5 py-0.5 text-[11px] font-black tabular-nums text-white dark:bg-white dark:text-zinc-950">
                      {card.osNumber != null ? `#${card.osNumber}` : '—'}
                    </span>
                  </td>

                  {isModuleMode ? (
                    <td className={`min-w-0 ${cellPad}`}>
                      <span className="block truncate text-[13px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white">
                        {partLabel && partLabel !== '—' ? partLabel : vehicle}
                      </span>
                      {vehicleKind && vehicleKind !== '—' ? (
                        <span className="mt-0.5 block truncate text-[11px] text-violet-700 dark:text-violet-300">
                          {vehicleKind}
                        </span>
                      ) : null}
                    </td>
                  ) : (
                    <td className={`min-w-0 ${cellPad}`}>
                      <span className="block truncate text-[13px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white">
                        {vehicle}
                      </span>
                    </td>
                  )}

                  <td className={`min-w-0 ${cellPad}`}>
                    <span className="block truncate text-[12.5px] font-medium text-zinc-800 dark:text-zinc-200">
                      {customer}
                    </span>
                  </td>
                  <td className={`min-w-0 ${cellPad}`}>
                    <span
                      className={`block truncate text-[12.5px] font-semibold ${
                        tech ? techClass : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {tech ? capitalizeFirst(tech) : 'Sem técnico'}
                    </span>
                  </td>
                  <td className={cellPad}>
                    <span className="block whitespace-nowrap text-[12px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                      {formatArchivedDate(card.dateLastActivity)}
                    </span>
                  </td>

                  {isModuleMode ? (
                    <td className={`min-w-0 ${cellPad}`}>
                      <span className="block truncate font-mono text-[12px] font-semibold tracking-wide text-zinc-900 dark:text-white">
                        {plateOrModule || '—'}
                      </span>
                    </td>
                  ) : (
                    <td className={cellPad}>
                      {plateOrModule ? (
                        <div className="flex items-center">
                          <MercosulPlateMockup
                            plate={plateOrModule}
                            blurPlates={blurPlates}
                            size="list"
                          />
                        </div>
                      ) : (
                        <span className="text-[12px] text-zinc-400">—</span>
                      )}
                    </td>
                  )}

                  <td className={cellPad}>
                    {garantia ? (
                      <span className="inline-flex rounded-md border border-red-600 bg-red-600 px-1.5 py-[0.15rem] text-[9px] font-bold uppercase tracking-wide text-white">
                        Garantia
                      </span>
                    ) : null}
                  </td>

                  <td className={`${cellPad} text-right`}>
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[0.75rem] border-0 bg-zinc-100/90 text-[#007AFF] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_6px_14px_-12px_rgba(0,0,0,0.28)] dark:bg-white/[0.09] dark:text-[#64B5FF]"
                      title={isModuleMode ? 'Visualizar OS do módulo' : 'Visualizar OS completa'}
                      aria-hidden
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2.4} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
