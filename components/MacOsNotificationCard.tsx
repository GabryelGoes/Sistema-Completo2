import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  FileText,
  GitBranch,
  MessageCircle,
  Pencil,
  X,
} from 'lucide-react';

export type MacOsNotifAccent = 'green' | 'blue' | 'emerald' | 'rose' | 'amber' | 'violet' | 'sky';

export type MacOsNotifIconKind =
  | 'file'
  | 'pencil'
  | 'check'
  | 'comment'
  | 'car'
  | 'calendar'
  | 'alert'
  | 'branch';

/** Origem da OS no banner (Pátio vs Laboratório). */
export type MacOsNotifBoardScope = 'patio' | 'lab';

export type MacOsNotificationCardModel = {
  id: string;
  authorName: string;
  authorPhotoUrl?: string | null;
  title: string;
  body?: string | null;
  hint?: string | null;
  timeLabel?: string | null;
  accent: MacOsNotifAccent;
  icon: MacOsNotifIconKind;
  unread?: boolean;
  /** Selo visível: Pátio ou Laboratório. */
  boardScope?: MacOsNotifBoardScope | null;
};

const ACCENT_AVATAR: Record<MacOsNotifAccent, string> = {
  green: 'bg-gradient-to-b from-[#34C759] to-[#248A3D]',
  emerald: 'bg-gradient-to-b from-[#30D158] to-[#248A3D]',
  blue: 'bg-gradient-to-b from-[#5AC8FA] to-[#007AFF]',
  sky: 'bg-gradient-to-b from-[#64D2FF] to-[#0A84FF]',
  rose: 'bg-gradient-to-b from-[#FF6961] to-[#D70015]',
  amber: 'bg-gradient-to-b from-[#F5D00B] to-[#FF9F0A]',
  violet: 'bg-gradient-to-b from-[#BF5AF2] to-[#8944AB]',
};

