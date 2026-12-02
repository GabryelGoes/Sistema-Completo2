import React, { useMemo } from 'react';
import { Eye, Wrench } from 'lucide-react';
import type { BoardCard } from '../../types';
import { parsePatioCardTitle } from '../../utils/patioCardTitle';
import { labProductDisplayLabel, moduleVehicleKindLabel } from '../../utils/moduleMetadata';
import { capitalizeFirst } from '../../utils/personNameFormat';
import { MercosulPlateMockup } from '../ui/MercosulPlateMockup';

function formatArchivedWhen(iso: string | null | undefined): string {
  if (!iso?.trim()) return '—';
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

export type ArchivedHistoryListaBoardProps = {
  cards: BoardCard[];
  isModuleMode: boolean;
  blurPlates?: boolean;
  onOpenCard: (card: BoardCard) => void;
  /** Banner opcional (ex.: fallback de busca). */
  banner?: React.ReactNode;
};

/**
 * Lista tabular de veículos/módulos arquivados — mesmo ritmo visual da lista do Lab.
 * Ordenação: mais recentemente arquivado (`dateLastActivity`) no topo.
 */
export function ArchivedHistoryListaBoard({
  cards,
  isModuleMode,
  blurPlates = false,
  onOpenCard,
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
        { key: 'os', label: 'OS', className: 'w-[5.5rem]' },
        { key: 'id', label: 'Identificação', className: 'min-w-[9rem]' },
        { key: 'peca', label: 'Peça / Produto', className: 'min-w-[12rem]' },
        { key: 'cliente', label: 'Cliente', className: 'min-w-[11rem]' },
        { key: 'tech', label: 'Técnico', className: 'min-w-[9rem]' },
        { key: 'arch', label: 'Arquivado', className: 'min-w-[10rem]' },
        { key: 'act', label: '', className: 'w-[3.25rem] text-right' },
      ]
    : [
        { key: 'os', label: 'OS', className: 'w-[5.5rem]' },
        { key: 'placa', label: 'Placa', className: 'min-w-[8.5rem]' },
        { key: 'veiculo', label: 'Veículo', className: 'min-w-[13rem]' },
        { key: 'cliente', label: 'Cliente', className: 'min-w-[11rem]' },
        { key: 'tech', label: 'Técnico', className: 'min-w-[9rem]' },
        { key: 'arch', label: 'Arquivado', className: 'min-w-[10rem]' },
        { key: 'act', label: '', className: 'w-[3.25rem] text-right' },
      ];

  return (
    <div className="min-w-0 w-full">
      {banner ? <div className="mb-3">{banner}</div> : null}
      <div
        className="w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-[1.35rem] border border-zinc-200/70 bg-white/70 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.18)] custom-scrollbar dark:border-white/[0.08] dark:bg-zinc-950/45 dark:shadow-none [-webkit-overflow-scrolling:touch]"
      >
        <table className="w-full min-w-[56rem] border-collapse text-left">
          <thead className="sticky top-0 z-20">
            <tr className="border-b border-zinc-200/80 dark:border-white/[0.08]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`bg-white/95 px-3 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 backdrop-blur-md dark:bg-zinc-950/90 dark:text-zinc-500 sm:px-4 ${col.className}`}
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
                  <td className="px-3 py-3.5 sm:px-4">
                    <span className="inline-flex items-center rounded-md bg-zinc-950 px-2 py-1 text-[12px] font-black tabular-nums text-white dark:bg-white dark:text-zinc-950">
                      {card.osNumber != null ? `#${card.osNumber}` : '—'}
                    </span>
                  </td>
                  {isModuleMode ? (
                    <>
                      <td className="px-3 py-3.5 sm:px-4">
                        <span className="block truncate text-[14px] font-semibold tracking-wide text-zinc-900 dark:text-white">
                          {plateOrModule || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 sm:px-4">
                        <span className="block truncate text-[15px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white">
                          {partLabel && partLabel !== '—' ? partLabel : vehicle}
                        </span>
                        {vehicleKind && vehicleKind !== '—' ? (
                          <span className="mt-0.5 block truncate text-[12px] text-violet-700 dark:text-violet-300">
                            {vehicleKind}
                          </span>
                        ) : null}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-3.5 sm:px-4">
                        {plateOrModule ? (
                          <MercosulPlateMockup
                            plate={plateOrModule}
                            blurPlates={blurPlates}
                            size="cardCompact"
                          />
                        ) : (
                          <span className="text-[13px] text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 sm:px-4">
                        <span className="block truncate text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-zinc-900 dark:text-white sm:text-[16px]">
                          {vehicle}
                        </span>
                      </td>
                    </>
                  )}
                  <td className="px-3 py-3.5 sm:px-4">
                    <span className="block truncate text-[14px] font-medium text-zinc-800 dark:text-zinc-200">
                      {customer}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 sm:px-4">
                    <span className="inline-flex max-w-full items-center gap-1.5 truncate text-[13px] text-zinc-600 dark:text-zinc-400">
                      <Wrench className="h-3.5 w-3.5 shrink-0 opacity-70" strokeWidth={2} aria-hidden />
                      <span className="truncate">{tech ? capitalizeFirst(tech) : 'Sem técnico'}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3.5 sm:px-4">
                    <span className="block whitespace-nowrap text-[13px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                      {formatArchivedWhen(card.dateLastActivity)}
                    </span>
                    {garantia ? (
                      <span className="mt-1 inline-flex rounded-md bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                        Garantia
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5 text-right sm:px-4">
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[0.9rem] border-0 bg-zinc-100/90 text-[#007AFF] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.85),0_8px_18px_-14px_rgba(0,0,0,0.28)] dark:bg-white/[0.09] dark:text-[#64B5FF] dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.14),0_10px_24px_-14px_rgba(0,0,0,0.65)]"
                      title={isModuleMode ? 'Visualizar OS do módulo' : 'Visualizar OS completa'}
                      aria-hidden
                    >
                      <Eye className="h-4 w-4" strokeWidth={2.4} />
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
