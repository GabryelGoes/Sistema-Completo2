import React, { useEffect, useMemo } from 'react';
import type { TabId } from '../TabBar';
import { OverlayPageNavBar } from '../ui/OverlayPageNavBar';
import { DesktopShellProvider } from '../ui/DesktopShellContext';
import { DesktopAppShell } from './DesktopAppShell';
import { ModuleTopbar } from './ModuleTopbar';
import { TouchModuleChromeProvider } from './TouchModuleChromeContext';
import type { NotificationCenterProps } from '../NotificationCenter';
import type { DesktopSidebarAccess, DesktopSidebarActionId } from '../../utils/desktopShellNav';
import {
  DESKTOP_NAV_ITEMS,
  desktopNavLabel,
  filterDesktopNav,
} from '../../utils/desktopShellNav';
import type { DesktopShellSidebarModuleId } from '../../utils/desktopShellOverlayModules';
import type { DesktopShellOverlayTopbar } from '../../utils/desktopShellOverlayModules';
import { moduleAccentColor, moduleTopbarTextTone } from '../../utils/appAppearance';

export type AuthenticatedAppFrameProps = {
  isDesktopShell: boolean;
  currentTab: TabId;
  onTabChange: (tab: TabId) => void;
  onBackFromOverlay: () => void;
  /** Label do botão Fechar nas páginas overlay (mobile). */
  overlayBackLabel?: string;
  allowedTabs?: TabId[];
  desktopSidebarAccess?: DesktopSidebarAccess;
  onDesktopSidebarAction?: (action: DesktopSidebarActionId) => void;
  displayName: string;
  photoUrl?: string | null;
  onOpenSettings?: () => void;
  onOpenProfileEditor?: () => void;
  onLogout?: () => void;
  onOpenSupport?: () => void;
  supportUnreadBadge?: number;
  orcamentosBadge?: number;
  agendaBadge?: number;
  notificationCenter?: Omit<NotificationCenterProps, 'placement'>;
  rdaHeaderControl?: React.ReactNode;
  /** Título/cor da barra superior quando um módulo da sidebar está aberto (PC). */
  shellOverlayTopbar?: DesktopShellOverlayTopbar | null;
  activeSidebarAction?: DesktopShellSidebarModuleId | null;
  /** Contagem exibida ao lado do título na barra superior (ex.: veículos no Pátio). */
  topbarCountLabel?: string;
  theme?: 'dark' | 'light';
  onThemeChange?: (theme: 'dark' | 'light') => void;
  children: React.ReactNode;
};

export function AuthenticatedAppFrame({
  isDesktopShell,
  currentTab,
  onTabChange,
  onBackFromOverlay,
  overlayBackLabel = 'Fechar',
  allowedTabs,
  desktopSidebarAccess,
  onDesktopSidebarAction,
  displayName,
  photoUrl,
  onOpenSettings,
  onOpenProfileEditor,
  onLogout,
  onOpenSupport,
  supportUnreadBadge,
  orcamentosBadge,
  agendaBadge,
  notificationCenter,
  rdaHeaderControl,
  shellOverlayTopbar = null,
  activeSidebarAction = null,
  topbarCountLabel,
  theme,
  onThemeChange,
  children,
}: AuthenticatedAppFrameProps) {
  if (isDesktopShell) {
    return (
      <div
        className="h-full min-h-0 flex flex-col overflow-hidden font-sans text-zinc-900 dark:text-zinc-100 transition-colors duration-300"
      >
        <DesktopShellProvider>
          <DesktopAppShell
            currentTab={currentTab}
            onTabChange={onTabChange}
            allowedTabs={allowedTabs}
            sidebarAccess={desktopSidebarAccess}
            onSidebarAction={onDesktopSidebarAction}
            displayName={displayName}
            photoUrl={photoUrl}
            onOpenSettings={onOpenSettings}
            onOpenProfileEditor={onOpenProfileEditor}
            onLogout={onLogout}
            onOpenSupport={onOpenSupport}
            supportUnreadBadge={supportUnreadBadge}
            orcamentosBadge={orcamentosBadge}
            agendaBadge={agendaBadge}
            notificationCenter={notificationCenter}
            rdaHeaderControl={rdaHeaderControl}
            shellOverlayTopbar={shellOverlayTopbar}
            activeSidebarAction={activeSidebarAction}
            topbarCountLabel={topbarCountLabel}
            theme={theme}
            onThemeChange={onThemeChange}
          >
            {children}
          </DesktopAppShell>
        </DesktopShellProvider>
      </div>
    );
  }

  return (
    <TouchModuleFrame
      currentTab={currentTab}
      onBackFromOverlay={onBackFromOverlay}
      overlayBackLabel={overlayBackLabel}
      allowedTabs={allowedTabs}
      displayName={displayName}
      photoUrl={photoUrl}
      onOpenSettings={onOpenSettings}
      onOpenProfileEditor={onOpenProfileEditor}
      onLogout={onLogout}
      notificationCenter={notificationCenter}
      rdaHeaderControl={rdaHeaderControl}
      shellOverlayTopbar={shellOverlayTopbar}
      topbarCountLabel={topbarCountLabel}
    >
      {children}
    </TouchModuleFrame>
  );
}

