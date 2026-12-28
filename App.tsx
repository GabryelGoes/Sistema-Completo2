import { startVehicleArrival } from './utils/vehicleArrival.js';
import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { Customer, Appointment } from './types';
import { SettingsModal } from './components/SettingsModal';
import { ChangePasswordsModal } from './components/ChangePasswordsModal';
import { type TabId } from './components/TabBar';
import { NotificationCenter, type NotificationCenterProps } from './components/NotificationCenter';
import {
  MacOsBudgetBannerStack,
  resolveBannerBoardScope,
  type MacOsBudgetBannerItem,
} from './components/MacOsBudgetBannerStack';
import { CommentPopUp } from './components/CommentPopUp';
import { playNotificationSound } from './utils/notificationSound';
import {
  isSelfAuthoredBanner,
  isSelfAuthoredNotification,
  type SessionNotifyIdentity,
} from './utils/notificationSelfFilter';
import { HomeView, type HomeAppId } from './components/views/HomeView';
import { BudgetHubViewerModal } from './components/BudgetHubViewerModal';
import {
  LazyAgendaView,
  LazyBudgetsHubView,
  LazyErrorBulletinView,
  LazyPatioView,
  LazyQualityRadarView,
  LazyReceptionView,
  LazyReportsView,
} from './components/views/lazyViews';
import { ViewLoadingFallback } from './components/ui/ViewLoadingFallback';
import { ReceptionSkeleton } from './components/skeletons/ReceptionSkeleton';
import { usePatioBudgetsHubNotifier } from './hooks/usePatioBudgetsHubNotifier';
import { LoginView, getStoredAuth, setStoredAuth, clearStoredAuth } from './components/views/LoginView';
import { useOrientation } from './components/views/useOrientation';
import {
  type AuthSession,
  type Notification,
  type ServiceOrderType,
  effectivePatioApproveBudgetItems,
  fetchMyAccess,
  getWorkshopSettings,
  deleteAppointment,
  getAppointments,
  getSupportUnreadCount,
  markNotificationRead,
  getServiceOrderById,
  registerOficinaRetorno,
  registerOficinaSaida,
  sendDeviceHeartbeat,
  logoutCurrentSession,
} from './services/apiService';
import {
  canOpenSettingsHub,
  EMPLOYEE_ACCESS_POLL_MS,
  homeModuleAllowed,
  clearPersistedAccessTrust,
  initialAccessTrustState,
  persistAccessTrust,
  permissionsToTabs as employeePermissionsToTabs,
  readPersistedAccessTrust,
  refreshAccessTrust,
  resolveUiPermissions,
  type AccessTrustState,
} from './utils/employeeAccess';
import {
  commitAccessSyncIfSessionMatches,
  createAccessSyncController,
} from './utils/employeeAccessSync';
import type { ServiceOrderStatus } from './constants/serviceOrderStages';
import { KeepAliveTabPanel } from './components/KeepAliveTabPanel';
import { applyAccentToRoot, DEFAULT_ACCENT, moduleAccentColor } from './utils/appAppearance';
import { setLabProductKinds } from './utils/moduleMetadata';
import { setLabQuickServices } from './utils/labQuickServices';
import { ModalLayerProvider } from './components/ui/ModalLayerContext';
import { ModalPortalHostProvider } from './components/ui/ModalPortalHostContext';
import { BackNavigationProvider } from './components/ui/BackNavigationContext';
import { DesktopEscapeCloseBridge } from './components/ui/DesktopEscapeCloseBridge';
import { AuthenticatedAppFrame } from './components/layout/AuthenticatedAppFrame';
import { useDesktopShell } from './hooks/useDesktopShell';
import { AdminProfileModal } from './components/AdminProfileModal';
import { UserProfileModal } from './components/UserProfileModal';
import { SupportBugsChatModal } from './components/SupportBugsChatModal';
import { RdaAssistantPanel } from './components/rda/RdaAssistantPanel';
import {
  resolveDesktopSidebarAccess,
  type DesktopSidebarActionId,
} from './utils/desktopShellNav';
import {
  resolveActiveDesktopSidebarAction,
  resolveDesktopShellOverlayTopbar,
} from './utils/desktopShellOverlayModules';
import { useBarcodeWedgeListener } from './hooks/useBarcodeWedgeListener';
import { tryActiveBarcodeScanClaim } from './utils/activeBarcodeScanClaim';
import { parseLabOsQrPayload } from './utils/labOsQrCode';
import type { WorkshopPartsBootIntent } from './components/WorkshopPartsModal';
import { LabOsScanQuickModal } from './components/LabOsScanQuickModal';
import { LabScanBatchPanel, type LabScanBatchItem } from './components/lab/LabScanBatchPanel';
import {
  loadLabScanMode,
  saveLabScanMode,
  type LabScanMode,
} from './utils/labScanMode';
import {
  setLabelTemplatesSyncAuthContext,
  syncLabelTemplatesFromServer,
} from './utils/labelTemplatesSync';
import { useAgendaReminders } from './hooks/useAgendaReminders';
import {
  appointmentLocalDateKey,
  localDateKey,
  readAgendaReminderSettings,
  writeAgendaReminderSettings,
  type AgendaReminderSettings,
} from './utils/agendaReminderSettings';
import {
  readRdaBannerSettings,
  rdaBannerAllowedForSeverity,
  writeRdaBannerSettings,
  type RdaBannerSettings,
} from './utils/rdaBannerSettings';
import { clientCanViewProactiveIntelligence } from './utils/rdaProactiveClientAccess';
import { RdaHeaderAlertsControl } from './components/rda/RdaHeaderAlertsControl';
import { RdaProactiveIntelligencePanel } from './components/rda/RdaProactiveIntelligencePanel';
import { RdaProductivityPanel } from './components/rda/RdaProductivityPanel';

import { lazyWithRetry } from './utils/lazyWithRetry';

type ShellProfileModal = 'user' | 'admin' | null;

const LazyWorkshopPartsModal = lazyWithRetry(() =>
  import('./components/WorkshopPartsModal').then((m) => ({ default: m.WorkshopPartsModal }))
);
const LazyTvPatioModal = lazyWithRetry(() =>
  import('./components/TvPatioModal').then((m) => ({ default: m.TvPatioModal }))
);

