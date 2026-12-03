import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Moon, Settings, Sun } from 'lucide-react';
import { NotificationCenter, type NotificationCenterProps } from '../NotificationCenter';
import { DesktopShellAccountMenu } from './DesktopShellAccountMenu';
import type { TabId } from '../TabBar';
import { moduleAccentColor, moduleTopbarTextTone } from '../../utils/appAppearance';
import {
  DESKTOP_NAV_ITEMS,
  desktopNavLabel,
  buildDesktopSidebarEntries,
  filterDesktopNav,
  type DesktopNavItem,
  type DesktopSidebarAccess,
  type DesktopSidebarActionId,
  type DesktopSidebarActionItem,
} from '../../utils/desktopShellNav';
import type { DesktopShellOverlayTopbar } from '../../utils/desktopShellOverlayModules';

const SIDEBAR_COLLAPSED_KEY = 'rda_desktop_sidebar_collapsed_v1';

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export type DesktopAppShellProps = {
  currentTab: TabId;
  onTabChange: (tab: TabId) => void;
  allowedTabs?: TabId[];
  sidebarAccess?: DesktopSidebarAccess;
  onSidebarAction?: (action: DesktopSidebarActionId) => void;
  displayName: string;
  photoUrl?: string | null;
  onOpenSettings?: () => void;
  onOpenProfileEditor?: () => void;
  onLogout?: () => void;
  /** Abre o chat de bugs/erros (botão Suporte). */
  onOpenSupport?: () => void;
  /** Quantidade de mensagens novas no chat de suporte. */
  supportUnreadBadge?: number;
  orcamentosBadge?: number;
  /** Agendamentos do dia atual (ícone Agenda). */
  agendaBadge?: number;
  notificationCenter?: Omit<NotificationCenterProps, 'placement'>;
  /** Controle RDA Intelligence ao lado da Central de Notificações. */
  rdaHeaderControl?: React.ReactNode;
  shellOverlayTopbar?: DesktopShellOverlayTopbar | null;
  /** Atalho da sidebar aberto (Estoque, Painéis) ou hub de Ajustes. */
  activeSidebarAction?: DesktopSidebarActionId | null;
  /** Contagem ao lado do título (ex.: veículos no Pátio). */
  topbarCountLabel?: string;
  theme?: 'dark' | 'light';
  onThemeChange?: (theme: 'dark' | 'light') => void;
  children: React.ReactNode;
};

function NavIconImg({ iconSrc }: { iconSrc: string }) {
  return (
    <span className="desktop-shell-nav-icon" aria-hidden>
      <img
        src={iconSrc}
        alt=""
        className="h-full w-full object-cover opacity-100 [filter:none] dark:opacity-100 dark:[filter:none]"
        draggable={false}
      />
    </span>
  );
}

function NavIcon({ item }: { item: DesktopNavItem }) {
  if (item.iconSrc) {
    return <NavIconImg iconSrc={item.iconSrc} />;
  }
  if (item.id === 'home') {
    return (
      <span className="desktop-shell-nav-icon flex items-center justify-center bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-300">
        IN
      </span>
    );
  }
  return (
    <span className="desktop-shell-nav-icon flex items-center justify-center bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-500 dark:text-zinc-400">
      •
    </span>
  );
}

function ActionNavIcon({ item }: { item: DesktopSidebarActionItem }) {
  return <NavIconImg iconSrc={item.iconSrc} />;
}

