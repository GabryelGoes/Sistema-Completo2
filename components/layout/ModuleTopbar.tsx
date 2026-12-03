import React from 'react';
import { Settings, X } from 'lucide-react';
import { NotificationCenter, type NotificationCenterProps } from '../NotificationCenter';
import { DesktopShellAccountMenu } from './DesktopShellAccountMenu';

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
  const topbarStyle = { '--desktop-topbar-accent': accent } as React.CSSProperties;

  return (
    <header
      className={`module-topbar desktop-shell-topbar${isTouch ? ' module-topbar--touch' : ''}`}
      style={topbarStyle}
      data-accent-tone={tone}
      data-module-topbar-variant={variant}
      aria-label="Página atual"
    >
      {isTouch && onBack ? (
        <button
          type="button"
          className="desktop-shell-topbar-btn module-topbar-back"
          onClick={onBack}
          aria-label={backLabel}
          title={backLabel}
        >
          <X className="h-4 w-4" strokeWidth={2.25} aria-hidden />
        </button>
      ) : null}
      <h1 className="desktop-shell-topbar-title">
        <span className="desktop-shell-topbar-title-text">{title}</span>
        {countLabel ? (
          <span className="desktop-shell-topbar-count" aria-label={countLabel}>
            {countLabel}
          </span>
        ) : null}
      </h1>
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