function LazyTabBoundary({
  label,
  fallback,
  children,
}: {
  label: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? <ViewLoadingFallback label={label} />}>{children}</Suspense>
  );
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => {
    try {
      return getStoredAuth();
    } catch {
      return null;
    }
  });
  const authSessionRef = useRef(authSession);
  authSessionRef.current = authSession;
  /**
   * Confiança do sync de permissões. No F5 reabre em `grace` (sessionStorage)
   * para a home não montar só Agenda/Pátio/Orçamentos/Lab e depois “popar” o resto.
   */
  const [accessTrust, setAccessTrust] = useState<AccessTrustState>(() =>
    refreshAccessTrust(readPersistedAccessTrust())
  );
  const accessTrustRef = useRef(accessTrust);
  accessTrustRef.current = accessTrust;
  const accessSyncRef = useRef(createAccessSyncController());
  const accessTrustNow = refreshAccessTrust(accessTrust);
  const commitAccessTrust = useCallback((next: AccessTrustState) => {
    accessTrustRef.current = next;
    setAccessTrust(next);
    persistAccessTrust(next);
  }, []);
  const uiUserPermissions =
    authSession?.role === 'user'
      ? resolveUiPermissions(authSession.permissions, accessTrustNow)
      : undefined;
  /** Grade da home: só libera tiles sensíveis com trust ok (admin sempre pronto). */
  const homeModulesReady =
    authSession?.role === 'admin' ||
    accessTrustNow.status === 'verified' ||
    accessTrustNow.status === 'grace';
  const [currentTab, setCurrentTab] = useState<TabId>('home');
  /** Abas já visitadas (admin / full access): mantém views montadas para preservar estado. */
  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(() => new Set(['home']));
  /** Abas já visitadas (usuário limitado). */
  const [visitedUserTabs, setVisitedUserTabs] = useState<Set<TabId>>(() => new Set(['home']));

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUserChangePasswordsOpen, setIsUserChangePasswordsOpen] = useState(false);
  const [commentPopUpNotification, setCommentPopUpNotification] = useState<Notification | null>(null);
  /** Visualizar orçamento a partir do hub (permanece na aba Orçamentos). */
  const [hubBudgetViewer, setHubBudgetViewer] = useState<{ serviceOrderId: string; budgetId: string } | null>(null);
  const [laboratorioPendingOrderId, setLaboratorioPendingOrderId] = useState<string | null>(null);
  /** Token para forçar reabertura do modal ao reescanear a mesma OS. */
  const [laboratorioPendingScanToken, setLaboratorioPendingScanToken] = useState(0);
  /** Modal rápido ao escanear QR da peça do laboratório (qualquer tela). */
  const [labOsScanQuick, setLabOsScanQuick] = useState<{ id: string; token: number } | null>(null);
  /** Modo da pistola no Laboratório: consultar | saida | retorno */
  const [labScanMode, setLabScanMode] = useState<LabScanMode>(() => loadLabScanMode());
  const [labScanBatch, setLabScanBatch] = useState<LabScanBatchItem[]>([]);
  const [labScanBatchConfirming, setLabScanBatchConfirming] = useState(false);
  const labScanBusyRef = useRef(false);
  const [patioPendingOrderId, setPatioPendingOrderId] = useState<string | null>(null);
  const [shellProfileModal, setShellProfileModal] = useState<ShellProfileModal>(null);
  const [isPartsModalOpen, setIsPartsModalOpen] = useState(false);
  const [partsBootIntent, setPartsBootIntent] = useState<WorkshopPartsBootIntent | null>(null);
  const isPartsModalOpenRef = useRef(false);
  const partsExitGuardRef = useRef<null | ((proceed: () => void) => void)>(null);
  const [isTvPatioModalOpen, setIsTvPatioModalOpen] = useState(false);
  const [settingsHubOpen, setSettingsHubOpen] = useState(false);
  const [isSupportChatOpen, setIsSupportChatOpen] = useState(false);
  const [supportUnreadBadge, setSupportUnreadBadge] = useState(0);
  const homeSettingsHubOpenerRef = useRef<(() => void) | null>(null);
  const homeSettingsHubCloserRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isPartsModalOpenRef.current = isPartsModalOpen;
  }, [isPartsModalOpen]);

  const closePartsModalState = useCallback(() => {
    setIsPartsModalOpen(false);
    setPartsBootIntent(null);
  }, []);

  /** Fecha o Estoque; se o modo Balanço estiver ativo, confirma antes. */
  const requestClosePartsModal = useCallback(
    (afterClose?: () => void) => {
      const finish = () => {
        closePartsModalState();
        afterClose?.();
      };
      if (isPartsModalOpenRef.current && partsExitGuardRef.current) {
        partsExitGuardRef.current(finish);
      } else {
        finish();
      }
    },
    [closePartsModalState]
  );

  /** Fecha Estoque (+ confirma Balanço) e demais overlays que cobrem a tela. */
  const dismissShellOverlaysForNavigation = useCallback(
    (after?: () => void) => {
      requestClosePartsModal(() => {
        setIsTvPatioModalOpen(false);
        setSettingsHubOpen(false);
        setIsSettingsOpen(false);
        setIsSupportChatOpen(false);
        after?.();
      });
    },
    [requestClosePartsModal]
  );

  /** Fecha modais/hubs abertos pelos atalhos da sidebar (modo PC). */
  const dismissDesktopShellOverlays = useCallback(() => {
    const dismissRest = () => {
      setIsTvPatioModalOpen(false);
      setIsSettingsOpen(false);
      setSettingsHubOpen(false);
      setIsSupportChatOpen(false);
    };
    requestClosePartsModal(dismissRest);
  }, [requestClosePartsModal]);

  const desktopSidebarAccess = useMemo(
    () =>
      resolveDesktopSidebarAccess(
        authSession?.role === 'admin' ? 'admin' : authSession?.role === 'user' ? 'user' : undefined,
        authSession?.role === 'user' ? uiUserPermissions : undefined
      ),
    [authSession?.role, uiUserPermissions]
  );

  /**
   * Abre o hub de Ajustes por cima da tela atual (Estoque, TV, abas, etc.).
   * Não fecha overlays de baixo — ao Esc/X o usuário volta exatamente para onde estava.
   */
  const openSettingsHubOverlay = useCallback(() => {
    setIsSettingsOpen(false);
    setIsSupportChatOpen(false);
    setIsUserChangePasswordsOpen(false);
    setSettingsHubOpen(true);
  }, []);

  const [patioModuleHomeNonce, setPatioModuleHomeNonce] = useState(0);
  const [laboratorioModuleHomeNonce, setLaboratorioModuleHomeNonce] = useState(0);

  const handleDesktopSidebarAction = useCallback(
    (action: DesktopSidebarActionId) => {
      const role = authSession?.role === 'admin' ? 'admin' : authSession?.role === 'user' ? 'user' : undefined;
      const perms = authSession?.role === 'user' ? uiUserPermissions : undefined;
      /** Clique de novo no ícone ativo fecha o overlay e volta ao módulo de baixo. */
      if (action === 'estoque_pecas' && isPartsModalOpen) {
        requestClosePartsModal();
        return;
      }
      if (action === 'tvs_oficina' && isTvPatioModalOpen) {
        setIsTvPatioModalOpen(false);
        return;
      }
      if (action === 'configuracoes' && (settingsHubOpen || isSettingsOpen)) {
        setSettingsHubOpen(false);
        setIsSettingsOpen(false);
        return;
      }
      if (action === 'estoque_pecas') {
        if (!homeModuleAllowed('parts_stock', role, perms)) return;
        setIsTvPatioModalOpen(false);
        setIsSettingsOpen(false);
        setSettingsHubOpen(false);
        setIsSupportChatOpen(false);
        setIsPartsModalOpen(true);
        return;
      }
      if (action === 'tvs_oficina') {
        if (!homeModuleAllowed('tv_patio', role, perms)) return;
        requestClosePartsModal(() => {
          setIsSettingsOpen(false);
          setSettingsHubOpen(false);
          setIsSupportChatOpen(false);
          setIsTvPatioModalOpen(true);
        });
        return;
      }
      if (action === 'configuracoes') {
        if (!canOpenSettingsHub(role, perms)) return;
        openSettingsHubOverlay();
        return;
      }
    },
    [
      authSession?.role,
      uiUserPermissions,
      openSettingsHubOverlay,
      requestClosePartsModal,
      isPartsModalOpen,
      isTvPatioModalOpen,
      settingsHubOpen,
      isSettingsOpen,
    ]
  );

  const handleDesktopTabChange = useCallback(
    (
      tab: TabId,
      setTab: React.Dispatch<React.SetStateAction<TabId>>,
      current: TabId
    ) => {
      const hadOverlay =
        isPartsModalOpen || isTvPatioModalOpen || isSettingsOpen || settingsHubOpen || isSupportChatOpen;
      dismissDesktopShellOverlays();
      if (tab === current) {
        // Overlay aberto: só fecha e mantém a OS/tela onde estava.
        if (hadOverlay) return;
        if (tab === 'patio') setPatioModuleHomeNonce((n) => n + 1);
        else if (tab === 'laboratorio') setLaboratorioModuleHomeNonce((n) => n + 1);
        return;
      }
      if (tab === 'patio') {
        void import('./services/boardWarmup').then((m) => m.warmPatioOrLaboratoryBoard('vehicle'));
      } else if (tab === 'laboratorio') {
        void import('./services/boardWarmup').then((m) => m.warmPatioOrLaboratoryBoard('module'));
      }
      setTab(tab);
    },
    [
      dismissDesktopShellOverlays,
      isPartsModalOpen,
      isTvPatioModalOpen,
      isSettingsOpen,
      settingsHubOpen,
      isSupportChatOpen,
    ]
  );

  // Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [patioActiveCount, setPatioActiveCount] = useState(0);
  const [vehicleModalOsLabel, setVehicleModalOsLabel] = useState<string | null>(null);
  const [laboratorioActiveCount, setLaboratorioActiveCount] = useState(0);

  // Modo cinematográfico: embaçar placas em todo o app (para gravar tela / redes sociais)
  const [cinematographicMode, setCinematographicMode] = useState(false);
  /** Banners macOS de orçamento (ligado por padrão). */
  const [budgetBannerNotifications, setBudgetBannerNotifications] = useState(true);
  /** Banners macOS de comentários (ligado por padrão). */
  const [commentBannerNotifications, setCommentBannerNotifications] = useState(true);
  /** Banners macOS do RDA Intelligence. */
  const [rdaBannerSettings, setRdaBannerSettings] = useState<RdaBannerSettings>(() =>
    readRdaBannerSettings()
  );
  const [isRdaProactiveOpen, setIsRdaProactiveOpen] = useState(false);
  const [rdaProactiveFocusAlertId, setRdaProactiveFocusAlertId] = useState<string | null>(null);
  const [isRdaProductivityOpen, setIsRdaProductivityOpen] = useState(false);
  const [rdaProductivityFocusTaskId, setRdaProductivityFocusTaskId] = useState<string | null>(
    null
  );
  const [rdaHeaderRefreshToken, setRdaHeaderRefreshToken] = useState(0);
  /** Lembretes da Agenda (banners + bloco home). */
  const [agendaReminderSettings, setAgendaReminderSettings] = useState<AgendaReminderSettings>(() =>
    readAgendaReminderSettings()
  );
  /** Embaça orçamentos sem verificação (ligado por padrão). */
  const [blurUnverifiedBudgets, setBlurUnverifiedBudgets] = useState(true);
  const [budgetBannerItems, setBudgetBannerItems] = useState<MacOsBudgetBannerItem[]>([]);
  const [minimizedBudgetBanners, setMinimizedBudgetBanners] = useState<MacOsBudgetBannerItem[]>([]);

  // Device Orientation
  const orientation = useOrientation();
  const isDesktopShell = useDesktopShell();

  const activeDesktopSidebarAction = useMemo(() => {
    return resolveActiveDesktopSidebarAction(
      isPartsModalOpen,
      isTvPatioModalOpen,
      isSettingsOpen,
      settingsHubOpen
    );
  }, [isPartsModalOpen, isTvPatioModalOpen, isSettingsOpen, settingsHubOpen]);

  // Appointments State
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const agendaTodayBadge = useMemo(() => {
    const today = localDateKey(new Date());
    return appointments.filter(
      (a) => a.status === 'scheduled' && appointmentLocalDateKey(a) === today
    ).length;
  }, [appointments]);

  const refreshAppointmentsList = useCallback(async () => {
    try {
      const list = await getAppointments();
      setAppointments(list);
    } catch (err) {
      console.error('Erro ao carregar agendamentos', err);
    }
  }, []);

  useEffect(() => {
    if (!authSession) return;
    void refreshAppointmentsList();
    const id = window.setInterval(() => void refreshAppointmentsList(), 120_000);
    return () => window.clearInterval(id);
  }, [authSession, refreshAppointmentsList]);

  // Estado para transferir dados do Histórico (Pátio) para a Recepção
  const [prefillData, setPrefillData] = useState<Customer | null>(null);
  const [receptionForcedMode, setReceptionForcedMode] = useState<'vehicle' | 'module' | null>(null);
  const [receptionUiMode, setReceptionUiMode] = useState<'vehicle' | 'module'>('vehicle');
  const [receptionInitialModuleStatus, setReceptionInitialModuleStatus] =
    useState<ServiceOrderStatus | null>(null);
  /** Ao fechar a Recepção aberta a partir do Pátio/Lab (criar veículo/módulo ou “usar dados”), voltar para esta aba em vez do Início. */
  const [returnTabAfterReception, setReturnTabAfterReception] = useState<TabId | null>(null);
  /** Agenda → “Chegou ao pátio”: id do agendamento (excluir após ficha criada; gesto voltar reabre o modal de detalhe). */
  const [agendaIntakeSourceAppointmentId, setAgendaIntakeSourceAppointmentId] = useState<string | null>(null);
  /** Após voltar da Recepção para a Agenda: reabrir modal de detalhe deste id (uma vez). */
  const [agendaPendingDetailAppointmentId, setAgendaPendingDetailAppointmentId] = useState<string | null>(null);

  // Nome do admin (vem das configurações da oficina; atualizado ao salvar no Perfil do administrador)
  const [adminDisplayName, setAdminDisplayName] = useState<string>('Rei do ABS');
  const [adminPhotoUrl, setAdminPhotoUrl] = useState<string | null>(null);
  // Dispara refresh da lista em "Usuários do sistema" quando o admin salva o perfil
  const [systemUsersRefreshTrigger, setSystemUsersRefreshTrigger] = useState(0);

  const userAllowedTabs =
    authSession?.role === 'user' ? (employeePermissionsToTabs(uiUserPermissions) as TabId[]) : [];
  const hasFullAccess = authSession?.role === 'user' && !!uiUserPermissions?.full_access;
  const isLimitedSystemUser = authSession?.role === 'user' && !hasFullAccess;
  const canVerifyBudgetsApp = authSession?.role === 'admin' || hasFullAccess;
  const canApproveBudgetItemsApp =
    authSession?.role === 'admin' ||
    (authSession?.role === 'user' && effectivePatioApproveBudgetItems(uiUserPermissions));
  const budgetHubActorOptions =
    authSession?.role === 'admin'
      ? { actor: 'admin' as const, actorDisplayName: adminDisplayName }
      : authSession?.role === 'user'
        ? {
            actor: 'technician' as const,
            actorTechnicianSlug: authSession.userId,
            actorTechnicianName: authSession.displayName ?? authSession.username,
            actorDisplayName: authSession.displayName ?? authSession.username,
          }
        : undefined;
  /** Qualquer usuário logado pode tentar excluir; a senha do admin (ou de exclusão) é a proteção. */
  const canDeleteOrdersInReports = Boolean(authSession);
  const canViewRdaProactive = useMemo(
    () =>
      clientCanViewProactiveIntelligence({
        role: authSession?.role,
        isTechnician: authSession?.role === 'user' ? Boolean(authSession.isTechnician) : false,
        permissions:
          authSession?.role === 'user' && uiUserPermissions
            ? (uiUserPermissions as unknown as Record<string, boolean>)
            : null,
      }),
    [authSession?.role, authSession?.isTechnician, uiUserPermissions]
  );

  const openRdaProactivePanel = useCallback((focusAlertId?: string | null) => {
    setRdaProactiveFocusAlertId(focusAlertId?.trim() || null);
    setIsRdaProactiveOpen(true);
  }, []);

  const closeRdaProactivePanel = useCallback(() => {
    setIsRdaProactiveOpen(false);
    setRdaProactiveFocusAlertId(null);
    setRdaHeaderRefreshToken((n) => n + 1);
  }, []);

  const openRdaProductivityPanel = useCallback((focusTaskId?: string | null) => {
    setRdaProductivityFocusTaskId(focusTaskId?.trim() || null);
    setIsRdaProductivityOpen(true);
  }, []);

  const closeRdaProductivityPanel = useCallback(() => {
    setIsRdaProductivityOpen(false);
    setRdaProductivityFocusTaskId(null);
  }, []);
  const [userTab, setUserTab] = useState<TabId>('home');
  const activeAppTab: TabId = isLimitedSystemUser ? userTab : currentTab;
  const showMobileBackgroundNotifications =
    !isDesktopShell && activeAppTab !== 'patio' && activeAppTab !== 'laboratorio';

  const shellOverlayTopbar = useMemo(() => {
    const moduleBar = resolveDesktopShellOverlayTopbar(
      isPartsModalOpen,
      isTvPatioModalOpen,
      isSettingsOpen,
      settingsHubOpen
    );
    if (moduleBar) return moduleBar;
    if (activeAppTab === 'reception') {
      return {
        title: receptionUiMode === 'module' ? 'Cadastro de Peças' : 'Cadastro de Veículos',
        accent: moduleAccentColor('reception'),
        tone: 'light' as const,
      };
    }
    return null;
  }, [
    isPartsModalOpen,
    isTvPatioModalOpen,
    isSettingsOpen,
    settingsHubOpen,
    activeAppTab,
    receptionUiMode,
  ]);

  useEffect(() => {
    if (!authSession) return;
    const prefetchHeavyViews = () => {
      void import('./services/boardWarmup').then((m) => {
        m.prefetchPatioViewChunk();
        m.warmPatioOrLaboratoryBoard('vehicle');
        m.warmPatioOrLaboratoryBoard('module');
      });
      void import('./components/views/ReceptionView');
      void import('./components/views/AgendaView');
      void import('./components/views/BudgetsHubView');
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetchHeavyViews, { timeout: 900 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prefetchHeavyViews, 400);
    return () => clearTimeout(timer);
  }, [authSession]);

  const desktopTopbarCountLabel = useMemo(() => {
    if (shellOverlayTopbar) return undefined;
    if (vehicleModalOsLabel) return vehicleModalOsLabel;
    if (activeAppTab === 'patio') {
      return patioActiveCount === 1 ? '1 veículo' : `${patioActiveCount} veículos`;
    }
    if (activeAppTab === 'laboratorio') {
      return laboratorioActiveCount === 1 ? '1 módulo' : `${laboratorioActiveCount} módulos`;
    }
    return undefined;
  }, [shellOverlayTopbar, activeAppTab, patioActiveCount, laboratorioActiveCount, vehicleModalOsLabel]);

  const handleOpenBudgetFromHub = useCallback((serviceOrderId: string, budgetId: string) => {
    setHubBudgetViewer({ serviceOrderId, budgetId });
  }, []);

  const goToOrcamentosTab = useCallback(() => {
    if (isLimitedSystemUser) {
      setVisitedUserTabs((prev) => {
        if (prev.has('orcamentos')) return prev;
        const next = new Set(prev);
        next.add('orcamentos');
        return next;
      });
      setUserTab('orcamentos');
    } else {
      setVisitedTabs((prev) => {
        if (prev.has('orcamentos')) return prev;
        const next = new Set(prev);
        next.add('orcamentos');
        return next;
      });
      setCurrentTab('orcamentos');
    }
  }, [isLimitedSystemUser]);

  const goToAgendaTab = useCallback(
    (appointmentId?: string | null) => {
      dismissShellOverlaysForNavigation();
      if (appointmentId) setAgendaPendingDetailAppointmentId(appointmentId);
      if (isLimitedSystemUser) {
        setVisitedUserTabs((prev) => {
          if (prev.has('agenda')) return prev;
          const next = new Set(prev);
          next.add('agenda');
          return next;
        });
        if (userAllowedTabs.includes('agenda')) setUserTab('agenda');
        else setUserTab('home');
      } else {
        setVisitedTabs((prev) => {
          if (prev.has('agenda')) return prev;
          const next = new Set(prev);
          next.add('agenda');
          return next;
        });
        setCurrentTab('agenda');
      }
    },
    [dismissShellOverlaysForNavigation, isLimitedSystemUser, userAllowedTabs]
  );

  /** Limpa banners do canto e os minimizados no sino (após agir numa notificação). */
  const clearAllSystemBanners = useCallback(() => {
    setBudgetBannerItems([]);
    setMinimizedBudgetBanners([]);
  }, []);

  /**
   * Destino aberto a partir de banner/notificação: ao fechar modal/página, limpa banners de novo.
   * (Já limpamos no clique; o flag cobre fechar depois e evita limpar OS abertas por outros fluxos.)
   */
  const clearBannersOnDestinationCloseRef = useRef(false);

  const beginNotificationDestination = useCallback(() => {
    clearBannersOnDestinationCloseRef.current = true;
    clearAllSystemBanners();
  }, [clearAllSystemBanners]);

  const clearBannersAfterNotificationDestination = useCallback(() => {
    if (!clearBannersOnDestinationCloseRef.current) return;
    clearBannersOnDestinationCloseRef.current = false;
    clearAllSystemBanners();
  }, [clearAllSystemBanners]);

  /**
   * Clique no banner: abre o destino e remove todos os banners.
   * Ao fechar o modal/página aberto a partir do banner, também limpa (idempotente).
   */
  const openBudgetFromBanner = useCallback(
    (item: MacOsBudgetBannerItem) => {
      beginNotificationDestination();

      if (item.kind === 'agenda_day_before' || item.kind === 'agenda_soon') {
        goToAgendaTab(item.appointmentId || item.serviceOrderId || null);
        // Página da Agenda: banners já limpos no clique; sem modal App-level ao fechar.
        clearBannersOnDestinationCloseRef.current = false;
        return;
      }
      if (item.kind === 'comment') {
        if (item.commentNotification) {
          setCommentPopUpNotification(item.commentNotification);
        }
        return;
      }
      if (item.kind === 'rda_management_alert') {
        openRdaProactivePanel(item.rdaAlertId || null);
        return;
      }
      if (item.kind === 'rda_productivity_task') {
        openRdaProductivityPanel(item.rdaTaskId || null);
        return;
      }
      if (item.kind === 'lab_sem_conserto') {
        const soId = item.serviceOrderId?.trim() || '';
        if (!soId) return;
        setLabOsScanQuick(null);
        setLaboratorioPendingOrderId(soId);
        setLaboratorioPendingScanToken(Date.now());
        dismissShellOverlaysForNavigation();
        if (isLimitedSystemUser) {
          setVisitedUserTabs((prev) => {
            if (prev.has('laboratorio')) return prev;
            const next = new Set(prev);
            next.add('laboratorio');
            return next;
          });
          if (userAllowedTabs.includes('laboratorio')) setUserTab('laboratorio');
          else setUserTab('home');
        } else {
          setVisitedTabs((prev) => {
            if (prev.has('laboratorio')) return prev;
            const next = new Set(prev);
            next.add('laboratorio');
            return next;
          });
          setCurrentTab('laboratorio');
        }
        return;
      }
      const soId = item.serviceOrderId?.trim() || '';
      const budgetId = item.budgetId?.trim() || '';
      if (!soId || !budgetId) return;
      goToOrcamentosTab();
      setHubBudgetViewer({ serviceOrderId: soId, budgetId });
    },
    [
      beginNotificationDestination,
      dismissShellOverlaysForNavigation,
      goToAgendaTab,
      goToOrcamentosTab,
      isLimitedSystemUser,
      openRdaProactivePanel,
      openRdaProductivityPanel,
      userAllowedTabs,
    ]
  );

  const closeCommentPopUp = useCallback(() => {
    setCommentPopUpNotification(null);
    clearBannersOnDestinationCloseRef.current = false;
    clearAllSystemBanners();
  }, [clearAllSystemBanners]);

  const closeHubBudgetViewer = useCallback(() => {
    setHubBudgetViewer(null);
    clearBannersAfterNotificationDestination();
  }, [clearBannersAfterNotificationDestination]);

  const handleMinimizeBudgetBanners = useCallback((items: MacOsBudgetBannerItem[]) => {
    setMinimizedBudgetBanners((prev) => {
      const byId = new Map(prev.map((x) => [x.id, x]));
      for (const it of items) byId.set(it.id, it);
      return Array.from(byId.values());
    });
    const ids = new Set(items.map((x) => x.id));
    setBudgetBannerItems((prev) => prev.filter((x) => !ids.has(x.id)));
  }, []);

  const handleMinimizedBudgetActivate = useCallback(
    (item: MacOsBudgetBannerItem) => {
      setMinimizedBudgetBanners((prev) => prev.filter((x) => x.id !== item.id));
      openBudgetFromBanner(item);
    },
    [openBudgetFromBanner]
  );

  const sessionNotifyIdentity = useMemo((): SessionNotifyIdentity | null => {
    if (!authSession) return null;
    return {
      userId: authSession.userId ?? null,
      role: authSession.role === 'admin' || authSession.role === 'user' ? authSession.role : null,
      displayNames: [
        authSession.displayName,
        authSession.username,
        authSession.role === 'admin' ? adminDisplayName : null,
        authSession.role === 'admin' ? 'Administrador' : null,
        authSession.role === 'admin' ? 'Gerência' : null,
        authSession.role === 'admin' ? 'Rei do ABS' : null,
      ],
    };
  }, [authSession, adminDisplayName]);

  const pushBudgetBanner = useCallback(
    (item: MacOsBudgetBannerItem) => {
      const isAgenda =
        item.kind === 'agenda_day_before' || item.kind === 'agenda_soon';
      const isRda = item.kind === 'rda_management_alert' || item.kind === 'rda_productivity_task';
      if (!isDesktopShell && !isAgenda) return;
      const isComment = item.kind === 'comment';
      const isLabSemConserto = item.kind === 'lab_sem_conserto';
      if (
        !isAgenda &&
        !isRda &&
        isSelfAuthoredBanner(item.authorName, item.authorUserId ?? null, sessionNotifyIdentity)
      ) {
        return;
      }
      if (isAgenda) {
        if (item.kind === 'agenda_day_before' && !agendaReminderSettings.dayBeforeEnabled) return;
        if (item.kind === 'agenda_soon' && !agendaReminderSettings.soonEnabled) return;
      } else if (isRda) {
        if (!rdaBannerAllowedForSeverity(rdaBannerSettings, item.rdaSeverity)) return;
      } else if (isComment && !commentBannerNotifications) return;
      else if (!isComment && !isLabSemConserto && !budgetBannerNotifications) return;
      setMinimizedBudgetBanners((prev) =>
        prev.filter((x) => {
          if (isAgenda) {
            return x.id !== item.id;
          }
          if (isRda) {
            return !(
              x.kind === 'rda_management_alert' &&
              (x.id === item.id ||
                (item.rdaAlertId && x.rdaAlertId === item.rdaAlertId))
            );
          }
          if (isComment) {
            return !(x.kind === 'comment' && x.id === item.id);
          }
          if (isLabSemConserto) {
            return !(
              x.kind === 'lab_sem_conserto' && x.serviceOrderId === item.serviceOrderId
            );
          }
          return !(x.budgetId === item.budgetId && x.kind === item.kind);
        })
      );
      setBudgetBannerItems((prev) => {
        if (
          prev.some((x) =>
            isAgenda
              ? x.id === item.id
              : isRda
                ? x.id === item.id ||
                  (x.kind === 'rda_management_alert' &&
                    !!item.rdaAlertId &&
                    x.rdaAlertId === item.rdaAlertId)
                : isComment
                  ? x.id === item.id || (x.kind === 'comment' && x.commentNotification?.id === item.id)
                  : isLabSemConserto
                    ? x.id === item.id ||
                      (x.kind === 'lab_sem_conserto' && x.serviceOrderId === item.serviceOrderId)
                    : x.id === item.id || (x.budgetId === item.budgetId && x.kind === item.kind)
          )
        ) {
          return prev;
        }
        // Sem corte agressivo: novos banners sempre entram; soft-cap alto só para memória.
        return [item, ...prev].slice(0, 80);
      });
    },
    [
      isDesktopShell,
      budgetBannerNotifications,
      commentBannerNotifications,
      rdaBannerSettings,
      agendaReminderSettings.dayBeforeEnabled,
      agendaReminderSettings.soonEnabled,
      sessionNotifyIdentity,
    ]
  );

  useAgendaReminders({
    appointments,
    settings: agendaReminderSettings,
    enabled: Boolean(authSession),
    pushBanner: pushBudgetBanner,
    pollMs: 30_000,
  });

  const handleNewCommentNotification = useCallback(
    (n: Notification) => {
      if (isSelfAuthoredNotification(n.payload as Record<string, unknown>, sessionNotifyIdentity)) {
        return;
      }
      // Toque próprio de comentário (diferente do arpejo de orçamento).
      playNotificationSound();
      if (isDesktopShell && commentBannerNotifications) {
        const soId =
          typeof n.payload.service_order_id === 'string' ? n.payload.service_order_id.trim() : '';
        const author =
          (typeof n.payload.author_display_name === 'string' && n.payload.author_display_name.trim()) ||
          (typeof n.payload.technician_name === 'string' && n.payload.technician_name.trim()) ||
          null;
        const authorPhotoUrl =
          typeof n.payload.author_photo_url === 'string' && n.payload.author_photo_url.trim()
            ? n.payload.author_photo_url.trim()
            : null;
        const authorUserId =
          typeof n.payload.author_user_id === 'string' && n.payload.author_user_id.trim()
            ? n.payload.author_user_id.trim()
            : null;
        const commentText =
          typeof n.payload.text === 'string' ? n.payload.text : null;
        const orderTypeRaw =
          typeof n.payload.order_type === 'string' ? n.payload.order_type.trim().toLowerCase() : '';
        pushBudgetBanner({
          id: n.id,
          kind: 'comment',
          serviceOrderId: soId,
          vehicleModel:
            typeof n.payload.vehicle_model === 'string' ? n.payload.vehicle_model : null,
          vehiclePlate:
            typeof n.payload.vehicle_plate === 'string' ? n.payload.vehicle_plate : null,
          customerName:
            typeof n.payload.customer_name === 'string' ? n.payload.customer_name : null,
          authorName: author,
          authorPhotoUrl,
          authorUserId,
          commentText,
          commentNotification: n,
          boardScope: resolveBannerBoardScope({
            kind: 'comment',
            orderType: orderTypeRaw || null,
          }),
        });
        // No PC com banners: o alerta fica no canto; clique abre o pop-up de resposta.
        return;
      }
      setCommentPopUpNotification(n);
    },
    [isDesktopShell, commentBannerNotifications, pushBudgetBanner, sessionNotifyIdentity]
  );

  const handleBudgetHubEvents = useCallback(
    (events: import('./hooks/usePatioBudgetsHubNotifier').PatioBudgetHubEvent[]) => {
      if (!isDesktopShell || !budgetBannerNotifications) return;
      for (const ev of events) {
        const kind =
          ev.kind === 'created'
            ? 'budget_created'
            : ev.kind === 'edited'
              ? 'budget_edited'
              : ev.kind === 'approved'
                ? 'budget_items_approved'
                : 'budget_verified';
        const authorName =
          ev.kind === 'verified'
            ? ev.item.verifiedByName
            : ev.item.lastActorName ?? null;
        const authorPhotoUrl =
          ev.kind === 'verified'
            ? ev.item.verifiedByPhotoUrl ?? null
            : ev.item.lastActorPhotoUrl ?? null;
        // Verificação: não usar lastActorUserId (pode ser de quem editou antes).
        const authorUserId =
          ev.kind === 'verified' ? null : ev.item.lastActorUserId ?? null;
        if (isSelfAuthoredBanner(authorName, authorUserId, sessionNotifyIdentity)) continue;
        pushBudgetBanner({
          id: `${ev.kind}-${ev.item.budgetId}-${ev.item.contentSignature.slice(0, 12)}-${ev.item.approvalFingerprint ?? ''}-${ev.item.verifiedAt ?? ''}`,
          kind,
          serviceOrderId: ev.item.serviceOrderId,
          budgetId: ev.item.budgetId,
          vehicleModel: ev.item.vehicleModel || ev.item.cardName,
          vehiclePlate: ev.item.plate,
          authorName,
          authorPhotoUrl,
          authorUserId,
          budgetNumber: ev.budgetNumber,
          approvedItemsCount:
            ev.kind === 'approved' ? ev.item.approvedItemsCount ?? null : null,
          boardScope: resolveBannerBoardScope({
            kind,
            orderType: ev.item.orderType ?? null,
          }),
        });
      }
    },
    [isDesktopShell, budgetBannerNotifications, pushBudgetBanner, sessionNotifyIdentity]
  );

  const patioBudgetsHub = usePatioBudgetsHubNotifier({
    enabled: Boolean(authSession),
    activeTab: activeAppTab,
    sessionIdentity: sessionNotifyIdentity,
    /** No PC com banners: poll mais rápido para aparecer o alerta. */
    pollMs: isDesktopShell && budgetBannerNotifications ? 8000 : 60000,
    onBudgetEvents: isDesktopShell && budgetBannerNotifications ? handleBudgetHubEvents : undefined,
  });

  const handleBudgetBannerNotification = useCallback(
    (n: Notification) => {
      if (!isDesktopShell) return;
      if (
        n.type !== 'rda_management_alert' &&
        n.type !== 'rda_productivity_task' &&
        isSelfAuthoredNotification(n.payload as Record<string, unknown>, sessionNotifyIdentity)
      ) {
        return;
      }
      if (n.type === 'rda_management_alert') {
        const severity =
          typeof n.payload.severity === 'string' ? n.payload.severity : 'warning';
        if (!rdaBannerAllowedForSeverity(rdaBannerSettings, severity)) return;
        const alertIdRaw = n.payload.alertId ?? n.payload.alert_id;
        const alertId =
          typeof alertIdRaw === 'string' && alertIdRaw.trim()
            ? alertIdRaw.trim()
            : null;
        const title =
          typeof n.payload.title === 'string' && n.payload.title.trim()
            ? n.payload.title.trim()
            : 'Alerta do RDA';
        const body =
          typeof n.payload.body === 'string'
            ? n.payload.body
            : typeof n.payload.recommendation === 'string'
              ? n.payload.recommendation
              : null;
        pushBudgetBanner({
          id: n.id,
          kind: 'rda_management_alert',
          serviceOrderId: '',
          rdaAlertId: alertId,
          rdaSeverity: severity,
          rdaTitle: title,
          rdaBody: body,
          authorName: 'RDA',
        });
        setRdaHeaderRefreshToken((x) => x + 1);
        return;
      }
      if (n.type === 'rda_productivity_task') {
        const severity =
          typeof n.payload.severity === 'string' ? n.payload.severity : 'info';
        if (!rdaBannerAllowedForSeverity(rdaBannerSettings, severity)) return;
        const taskIdRaw = n.payload.taskId ?? n.payload.task_id;
        const taskId =
          typeof taskIdRaw === 'string' && taskIdRaw.trim() ? taskIdRaw.trim() : null;
        const title =
          typeof n.payload.title === 'string' && n.payload.title.trim()
            ? n.payload.title.trim()
            : 'Tarefa do RDA';
        const body = typeof n.payload.body === 'string' ? n.payload.body : null;
        pushBudgetBanner({
          id: n.id,
          kind: 'rda_productivity_task',
          serviceOrderId: '',
          rdaTaskId: taskId,
          rdaSeverity: severity,
          rdaTitle: title,
          rdaBody: body,
          authorName: 'RDA',
        });
        return;
      }
      if (n.type === 'lab_sem_conserto') {
        const soId =
          typeof n.payload.service_order_id === 'string' ? n.payload.service_order_id.trim() : '';
        if (!soId) return;
        const author =
          (typeof n.payload.author_display_name === 'string' && n.payload.author_display_name.trim()) ||
          (typeof n.payload.technician_name === 'string' && n.payload.technician_name.trim()) ||
          null;
        const authorPhotoUrl =
          typeof n.payload.author_photo_url === 'string' && n.payload.author_photo_url.trim()
            ? n.payload.author_photo_url.trim()
            : null;
        const authorUserId =
          typeof n.payload.author_user_id === 'string' && n.payload.author_user_id.trim()
            ? n.payload.author_user_id.trim()
            : null;
        const osRaw = n.payload.os_number;
        const osNumber =
          typeof osRaw === 'number' && osRaw >= 1
            ? Math.floor(osRaw)
            : typeof osRaw === 'string' && Number(osRaw) >= 1
              ? Math.floor(Number(osRaw))
              : null;
        const moduleIdent =
          typeof n.payload.module_identification === 'string' && n.payload.module_identification.trim()
            ? n.payload.module_identification.trim()
            : null;
        const vehicleModel =
          (typeof n.payload.vehicle_model === 'string' && n.payload.vehicle_model.trim()
            ? n.payload.vehicle_model.trim()
            : null) || moduleIdent;
        pushBudgetBanner({
          id: n.id,
          kind: 'lab_sem_conserto',
          serviceOrderId: soId,
          vehicleModel,
          vehiclePlate:
            typeof n.payload.vehicle_plate === 'string' ? n.payload.vehicle_plate : null,
          customerName:
            typeof n.payload.customer_name === 'string' ? n.payload.customer_name : null,
          authorName: author,
          authorPhotoUrl,
          authorUserId,
          osNumber,
          boardScope: 'lab',
        });
        return;
      }
      if (!budgetBannerNotifications) return;
      if (
        n.type !== 'budget_created' &&
        n.type !== 'budget_edited' &&
        n.type !== 'budget_items_approved'
      ) {
        return;
      }
      const soId =
        typeof n.payload.service_order_id === 'string' ? n.payload.service_order_id.trim() : '';
      const budgetId =
        typeof n.payload.budget_id === 'string' ? n.payload.budget_id.trim() : '';
      if (!soId || !budgetId) return;
      const numRaw = n.payload.budget_number;
      const budgetNumber =
        typeof numRaw === 'number' && numRaw >= 1
          ? Math.floor(numRaw)
          : typeof numRaw === 'string' && Number(numRaw) >= 1
            ? Math.floor(Number(numRaw))
            : null;
      const author =
        (typeof n.payload.author_display_name === 'string' && n.payload.author_display_name.trim()) ||
        (typeof n.payload.technician_name === 'string' && n.payload.technician_name.trim()) ||
        null;
      const authorPhotoUrl =
        typeof n.payload.author_photo_url === 'string' && n.payload.author_photo_url.trim()
          ? n.payload.author_photo_url.trim()
          : null;
      const authorUserId =
        typeof n.payload.author_user_id === 'string' && n.payload.author_user_id.trim()
          ? n.payload.author_user_id.trim()
          : null;
      const approvedRaw = n.payload.approved_items_count;
      const approvedItemsCount =
        typeof approvedRaw === 'number' && approvedRaw >= 0
          ? Math.floor(approvedRaw)
          : typeof approvedRaw === 'string' && Number(approvedRaw) >= 0
            ? Math.floor(Number(approvedRaw))
            : null;
      const orderTypeRaw =
        typeof n.payload.order_type === 'string' ? n.payload.order_type.trim().toLowerCase() : '';
      pushBudgetBanner({
        id: n.id,
        kind: n.type,
        serviceOrderId: soId,
        budgetId,
        vehicleModel:
          typeof n.payload.vehicle_model === 'string' ? n.payload.vehicle_model : null,
        vehiclePlate:
          typeof n.payload.vehicle_plate === 'string' ? n.payload.vehicle_plate : null,
        authorName: author,
        authorPhotoUrl,
        authorUserId,
        budgetNumber,
        approvedItemsCount: n.type === 'budget_items_approved' ? approvedItemsCount : null,
        boardScope: resolveBannerBoardScope({
          kind: n.type,
          orderType: orderTypeRaw || null,
        }),
      });
    },
    [isDesktopShell, budgetBannerNotifications, pushBudgetBanner, rdaBannerSettings, sessionNotifyIdentity]
  );

  const handleNotificationClick = useCallback(
    (n: Notification) => {
      if (n.type === 'rda_management_alert') {
        const alertIdRaw = n.payload.alertId ?? n.payload.alert_id;
        const alertId =
          typeof alertIdRaw === 'string' && alertIdRaw.trim() ? alertIdRaw.trim() : null;
        beginNotificationDestination();
        openRdaProactivePanel(alertId);
        void markNotificationRead(
          n.id,
          authSession?.role === 'user' && authSession.userId
            ? { for: 'technician', technicianSlug: authSession.userId }
            : undefined
        ).catch(() => {});
        return;
      }
      if (n.type === 'rda_productivity_task') {
        const taskIdRaw = n.payload.taskId ?? n.payload.task_id;
        const taskId =
          typeof taskIdRaw === 'string' && taskIdRaw.trim() ? taskIdRaw.trim() : null;
        beginNotificationDestination();
        openRdaProductivityPanel(taskId);
        void markNotificationRead(
          n.id,
          authSession?.role === 'user' && authSession.userId
            ? { for: 'technician', technicianSlug: authSession.userId }
            : undefined
        ).catch(() => {});
        return;
      }
      if (n.type === 'comment') {
        beginNotificationDestination();
        setCommentPopUpNotification(n);
        void markNotificationRead(
          n.id,
          authSession?.role === 'user' && authSession.userId
            ? { for: 'technician', technicianSlug: authSession.userId }
            : undefined
        ).catch(() => {});
        return;
      }
      if (n.type === 'lab_sem_conserto') {
        const soId =
          typeof n.payload.service_order_id === 'string' ? n.payload.service_order_id.trim() : '';
        if (soId) {
          beginNotificationDestination();
          setLabOsScanQuick(null);
          setLaboratorioPendingOrderId(soId);
          setLaboratorioPendingScanToken(Date.now());
          dismissShellOverlaysForNavigation();
          if (isLimitedSystemUser) {
            setVisitedUserTabs((prev) => {
              if (prev.has('laboratorio')) return prev;
              const next = new Set(prev);
              next.add('laboratorio');
              return next;
            });
            if (userAllowedTabs.includes('laboratorio')) setUserTab('laboratorio');
            else setUserTab('home');
          } else {
            setVisitedTabs((prev) => {
              if (prev.has('laboratorio')) return prev;
              const next = new Set(prev);
              next.add('laboratorio');
              return next;
            });
            setCurrentTab('laboratorio');
          }
        }
        void markNotificationRead(
          n.id,
          authSession?.role === 'user' && authSession.userId
            ? { for: 'technician', technicianSlug: authSession.userId }
            : undefined
        ).catch(() => {});
        return;
      }
      if (n.type === 'budget_created' || n.type === 'budget_edited' || n.type === 'budget_items_approved') {
        const soId =
          typeof n.payload.service_order_id === 'string' ? n.payload.service_order_id.trim() : '';
        const budgetId =
          typeof n.payload.budget_id === 'string' ? n.payload.budget_id.trim() : '';
        if (!soId || !budgetId) return;
        beginNotificationDestination();
        goToOrcamentosTab();
        setHubBudgetViewer({ serviceOrderId: soId, budgetId });
        void markNotificationRead(
          n.id,
          authSession?.role === 'user' && authSession.userId
            ? { for: 'technician', technicianSlug: authSession.userId }
            : undefined
        ).catch(() => {});
      }
    },
    [
      authSession,
      beginNotificationDestination,
      dismissShellOverlaysForNavigation,
      goToOrcamentosTab,
      isLimitedSystemUser,
      openRdaProactivePanel,
      openRdaProductivityPanel,
      userAllowedTabs,
    ]
  );

  const notificationCenterProps = useMemo((): Omit<NotificationCenterProps, 'placement'> | undefined => {
    if (!authSession) return undefined;
    return {
      theme,
      onNewCommentNotification: handleNewCommentNotification,
      onBudgetBannerNotification: handleBudgetBannerNotification,
      onNotificationClick: handleNotificationClick,
      forTechnician: authSession.role === 'user' && !!authSession.userId,
      technicianSlug: authSession.role === 'user' ? authSession.userId : undefined,
      sessionIdentity: sessionNotifyIdentity,
      minimizedBudgetBanners,
      onMinimizedBudgetActivate: handleMinimizedBudgetActivate,
      onMinimizedBudgetDismiss: (id) =>
        setMinimizedBudgetBanners((prev) => prev.filter((x) => x.id !== id)),
      onMinimizedBudgetClearAll: () => setMinimizedBudgetBanners([]),
    };
  }, [
    authSession,
    theme,
    handleNewCommentNotification,
    handleBudgetBannerNotification,
    handleNotificationClick,
    sessionNotifyIdentity,
    minimizedBudgetBanners,
    handleMinimizedBudgetActivate,
  ]);

  const rdaHeaderControlDesktop = useMemo(() => {
    if (!canViewRdaProactive) return null;
    return (
      <RdaHeaderAlertsControl
        enabled
        theme={theme}
        placement="desktopTopbar"
        onOpenFullPanel={openRdaProactivePanel}
        refreshToken={rdaHeaderRefreshToken}
      />
    );
  }, [canViewRdaProactive, theme, openRdaProactivePanel, rdaHeaderRefreshToken]);

  const rdaHeaderControlMobile = useMemo(() => {
    if (!canViewRdaProactive || isDesktopShell) return null;
    return (
      <RdaHeaderAlertsControl
        enabled
        theme="light"
        placement="headerInline"
        onOpenFullPanel={openRdaProactivePanel}
        refreshToken={rdaHeaderRefreshToken}
      />
    );
  }, [canViewRdaProactive, isDesktopShell, openRdaProactivePanel, rdaHeaderRefreshToken]);

  const handleOpenLaboratoryOrderFromPatio = useCallback(
    (serviceOrderId: string) => {
      setLabOsScanQuick(null);
      setLaboratorioPendingOrderId(serviceOrderId);
      setLaboratorioPendingScanToken(Date.now());
      // Fecha overlays que cobririam o modal da OS.
      dismissShellOverlaysForNavigation();
      if (isLimitedSystemUser) {
        setVisitedUserTabs((prev) => {
          if (prev.has('laboratorio')) return prev;
          const next = new Set(prev);
          next.add('laboratorio');
          return next;
        });
        if (userAllowedTabs.includes('laboratorio')) setUserTab('laboratorio');
        else setUserTab('home');
      } else {
        setVisitedTabs((prev) => {
          if (prev.has('laboratorio')) return prev;
          const next = new Set(prev);
          next.add('laboratorio');
          return next;
        });
        setCurrentTab('laboratorio');
      }
    },
    [dismissShellOverlaysForNavigation, isLimitedSystemUser, userAllowedTabs]
  );

  const handleLaboratoryOrderHandled = useCallback(() => {
    setLaboratorioPendingOrderId(null);
    clearBannersAfterNotificationDestination();
  }, [clearBannersAfterNotificationDestination]);

  const handlePatioOrderHandled = useCallback(() => {
    setPatioPendingOrderId(null);
    clearBannersAfterNotificationDestination();
  }, [clearBannersAfterNotificationDestination]);

  const handleLabScanModeChange = useCallback((mode: LabScanMode) => {
    setLabScanMode(mode);
    saveLabScanMode(mode);
    if (mode === 'consultar') {
      setLabScanBatch([]);
    }
  }, []);

  type LabScanOrderMeta = {
    os_number?: number | null;
    vehicle_model?: string | null;
    module_kind?: string | null;
    module_product_other?: string | null;
    module_identification?: string | null;
    issue_description?: string | null;
    bench_slot?: number | null;
    bench_queued_at?: string | null;
    oficina_shelf?: string | null;
    order_type?: string | null;
    status?: string | null;
    customer_name?: string | null;
    customers?: { name?: string | null } | null;
  };

  const buildLabBatchItem = useCallback(
    (
      osId: string,
      result: LabScanOrderMeta | null | undefined,
      opts: { feedback: string; ok: boolean; already?: boolean }
    ): LabScanBatchItem => {
      const r = result ?? {};
      const customerName =
        (typeof r.customers?.name === 'string' ? r.customers.name : '').trim() ||
        (typeof r.customer_name === 'string' ? r.customer_name : '').trim() ||
        null;
      return {
        id: osId,
        osNumber: typeof r.os_number === 'number' ? r.os_number : null,
        label: (r.vehicle_model || '').trim() || osId.slice(0, 8),
        vehicleModel: (r.vehicle_model || '').trim() || null,
        customerName,
        moduleKind: r.module_kind ?? null,
        moduleProductOther: r.module_product_other ?? null,
        moduleIdentification: (r.module_identification || '').trim() || null,
        issueDescription: (r.issue_description || '').trim() || null,
        benchSlot: typeof r.bench_slot === 'number' ? r.bench_slot : null,
        feedback: opts.feedback,
        ok: opts.ok,
        already: opts.already,
      };
    },
    []
  );

  const appendLabBatchItem = useCallback((item: LabScanBatchItem) => {
    setLabScanBatch((prev) => {
      const withoutDup = prev.filter((p) => p.id !== item.id);
      return [...withoutDup, item];
    });
  }, []);

  /** Preview da bipagem: monta item do lote sem movimentar ainda. */
  const previewLabBatchFromScan = useCallback(
    async (osId: string, mode: Extract<LabScanMode, 'saida' | 'retorno'>) => {
      let order: LabScanOrderMeta;
      try {
        order = await getServiceOrderById(osId);
      } catch (err: unknown) {
        appendLabBatchItem({
          id: osId,
          label: osId.slice(0, 8),
          feedback: err instanceof Error ? err.message : 'OS não encontrada',
          ok: false,
        });
        return;
      }

      if (String(order.order_type ?? '') !== 'module') {
        appendLabBatchItem(
          buildLabBatchItem(osId, order, {
            feedback: 'Etiqueta não é de módulo do laboratório',
            ok: false,
          })
        );
        return;
      }

      if (String(order.status ?? '') === 'CANCELLED') {
        appendLabBatchItem(
          buildLabBatchItem(osId, order, {
            feedback: 'OS arquivada — não é possível movimentar',
            ok: false,
          })
        );
        return;
      }

      const shelf =
        typeof order.oficina_shelf === 'string' && order.oficina_shelf.trim()
          ? order.oficina_shelf.trim()
          : null;
      const slot = typeof order.bench_slot === 'number' ? order.bench_slot : null;
      const queued = Boolean(order.bench_queued_at);
      const inLab = !shelf && (slot != null || queued);
      const inPatio = Boolean(shelf);

      if (mode === 'saida') {
        if (inLab) {
          appendLabBatchItem(
            buildLabBatchItem(osId, order, {
              feedback:
                slot != null
                  ? `Módulo já no laboratório · compartimento ${String(slot).padStart(2, '0')}`
                  : 'Módulo já está na fila do laboratório',
              ok: true,
              already: true,
            })
          );
          return;
        }
        if (!inPatio) {
          appendLabBatchItem(
            buildLabBatchItem(osId, order, {
              feedback: 'Peça sem localização na oficina — não dá para enviar ao lab',
              ok: false,
            })
          );
          return;
        }
        appendLabBatchItem(
          buildLabBatchItem(osId, order, {
            feedback: 'Aguardando confirmação · Laboratório',
            ok: true,
          })
        );
        return;
      }

      // retorno → pátio/oficina
      if (inPatio) {
        appendLabBatchItem(
          buildLabBatchItem(osId, order, {
            feedback:
              slot != null
                ? `Módulo já no pátio · compartimento ${String(slot).padStart(2, '0')}`
                : 'Módulo já está no pátio',
            ok: true,
            already: true,
          })
        );
        return;
      }
      if (!inLab) {
        appendLabBatchItem(
          buildLabBatchItem(osId, order, {
            feedback: 'Peça não está no laboratório — não dá para retornar ao pátio',
            ok: false,
          })
        );
        return;
      }
      appendLabBatchItem(
        buildLabBatchItem(osId, order, {
          feedback: 'Aguardando confirmação · Pátio',
          ok: true,
        })
      );
    },
    [appendLabBatchItem, buildLabBatchItem]
  );


  /** Boletins técnicos: abre a OS vinculada no Pátio (ativa ou arquivada, sem desarquivar). */
  const handleOpenLinkedServiceOrderFromBulletin = useCallback(
    (serviceOrderId: string) => {
      const soId = serviceOrderId.trim();
      if (!soId) return;
      dismissShellOverlaysForNavigation();
      // Limpa antes para permitir reabrir a mesma OS em sequência.
      setPatioPendingOrderId(null);
      window.setTimeout(() => setPatioPendingOrderId(soId), 0);
      if (isLimitedSystemUser) {
        setVisitedUserTabs((prev) => {
          if (prev.has('patio')) return prev;
          const next = new Set(prev);
          next.add('patio');
          return next;
        });
        if (userAllowedTabs.includes('patio')) setUserTab('patio');
        else setUserTab('home');
      } else {
        setVisitedTabs((prev) => {
          if (prev.has('patio')) return prev;
          const next = new Set(prev);
          next.add('patio');
          return next;
        });
        setCurrentTab('patio');
      }
    },
    [dismissShellOverlaysForNavigation, isLimitedSystemUser, userAllowedTabs]
  );

  /**
   * Pistola USB: se o modal da OS reivindicar (caixa de estoque), trata lá;
   * senão, QR de OS do Laboratório (RDA-OS) — Consultar / Saída / Retorno.
   */
  const handleGlobalBarcodeScan = useCallback((code: string) => {
    void (async () => {
      if (await tryActiveBarcodeScanClaim(code)) return;
      const osId = parseLabOsQrPayload(code);
      if (!osId) return;
      dismissShellOverlaysForNavigation();

      const mode = labScanMode;
      if (mode === 'consultar') {
        setLabOsScanQuick({ id: osId, token: Date.now() });
        return;
      }

      if (labScanBusyRef.current) return;
      if (mode !== 'saida' && mode !== 'retorno') return;
      labScanBusyRef.current = true;
      try {
        // Só monta o lote — a localização muda no Confirmar / Enter.
        await previewLabBatchFromScan(osId, mode);
        playNotificationSound();
      } finally {
        labScanBusyRef.current = false;
      }
    })();
  }, [
    dismissShellOverlaysForNavigation,
    labScanMode,
    previewLabBatchFromScan,
  ]);

  const handleLabBatchUndoLast = useCallback(() => {
    // Ainda não houve movimentação: só remove a última bipagem do lote.
    setLabScanBatch((prev) => prev.slice(0, -1));
  }, []);

  const handleLabBatchConfirm = useCallback(() => {
    void (async () => {
      const snapshot = labScanBatch;
      const toMove = snapshot.filter((i) => i.ok && !i.already);
      if (toMove.length === 0) {
        setLabScanBatch([]);
        return;
      }
      if (labScanMode !== 'saida' && labScanMode !== 'retorno') {
        setLabScanBatch([]);
        return;
      }
      setLabScanBatchConfirming(true);
      const actorName =
        authSession?.displayName ?? authSession?.username ?? 'Usuário';
      const actorUserId = authSession?.userId ?? null;
      const failures: string[] = [];
      try {
        for (const item of toMove) {
          try {
            if (labScanMode === 'saida') {
              await registerOficinaSaida(item.id, { actorName, actorUserId });
            } else {
              await registerOficinaRetorno(item.id, { actorName, actorUserId });
            }
          } catch (err: unknown) {
            const e = err as Error & { already?: boolean };
            if (e.already) continue;
            failures.push(
              `${item.label || item.id.slice(0, 8)}: ${
                e instanceof Error ? e.message : 'falha na movimentação'
              }`
            );
          }
        }
        setLabScanBatch([]);
        if (failures.length > 0) {
          window.alert(
            failures.length === 1
              ? `Não foi possível confirmar 1 peça:\n${failures[0]}`
              : `Não foi possível confirmar ${failures.length} peças:\n${failures.join('\n')}`
          );
        }
      } finally {
        setLabScanBatchConfirming(false);
      }
    })();
  }, [
    authSession?.displayName,
    authSession?.userId,
    authSession?.username,
    labScanBatch,
    labScanMode,
  ]);

  useBarcodeWedgeListener({
    enabled: Boolean(authSession),
    captureWhileFocused: true,
    onScan: handleGlobalBarcodeScan,
  });

  const navigateToHomeApp = useCallback(() => {
    if (isLimitedSystemUser) {
      setUserTab('home');
    } else {
      setCurrentTab('home');
    }
  }, [isLimitedSystemUser]);

  const handleOverlayCloseOrBack = useCallback(() => {
    /* Tablet/mobile: X da ModuleTopbar fecha Estoque / TV / Ajustes antes de sair do módulo. */
    if (isPartsModalOpen || isTvPatioModalOpen || settingsHubOpen || isSettingsOpen) {
      dismissDesktopShellOverlays();
      return;
    }
    if (returnTabAfterReception === 'patio' || returnTabAfterReception === 'laboratorio') {
      const target = returnTabAfterReception;
      setReturnTabAfterReception(null);
      if (isLimitedSystemUser) {
        if (userAllowedTabs.includes(target)) setUserTab(target);
        else setUserTab('home');
      } else {
        setCurrentTab(target);
      }
      return;
    }
    if (returnTabAfterReception === 'agenda') {
      setReturnTabAfterReception(null);
      if (agendaIntakeSourceAppointmentId) {
        setAgendaPendingDetailAppointmentId(agendaIntakeSourceAppointmentId);
      }
      if (isLimitedSystemUser) {
        if (userAllowedTabs.includes('agenda')) setUserTab('agenda');
        else setUserTab('home');
      } else {
        setCurrentTab('agenda');
      }
      return;
    }
    if (isLimitedSystemUser) setUserTab('home');
    else setCurrentTab('home');
  }, [
    isPartsModalOpen,
    isTvPatioModalOpen,
    settingsHubOpen,
    isSettingsOpen,
    dismissDesktopShellOverlays,
    returnTabAfterReception,
    agendaIntakeSourceAppointmentId,
    isLimitedSystemUser,
    userAllowedTabs,
  ]);

  const receptionCloseLabel =
    returnTabAfterReception === 'patio'
      ? 'Voltar ao Pátio'
      : returnTabAfterReception === 'laboratorio'
        ? 'Voltar ao Laboratório'
        : returnTabAfterReception === 'agenda'
          ? 'Voltar à Agenda'
          : 'Fechar';

  const handleReceptionIntakeSuccess = useCallback(
    async (orderType: 'vehicle' | 'module', orderId?: string) => {
      if (agendaIntakeSourceAppointmentId) {
        try {
          await deleteAppointment(agendaIntakeSourceAppointmentId);
          setAppointments((prev) => prev.filter((a) => a.id !== agendaIntakeSourceAppointmentId));
        } catch (err) {
          console.error('Erro ao remover agendamento após criar ficha', err);
        }
        setAgendaIntakeSourceAppointmentId(null);
      }
      setAgendaPendingDetailAppointmentId(null);
      setReturnTabAfterReception(null);
      setReceptionInitialModuleStatus(null);
      const target: TabId = orderType === 'module' ? 'laboratorio' : 'patio';
      if (isDesktopShell && target === 'patio' && orderId &&
          (!isLimitedSystemUser || userAllowedTabs.includes(target))) {
        window.dispatchEvent(new Event('rda-patio-board-refresh'));
        startVehicleArrival(orderId);
      }
      if (isLimitedSystemUser) {
        if (userAllowedTabs.includes(target)) setUserTab(target);
        else setUserTab('home');
      } else {
        setCurrentTab(target);
      }
    },
    [agendaIntakeSourceAppointmentId, isLimitedSystemUser, userAllowedTabs, isDesktopShell]
  );

  const handleOpenReceptionFromAgenda = useCallback(
    (customer: Customer, appointmentId: string) => {
      setPrefillData(customer);
      setReceptionForcedMode('vehicle');
      setReceptionUiMode('vehicle');
      setReturnTabAfterReception('agenda');
      setAgendaIntakeSourceAppointmentId(appointmentId);
      if (isLimitedSystemUser) {
        setUserTab('reception');
      } else {
        setCurrentTab('reception');
      }
    },
    [isLimitedSystemUser]
  );

  const clearAgendaPendingDetailAppointment = useCallback(() => {
    setAgendaPendingDetailAppointmentId(null);
  }, []);

  /** Enquanto existir “volta para Pátio/Lab”, o modo veículo/módulo define qual aba ao usar voltar. */
  const syncReturnTabFromReceptionMode = useCallback((mode: ServiceOrderType) => {
    setReceptionUiMode(mode === 'module' ? 'module' : 'vehicle');
    setReturnTabAfterReception((prev) => {
      if (prev === null) return null;
      if (prev === 'agenda') return 'agenda';
      return mode === 'module' ? 'laboratorio' : 'patio';
    });
  }, []);

  useEffect(() => {
    if (activeAppTab !== 'reception') {
      setReturnTabAfterReception(null);
      if (activeAppTab !== 'agenda') {
        setAgendaIntakeSourceAppointmentId(null);
      }
    }
  }, [activeAppTab]);

  // Agenda é carregada pela AgendaView via API (Supabase); não usa mais localStorage.

  // Load theme and preferences on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('app_theme') as 'dark' | 'light';
    if (savedTheme) {
      setTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      setTheme('light');
    }

    const savedCinematographic = localStorage.getItem('app_cinematographic_mode');
    if (savedCinematographic !== null) {
      setCinematographicMode(savedCinematographic === 'true');
    }
    const savedBudgetBanners = localStorage.getItem('app_budget_banner_notifications');
    if (savedBudgetBanners !== null) {
      setBudgetBannerNotifications(savedBudgetBanners === 'true');
    }
    const savedCommentBanners = localStorage.getItem('app_comment_banner_notifications');
    if (savedCommentBanners !== null) {
      setCommentBannerNotifications(savedCommentBanners === 'true');
    }
    const savedBlurUnverified = localStorage.getItem('app_blur_unverified_budgets');
    if (savedBlurUnverified !== null) {
      setBlurUnverifiedBudgets(savedBlurUnverified === 'true');
    }
  }, []);

  // Apply theme to document
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('app_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('app_cinematographic_mode', String(cinematographicMode));
  }, [cinematographicMode]);

  useEffect(() => {
    localStorage.setItem('app_budget_banner_notifications', String(budgetBannerNotifications));
    if (!budgetBannerNotifications) {
      setBudgetBannerItems((prev) =>
        prev.filter(
          (x) =>
            x.kind === 'comment' ||
            x.kind === 'agenda_day_before' ||
            x.kind === 'agenda_soon' ||
            x.kind === 'lab_sem_conserto' ||
            x.kind === 'rda_management_alert'
        )
      );
      setMinimizedBudgetBanners((prev) =>
        prev.filter(
          (x) =>
            x.kind === 'comment' ||
            x.kind === 'agenda_day_before' ||
            x.kind === 'agenda_soon' ||
            x.kind === 'lab_sem_conserto' ||
            x.kind === 'rda_management_alert'
        )
      );
    }
  }, [budgetBannerNotifications]);

  useEffect(() => {
    localStorage.setItem('app_comment_banner_notifications', String(commentBannerNotifications));
    if (!commentBannerNotifications) {
      setBudgetBannerItems((prev) => prev.filter((x) => x.kind !== 'comment'));
      setMinimizedBudgetBanners((prev) => prev.filter((x) => x.kind !== 'comment'));
    }
  }, [commentBannerNotifications]);

  const handleRdaBannerSettingsChange = useCallback((next: RdaBannerSettings) => {
    setRdaBannerSettings(next);
    writeRdaBannerSettings(next);
  }, []);

  useEffect(() => {
    writeRdaBannerSettings(rdaBannerSettings);
    if (!rdaBannerSettings.enabled) {
      setBudgetBannerItems((prev) => prev.filter((x) => x.kind !== 'rda_management_alert'));
      setMinimizedBudgetBanners((prev) => prev.filter((x) => x.kind !== 'rda_management_alert'));
      return;
    }
    setBudgetBannerItems((prev) =>
      prev.filter(
        (x) =>
          x.kind !== 'rda_management_alert' ||
          rdaBannerAllowedForSeverity(rdaBannerSettings, x.rdaSeverity)
      )
    );
    setMinimizedBudgetBanners((prev) =>
      prev.filter(
        (x) =>
          x.kind !== 'rda_management_alert' ||
          rdaBannerAllowedForSeverity(rdaBannerSettings, x.rdaSeverity)
      )
    );
  }, [rdaBannerSettings]);

  useEffect(() => {
    localStorage.setItem('app_blur_unverified_budgets', String(blurUnverifiedBudgets));
  }, [blurUnverifiedBudgets]);

  const handleAgendaReminderSettingsChange = useCallback((next: AgendaReminderSettings) => {
    setAgendaReminderSettings(next);
    writeAgendaReminderSettings(next);
  }, []);

  useEffect(() => {
    if (!isDesktopShell) {
      setBudgetBannerItems([]);
      setMinimizedBudgetBanners([]);
    }
  }, [isDesktopShell]);

  // SEC-04.4: contexto de sync de etiquetas acompanha sessão e capacidade G3
  // (troca de usuário / logout / grant|revoke de access_settings|full_access).
  useEffect(() => {
    let authChanged = false;
    if (!authSession) {
      authChanged = setLabelTemplatesSyncAuthContext(null);
    } else if (authSession.role === 'admin') {
      authChanged = setLabelTemplatesSyncAuthContext({
        role: 'admin',
        canWriteLabelTemplates: true,
      });
    } else if (authSession.role === 'user') {
      const canWrite =
        !!uiUserPermissions?.full_access || !!uiUserPermissions?.access_settings;
      authChanged = setLabelTemplatesSyncAuthContext({
        role: 'user',
        userId: authSession.userId,
        canWriteLabelTemplates: canWrite,
      });
    } else {
      authChanged = setLabelTemplatesSyncAuthContext(null);
    }
    // Nova tentativa controlada só quando o contexto muda (não em loop).
    if (authChanged && authSession) {
      void syncLabelTemplatesFromServer({ force: true }).catch(() => {});
    }
  }, [
    authSession,
    authSession?.role,
    authSession?.userId,
    uiUserPermissions?.full_access,
    uiUserPermissions?.access_settings,
  ]);

  // Configurações da oficina (nome do admin + aparência global) após login
  useEffect(() => {
    if (!authSession) return;
    let cancelled = false;
    getWorkshopSettings()
      .then((s) => {
        if (cancelled) return;
        setLabProductKinds(s.labProductKinds ?? null);
        setLabQuickServices(s.labQuickServices ?? null);
        if (authSession.role === 'admin') {
          setAdminDisplayName(s.adminDisplayName ?? 'Rei do ABS');
          setAdminPhotoUrl(s.adminPhotoUrl ?? null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authSession]);

  useEffect(() => {
    applyAccentToRoot(document.documentElement, DEFAULT_ACCENT);
  }, []);

  const handleAdminProfileSaved = () => {
    getWorkshopSettings()
      .then((s) => {
        setAdminDisplayName(s.adminDisplayName ?? 'Rei do ABS');
        setAdminPhotoUrl(s.adminPhotoUrl ?? null);
      })
      .catch(() => {});
    setSystemUsersRefreshTrigger((t) => t + 1);
  };

  const openShellProfileEditor = useCallback(() => {
    if (!authSession) return;
    if (authSession.role === 'admin') setShellProfileModal('admin');
    else if (authSession.role === 'user') setShellProfileModal('user');
  }, [authSession]);

  const handleShellUserProfileUpdated = useCallback(
    (data: { displayName?: string; photoUrl?: string | null; accentColor?: string | null }) => {
      if (authSession?.role !== 'user') return;
      const next = {
        ...authSession,
        ...(data.displayName !== undefined && { displayName: data.displayName }),
        ...(data.photoUrl !== undefined && { photoUrl: data.photoUrl }),
        ...(data.accentColor !== undefined && { accentColor: data.accentColor }),
      };
      setAuthSession(next);
      try {
        setStoredAuth(next);
      } catch (_) {}
    },
    [authSession]
  );

  // Função chamada pelo Pátio / histórico da Recepção para preencher o cadastro com dados de uma OS
  const handleUseCustomerData = (data: Customer) => {
    setAgendaIntakeSourceAppointmentId(null);
    setPrefillData(data);
    const inferredMode: 'vehicle' | 'module' =
      data.moduleKind ||
      data.moduleVehicleKind ||
      (data.moduleIdentification ?? '').trim().length > 0
        ? 'module'
        : 'vehicle';
    setReceptionForcedMode(inferredMode);
    setReceptionUiMode(inferredMode);
    setReturnTabAfterReception(inferredMode === 'module' ? 'laboratorio' : 'patio');
    if (authSession?.role === 'user' && !hasFullAccess) {
      setUserTab('reception');
    } else {
      setCurrentTab('reception');
    }
  };

  const handleHomeOpenApp = (app: HomeAppId) => {
    if (app === 'settings') {
      setIsSettingsOpen(true);
      return;
    }
    if (app === 'patio') {
      void import('./services/boardWarmup').then((m) => m.warmPatioOrLaboratoryBoard('vehicle'));
    } else if (app === 'laboratorio') {
      void import('./services/boardWarmup').then((m) => m.warmPatioOrLaboratoryBoard('module'));
    }
    if (app === 'reception') {
      setReturnTabAfterReception(null);
      setAgendaIntakeSourceAppointmentId(null);
    }
    setCurrentTab(app);
  };

  const handleCreateRegistrationFromArea = useCallback(
    (mode: 'vehicle' | 'module', initialModuleStatus?: ServiceOrderStatus) => {
      try {
        localStorage.setItem('app_reception_mode', mode);
      } catch (_) {}
      setAgendaIntakeSourceAppointmentId(null);
      setPrefillData(null);
      setReceptionForcedMode(mode);
      setReceptionUiMode(mode);
      setReceptionInitialModuleStatus(
        mode === 'module' && initialModuleStatus ? initialModuleStatus : null
      );
      setReturnTabAfterReception(mode === 'module' ? 'laboratorio' : 'patio');
      if (isLimitedSystemUser) {
        setUserTab('reception');
      } else {
        setCurrentTab('reception');
      }
    },
    [isLimitedSystemUser]
  );

  // Marca o aparelho como online enquanto a sessão estiver ativa.
  useEffect(() => {
    if (!authSession?.token) return;
    void sendDeviceHeartbeat();
    const id = window.setInterval(() => {
      void sendDeviceHeartbeat();
    }, 45_000);
    return () => window.clearInterval(id);
  }, [authSession?.token]);

  /**
   * SEC-03.3 — sincroniza permissões do banco.
   * Coalescing + geração: evita corrida e resposta antiga.
   * Sem side-effects dentro de setState (StrictMode-safe).
   * Falha de rede: graça após sync válido; 401 limpa sessão.
   */
  useEffect(() => {
    if (!authSession?.token || authSession.role !== 'user') return;
    const expectedUserId = authSession.userId;
    const expectedToken = authSession.token;
    // Invalida respostas da sessão/usuário anterior (também no remount StrictMode).
    const effectGeneration = accessSyncRef.current.bumpGeneration();
    let cancelled = false;
    const controller = accessSyncRef.current;

    const syncAccess = async () => {
      const result = await controller.run(() => fetchMyAccess());
      if (cancelled) return;

      const commit = commitAccessSyncIfSessionMatches({
        expectedUserId,
        expectedToken,
        expectedGeneration: effectGeneration,
        currentGeneration: controller.getGeneration(),
        currentSession: authSessionRef.current,
        trust: accessTrustRef.current,
        result,
      });
      if (commit.applied === false) return;

      if (commit.kind === 'session_invalid') {
        accessSyncRef.current.bumpGeneration();
        try {
          clearStoredAuth();
        } catch (_) {}
        clearPersistedAccessTrust();
        authSessionRef.current = null;
        commitAccessTrust(initialAccessTrustState());
        setAuthSession(null);
        return;
      }

      const { nextTrust, nextSession, shouldPersistSession } = commit;
      commitAccessTrust(nextTrust);

      if (shouldPersistSession && nextSession) {
        const still = authSessionRef.current;
        if (
          !still ||
          still.role !== 'user' ||
          still.userId !== expectedUserId ||
          still.token !== expectedToken
        ) {
          return;
        }
        const updated: AuthSession = {
          ...still,
          role: 'user',
          permissions: nextSession.permissions,
          isTechnician: nextSession.isTechnician,
        };
        try {
          setStoredAuth(updated);
        } catch (_) {}
        authSessionRef.current = updated;
        setAuthSession(updated);
      }
    };

    void syncAccess();
    const intervalId = window.setInterval(() => {
      void syncAccess();
    }, EMPLOYEE_ACCESS_POLL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void syncAccess();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [authSession?.token, authSession?.role, authSession?.userId, commitAccessTrust]);

  // Fecha módulos / preferências quando a UI efetiva perde a permissão.
  useEffect(() => {
    if (authSession?.role !== 'user') return;
    const perms = uiUserPermissions;
    const role = 'user' as const;
    if (!homeModuleAllowed('parts_stock', role, perms) && isPartsModalOpen) {
      requestClosePartsModal();
    }
    if (!homeModuleAllowed('tv_patio', role, perms) && isTvPatioModalOpen) {
      setIsTvPatioModalOpen(false);
    }
    if (!perms?.access_settings && !perms?.full_access) {
      setIsSettingsOpen(false);
      setIsUserChangePasswordsOpen((open) =>
        perms?.access_change_passwords ? open : false
      );
    }
    if (!canOpenSettingsHub(role, perms) && settingsHubOpen) {
      setSettingsHubOpen(false);
    }
  }, [
    authSession?.role,
    uiUserPermissions,
    isPartsModalOpen,
    isTvPatioModalOpen,
    settingsHubOpen,
    requestClosePartsModal,
  ]);

  const handleLogout = () => {
    if (
      !window.confirm(
        "Deseja sair do app?\n\nVocê precisará entrar de novo com usuário e senha para acessar o sistema."
      )
    ) {
      return;
    }
    accessSyncRef.current.bumpGeneration();
    void logoutCurrentSession();
    try {
      clearStoredAuth();
    } catch (_) {}
    setVisitedTabs(new Set(['home']));
    setVisitedUserTabs(new Set(['home']));
    clearPersistedAccessTrust();
    commitAccessTrust(initialAccessTrustState());
    authSessionRef.current = null;
    setAuthSession(null);
  };

  // Quando for usuário limitado, garantir que a aba atual está na lista permitida
  useEffect(() => {
    if (authSession?.role !== 'user' || userAllowedTabs.length === 0) return;
    setUserTab((current) => (userAllowedTabs.includes(current) ? current : userAllowedTabs[0]));
  }, [authSession?.role, userAllowedTabs.join(',')]);

  // Memória de telas: registrar aba ativa (admin / usuário com acesso total)
  useEffect(() => {
    if (!authSession || (authSession.role === 'user' && !hasFullAccess)) return;
    setVisitedTabs((prev) => {
      if (prev.has(currentTab)) return prev;
      const next = new Set(prev);
      next.add(currentTab);
      return next;
    });
  }, [authSession, currentTab, hasFullAccess]);

  // Memória de telas: usuário limitado
  useEffect(() => {
    if (!authSession || authSession.role !== 'user' || hasFullAccess) return;
    setVisitedUserTabs((prev) => {
      if (prev.has(userTab)) return prev;
      const next = new Set(prev);
      next.add(userTab);
      return next;
    });
  }, [authSession, userTab, hasFullAccess]);

  // Navegação mobile (gesto voltar Android/iOS): se estiver fora da Home, volta para Home.
  useEffect(() => {
    if (!authSession) return;
    if (activeAppTab === 'home') return;
    window.history.pushState({ rdaMobileNav: true, tab: activeAppTab }, '');
  }, [authSession, activeAppTab]);

  useEffect(() => {
    if (!authSession) return;
    const handlePopState = (event: PopStateEvent) => {
      const w = window as Window & {
        __rdaModalBackHandledAt?: number;
        __rdaIgnoreAppPopstate?: boolean;
      };
      // Fechar modal (X / cleanup da pilha): nunca tratar como “voltar à Home”.
      if (w.__rdaIgnoreAppPopstate) {
        w.__rdaIgnoreAppPopstate = false;
        return;
      }
      if (w.__rdaModalBackHandledAt && Date.now() - w.__rdaModalBackHandledAt < 1200) {
        return;
      }
      const state = event.state as { rdaMobileNav?: boolean; rdaAppLayer?: number; tab?: string } | null;
      // Voltou para o estado da aba atual (ex.: fechou histórico) — permanece no Pátio/Lab.
      if (state?.rdaMobileNav && state.tab === activeAppTab) {
        return;
      }
      if (activeAppTab === 'reception') {
        handleOverlayCloseOrBack();
        return;
      }
      if (activeAppTab !== 'home') {
        navigateToHomeApp();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authSession, activeAppTab, navigateToHomeApp, handleOverlayCloseOrBack]);

  useEffect(() => {
    if (authSession) return;
    setVisitedTabs(new Set(['home']));
    setVisitedUserTabs(new Set(['home']));
  }, [authSession]);

  // CommentPopUp / Settings / senhas / hub de orçamento: ESC via ModalPortal
  // (useBrowserBackLayer no App fica fora do BackNavigationProvider e não registra).

  const closePartsModalToHome = useCallback(() => {
    requestClosePartsModal(() => navigateToHomeApp());
  }, [navigateToHomeApp, requestClosePartsModal]);

  const closeTvPatioModal = useCallback(() => {
    setIsTvPatioModalOpen(false);
  }, []);

  useEffect(() => {
    if (!authSession || !isDesktopShell) {
      setSupportUnreadBadge(0);
      return;
    }
    let cancelled = false;
    const refresh = () => {
      if (isSupportChatOpen) {
        if (!cancelled) setSupportUnreadBadge(0);
        return;
      }
      void getSupportUnreadCount()
        .then((n) => {
          if (!cancelled) setSupportUnreadBadge(n);
        })
        .catch(() => {
          /* tabela pode ainda não existir / rede */
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authSession, isDesktopShell, isSupportChatOpen]);


  // Tela de login (antes de entrar no app)
  if (!authSession) {
    return (
      <LoginView
        onLogin={(session) => {
          accessSyncRef.current.bumpGeneration();
          try {
            setStoredAuth(session);
          } catch (_) {}
          // Login fresco = permissões já vindas do banco nesta resposta.
          if (session.role === 'user') {
            commitAccessTrust({ status: 'verified', verifiedAt: Date.now() });
          } else {
            clearPersistedAccessTrust();
            commitAccessTrust(initialAccessTrustState());
          }
          authSessionRef.current = session;
          setAuthSession(session);
        }}
      />
    );
  }

  // Usuário limitado (logins criados pelo admin): abas e ações conforme permissões (full_access usa o app completo abaixo)
  if (authSession.role === 'user' && !hasFullAccess) {
    const perms = uiUserPermissions || {};
    const patioPerms = {
      canDeleteCards: perms.patio_delete_cards,
      canAssignTechnician: perms.patio_assign_technician,
      canEditFicha: perms.patio_edit_ficha,
      canEditQueixa: perms.patio_edit_queixa,
      canEditDeliveryDate: perms.patio_edit_delivery_date,
      canEditMileage: perms.patio_edit_mileage,
      canEditBudgets: perms.patio_edit_budgets,
      canAddComments: perms.patio_add_comments,
      canArchiveCard: perms.patio_archive_card,
    };
    const userDisplayName = authSession.displayName ?? authSession.username ?? 'Usuário';
    return (
      <ModalLayerProvider>
      <ModalPortalHostProvider>
      <BackNavigationProvider>
      <AuthenticatedAppFrame
        isDesktopShell={isDesktopShell}
        currentTab={userTab}
        onTabChange={(tab) => handleDesktopTabChange(tab, setUserTab, userTab)}
        onBackFromOverlay={handleOverlayCloseOrBack}
        overlayBackLabel={userTab === 'reception' ? receptionCloseLabel : 'Fechar'}
        allowedTabs={userAllowedTabs}
        desktopSidebarAccess={desktopSidebarAccess}
        onDesktopSidebarAction={handleDesktopSidebarAction}
        displayName={userDisplayName}
        photoUrl={authSession.photoUrl ?? null}
        onOpenSettings={
          canOpenSettingsHub('user', uiUserPermissions) ? openSettingsHubOverlay : undefined
        }
        onOpenProfileEditor={openShellProfileEditor}
        onLogout={handleLogout}
        onOpenSupport={() => setIsSupportChatOpen(true)}
        supportUnreadBadge={supportUnreadBadge}
        orcamentosBadge={patioBudgetsHub.badgeCount}
        agendaBadge={agendaTodayBadge}
        notificationCenter={notificationCenterProps}
        rdaHeaderControl={rdaHeaderControlDesktop}
        shellOverlayTopbar={shellOverlayTopbar}
        activeSidebarAction={activeDesktopSidebarAction}
        topbarCountLabel={desktopTopbarCountLabel}
        theme={theme}
        onThemeChange={setTheme}
      >
          <KeepAliveTabPanel
            tabId="home"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            suppressInert={settingsHubOpen}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-0 touch-pan-y [-webkit-overflow-scrolling:touch]"
          >
            <HomeView
              desktopShell={isDesktopShell}
              homeModulesReady={homeModulesReady}
              moduleShortcutsActive={isDesktopShell && userTab === 'home'}
              settingsHubOpen={settingsHubOpen}
              onSettingsHubOpenChange={(open) => {
                setSettingsHubOpen(open);
                if (open) {
                  // Só o hub — não manter Tema/Preferências aberto por cima
                  setIsSettingsOpen(false);
                  setIsUserChangePasswordsOpen(false);
                }
              }}
              settingsHubOpenerRef={homeSettingsHubOpenerRef}
              settingsHubCloserRef={homeSettingsHubCloserRef}
              onOpenPartsStock={() => setIsPartsModalOpen(true)}
              onOpenTvPatio={() => setIsTvPatioModalOpen(true)}
              isTechnician={authSession.isTechnician ?? false}
              technicianName={authSession.displayName ?? 'Usuário'}
              allowedTabs={userAllowedTabs}
              onOpenApp={(app) => {
                if (app === 'reception') {
                  setReturnTabAfterReception(null);
                  setAgendaIntakeSourceAppointmentId(null);
                }
                if (app === 'settings') {
                  setIsSettingsOpen(true);
                  return;
                }
                if (app === 'patio') {
                  void import('./services/boardWarmup').then((m) =>
                    m.warmPatioOrLaboratoryBoard('vehicle')
                  );
                } else if (app === 'laboratorio') {
                  void import('./services/boardWarmup').then((m) =>
                    m.warmPatioOrLaboratoryBoard('module')
                  );
                }
                setUserTab(app as TabId);
              }}
              onLogout={handleLogout}
              isSystemUser
              systemUserUsername={authSession.username ?? ''}
              systemUserDisplayName={authSession.displayName ?? ''}
              systemUserPhotoUrl={authSession.photoUrl ?? null}
              systemUserAccentColor={authSession.accentColor ?? null}
              systemUserProfileToken={authSession.profileToken}
              systemUserIsTechnician={authSession.isTechnician ?? false}
              onSystemUserProfileUpdated={(data) => {
                if (authSession?.role !== 'user') return;
                const next = {
                  ...authSession,
                  ...(data.displayName !== undefined && { displayName: data.displayName }),
                  ...(data.photoUrl !== undefined && { photoUrl: data.photoUrl }),
                  ...(data.accentColor !== undefined && { accentColor: data.accentColor }),
                };
                setAuthSession(next);
                try {
                  setStoredAuth(next);
                } catch (_) {}
              }}
              systemUserPermissions={uiUserPermissions}
              onOpenSettings={
                uiUserPermissions?.access_settings || uiUserPermissions?.full_access
                  ? () => setIsSettingsOpen(true)
                  : undefined
              }
              onOpenChangePasswords={
                uiUserPermissions?.access_change_passwords || uiUserPermissions?.full_access
                  ? () => setIsUserChangePasswordsOpen(true)
                  : undefined
              }
              blurUnverifiedBudgets={blurUnverifiedBudgets}
              onBlurUnverifiedBudgetsChange={
                uiUserPermissions?.access_settings || uiUserPermissions?.full_access
                  ? setBlurUnverifiedBudgets
                  : undefined
              }
              budgetBannerNotifications={budgetBannerNotifications}
              onBudgetBannerNotificationsChange={setBudgetBannerNotifications}
              commentBannerNotifications={commentBannerNotifications}
              onCommentBannerNotificationsChange={setCommentBannerNotifications}
              rdaBannerSettings={rdaBannerSettings}
              onRdaBannerSettingsChange={handleRdaBannerSettingsChange}
              onOpenRdaProactive={openRdaProactivePanel}
              onOpenRdaProductivity={openRdaProductivityPanel}
              agendaReminderSettings={agendaReminderSettings}
              onAgendaReminderSettingsChange={handleAgendaReminderSettingsChange}
              appointments={appointments}
              agendaTodayBadge={agendaTodayBadge}
              onOpenAgendaAppointment={(app) => goToAgendaTab(app.id)}
              orientation={orientation}
              globalOverlayModalOpen={isUserChangePasswordsOpen || isSettingsOpen || isTvPatioModalOpen}
              patioBudgetsHubBadge={patioBudgetsHub.badgeCount}
            />
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="orcamentos"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="budgets-hub-no-scrollbar flex flex-1 min-h-0 w-full flex-col overflow-hidden"
          >
            <div className="flex h-full min-h-0 flex-1 flex-col">
              <LazyTabBoundary label="Orçamentos">
                <LazyBudgetsHubView
                blurPlates={cinematographicMode}
                blurUnverifiedBudgets={blurUnverifiedBudgets && !canVerifyBudgetsApp}
                isHubTabActive={userTab === 'orcamentos'}
                onOpenBudgetInPatio={handleOpenBudgetFromHub}
                onIngestNotifierBaseline={patioBudgetsHub.ingestBaselineFromItems}
                onClearHubBadge={patioBudgetsHub.clearBadge}
                consumePendingHubBudgetHighlights={patioBudgetsHub.consumePendingHubBudgetHighlights}
                />
              </LazyTabBoundary>
            </div>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="relatorios"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
          >
            <LazyTabBoundary label="Relatórios">
              <LazyReportsView blurPlates={cinematographicMode} canDeleteOrders={canDeleteOrdersInReports} />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="boletim_erros"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
          >
            <LazyTabBoundary label="Boletim técnico">
              <LazyErrorBulletinView
                authSession={authSession}
                onOpenLinkedServiceOrder={handleOpenLinkedServiceOrderFromBulletin}
              />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="radar_qualidade"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
          >
            <LazyTabBoundary label="Radar de Qualidade">
              <LazyQualityRadarView authSession={authSession} />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="reception"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 w-full flex flex-col overflow-y-auto p-0"
          >
            <LazyTabBoundary
              label="Recepção"
              fallback={<ReceptionSkeleton mode={receptionForcedMode} hidePageChrome={isDesktopShell} />}
            >
              <LazyReceptionView
              initialData={prefillData}
              onDataLoaded={() => setPrefillData(null)}
              forcedMode={receptionForcedMode}
              initialModuleStatus={receptionInitialModuleStatus}
              blurPlates={cinematographicMode}
              hidePageChrome={isDesktopShell}
              onClose={handleOverlayCloseOrBack}
              closeLabel={receptionCloseLabel}
              onUseCustomerData={handleUseCustomerData}
              onIntakeSuccess={handleReceptionIntakeSuccess}
              onReceptionModeChangeForBack={syncReturnTabFromReceptionMode}
              isReceptionTabActive={userTab === 'reception'}
              markAsFromAgenda={Boolean(agendaIntakeSourceAppointmentId)}
              actorOptions={{
                actor: 'technician',
                actorTechnicianSlug: authSession.userId,
                actorTechnicianName: authSession.displayName ?? authSession.username,
              }}
              />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="agenda"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 w-full overflow-y-auto p-0"
          >
            <LazyTabBoundary label="Agenda">
              <LazyAgendaView
              appointments={appointments}
              setAppointments={setAppointments}
              blurPlates={cinematographicMode}
              isAgendaTabActive={userTab === 'agenda'}
              onChegouAoPatioNavigateToReception={handleOpenReceptionFromAgenda}
              pendingDetailAppointmentId={agendaPendingDetailAppointmentId}
              onPendingDetailAppointmentConsumed={clearAgendaPendingDetailAppointment}
              />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="patio"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 pt-1 sm:px-4 md:px-6 md:pb-6 md:pt-2 lg:p-8 lg:pt-6"
          >
            <LazyTabBoundary label="Pátio">
              <LazyPatioView
              onUseCustomerData={handleUseCustomerData}
              onCreateRegistration={handleCreateRegistrationFromArea}
              commentAuthorName={authSession.displayName ?? 'Usuário'}
              onBudgetBannerNotification={handleBudgetBannerNotification}
              onNotificationClick={handleNotificationClick}
              onNewCommentNotification={handleNewCommentNotification}
              notificationSessionIdentity={sessionNotifyIdentity}
              rdaHeaderControl={null}
              blurPlates={cinematographicMode}
              isAppTabActive={userTab === 'patio'}
              suppressVehiclePortals={isDesktopShell && shellOverlayTopbar !== null}
              openServiceOrderId={patioPendingOrderId}
              onOpenServiceOrderHandled={handlePatioOrderHandled}
              onOpenLaboratoryOrder={handleOpenLaboratoryOrderFromPatio}
              onActiveCardsCountChange={setPatioActiveCount}
              onVehicleModalOsLabelChange={setVehicleModalOsLabel}
              moduleHomeNonce={patioModuleHomeNonce}
              onClosePage={isDesktopShell ? undefined : navigateToHomeApp}
              actorOptions={{ actor: 'technician', actorTechnicianSlug: authSession.userId, actorTechnicianName: authSession.displayName ?? authSession.username }}
              patioPermissions={patioPerms}
              canApproveBudgetItems={canApproveBudgetItemsApp}
              />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
          <KeepAliveTabPanel
            tabId="laboratorio"
            activeTab={userTab}
            visitedTabs={visitedUserTabs}
            className="flex h-full min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-1 sm:px-4 sm:pb-4 md:px-6 md:pb-4 md:pt-2 lg:px-8 lg:pb-4 lg:pt-4"
          >
            <LazyTabBoundary label="Laboratório">
              <LazyPatioView
              orderType="module"
              onUseCustomerData={handleUseCustomerData}
              onCreateRegistration={handleCreateRegistrationFromArea}
              commentAuthorName={authSession.displayName ?? 'Usuário'}
              onBudgetBannerNotification={handleBudgetBannerNotification}
              onNotificationClick={handleNotificationClick}
              onNewCommentNotification={handleNewCommentNotification}
              notificationSessionIdentity={sessionNotifyIdentity}
              rdaHeaderControl={null}
              blurPlates={cinematographicMode}
              isAppTabActive={userTab === 'laboratorio'}
              suppressVehiclePortals={isDesktopShell && shellOverlayTopbar !== null}
              openServiceOrderId={laboratorioPendingOrderId}
              openServiceOrderScanToken={laboratorioPendingScanToken}
              openServiceOrderSection={null}
              onOpenServiceOrderHandled={handleLaboratoryOrderHandled}
              onActiveCardsCountChange={setLaboratorioActiveCount}
              onVehicleModalOsLabelChange={setVehicleModalOsLabel}
              moduleHomeNonce={laboratorioModuleHomeNonce}
              onClosePage={isDesktopShell ? undefined : navigateToHomeApp}
              actorOptions={{ actor: 'technician', actorTechnicianSlug: authSession.userId, actorTechnicianName: authSession.displayName ?? authSession.username }}
              patioPermissions={patioPerms}
              labScanMode={labScanMode}
              onLabScanModeChange={handleLabScanModeChange}
              />
            </LazyTabBoundary>
          </KeepAliveTabPanel>
        {labScanMode === 'saida' || labScanMode === 'retorno' ? (
          <LabScanBatchPanel
            mode={labScanMode}
            items={labScanBatch}
            confirming={labScanBatchConfirming}
            onConfirm={handleLabBatchConfirm}
            onUndoLast={handleLabBatchUndoLast}
            onClear={handleLabBatchConfirm}
          />
        ) : null}
        {showMobileBackgroundNotifications ? (
          <div className="sr-only" aria-hidden="true">
            <NotificationCenter
              theme={theme}
              onNewCommentNotification={handleNewCommentNotification}
              onBudgetBannerNotification={handleBudgetBannerNotification}
              onNotificationClick={handleNotificationClick}
              forTechnician={!!authSession.userId}
              technicianSlug={authSession.userId}
              sessionIdentity={sessionNotifyIdentity}
            />
          </div>
        ) : null}
        {commentPopUpNotification && (
          <CommentPopUp
            theme={theme}
            notification={commentPopUpNotification}
            replyAuthorName={authSession.displayName ?? 'Rei do ABS'}
            replyActor="technician"
            replyAuthorUserId={authSession.userId}
            blurPlates={cinematographicMode}
            onClose={closeCommentPopUp}
          />
        )}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          theme={theme}
          onThemeChange={setTheme}
          cinematographicMode={cinematographicMode}
          onCinematographicModeChange={setCinematographicMode}
          ajustesPcChrome={isDesktopShell && settingsHubOpen}
        />
        <ChangePasswordsModal
          isOpen={isUserChangePasswordsOpen}
          onClose={() => setIsUserChangePasswordsOpen(false)}
          allowSecretWrites={false}
        />
        {hubBudgetViewer ? (
          <BudgetHubViewerModal
            key={`${hubBudgetViewer.serviceOrderId}-${hubBudgetViewer.budgetId}`}
            serviceOrderId={hubBudgetViewer.serviceOrderId}
            budgetId={hubBudgetViewer.budgetId}
            onClose={closeHubBudgetViewer}
            canApproveBudgetItems={canApproveBudgetItemsApp}
            actorOptions={budgetHubActorOptions}
            blurUnverifiedBudgets={blurUnverifiedBudgets && !canVerifyBudgetsApp}
          />
        ) : null}
        {isDesktopShell ? (
          <MacOsBudgetBannerStack
            items={budgetBannerItems}
            theme={theme}
            onMinimize={handleMinimizeBudgetBanners}
            onActivate={(item) => openBudgetFromBanner(item)}
          />
        ) : null}
        {canViewRdaProactive ? (
          <RdaProactiveIntelligencePanel
            isOpen={isRdaProactiveOpen}
            onClose={closeRdaProactivePanel}
            desktopShell={isDesktopShell}
            ajustesHubChrome={isDesktopShell && settingsHubOpen}
            focusAlertId={rdaProactiveFocusAlertId}
          />
        ) : null}
        <RdaProductivityPanel
          isOpen={isRdaProductivityOpen}
          onClose={closeRdaProductivityPanel}
          desktopShell={isDesktopShell}
          ajustesHubChrome={isDesktopShell && settingsHubOpen}
          focusTaskId={rdaProductivityFocusTaskId}
        />
        <LabOsScanQuickModal
          serviceOrderId={labOsScanQuick?.id ?? null}
          scanToken={labOsScanQuick?.token ?? 0}
          onClose={() => setLabOsScanQuick(null)}
          onOpenFullOs={handleOpenLaboratoryOrderFromPatio}
          actorOptions={budgetHubActorOptions}
        />
        {isPartsModalOpen ? (
          <Suspense fallback={null}>
            <LazyWorkshopPartsModal
              isOpen={isPartsModalOpen}
              onClose={closePartsModalToHome}
              bootIntent={partsBootIntent}
              onBootIntentConsumed={() => setPartsBootIntent(null)}
              onRegisterExitGuard={(guard) => {
                partsExitGuardRef.current = guard;
              }}
            />
          </Suspense>
        ) : null}
        {isTvPatioModalOpen ? (
          <Suspense fallback={null}>
            <LazyTvPatioModal isOpen={isTvPatioModalOpen} onClose={closeTvPatioModal} />
          </Suspense>
        ) : null}
        <SupportBugsChatModal
          isOpen={isSupportChatOpen}
          onClose={() => setIsSupportChatOpen(false)}
          onUnreadChange={setSupportUnreadBadge}
        />
        {authSession.role === 'user' ? (
          <UserProfileModal
            isOpen={shellProfileModal === 'user'}
            username={authSession.username ?? ''}
            initialDisplayName={authSession.displayName ?? ''}
            initialPhotoUrl={authSession.photoUrl ?? null}
            initialAccentColor={authSession.accentColor ?? null}
            profileToken={authSession.profileToken}
            isTechnician={authSession.isTechnician ?? false}
            onClose={() => setShellProfileModal(null)}
            onProfileUpdated={handleShellUserProfileUpdated}
          />
        ) : null}
        <DesktopEscapeCloseBridge
          activeAppTab={userTab}
          onCloseOverlayPage={handleOverlayCloseOrBack}
          blockOverlayPageClose={
            settingsHubOpen ||
            isPartsModalOpen ||
            isTvPatioModalOpen ||
            isSettingsOpen ||
            !!commentPopUpNotification
          }
        />
      </AuthenticatedAppFrame>
      </BackNavigationProvider>
      </ModalPortalHostProvider>
      </ModalLayerProvider>
    );
  }

  const adminDisplayNameResolved =
    authSession?.role === 'admin'
      ? adminDisplayName
      : authSession?.role === 'user'
        ? (authSession.displayName ?? authSession.username ?? 'Usuário')
        : 'Rei do ABS';
  const adminPhotoResolved =
    authSession?.role === 'admin'
      ? adminPhotoUrl
      : authSession?.role === 'user'
        ? authSession.photoUrl ?? null
        : null;
  const adminAllowedTabs =
    authSession?.role === 'user' && uiUserPermissions
      ? (employeePermissionsToTabs(uiUserPermissions) as TabId[])
      : undefined;

  return (
    <ModalLayerProvider>
    <ModalPortalHostProvider>
    <BackNavigationProvider>
    <AuthenticatedAppFrame
      isDesktopShell={isDesktopShell}
      currentTab={currentTab}
      onTabChange={(tab) => handleDesktopTabChange(tab, setCurrentTab, currentTab)}
      onBackFromOverlay={handleOverlayCloseOrBack}
      overlayBackLabel={currentTab === 'reception' ? receptionCloseLabel : 'Fechar'}
      allowedTabs={adminAllowedTabs}
      desktopSidebarAccess={desktopSidebarAccess}
      onDesktopSidebarAction={handleDesktopSidebarAction}
      displayName={adminDisplayNameResolved}
      photoUrl={adminPhotoResolved}
      onOpenSettings={
        authSession?.role === 'admin' ||
        (authSession?.role === 'user' && canOpenSettingsHub('user', uiUserPermissions))
          ? openSettingsHubOverlay
          : undefined
      }
      onOpenProfileEditor={openShellProfileEditor}
      onLogout={handleLogout}
      onOpenSupport={() => setIsSupportChatOpen(true)}
      supportUnreadBadge={supportUnreadBadge}
      orcamentosBadge={patioBudgetsHub.badgeCount}
      agendaBadge={agendaTodayBadge}
      notificationCenter={notificationCenterProps}
      rdaHeaderControl={rdaHeaderControlDesktop}
      shellOverlayTopbar={shellOverlayTopbar}
      activeSidebarAction={activeDesktopSidebarAction}
      topbarCountLabel={desktopTopbarCountLabel}
      theme={theme}
      onThemeChange={setTheme}
    >
        <KeepAliveTabPanel
          tabId="home"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          suppressInert={settingsHubOpen}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-0 touch-pan-y [-webkit-overflow-scrolling:touch]"
        >
          <HomeView
            desktopShell={isDesktopShell}
            homeModulesReady={homeModulesReady}
            moduleShortcutsActive={isDesktopShell && currentTab === 'home'}
            settingsHubOpen={settingsHubOpen}
            onSettingsHubOpenChange={(open) => {
              setSettingsHubOpen(open);
              if (open) {
                // Só o hub — não manter Tema/Preferências aberto por cima
                setIsSettingsOpen(false);
                setIsUserChangePasswordsOpen(false);
              }
            }}
            settingsHubOpenerRef={homeSettingsHubOpenerRef}
            settingsHubCloserRef={homeSettingsHubCloserRef}
            onOpenPartsStock={() => setIsPartsModalOpen(true)}
            onOpenTvPatio={() => setIsTvPatioModalOpen(true)}
            onOpenApp={handleHomeOpenApp}
            onLogout={handleLogout}
            isTechnician={false}
            isSystemUser={authSession?.role === 'user'}
            systemUserUsername={authSession?.role === 'user' ? (authSession.username ?? '') : ''}
            systemUserDisplayName={authSession?.role === 'user' ? (authSession.displayName ?? '') : ''}
            systemUserPhotoUrl={authSession?.role === 'user' ? authSession.photoUrl ?? null : null}
            systemUserAccentColor={authSession?.role === 'user' ? authSession.accentColor ?? null : null}
            systemUserProfileToken={authSession?.role === 'user' ? authSession.profileToken : undefined}
            systemUserIsTechnician={authSession?.role === 'user' ? (authSession.isTechnician ?? false) : false}
            systemUserPermissions={authSession?.role === 'user' ? uiUserPermissions : undefined}
            onSystemUserProfileUpdated={authSession?.role === 'user' ? (data) => {
              if (authSession?.role !== 'user') return;
              const next = { ...authSession, ...(data.displayName !== undefined && { displayName: data.displayName }), ...(data.photoUrl !== undefined && { photoUrl: data.photoUrl }), ...(data.accentColor !== undefined && { accentColor: data.accentColor }) };
              setAuthSession(next);
              try { setStoredAuth(next); } catch (_) {}
            } : undefined}
            adminDisplayName={authSession?.role === 'admin' ? adminDisplayName : undefined}
            adminPhotoUrl={authSession?.role === 'admin' ? adminPhotoUrl : undefined}
            onAdminProfileSaved={authSession?.role === 'admin' ? handleAdminProfileSaved : undefined}
            systemUsersRefreshTrigger={authSession?.role === 'admin' ? systemUsersRefreshTrigger : undefined}
            onOpenSettings={() => setIsSettingsOpen(true)}
            blurUnverifiedBudgets={blurUnverifiedBudgets}
            onBlurUnverifiedBudgetsChange={setBlurUnverifiedBudgets}
            budgetBannerNotifications={budgetBannerNotifications}
            onBudgetBannerNotificationsChange={setBudgetBannerNotifications}
            commentBannerNotifications={commentBannerNotifications}
            onCommentBannerNotificationsChange={setCommentBannerNotifications}
            rdaBannerSettings={rdaBannerSettings}
            onRdaBannerSettingsChange={handleRdaBannerSettingsChange}
            onOpenRdaProactive={openRdaProactivePanel}
            onOpenRdaProductivity={openRdaProductivityPanel}
            agendaReminderSettings={agendaReminderSettings}
            onAgendaReminderSettingsChange={handleAgendaReminderSettingsChange}
            appointments={appointments}
            agendaTodayBadge={agendaTodayBadge}
            onOpenAgendaAppointment={(app) => goToAgendaTab(app.id)}
            orientation={orientation}
            globalOverlayModalOpen={isUserChangePasswordsOpen || isSettingsOpen || isTvPatioModalOpen}
            patioBudgetsHubBadge={patioBudgetsHub.badgeCount}
          />
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="orcamentos"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="budgets-hub-no-scrollbar flex flex-1 min-h-0 w-full flex-col overflow-hidden"
        >
          <div className="flex h-full min-h-0 flex-1 flex-col">
            <LazyTabBoundary label="Orçamentos">
              <LazyBudgetsHubView
              blurPlates={cinematographicMode}
                blurUnverifiedBudgets={blurUnverifiedBudgets && !canVerifyBudgetsApp}
              isHubTabActive={currentTab === 'orcamentos'}
              onOpenBudgetInPatio={handleOpenBudgetFromHub}
              onIngestNotifierBaseline={patioBudgetsHub.ingestBaselineFromItems}
              onClearHubBadge={patioBudgetsHub.clearBadge}
              consumePendingHubBudgetHighlights={patioBudgetsHub.consumePendingHubBudgetHighlights}
              />
            </LazyTabBoundary>
          </div>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="relatorios"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
        >
          <LazyTabBoundary label="Relatórios">
            <LazyReportsView blurPlates={cinematographicMode} canDeleteOrders={canDeleteOrdersInReports} />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="boletim_erros"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
        >
          <LazyTabBoundary label="Boletim técnico">
            <LazyErrorBulletinView
              authSession={authSession}
              onOpenLinkedServiceOrder={handleOpenLinkedServiceOrderFromBulletin}
            />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="radar_qualidade"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
        >
          <LazyTabBoundary label="Radar de Qualidade">
            <LazyQualityRadarView authSession={authSession} />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="reception"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 w-full flex flex-col overflow-y-auto p-0"
        >
          <LazyTabBoundary
            label="Recepção"
            fallback={<ReceptionSkeleton mode={receptionForcedMode} hidePageChrome={isDesktopShell} />}
          >
            <LazyReceptionView
            initialData={prefillData}
            onDataLoaded={() => setPrefillData(null)}
            forcedMode={receptionForcedMode}
            initialModuleStatus={receptionInitialModuleStatus}
            blurPlates={cinematographicMode}
            hidePageChrome={isDesktopShell}
            onClose={handleOverlayCloseOrBack}
            closeLabel={receptionCloseLabel}
            onUseCustomerData={handleUseCustomerData}
            onIntakeSuccess={handleReceptionIntakeSuccess}
            onReceptionModeChangeForBack={syncReturnTabFromReceptionMode}
            isReceptionTabActive={currentTab === 'reception'}
            markAsFromAgenda={Boolean(agendaIntakeSourceAppointmentId)}
            actorOptions={
              authSession?.role === 'admin'
                ? { actor: 'admin', actorDisplayName: adminDisplayName }
                : {
                    actor: 'technician',
                    actorTechnicianSlug: authSession?.userId,
                    actorTechnicianName: authSession?.displayName ?? authSession?.username,
                    actorDisplayName: authSession?.displayName ?? authSession?.username,
                  }
            }
            />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="agenda"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 w-full overflow-y-auto p-0"
        >
          <LazyTabBoundary label="Agenda">
            <LazyAgendaView
            appointments={appointments}
            setAppointments={setAppointments}
            blurPlates={cinematographicMode}
            isAgendaTabActive={currentTab === 'agenda'}
            onChegouAoPatioNavigateToReception={handleOpenReceptionFromAgenda}
            pendingDetailAppointmentId={agendaPendingDetailAppointmentId}
            onPendingDetailAppointmentConsumed={clearAgendaPendingDetailAppointment}
            />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="patio"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 pt-1 sm:px-4 md:px-6 md:pb-6 md:pt-2 lg:p-8 lg:pt-6"
        >
          <LazyTabBoundary label="Pátio">
            <LazyPatioView
            onUseCustomerData={handleUseCustomerData}
            onCreateRegistration={handleCreateRegistrationFromArea}
            commentAuthorName={authSession?.role === 'admin' ? adminDisplayName : (authSession?.displayName ?? authSession?.username ?? 'Rei do ABS')}
            onBudgetBannerNotification={handleBudgetBannerNotification}
            onNotificationClick={handleNotificationClick}
            onNewCommentNotification={handleNewCommentNotification}
            notificationSessionIdentity={sessionNotifyIdentity}
            rdaHeaderControl={null}
            blurPlates={cinematographicMode}
            isAppTabActive={currentTab === 'patio'}
            suppressVehiclePortals={isDesktopShell && shellOverlayTopbar !== null}
            openServiceOrderId={patioPendingOrderId}
            onOpenServiceOrderHandled={handlePatioOrderHandled}
            onOpenLaboratoryOrder={handleOpenLaboratoryOrderFromPatio}
            onActiveCardsCountChange={setPatioActiveCount}
              onVehicleModalOsLabelChange={setVehicleModalOsLabel}
            moduleHomeNonce={patioModuleHomeNonce}
            onClosePage={isDesktopShell ? undefined : navigateToHomeApp}
            canVerifyBudgets={canVerifyBudgetsApp}
            requiresExplicitCommentRead={canVerifyBudgetsApp}
            canApproveBudgetItems={canApproveBudgetItemsApp}
            actorOptions={authSession?.role === 'admin' ? { actor: 'admin', actorDisplayName: adminDisplayName } : { actor: 'technician', actorTechnicianSlug: authSession?.userId, actorTechnicianName: authSession?.displayName ?? authSession?.username, actorDisplayName: authSession?.displayName ?? authSession?.username }}
            />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

        <KeepAliveTabPanel
          tabId="laboratorio"
          activeTab={currentTab}
          visitedTabs={visitedTabs}
          className="flex h-full min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-1 sm:px-4 sm:pb-4 md:px-6 md:pb-4 md:pt-2 lg:px-8 lg:pb-4 lg:pt-4"
        >
          <LazyTabBoundary label="Laboratório">
            <LazyPatioView
            orderType="module"
            onUseCustomerData={handleUseCustomerData}
            onCreateRegistration={handleCreateRegistrationFromArea}
            commentAuthorName={authSession?.role === 'admin' ? adminDisplayName : (authSession?.displayName ?? authSession?.username ?? 'Rei do ABS')}
            onBudgetBannerNotification={handleBudgetBannerNotification}
            onNotificationClick={handleNotificationClick}
            onNewCommentNotification={handleNewCommentNotification}
            notificationSessionIdentity={sessionNotifyIdentity}
            rdaHeaderControl={null}
            blurPlates={cinematographicMode}
            isAppTabActive={currentTab === 'laboratorio'}
            suppressVehiclePortals={isDesktopShell && shellOverlayTopbar !== null}
            onActiveCardsCountChange={setLaboratorioActiveCount}
              onVehicleModalOsLabelChange={setVehicleModalOsLabel}
            moduleHomeNonce={laboratorioModuleHomeNonce}
            onClosePage={isDesktopShell ? undefined : navigateToHomeApp}
            openServiceOrderId={laboratorioPendingOrderId}
            openServiceOrderScanToken={laboratorioPendingScanToken}
            openServiceOrderSection={null}
            onOpenServiceOrderHandled={handleLaboratoryOrderHandled}
            canVerifyBudgets={canVerifyBudgetsApp}
            requiresExplicitCommentRead={canVerifyBudgetsApp}
            canApproveBudgetItems={canApproveBudgetItemsApp}
            actorOptions={authSession?.role === 'admin' ? { actor: 'admin', actorDisplayName: adminDisplayName } : { actor: 'technician', actorTechnicianSlug: authSession?.userId, actorTechnicianName: authSession?.displayName ?? authSession?.username, actorDisplayName: authSession?.displayName ?? authSession?.username }}
            labScanMode={labScanMode}
            onLabScanModeChange={handleLabScanModeChange}
            />
          </LazyTabBoundary>
        </KeepAliveTabPanel>

      {labScanMode === 'saida' || labScanMode === 'retorno' ? (
        <LabScanBatchPanel
          mode={labScanMode}
          items={labScanBatch}
          confirming={labScanBatchConfirming}
          onConfirm={handleLabBatchConfirm}
          onUndoLast={handleLabBatchUndoLast}
          onClear={handleLabBatchConfirm}
        />
      ) : null}

      {/* Global Modals */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        cinematographicMode={cinematographicMode}
        onCinematographicModeChange={setCinematographicMode}
        ajustesPcChrome={isDesktopShell && settingsHubOpen}
      />
      {hubBudgetViewer ? (
        <BudgetHubViewerModal
          key={`${hubBudgetViewer.serviceOrderId}-${hubBudgetViewer.budgetId}`}
          serviceOrderId={hubBudgetViewer.serviceOrderId}
          budgetId={hubBudgetViewer.budgetId}
          onClose={closeHubBudgetViewer}
          canApproveBudgetItems={canApproveBudgetItemsApp}
          actorOptions={budgetHubActorOptions}
            blurUnverifiedBudgets={blurUnverifiedBudgets && !canVerifyBudgetsApp}
        />
      ) : null}
      {isDesktopShell ? (
        <MacOsBudgetBannerStack
          items={budgetBannerItems}
          theme={theme}
          onMinimize={handleMinimizeBudgetBanners}
          onActivate={(item) => openBudgetFromBanner(item)}
        />
      ) : null}
      {canViewRdaProactive ? (
        <RdaProactiveIntelligencePanel
          isOpen={isRdaProactiveOpen}
          onClose={closeRdaProactivePanel}
          desktopShell={isDesktopShell}
          ajustesHubChrome={isDesktopShell && settingsHubOpen}
          focusAlertId={rdaProactiveFocusAlertId}
        />
      ) : null}
      <RdaProductivityPanel
        isOpen={isRdaProductivityOpen}
        onClose={closeRdaProductivityPanel}
        desktopShell={isDesktopShell}
        ajustesHubChrome={isDesktopShell && settingsHubOpen}
        focusTaskId={rdaProductivityFocusTaskId}
      />
      <LabOsScanQuickModal
        serviceOrderId={labOsScanQuick?.id ?? null}
        scanToken={labOsScanQuick?.token ?? 0}
        onClose={() => setLabOsScanQuick(null)}
        onOpenFullOs={handleOpenLaboratoryOrderFromPatio}
        actorOptions={budgetHubActorOptions}
      />
      {isPartsModalOpen ? (
        <Suspense fallback={null}>
          <LazyWorkshopPartsModal
            isOpen={isPartsModalOpen}
            onClose={closePartsModalToHome}
            bootIntent={partsBootIntent}
            onBootIntentConsumed={() => setPartsBootIntent(null)}
            onRegisterExitGuard={(guard) => {
              partsExitGuardRef.current = guard;
            }}
          />
        </Suspense>
      ) : null}
      {isTvPatioModalOpen ? (
        <Suspense fallback={null}>
          <LazyTvPatioModal isOpen={isTvPatioModalOpen} onClose={closeTvPatioModal} />
        </Suspense>
      ) : null}
      <SupportBugsChatModal
        isOpen={isSupportChatOpen}
        onClose={() => setIsSupportChatOpen(false)}
        onUnreadChange={setSupportUnreadBadge}
      />
      {authSession ? (
        <RdaAssistantPanel
          authSession={authSession}
          contextServiceOrderId={null}
          onOpenProductivity={() => openRdaProductivityPanel()}
        />
      ) : null}
      {authSession?.role === 'admin' ? (
        <AdminProfileModal
          isOpen={shellProfileModal === 'admin'}
          onClose={() => setShellProfileModal(null)}
          onSaved={handleAdminProfileSaved}
        />
      ) : null}
      {authSession?.role === 'user' ? (
        <UserProfileModal
          isOpen={shellProfileModal === 'user'}
          username={authSession.username ?? ''}
          initialDisplayName={authSession.displayName ?? ''}
          initialPhotoUrl={authSession.photoUrl ?? null}
          initialAccentColor={authSession.accentColor ?? null}
          profileToken={authSession.profileToken}
          isTechnician={authSession.isTechnician ?? false}
          onClose={() => setShellProfileModal(null)}
          onProfileUpdated={handleShellUserProfileUpdated}
        />
      ) : null}

      {/* Central de notificações (mobile/tablet): no PC o sino fica na barra superior do shell. */}
      {showMobileBackgroundNotifications ? (
        <div className="sr-only" aria-hidden="true">
          <NotificationCenter
            theme={theme}
            onNewCommentNotification={handleNewCommentNotification}
            onBudgetBannerNotification={handleBudgetBannerNotification}
            onNotificationClick={handleNotificationClick}
            forTechnician={authSession?.role === 'user' && !!authSession?.userId}
            technicianSlug={authSession?.role === 'user' ? authSession.userId : undefined}
            sessionIdentity={sessionNotifyIdentity}
          />
        </div>
      ) : null}
      {commentPopUpNotification && (
        <CommentPopUp
          theme={theme}
          notification={commentPopUpNotification}
          replyAuthorName={authSession?.role === 'admin' ? adminDisplayName : (authSession?.displayName ?? authSession?.username ?? 'Rei do ABS')}
          replyActor={authSession?.role === 'admin' ? 'admin' : 'technician'}
          replyAuthorUserId={authSession?.role === 'user' ? authSession.userId : null}
          blurPlates={cinematographicMode}
          onClose={closeCommentPopUp}
        />
      )}
      <DesktopEscapeCloseBridge
        activeAppTab={currentTab}
        onCloseOverlayPage={handleOverlayCloseOrBack}
        blockOverlayPageClose={
          settingsHubOpen ||
          isPartsModalOpen ||
          isTvPatioModalOpen ||
          isSettingsOpen ||
          !!commentPopUpNotification
        }
      />
    </AuthenticatedAppFrame>
    </BackNavigationProvider>
    </ModalPortalHostProvider>
    </ModalLayerProvider>
  );
}