export function DesktopAppShell({
  currentTab,
  onTabChange,
  allowedTabs,
  sidebarAccess,
  onSidebarAction,
  displayName,
  photoUrl,
  onOpenSettings,
  onOpenProfileEditor,
  onLogout,
  onOpenSupport,
  supportUnreadBadge = 0,
  orcamentosBadge = 0,
  agendaBadge = 0,
  notificationCenter,
  rdaHeaderControl = null,
  shellOverlayTopbar = null,
  activeSidebarAction = null,
  topbarCountLabel,
  theme = 'dark',
  onThemeChange,
  children,
}: DesktopAppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (sidebarCollapsed) {
      root.dataset.desktopSidebarCollapsed = 'true';
    } else {
      delete root.dataset.desktopSidebarCollapsed;
    }
    return () => {
      delete root.dataset.desktopSidebarCollapsed;
    };
  }, [sidebarCollapsed]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const nav = filterDesktopNav(DESKTOP_NAV_ITEMS, allowedTabs);
  const sidebarEntries = buildDesktopSidebarEntries(allowedTabs, sidebarAccess);
  const pageTitle = shellOverlayTopbar?.title ?? desktopNavLabel(currentTab, nav);
  const topbarAccent = shellOverlayTopbar?.accent ?? moduleAccentColor(currentTab);
  const topbarTone = shellOverlayTopbar?.tone ?? moduleTopbarTextTone(currentTab);
  const topbarStyle = { '--desktop-topbar-accent': topbarAccent } as React.CSSProperties;

  return (
    <div className="desktop-shell-root font-sans">
      <aside
        className={`desktop-shell-sidebar${sidebarCollapsed ? ' desktop-shell-sidebar--collapsed' : ''}`}
        aria-label="Menu principal"
      >
        <div className="desktop-shell-sidebar-head">
          {!sidebarCollapsed ? (
            <div className="desktop-shell-sidebar-logo">
              <img src="/logo.png" alt="Rei do ABS" className="h-10 w-10 object-contain" />
            </div>
          ) : null}
          <button
            type="button"
            className="desktop-shell-sidebar-toggle"
            onClick={toggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            ) : (
              <ChevronLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            )}
          </button>
        </div>

        <nav className="desktop-shell-sidebar-nav">
          {sidebarEntries.map((entry) => {
            if (entry.kind === 'tab') {
              const item = entry.item;
              const active = !activeSidebarAction && currentTab === item.id;
              return (
                <button
                  key={`tab-${item.id}`}
                  type="button"
                  data-desktop-nav-id={item.id}
                  className={`desktop-shell-nav-item${active ? ' desktop-shell-nav-item--active' : ''}`}
                  onClick={() => onTabChange(item.id)}
                  aria-current={active ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <NavIcon item={item} />
                  <span className="desktop-shell-nav-label min-w-0 truncate">{item.label}</span>
                  {item.id === 'orcamentos' ? (
                    <span
                      data-desktop-nav-badge="orcamentos"
                      className={`desktop-shell-nav-badge ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-bold text-white tabular-nums ${
                        orcamentosBadge > 0 ? '' : 'invisible min-w-[1.1rem] px-0 opacity-0'
                      }`}
                      aria-hidden={orcamentosBadge <= 0}
                    >
                      {orcamentosBadge > 99 ? '99+' : orcamentosBadge > 0 ? orcamentosBadge : '0'}
                    </span>
                  ) : null}
                  {item.id === 'agenda' ? (
                    <span
                      data-desktop-nav-badge="agenda"
                      className={`desktop-shell-nav-badge ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-bold text-white tabular-nums ${
                        agendaBadge > 0 ? '' : 'invisible min-w-[1.1rem] px-0 opacity-0'
                      }`}
                      aria-hidden={agendaBadge <= 0}
                    >
                      {agendaBadge > 99 ? '99+' : agendaBadge > 0 ? agendaBadge : '0'}
                    </span>
                  ) : null}
                </button>
              );
            }

            const item = entry.item;
            const active = activeSidebarAction === item.id;
            return (
              <button
                key={`action-${item.id}`}
                type="button"
                className={`desktop-shell-nav-item desktop-shell-nav-item--action${active ? ' desktop-shell-nav-item--active' : ''}`}
                onClick={() => onSidebarAction?.(item.id)}
                aria-current={active ? 'page' : undefined}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <ActionNavIcon item={item} />
                <span className="desktop-shell-nav-label min-w-0 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {onThemeChange ? (
          <button
            type="button"
            id="desktop-sidebar-dark-theme"
            className={`desktop-shell-theme-toggle${sidebarCollapsed ? ' desktop-shell-theme-toggle--collapsed' : ''}${
              theme === 'dark' ? ' desktop-shell-theme-toggle--dark' : ' desktop-shell-theme-toggle--light'
            }`}
            onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Ativar aparência clara' : 'Ativar aparência escura'}
            title={theme === 'dark' ? 'Mudar para aparência clara' : 'Mudar para aparência escura'}
          >
            <span className="desktop-shell-theme-toggle-icon-stack" aria-hidden>
              <Sun
                className={`desktop-shell-theme-toggle-glyph desktop-shell-theme-toggle-glyph--sun${
                  theme === 'light' ? ' is-active' : ''
                }`}
                strokeWidth={2.25}
              />
              <Moon
                className={`desktop-shell-theme-toggle-glyph desktop-shell-theme-toggle-glyph--moon${
                  theme === 'dark' ? ' is-active' : ''
                }`}
                strokeWidth={2.25}
              />
            </span>
          </button>
        ) : null}

        <button
          type="button"
          className="desktop-shell-support"
          title="Registro de Bugs"
          aria-label={
            supportUnreadBadge > 0
              ? `Registro de Bugs, ${supportUnreadBadge} não lidas`
              : 'Registro de Bugs'
          }
          onClick={() => onOpenSupport?.()}
        >
          <NavIconImg iconSrc="/icons/suporte-ios.png" />
          <span className="desktop-shell-support-label">Suporte</span>
          {supportUnreadBadge > 0 ? (
            <span className="desktop-shell-support-badge" aria-hidden>
              {supportUnreadBadge > 99 ? '99+' : supportUnreadBadge}
            </span>
          ) : null}
        </button>
      </aside>

      <div className="desktop-shell-main">
        <header
          className="desktop-shell-topbar"
          style={topbarStyle}
          data-accent-tone={topbarTone}
          aria-label="Página atual"
        >
          <h1 className="desktop-shell-topbar-title">
            <span className="desktop-shell-topbar-title-text">{pageTitle}</span>
            {topbarCountLabel ? (
              <span className="desktop-shell-topbar-count" aria-label={topbarCountLabel}>
                {topbarCountLabel}
              </span>
            ) : null}
          </h1>
          <div className="desktop-shell-topbar-actions">
            <span className="hidden max-w-[10rem] truncate text-[11px] font-medium text-white/85 xl:inline">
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

        <div className="desktop-shell-content custom-scrollbar">
          <div className="desktop-shell-content-inner">{children}</div>
        </div>
      </div>
    </div>
  );
}
