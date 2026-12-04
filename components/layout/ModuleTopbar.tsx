import React from 'react';
import { ChevronLeft, Settings, X } from 'lucide-react';
import { NotificationCenter, type NotificationCenterProps } from '../NotificationCenter';
import { DesktopShellAccountMenu } from './DesktopShellAccountMenu';
import { useOptionalTouchModuleChrome } from './TouchModuleChromeContext';

export type ModuleTopbarProps = {
  title: string;
  countLabel?: string;
  accent: string;
  tone: 'light' | 'dark';
  displayName: string;
  photoUrl?: string | null;
  onOpenSettings?: () => void;
  onOpenProfileEditor?: () => void;
  onLogout?: () => void;
  rdaHeaderControl?: React.ReactNode;
  notificationCenter?: Omit<NotificationCenterProps, 'placement'>;
  /** `desktop` = faixa do shell PC; `touch` = tablet/mobile full-bleed com cantos G2. */
  variant?: 'desktop' | 'touch';
  /** Fechar/voltar (só touch, fora do Início). */
  onBack?: () => void;
  backLabel?: string;
};

/**
 * Faixa colorida do módulo (mesmo conteúdo do cabeçalho PC).
 * Usada no DesktopAppShell e no frame tablet/mobile.
 */
export function ModuleTopbar({
  title,
  countLabel,
  accent,
  tone,
  displayName,
  photoUrl,
  onOpenSettings,
  onOpenProfileEditor,
  onLogout,
  rdaHeaderControl = null,
  notificationCenter,
  variant = 'desktop',
  onBack,
  backLabel = 'Fechar',
}: ModuleTopbarProps) {
  const isTouch = variant === 'touch';
  const touchChrome = useOptionalTouchModuleChrome()?.chrome ?? null;
  const topbarStyle = { '--desktop-topbar-accent': accent } as React.CSSProperties;

  const effectiveOnBack = touchChrome?.onBack ?? onBack;
  const effectiveBackLabel = touchChrome?.backLabel ?? backLabel;
  const backMode = touchChrome?.backMode ?? 'close';
  const effectiveTitle = touchChrome?.title?.trim() || title;
  const showCount = !touchChrome?.title && !!countLabel;
  const centerSlot = isTouch ? touchChrome?.centerSlot : null;

  return (
    <header
      className={`module-topbar desktop-shell-topbar${isTouch ? ' module-topbar--touch' : ''}`}
      style={topbarStyle}
      data-accent-tone={tone}
      data-module-topbar-variant={variant}
      data-touch-chrome={touchChrome ? backMode : undefined}
      aria-label="Página atual"
    >
      {isTouch && effectiveOnBack ? (
        <button
          type="button"
          className="desktop-shell-topbar-btn module-topbar-back"
          onClick={effectiveOnBack}
          aria-label={effectiveBackLabel}
          title={effectiveBackLabel}
        >
          {backMode === 'back' ? (
            <ChevronLeft className="h-5 w-5" strokeWidth={2.4} aria-hidden />
          ) : (
            <X className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          )}
        </button>
      ) : null}
      <h1 className="desktop-shell-topbar-title">
        <span className="desktop-shell-topbar-title-text">{effectiveTitle}</span>
        {showCount ? (
          <span className="desktop-shell-topbar-count" aria-label={countLabel}>
            {countLabel}
          </span>
        ) : null}
      </h1>
      {centerSlot ? (
        <div className="module-topbar-center pointer-events-auto absolute left-1/2 top-1/2 z-[1] -translate-x-1/2 -translate-y-1/2 pt-[env(safe-area-inset-top,0px)]">
          {centerSlot}
        </div>
      ) : null}
      <div className="desktop-shell-topbar-actions">
        <span
          className={`max-w-[9rem] truncate text-[11px] font-medium xl:max-w-[10rem] ${
            isTouch ? 'hidden min-[480px]:inline' : 'hidden xl:inline'
          } ${tone === 'dark' ? 'text-zinc-900/85' : 'text-white/85'}`}
        >
          {displayName}
        </span>
        {onOpenSettings ? (
          <button
            type="button"
            className="desktop-shell-topbar-btn"
            onClick={onOpenSettings}
            aria-label="Ajustes"
            title="Ajustes"
          >
            <Settings className="h-4 w-4" strokeWidth={2} />
          </button>
        ) : null}
        {rdaHeaderControl}
        {notificationCenter ? (
          <NotificationCenter placement="desktopTopbar" {...notificationCenter} />
        ) : null}
        <DesktopShellAccountMenu
          displayName={displayName}
          photoUrl={photoUrl}
          onOpenProfileEditor={onOpenProfileEditor}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