const ACCENT_BADGE: Record<MacOsNotifAccent, string> = {
  green: 'bg-[#34C759]',
  emerald: 'bg-[#30D158]',
  blue: 'bg-[#007AFF]',
  sky: 'bg-[#0A84FF]',
  rose: 'bg-[#FF453A]',
  amber: 'bg-[#FF9F0A]',
  violet: 'bg-[#BF5AF2]',
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function AccentIcon({ kind, dense }: { kind: MacOsNotifIconKind; dense?: boolean }) {
  const cls = `${dense ? 'h-2 w-2' : 'h-2.5 w-2.5'} text-white`;
  switch (kind) {
    case 'pencil':
      return <Pencil className={cls} strokeWidth={2.8} />;
    case 'check':
      return <CheckCircle2 className={cls} strokeWidth={2.8} />;
    case 'comment':
      return <MessageCircle className={cls} strokeWidth={2.8} />;
    case 'car':
      return <Car className={cls} strokeWidth={2.8} />;
    case 'calendar':
      return <Calendar className={cls} strokeWidth={2.8} />;
    case 'alert':
      return <AlertCircle className={cls} strokeWidth={2.8} />;
    case 'branch':
      return <GitBranch className={cls} strokeWidth={2.8} />;
    case 'file':
    default:
      return <FileText className={cls} strokeWidth={2.8} />;
  }
}

export type MacOsNotificationCardProps = {
  model: MacOsNotificationCardModel;
  theme: 'dark' | 'light';
  onActivate?: () => void;
  onDismiss?: () => void;
  /** Ref do wrapper completo (para Soft Slide / animações de saída). */
  cardRef?: (el: HTMLDivElement | null) => void;
  hidden?: boolean;
  leaving?: boolean;
  compact?: boolean;
  /** Central de notificações: mesmo visual, um pouco menor. Não usar nos banners. */
  dense?: boolean;
  /** Enquanto true, ignora cliques (ex.: Soft Slide em andamento). */
  busy?: boolean;
};

/** Card estilo banner macOS — X fica fora da área clicável do card. */
export function MacOsNotificationCard({
  model,
  theme,
  onActivate,
  onDismiss,
  cardRef,
  hidden,
  leaving,
  compact,
  dense,
  busy,
}: MacOsNotificationCardProps) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const isDark = theme === 'dark';
  const author = model.authorName.trim() || 'Usuário';
  const photoUrl = model.authorPhotoUrl?.trim() || null;

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  // Vidro macOS/iOS. Sombra no wrapper EXTERNO (sem overflow) — nunca no vidro
  // com overflow-hidden, senão a sombra sai com cantos vivos.
  const glassBg = isDark
    ? 'border-white/[0.12] bg-zinc-900/95 text-white'
    : 'border-black/[0.07] bg-white/82 text-zinc-900';
  // Sombra iOS: suave, sem spread negativo (spread negativo “retangulariza” o blur).
  const dropShadow = isDark
    ? 'shadow-[0_2px_6px_rgba(0,0,0,0.28),0_12px_28px_rgba(0,0,0,0.38)]'
    : 'shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.08),0_14px_28px_rgba(0,0,0,0.12)]';
  // Modo claro: só tons escuros (nunca branco / zinc claro).
  const meta = isDark ? 'text-white/75' : 'text-zinc-700';
  const titleCls = isDark ? 'text-white' : 'text-zinc-900';
  const bodyCls = isDark ? 'text-white/90' : 'text-zinc-800';
  const timeCls = isDark ? 'text-white/60' : 'text-zinc-600';
  const closeBtn = isDark
    ? 'bg-white/[0.12] text-white hover:bg-white/20 hover:text-white'
    : 'bg-black/[0.08] text-zinc-800 hover:bg-black/12 hover:text-zinc-950';

  const radius = dense ? 'rounded-[16px]' : 'rounded-[22px]';

  return (
    <div
      ref={cardRef}
      className={`relative w-full ${radius} ${dropShadow} transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        leaving ? 'translate-x-[110%] opacity-0' : 'translate-x-0 opacity-100'
      } ${hidden || busy ? 'pointer-events-none' : ''} ${hidden ? 'opacity-0' : ''}`}
      aria-hidden={hidden || undefined}
      data-macos-notif-card={model.id}
      data-macos-notif-dense={dense ? 'true' : undefined}
    >
      <div
        role={onActivate ? 'button' : undefined}
        tabIndex={hidden || busy || !onActivate ? -1 : 0}
        onClick={() => {
          if (hidden || leaving || busy) return;
          onActivate?.();
        }}
        onKeyDown={(e) => {
          if (hidden || leaving || busy || !onActivate) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onActivate();
          }
        }}
        className={`group relative isolate overflow-hidden ${radius} border backdrop-blur-2xl outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${glassBg} ${
          onActivate ? 'cursor-pointer' : ''
        }`}
        style={{
          WebkitBackdropFilter: isDark
            ? 'blur(40px) saturate(180%)'
            : 'blur(48px) saturate(190%)',
          backdropFilter: isDark
            ? 'blur(40px) saturate(180%)'
            : 'blur(48px) saturate(190%)',
        }}
      >
        <div
          className={`flex items-start ${dense ? 'gap-2.5 px-2.5 py-2' : compact ? 'gap-3 px-3 py-2.5' : 'gap-3 px-3.5 py-3'} ${
            onDismiss ? (dense ? 'pr-9' : 'pr-10') : ''
          }`}
        >
          <div className={`relative mt-0.5 shrink-0 ${dense ? 'h-8 w-8' : 'h-10 w-10'}`}>
            <div
              className={`flex items-center justify-center overflow-hidden shadow-sm ring-1 ${
                dense ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[11px]'
              } ${isDark ? 'ring-white/10' : 'ring-black/5'} ${ACCENT_AVATAR[model.accent]}`}
            >
              {photoUrl && !photoFailed ? (
                <img
                  src={photoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <span className={`font-bold tracking-tight text-white ${dense ? 'text-[11px]' : 'text-[12px]'}`}>
                  {initialsFromName(author)}
                </span>
              )}
            </div>
            <span
              className={`absolute -bottom-1 -right-1 flex items-center justify-center rounded-full shadow-sm ring-2 ${
                dense ? 'h-[15px] w-[15px]' : 'h-[18px] w-[18px]'
              } ${isDark ? 'ring-zinc-900' : 'ring-white'} ${ACCENT_BADGE[model.accent]}`}
              aria-hidden
            >
              <AccentIcon kind={model.icon} dense={dense} />
            </span>
          </div>
          <div className="min-w-0 flex-1 pt-0.5" data-macos-notif-copy="">
            <div className="flex items-baseline gap-2">
              <p className={`truncate font-semibold tracking-tight ${dense ? 'text-[11px]' : 'text-[12px]'} ${meta}`}>{author}</p>
              {model.timeLabel ? (
                <span className={`shrink-0 tabular-nums ${dense ? 'text-[10px]' : 'text-[11px]'} ${timeCls}`}>
                  {model.timeLabel}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <p className={`min-w-0 font-semibold leading-snug tracking-tight ${dense ? 'text-[13px]' : 'text-[14px]'} ${titleCls}`}>
                {model.title}
              </p>
              {model.boardScope === 'lab' || model.boardScope === 'patio' ? (
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 font-bold uppercase tracking-wide ${
                    dense ? 'text-[9px]' : 'text-[10px]'
                  } ${
                    model.boardScope === 'lab'
                      ? isDark
                        ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/35'
                        : 'bg-amber-100 text-amber-800 ring-1 ring-amber-200'
                      : isDark
                        ? 'bg-sky-400/20 text-sky-300 ring-1 ring-sky-400/35'
                        : 'bg-sky-100 text-sky-800 ring-1 ring-sky-200'
                  }`}
                >
                  {model.boardScope === 'lab' ? 'Laboratório' : 'Pátio'}
                </span>
              ) : null}
            </div>
            {model.body ? (
              <p className={`mt-0.5 leading-snug ${dense ? 'text-[12px]' : 'text-[13px]'} ${bodyCls}`}>{model.body}</p>
            ) : null}
            {model.hint ? (
              <p className={`mt-0.5 line-clamp-2 leading-snug ${dense ? 'text-[11px]' : 'text-[12px]'} ${meta}`}>{model.hint}</p>
            ) : null}
          </div>
        </div>

        {onDismiss ? (
          <button
            type="button"
            aria-label="Fechar notificação"
            className={`absolute z-30 flex items-center justify-center rounded-full shadow-sm ring-1 transition ${
              dense ? 'right-1 top-1 h-7 w-7' : 'right-1.5 top-1.5 h-8 w-8'
            } ${closeBtn} ${isDark ? 'ring-white/10' : 'ring-black/5'}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (hidden || leaving || busy) return;
              onDismiss();
            }}
          >
            <X className={dense ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5'} strokeWidth={2.5} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
