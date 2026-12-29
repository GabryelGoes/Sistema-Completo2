import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useBrowserBackLayer } from '../ui/BackNavigationContext';
import {
  formatCompactPeriodBounds,
  formatPeriodBounds,
  getPeriodRange,
  type ReportPeriodMode,
  type ReportWeekStart,
  weekStartsOnOption,
} from '../../utils/workshopReports';

export type ReportsPeriodValue = {
  mode: ReportPeriodMode;
  start: Date;
  end: Date;
};

type ReportsPeriodPickerProps = {
  value: ReportsPeriodValue;
  weekStartsOn: ReportWeekStart;
  onApply: (next: ReportsPeriodValue) => void;
};

type Draft = {
  mode: ReportPeriodMode;
  start: Date | null;
  end: Date | null;
};

function placePicker(anchor: DOMRect, width: number, height: number): React.CSSProperties {
  const gap = 6;
  let left = anchor.right - width;
  left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
  let top = anchor.bottom + gap;
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, anchor.top - gap - height);
  }
  return {
    position: 'fixed',
    top,
    left,
    width,
    zIndex: 240,
    transformOrigin: 'top right',
  };
}

function dayKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function ReportsPeriodPicker({ value, weekStartsOn, onApply }: ReportsPeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(value.start));
  const [draft, setDraft] = useState<Draft>({ mode: value.mode, start: value.start, end: value.end });
  const [hoverDay, setHoverDay] = useState<Date | null>(null);
  const [awaitingEnd, setAwaitingEnd] = useState(false);

  const close = useCallback(() => setOpen(false), []);
  useBrowserBackLayer(open, close);

  const openPicker = () => {
    setDraft({ mode: value.mode, start: startOfDay(value.start), end: startOfDay(value.end) });
    setViewMonth(startOfMonth(value.start));
    setHoverDay(null);
    setAwaitingEnd(false);
    setOpen(true);
  };

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    const panel = panelRef.current;
    if (!btn) return;
    const width = Math.min(328, window.innerWidth - 16);
    const height = panel?.offsetHeight ?? 420;
    setStyle(placePicker(btn.getBoundingClientRect(), width, height));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, viewMonth, draft.start, draft.end]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (panelRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close, updatePosition]);

  const wk = weekStartsOnOption(weekStartsOn);
  const weekDays = useMemo(() => {
    const base = startOfWeek(new Date(2026, 0, 4), { weekStartsOn: wk, locale: ptBR });
    return eachDayOfInterval({ start: base, end: endOfWeek(base, { weekStartsOn: wk, locale: ptBR }) }).map((d) =>
      format(d, 'EEEEE', { locale: ptBR })
    );
  }, [wk]);

  const cells = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: wk, locale: ptBR });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: wk, locale: ptBR });
    return eachDayOfInterval({ start, end });
  }, [viewMonth, wk]);

  const preview = useMemo(() => {
    if (!draft.start) return null;
    const end = draft.end ?? (hoverDay && awaitingEnd ? hoverDay : draft.start);
    const a = draft.start.getTime() <= end.getTime() ? draft.start : end;
    const b = draft.start.getTime() <= end.getTime() ? end : draft.start;
    return { start: a, end: b };
  }, [draft.start, draft.end, hoverDay, awaitingEnd]);

  const applyWeek = () => {
    const today = startOfDay(new Date());
    const inDraft =
      draft.start &&
      draft.end &&
      today.getTime() >= draft.start.getTime() &&
      today.getTime() <= draft.end.getTime();
    const ref = inDraft ? today : (draft.start ?? today);
    const range = getPeriodRange('week', ref, weekStartsOn);
    setDraft({ mode: 'week', start: startOfDay(range.start), end: startOfDay(range.end) });
    setViewMonth(startOfMonth(ref));
    setAwaitingEnd(false);
  };

  const applyMonth = () => {
    const range = getPeriodRange('month', viewMonth, weekStartsOn);
    setDraft({ mode: 'month', start: startOfDay(range.start), end: startOfDay(range.end) });
    setAwaitingEnd(false);
  };

  const goToday = () => {
    const today = new Date();
    setViewMonth(startOfMonth(today));
    if (draft.mode === 'week') {
      const range = getPeriodRange('week', today, weekStartsOn);
      setDraft({ mode: 'week', start: startOfDay(range.start), end: startOfDay(range.end) });
      setAwaitingEnd(false);
      return;
    }
    if (draft.mode === 'month') {
      const range = getPeriodRange('month', today, weekStartsOn);
      setDraft({ mode: 'month', start: startOfDay(range.start), end: startOfDay(range.end) });
      setAwaitingEnd(false);
      return;
    }
    const day = startOfDay(today);
    setDraft({ mode: 'custom', start: day, end: day });
    setAwaitingEnd(false);
  };

  const pickDay = (day: Date) => {
    const picked = startOfDay(day);
    if (!isSameMonth(picked, viewMonth)) setViewMonth(startOfMonth(picked));
    if (!awaitingEnd || !draft.start) {
      setDraft({ mode: 'custom', start: picked, end: picked });
      setAwaitingEnd(true);
      return;
    }
    const start = draft.start.getTime() <= picked.getTime() ? draft.start : picked;
    const end = draft.start.getTime() <= picked.getTime() ? picked : draft.start;
    setDraft({ mode: 'custom', start, end });
    setAwaitingEnd(false);
  };

  const canApply = Boolean(draft.start && draft.end);

  const commit = () => {
    if (!draft.start || !draft.end) return;
    onApply({ mode: draft.mode, start: draft.start, end: draft.end });
    close();
  };

  const closedLabel = formatCompactPeriodBounds(value.start, value.end);
  const draftLabel = awaitingEnd && draft.start
    ? `${format(draft.start, 'dd/MM/yyyy', { locale: ptBR })} – escolha o último dia`
    : draft.start && draft.end
      ? formatPeriodBounds(draft.start, draft.end)
      : 'Escolha o primeiro e o último dia';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="reports-period-trigger apple-press"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Período ${closedLabel}. Abrir seleção de datas`}
        onClick={() => (open ? close() : openPicker())}
      >
        <CalendarDays className="h-4 w-4" aria-hidden />
        <span className="reports-period-trigger__label">{closedLabel}</span>
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Selecionar período"
              className="reports-pop reports-period-pop"
              style={style}
            >
              <div className="reports-period-pop__shortcuts" role="group" aria-label="Atalhos de período">
                <button
                  type="button"
                  className="reports-seg__btn apple-press"
                  aria-pressed={draft.mode === 'week'}
                  onClick={applyWeek}
                >
                  Semana
                </button>
                <button
                  type="button"
                  className="reports-seg__btn apple-press"
                  aria-pressed={draft.mode === 'month'}
                  onClick={applyMonth}
                >
                  Mês
                </button>
                <button type="button" className="reports-chip apple-press" onClick={goToday}>
                  Hoje
                </button>
              </div>

              <div className="reports-period-pop__nav">
                <button
                  type="button"
                  className="reports-icon-btn apple-press"
                  aria-label="Mês anterior"
                  onClick={() => setViewMonth((m) => addMonths(m, -1))}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <p className="reports-period-pop__month">{format(viewMonth, "MMMM 'de' yyyy", { locale: ptBR })}</p>
                <button
                  type="button"
                  className="reports-icon-btn apple-press"
                  aria-label="Próximo mês"
                  onClick={() => setViewMonth((m) => addMonths(m, 1))}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="reports-cal" role="grid" aria-label="Calendário do mês">
                <div className="reports-cal__weekdays" role="row">
                  {weekDays.map((label, i) => (
                    <span key={`${label}-${i}`} className="reports-cal__wd" role="columnheader">
                      {label}
                    </span>
                  ))}
                </div>
                <div className="reports-cal__grid">
                  {cells.map((day) => {
                    const inMonth = isSameMonth(day, viewMonth);
                    const key = dayKey(day);
                    const isStart = preview ? dayKey(preview.start) === key : false;
                    const isEnd = preview ? dayKey(preview.end) === key : false;
                    const inRange =
                      preview != null &&
                      day.getTime() >= startOfDay(preview.start).getTime() &&
                      day.getTime() <= startOfDay(preview.end).getTime();
                    const today = isSameDay(day, new Date());
                    return (
                      <button
                        key={key}
                        type="button"
                        role="gridcell"
                        className="reports-cal__day apple-press"
                        data-outside={inMonth ? undefined : 'true'}
                        data-in-range={inRange ? 'true' : undefined}
                        data-start={isStart ? 'true' : undefined}
                        data-end={isEnd ? 'true' : undefined}
                        data-today={today ? 'true' : undefined}
                        aria-pressed={inRange}
                        aria-label={format(day, "d 'de' MMMM yyyy", { locale: ptBR })}
                        onMouseEnter={() => setHoverDay(day)}
                        onMouseLeave={() => setHoverDay(null)}
                        onClick={() => pickDay(day)}
                      >
                        {format(day, 'd')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="reports-period-pop__draft">{draftLabel}</p>

              <div className="reports-period-pop__footer">
                <button type="button" className="reports-btn reports-btn--ghost apple-press" onClick={close}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="reports-btn reports-btn--primary apple-press"
                  disabled={!canApply}
                  onClick={commit}
                >
                  Aplicar
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
