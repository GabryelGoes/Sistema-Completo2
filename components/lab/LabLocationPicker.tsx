import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { DynamicPill } from '../ui/DynamicPill';
import { ModalPortal } from '../ui/ModalPortal';

export type LabListaUiLocation = 'oficina' | 'laboratorio';

const LOCATIONS: { id: LabListaUiLocation; label: string; icon: string }[] = [
  { id: 'oficina', label: 'Pátio', icon: '/icons/patio-ios.png' },
  { id: 'laboratorio', label: 'Laboratório', icon: '/icons/laboratorio-ios.png' },
];

const EXIT_MS = 140;
const GAP = 6;
const EDGE = 12;

type Placement = { top: number; left: number; originX: number; up: boolean };

function place(trigger: HTMLElement, menu: HTMLElement): Placement {
  const t = trigger.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const left = Math.max(EDGE, Math.min(t.left, window.innerWidth - width - EDGE));
  const below = window.innerHeight - t.bottom - GAP - EDGE;
  const up = below < height && t.top - GAP - EDGE > below;
  const top = up ? t.top - GAP - height : t.bottom + GAP;
  return {
    top: Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE)),
    left,
    originX: Math.max(16, Math.min(t.left + t.width / 2 - left, width - 16)),
    up,
  };
}

type LabLocationPickerProps = {
  location: LabListaUiLocation | null;
  busy?: boolean;
  /** Identifica a peça no cabeçalho do menu, que pode cobrir a linha dela. */
  partSummary: string;
  onPick: (location: LabListaUiLocation) => void;
};

/** Localização da peça: o menu nasce do próprio botão e aplica a escolha na hora. */
export function LabLocationPicker({ location, busy, partSummary, onPick }: LabLocationPickerProps) {
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const [placement, setPlacement] = useState<Placement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const current = LOCATIONS.find((l) => l.id === location) ?? null;
  const mounted = phase !== 'closed';

  const close = useCallback(() => {
    setPhase((p) => (p === 'open' ? 'closing' : p));
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (phase !== 'closing') return;
    const id = window.setTimeout(() => {
      setPhase('closed');
      setPlacement(null);
    }, EXIT_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  useLayoutEffect(() => {
    if (!mounted) return;
    const update = () => {
      if (triggerRef.current && menuRef.current) {
        setPlacement(place(triggerRef.current, menuRef.current));
      }
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [mounted]);

  const placed = placement != null;
  useEffect(() => {
    if (!placed) return;
    const menu = menuRef.current;
    const target =
      menu?.querySelector<HTMLElement>('[aria-checked="true"]') ??
      menu?.querySelector<HTMLElement>('[role="menuitemradio"]');
    target?.focus({ preventScroll: true });
  }, [placed]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []),
    ];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === 'ArrowDown'
        ? (index + 1) % items.length
        : e.key === 'ArrowUp'
          ? (index - 1 + items.length) % items.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : null;
    if (next == null) return;
    e.preventDefault();
    items[next]?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          if (phase === 'open') close();
          else setPhase('open');
        }}
        className="lab-local-trigger"
        aria-haspopup="menu"
        aria-expanded={phase === 'open'}
        aria-label={`Localização: ${current?.label ?? 'Definir'}`}
      >
        {current ? <img src={current.icon} alt="" className="lab-local-trigger__icon" /> : null}
        <span className={`lab-local-trigger__name${current ? '' : ' lab-local-trigger__name--empty'}`}>
          {current?.label ?? 'Definir'}
        </span>
        {busy ? (
          <DynamicPill size="compact" decorative />
        ) : (
          <ChevronDown className="lab-local-trigger__chevron" strokeWidth={2.4} aria-hidden />
        )}
      </button>
      {mounted ? (
        <ModalPortal onRequestClose={close}>
          <div
            className="lab-local-overlay"
            data-exiting={phase === 'closing' ? 'true' : undefined}
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) close();
            }}
          >
            <div
              ref={menuRef}
              role="menu"
              aria-labelledby={titleId}
              className="lab-local-menu"
              data-placed={placed ? 'true' : undefined}
              data-up={placement?.up ? 'true' : undefined}
              onKeyDown={onMenuKeyDown}
              style={{
                top: placement?.top ?? 0,
                left: placement?.left ?? 0,
                transformOrigin: placement
                  ? `${placement.originX}px ${placement.up ? '100%' : '0'}`
                  : undefined,
              }}
            >
              <div className="lab-local-menu__header">
                <p id={titleId} className="lab-local-menu__title">
                  Localização da peça
                </p>
                <p className="lab-local-menu__meta">{partSummary}</p>
              </div>
              <div className="lab-local-menu__group">
                {LOCATIONS.map((option) => {
                  const selected = option.id === location;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      disabled={phase === 'closing'}
                      className="lab-local-menu__row"
                      onClick={() => {
                        close();
                        if (!selected) onPick(option.id);
                      }}
                    >
                      <img src={option.icon} alt="" className="lab-local-menu__icon" />
                      <span className="lab-local-menu__name">{option.label}</span>
                      {selected ? (
                        <Check className="lab-local-menu__check" strokeWidth={2.6} aria-hidden />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ModalPortal>
      ) : null}
    </>
  );
}