function TouchModuleFrame({
  currentTab,
  onBackFromOverlay,
  overlayBackLabel,
  allowedTabs,
  displayName,
  photoUrl,
  onOpenSettings,
  onOpenProfileEditor,
  onLogout,
  notificationCenter,
  rdaHeaderControl,
  shellOverlayTopbar,
  topbarCountLabel,
  children,
}: {
  currentTab: TabId;
  onBackFromOverlay: () => void;
  overlayBackLabel: string;
  allowedTabs?: TabId[];
  displayName: string;
  photoUrl?: string | null;
  onOpenSettings?: () => void;
  onOpenProfileEditor?: () => void;
  onLogout?: () => void;
  notificationCenter?: Omit<NotificationCenterProps, 'placement'>;
  rdaHeaderControl?: React.ReactNode;
  shellOverlayTopbar?: DesktopShellOverlayTopbar | null;
  topbarCountLabel?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.touchModuleTopbar = 'true';
    return () => {
      delete document.documentElement.dataset.touchModuleTopbar;
    };
  }, []);

  const nav = useMemo(() => filterDesktopNav(DESKTOP_NAV_ITEMS, allowedTabs), [allowedTabs]);
  const pageTitle = shellOverlayTopbar?.title ?? desktopNavLabel(currentTab, nav);
  const topbarAccent = shellOverlayTopbar?.accent ?? moduleAccentColor(currentTab);
  const topbarTone = shellOverlayTopbar?.tone ?? moduleTopbarTextTone(currentTab);
  const showBack = currentTab !== 'home' || !!shellOverlayTopbar;

  return (
    <TouchModuleChromeProvider>
      <div
        className="relative flex h-full min-h-0 flex-col overflow-hidden bg-light-page font-sans text-zinc-900 transition-colors duration-300 dark:bg-black dark:text-white"
      >
        <div className="pointer-events-none fixed left-1/2 top-0 z-0 h-[420px] w-[min(800px,100vw)] -translate-x-1/2 rounded-full bg-brand-yellow/8" />
        {/* OverlayPageNavBar legado desligado: fechar fica na ModuleTopbar. */}
        <OverlayPageNavBar visible={false} onBack={onBackFromOverlay} label={overlayBackLabel} />
        <ModuleTopbar
          variant="touch"
          title={pageTitle}
          countLabel={shellOverlayTopbar ? undefined : topbarCountLabel}
          accent={topbarAccent}
          tone={topbarTone}
          displayName={displayName}
          photoUrl={photoUrl}
          onOpenSettings={onOpenSettings}
          onOpenProfileEditor={onOpenProfileEditor}
          onLogout={onLogout}
          rdaHeaderControl={null}
          notificationCenter={notificationCenter}
          onBack={showBack ? onBackFromOverlay : undefined}
          backLabel={overlayBackLabel}
        />
        <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </TouchModuleChromeProvider>
  );
}
