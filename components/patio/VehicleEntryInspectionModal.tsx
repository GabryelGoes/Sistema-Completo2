import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  getVehicleEntryInspection,
  saveVehicleEntryInspection,
  startVehicleEntryInspection,
  type EntryAnswerRecordDto,
  type EntryAnswerValueDto,
  type EntryQuestionSnapshotDto,
  type VehicleEntryInspectionDto,
} from '../../services/apiService';
import {
  ENTRY_ANSWER_LABELS,
  ENTRY_GROUP_LABELS,
  ENTRY_STATUS_LABELS,
  type EntryQuestionGroup,
} from '../../utils/vehicleEntryInspection';
import { ModalPortal } from '../ui/ModalPortal';
import { resolveIosModalOverlayClass } from '../ui/iosModalStyles';
import { useDesktopShellLayout } from '../ui/DesktopShellContext';
import { uiOsModalSectionAppIcon } from '../ui/appTypography';
import {
  modalBackdropAnimClass,
  modalSheetAnimClass,
  useAnimatedModalClose,
} from '../../hooks/useModalExitAnimation';

import { DynamicPill } from '../ui/DynamicPill';
type Props = {
  isOpen: boolean;
  onClose: () => void;
  serviceOrderId: string;
  canEdit: boolean;
  vehicleLabel?: string;
};

type DraftAnswers = Record<string, EntryAnswerRecordDto>;

const GROUP_ORDER: EntryQuestionGroup[] = [
  'condicoes_gerais',
  'sistema_freios',
  'sistema_abs',
];

export const VehicleEntryInspectionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  serviceOrderId,
  canEdit,
  vehicleLabel,
}) => {
  const isDesktopShell = useDesktopShellLayout();
  const { exiting, requestClose } = useAnimatedModalClose(isOpen, onClose);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [inspection, setInspection] = useState<VehicleEntryInspectionDto | null>(null);
  const [questions, setQuestions] = useState<EntryQuestionSnapshotDto[]>([]);
  const [draft, setDraft] = useState<DraftAnswers>({});
  const [observations, setObservations] = useState('');

  const load = useCallback(async () => {
    if (!serviceOrderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getVehicleEntryInspection(serviceOrderId);
      setQuestions(res.inspection?.questionSnapshot || res.definition.questions);
      setInspection(res.inspection);
      setDraft(res.inspection?.answers || {});
      setObservations(res.inspection?.observations || '');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    } finally {
      setLoading(false);
    }
  }, [serviceOrderId]);

  useEffect(() => {
    if (!isOpen) return;
    void load();
  }, [isOpen, load]);

  const grouped = useMemo(() => {
    return GROUP_ORDER.map((g) => ({
      group: g,
      items: questions.filter((q) => q.group === g).sort((a, b) => a.order - b.order),
    })).filter((g) => g.items.length > 0);
  }, [questions]);

  const setAnswer = (qid: string, value: EntryAnswerValueDto) => {
    setDraft((prev) => ({
      ...prev,
      [qid]: { ...(prev[qid] || {}), value, note: prev[qid]?.note ?? null },
    }));
  };

  const setNote = (qid: string, note: string) => {
    setDraft((prev) => ({
      ...prev,
      [qid]: { ...(prev[qid] || { value: null }), note },
    }));
  };

  const ensureStarted = async (): Promise<VehicleEntryInspectionDto> => {
    if (inspection) return inspection;
    const res = await startVehicleEntryInspection(serviceOrderId);
    setInspection(res.inspection);
    setQuestions(res.inspection.questionSnapshot);
    return res.inspection;
  };

  const persist = async (opts?: { markCompleted?: boolean }) => {
    if (!canEdit) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      const current = await ensureStarted();
      const res = await saveVehicleEntryInspection(serviceOrderId, {
        answers: draft,
        observations: observations.trim() || null,
        expectedUpdatedAt: current.updatedAt,
        markCompleted: opts?.markCompleted,
      });
      setInspection(res.inspection);
      setDraft(res.inspection.answers);
      setMsg(opts?.markCompleted ? 'Inspeção concluída.' : 'Respostas salvas.');
    } catch (e: unknown) {
      const err = e as Error & { code?: string; inspection?: VehicleEntryInspectionDto };
      if (err.code === 'cas_conflict' && err.inspection) {
        setInspection(err.inspection);
        setDraft(err.inspection.answers);
        setQuestions(err.inspection.questionSnapshot);
      }
      setError(err.message || 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const progress = inspection?.progress;
  const progressPct = Math.min(100, Math.max(0, progress?.percent ?? 0));

  return (
    <ModalPortal forceBody onRequestClose={requestClose}>
      <div
        className={`${resolveIosModalOverlayClass(isDesktopShell, 'z-[120]')} ${modalBackdropAnimClass(exiting)}`}
        onClick={requestClose}
        role="presentation"
      >
        <div
          className={`entry-inspection-sheet flex w-full min-h-0 flex-col overflow-hidden border border-zinc-200/80 bg-[#F2F2F7] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.45)] dark:border-white/[0.08] dark:bg-[#0a0a0a] dark:shadow-[0_28px_90px_-20px_rgba(0,0,0,0.75)] ${
            isDesktopShell
              ? 'h-[min(940px,96dvh)] max-h-[min(940px,96dvh)] max-w-4xl rounded-[1.75rem]'
              : 'h-[min(960px,97dvh)] max-h-[min(960px,97dvh)] max-w-2xl rounded-[1.75rem]'
          } ${modalSheetAnimClass(exiting)}`}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="Inspeção de Entrada"
        >
          <header className="relative shrink-0 overflow-hidden border-b border-black/10 bg-zinc-950 text-white dark:border-white/10">
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_110%_90%_at_0%_-20%,rgba(0,122,255,0.45),transparent_55%),radial-gradient(ellipse_80%_70%_at_100%_0%,rgba(0,122,255,0.18),transparent_50%)]"
              aria-hidden
            />
            <div className="relative flex items-start gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className={`${uiOsModalSectionAppIcon} h-10 w-10 rounded-[0.7rem] shadow-[0_8px_24px_-10px_rgba(0,122,255,0.55)]`}>
                <img
                  src="/icons/checklist-patio-ios.png"
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-white sm:text-[20px]">
                  Inspeção de Entrada
                </h2>
                {vehicleLabel ? (
                  <p className="mt-0.5 truncate text-[13px] font-medium text-white/70">
                    {vehicleLabel}
                  </p>
                ) : null}
                {inspection ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-white/12 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
                      {ENTRY_STATUS_LABELS[inspection.status]}
                    </span>
                    <span className="rounded-md bg-[#007AFF]/25 px-1.5 py-0.5 text-[10px] font-semibold text-[#9cc9ff]">
                      {progress?.answered ?? 0}/{progress?.total ?? questions.length}
                    </span>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={requestClose}
                className="rounded-full bg-white/10 p-2 text-white/85 transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white/16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] active:scale-[0.94]"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {inspection ? (
              <div className="relative h-1 bg-white/10">
                <div
                  className="h-full bg-[#007AFF] transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            ) : null}
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 custom-scrollbar sm:px-5 sm:py-5">
            {loading ? (
              <div className="flex justify-center py-16">
                <DynamicPill size="compact" />
              </div>
            ) : (
              <div className="space-y-5">
                {error ? (
                  <p className="rounded-2xl border border-rose-300/70 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                    {error}
                  </p>
                ) : null}
                {msg ? (
                  <p className="rounded-2xl border border-emerald-300/70 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    {msg}
                  </p>
                ) : null}

                {grouped.map(({ group, items }) => (
                  <section key={group} className="space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                        {ENTRY_GROUP_LABELS[group]}
                      </h3>
                      <div className="h-px flex-1 bg-gradient-to-r from-zinc-300/90 to-transparent dark:from-white/15" />
                    </div>
                    <ul className="space-y-2.5">
                      {items.map((question) => {
                        const ans = draft[question.id];
                        const value = ans?.value ?? null;
                        return (
                          <li
                            key={question.id}
                            className="rounded-2xl border border-zinc-200/90 bg-white px-3.5 py-3 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.18)] transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] dark:border-white/[0.08] dark:bg-zinc-950/80 dark:shadow-none"
                          >
                            <p className="text-[14px] font-semibold tracking-[-0.01em] text-zinc-950 dark:text-white">
                              {question.order}. {question.prompt}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {question.options.map((opt) => {
                                const selected = value === opt;
                                const label =
                                  ENTRY_ANSWER_LABELS[opt as keyof typeof ENTRY_ANSWER_LABELS] ||
                                  opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={!canEdit || saving}
                                    onClick={() => setAnswer(question.id, opt)}
                                    className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97] disabled:opacity-50 ${
                                      selected
                                        ? 'bg-[#007AFF] text-white shadow-sm shadow-blue-500/25'
                                        : 'border border-zinc-200/90 bg-zinc-50 text-zinc-800 hover:border-[#007AFF]/35 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-[#7ab8ff]/40'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                            <input
                              type="text"
                              disabled={!canEdit || saving}
                              value={ans?.note || ''}
                              onChange={(e) => setNote(question.id, e.target.value)}
                              placeholder="Observação (opcional)"
                              className="mt-2.5 w-full rounded-xl border border-zinc-200/90 bg-[#F2F2F7] px-3 py-2 text-[13px] text-zinc-900 outline-none transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/20 disabled:opacity-60 dark:border-white/10 dark:bg-black/40 dark:text-white"
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}

                <section className="space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    Observações gerais
                  </h3>
                  <textarea
                    disabled={!canEdit || saving}
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    rows={3}
                    placeholder="Notas livres da inspeção…"
                    className="w-full resize-none rounded-2xl border border-zinc-200/90 bg-white px-3.5 py-3 text-[14px] text-zinc-900 outline-none transition focus:border-[#007AFF]/50 focus:ring-2 focus:ring-[#007AFF]/20 dark:border-white/10 dark:bg-zinc-950 dark:text-white"
                  />
                </section>
              </div>
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-zinc-200/90 bg-white/90 px-4 py-3.5 backdrop-blur-sm dark:border-white/[0.08] dark:bg-zinc-950/90 sm:px-5">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-xl px-3.5 py-2.5 text-[13px] font-semibold text-zinc-600 transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-zinc-100 active:scale-[0.98] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
            >
              Fechar
            </button>
            {canEdit ? (
              <>
                <button
                  type="button"
                  disabled={saving || loading}
                  onClick={() => void persist()}
                  className="inline-flex min-h-[42px] min-w-[5.5rem] items-center justify-center rounded-xl border border-zinc-900/15 bg-zinc-950 px-3.5 py-2.5 text-[13px] font-semibold text-white transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-40 dark:border-white/20 dark:bg-zinc-900"
                >
                  {saving ? <DynamicPill size="compact" decorative /> : 'Salvar'}
                </button>
                <button
                  type="button"
                  disabled={saving || loading}
                  onClick={() => void persist({ markCompleted: true })}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#007AFF] px-3.5 py-2.5 text-[13px] font-semibold text-white shadow-sm shadow-blue-500/25 transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:opacity-95 active:scale-[0.98] disabled:opacity-40"
                >
                  Concluir inspeção
                </button>
              </>
            ) : null}
          </footer>
        </div>
      </div>
    </ModalPortal>
  );
};
