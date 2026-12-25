import React, { useEffect, useLayoutEffect, useState, useRef, useCallback, useMemo, startTransition } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { RefreshCw, AlertCircle, ChevronDown, ChevronRight, ChevronLeft, User, X, Check, CheckCircle2, Circle, Plus, FileText, Calendar, Clock, Paperclip, ExternalLink, Trash2, DollarSign, Hash, Minus, Pencil, Save, Eye, History, CarFront, Search, Copy, ArrowRight, Camera, Image as ImageIcon, FolderOpen, Upload, FilePlus, ArchiveRestore, Printer, Smartphone, Mail, MapPin, Share2, Sparkles, Tag, Link2, Wrench, Gauge, MoreHorizontal, LayoutGrid, Columns3, Users, SortDesc, SortAsc, ListOrdered, List, Truck, RotateCw, RotateCcw, ClipboardList, LogOut, LogIn } from 'lucide-react';
import { PdfViewerModal } from '../PdfViewerModal';
import { MechanicIcon } from '../ui/MechanicIcon';
import { ReminderIcon } from '../ui/ReminderIcon';
import { NotificationCenter } from '../NotificationCenter';
import { TrelloList, TrelloCard, TrelloMember, TrelloAction, TrelloAttachment, Customer, type LabServiceLink, type VehicleReferenceLink } from '../../types';

import { DynamicPill } from '../ui/DynamicPill';
/** Aliases legados usados no Pátio (mesmo shape do Trello*). */
type BoardList = TrelloList;
type BoardCard = TrelloCard;
type BoardAction = TrelloAction;
type BoardAttachment = TrelloAttachment;

function isPdfAttachmentUrl(url: string): boolean {
  const u = (url || '').trim().toLowerCase();
  if (!u) return false;
  return u.includes('.pdf') || u.includes('application/pdf');
}
import {
  getServiceOrders,
  getServiceOrderById,
  updateServiceOrderStatus,
  updateServiceOrderDescription,
  updateServiceOrderTechnician,
  updateServiceOrderGarantiaTag,
  updateServiceOrderTemporarilyAbsent,
  updateServiceOrderMileage,
  updateServiceOrderDeliveryDate,
  updateServiceOrderVehicleObservations,
  updateServiceOrderVehicle,
  updateServiceOrderReferenceLinks,
  updateServiceOrderLabServiceLinks,
  updateServiceOrderBenchSlot,
  updateServiceOrderOficinaShelf,
  registerOficinaSaida,
  registerOficinaRetorno,
  updateServiceOrderExternalRepair,
  getServiceOrderLocationMoves,
  type ServiceOrderLocationMove,
  getServiceOrderPhotos,
  uploadServiceOrderPhoto,
  renameServiceOrderPhoto,
  rotateServiceOrderPhoto,
  deleteServiceOrderPhoto,
  updateServiceOrderDiagnosticAuthorization,
  copyServiceOrderPhotosFrom,
  getLabOrderSourcePatio,
  type ServiceOrderPhoto,
  getServiceOrderBudgets,
  createServiceOrder,
  createServiceOrderBudget,
  updateServiceOrderBudget,
  deleteServiceOrderBudget,
  verifyServiceOrderBudget,
  isBudgetVerified,
  getServiceOrderComments,
  addServiceOrderComment,
  deleteServiceOrderComment,
  updateServiceOrderComment,
  getServiceOrderCommentUnreadCounts,
  markServiceOrderCommentsRead,
  markServiceOrderCommentViewed,
  toggleServiceOrderCommentReaction,
  getWorkshopServices,
  getWorkshopParts,
  getSystemUserTechnicians,
  updateCustomer,
  deleteServiceOrderWithPassword,
  purgeArchivedServiceOrderWithPassword,
  consultPlacaFipe,
  type PlacaFipeLookupResult,
  getChecklistTemplates,
  getServiceOrderChecklistState,
  updateServiceOrderChecklistItem,
  getWorkshopReminders,
  createWorkshopReminder,
  updateWorkshopReminderRemote,
  deleteWorkshopReminderRemote,
  budgetLastActivityMs,
  budgetChronologicalNumber,
  saveServiceOrderLabEvaluation,
  deleteServiceOrderLabEvaluation,
  getServiceOrderServiceTechnicians,
  getVehicleMaintenanceHistory,
  ServiceOrderListItem,
  type WorkshopService,
  type WorkshopPart,
  type SystemUserTechnician,
  type ServiceOrderUpdateActor,
  type ServiceOrderType,
  type ChecklistTemplate,
  type VehicleMaintenanceHistory,
} from '../../services/apiService';
import {
  getServiceOrdersWarm,
  getSystemUserTechniciansWarm,
} from '../../services/boardWarmup';
import type { ServiceOrderDetail, ApiCustomer } from '../../services/apiService';
import {
  getServiceOrderStages,
  getStageConfig,
  getStageStyle,
  getStageRingClass,
  normalizeStatusForFlow,
  type ServiceOrderFlowKind,
  CANCELLED_STATUS,
  EXTERNAL_REPAIR_STAGE,
  EXTERNAL_REPAIR_STATUS,
  isExternalRepairStatus,
  LABORATORY_GARANTIA_MOVE_STATUSES,
  type ServiceOrderStatus,
} from '../../constants/serviceOrderStages';
import {
  getModuleKindOptions,
  MODULE_VEHICLE_KIND_OPTIONS,
  OTHER_MODULE_KIND_ID,
  labProductDisplayLabel,
  moduleVehicleKindLabel,
  parseModuleKind,
  parseModuleVehicleKind,
  type ModuleKind,
  type ModuleVehicleKind,
} from '../../utils/moduleMetadata';
import { LabOsModalPartHero } from '../lab/LabOsModalPartHero';
import {
  buildExternalRepairDraft,
  draftToExternalRepairPayload,
  externalRepairRecordToDraft,
  hasExternalRepairData,
  EMPTY_EXTERNAL_REPAIR_DRAFT,
  isLabModuleFromPatio,
  prepareLabOsLabelComplaint,
  type ExternalRepairDraft,
} from '../../utils/externalRepair';
import { useDeviceTypeContext } from '../ui/DeviceTypeContext';
import { useDesktopShellLayout } from '../ui/DesktopShellContext';
import { useDragScroll } from '../../hooks/useDragScroll';
import { desktopShellViewportOverlayClass } from '../../utils/desktopShellOverlay';
import { useTouchModuleChrome } from '../layout/TouchModuleChromeContext';
import {
  brazilianPlatesMatch,
  normalizeBrazilianPlate,
} from '../../utils/brazilianPlate';
import { StorageThumbImg } from '../ui/StorageThumbImg';
import { storageThumbnailUrl, storageDisplayUrl, bustStoragePublicUrl } from '../../utils/storageThumbnailUrl';
import {
  resolveRotatedImageBlob,
  isAttachmentImageFile,
  isAttachmentDocumentFile,
} from '../../utils/imageUpload';
import { ModalPortal } from '../ui/ModalPortal';
import { useModalPortalHost } from '../ui/ModalPortalHostContext';
import { useBrowserBackLayer, markProgrammaticHistoryBack } from '../ui/BackNavigationContext';
import { RdaNativeFormActions } from '../rdaNative';
import {
  iosModalClose,
  iosModalInsetCard,
  iosModalOverlay,
  iosModalShell,
  iosVehicleModalShell,
  iosVehicleModalInsetCard,
  iosVehicleModalCommentBubble,
  iosVehicleModalInput,
  iosInput,
  iosLabel,
  iosPageGlass,
  iosAccentPrimaryButton,
  iosPrimaryButton,
  mediaOverlayHintText,
  mediaOverlayIconBtn,
  mediaOverlayNavBtn,
} from '../ui/iosModalStyles';
import { IosAccentIconSquircle } from '../ui/IosAccentIconSquircle';
import { markdownComponentsApp } from '../ui/markdownUi';
import {
  uiOsModalCardSectionTitle,
  uiOsModalSectionAppIcon,
  uiOsModalSectionIconWrap,
  uiReadBody,
  uiSectionTitleRow,
} from '../ui/appTypography';
import { useServiceOrderLiveSync } from '../../hooks/useServiceOrderLiveSync';
import { usePatioBoardLiveSync } from '../../hooks/usePatioBoardLiveSync';
import {
  modalBackdropAnimClass,
  modalSheetAnimClass,
  modalWpAppAnimClass,
  useAnimatedModalClose,
  useModalExitPresence,
  useModalExitValue,
  withModalExitOverlayClass,
} from '../../hooks/useModalExitAnimation';
import { useAppleBoardPointerDrag } from '../../hooks/useAppleBoardPointerDrag';
import { printBudgetMechanicWithDetail, printBudgetWithDetail } from '../../utils/budgetPrintWithDetail';
import { printLabModuleFicha } from '../../utils/labModuleFichaPrint';
import { LabOsLabelPrintModal } from '../LabOsLabelPrintModal';
import type { LabOsLabelInput } from '../../utils/labOsLabelRender';
import { PatioKeyLabelPrintModal } from '../PatioKeyLabelPrintModal';
import { PatioPecasLabelPrintModal } from '../PatioPecasLabelPrintModal';
import type { PatioKeyLabelInput } from '../../utils/patioKeyLabelRender';
import type { PatioPecasLabelInput } from '../../utils/patioPecasLabelRender';
import { PATIO_CARD_TITLE_SEP, parsePatioCardTitle } from '../../utils/patioCardTitle';
import { formatLaborLabel } from '../../utils/workshopLaborFormat';
import { moveItemInList } from '../../utils/moveItemInList';
import { BudgetPartStockBadge } from '../ui/BudgetPartStockBadge';
import { resolveBudgetPartStockFlags, type BudgetPartFields } from '../../utils/budgetPartStock';
import {
  mapPatioBudgetPartToPayload,
  type PatioBudgetEditDraft,
} from '../budget/PatioBudgetEditForm';
import { retainBudgetApprovalsAfterEdit } from '../../utils/budgetEditApproval';
import { PatioBudgetRequestTouchForm } from '../budget/PatioBudgetRequestTouchForm';
import {
  isBudgetOutsourcedSuggestion,
  resolveOutsourcedServiceDescription,
} from '../../utils/budgetServiceOutsourced';
import { buildBudgetServiceTechnicians } from '../../utils/budgetServiceTechnicians';
import { parseReferenceLinksFromApi, formatReferenceLinkDisplay } from '../../utils/vehicleReferenceLinks';
import { capitalizeFirst, firstTwoNames } from '../../utils/personNameFormat';
import { getPatioBoardModelTitleClass } from '../../utils/patioBoardModelTitle';
import {
  getPatioHistoryModalLayout,
  getPatioVehicleModalLayout,
} from '../../utils/patioVehicleModalLayout';
import {
  patioBoardGlassCardShadow,
  vehicleCardTitleShadow,
  BOARD_PORTRAIT_HSCROLL_ZOOM_MULT,
  DESKTOP_LANDSCAPE_CARD_ZOOM,
  getPatioBoardCardRadiusClass,
  getPatioBoardColumnHeaderTopClass,
  getPatioBoardColumnShellClass,
} from '../../utils/patioBoardGlassCard';
import {
  isPatioSmartphonePerfDevEnabled,
  patioPerfEnsureLongTaskObserver,
  patioPerfMark,
  patioPerfNoteBoardCommit,
} from '../../utils/patioSmartphonePerfDev';
import {
  boardCardZoomPrefersDenseGrid,
  boardCardZoomValueFromStep,
  getDefaultBoardCardZoomStepIndex,
  gridColumnCountFromStep,
  isTrelloLikeBoardMode,
  readBoardCardZoomStepIndex,
  readGridColumnCountStepIndex,
  readTrelloColumnWidthStepIndex,
  storeBoardCardZoomStepIndex,
  storeGridColumnCountStepIndex,
  storeTrelloColumnWidthStepIndex,
  trelloColumnWidthRemFromStep,
  type BoardCardZoomScope,
} from '../../utils/boardCardZoomPrefs';
import { BoardCardZoomMenuSection } from '../ui/BoardCardZoomMenuSection';
import { LAB_BENCH_SLOT_COUNT, statusUsesBench } from '../../constants/labBench';
import LabBenchPanel from '../lab/LabBenchPanel';
import { LabListaBoard, type LabListaUiLocation } from '../lab/LabListaBoard';
import { ArchivedHistoryListaBoard } from '../patio/ArchivedHistoryListaBoard';
import { PatioBoardSkeleton } from '../skeletons/PatioBoardSkeleton';
import { ArchivedHistorySkeleton } from '../skeletons/ArchivedHistorySkeleton';
import { LabBenchQueueModal } from '../lab/LabBenchQueueModal';
import { LabExternalRepairModal } from '../lab/LabExternalRepairModal';
import { PatioOsModalPcTabBar, type PatioOsModalPcTab } from '../patio/PatioOsModalPcTabBar';
import { PatioOsModalDadosRecentMedia } from '../patio/PatioOsModalDadosRecentMedia';
import { PatioOsModalLabServicesSection } from '../patio/PatioOsModalLabServicesSection';
import { PatioOsModalHistoricoTab } from '../patio/PatioOsModalHistoricoTab';
import { VehicleObservationsSection } from '../patio/VehicleObservationsSection';
import { VehicleEntryInspectionModal } from '../patio/VehicleEntryInspectionModal';
import { VehicleEntryInspectionSection } from '../patio/VehicleEntryInspectionSection';
import { VehicleOsStockCheckoutSection } from '../patio/VehicleOsStockCheckoutSection';
import { OsCommentBubble } from '../patio/OsCommentBubble';
import { OsCommentComposer } from '../patio/OsCommentComposer';
import {
  appendOsChatPhotosMarker,
  type OsChatPhotoRef,
} from '../../utils/osCommentChatPhotos';
import { OsQueixaEditor } from '../patio/OsQueixaEditor';
import {
  PatioOsModalTouchVehicleScrollDetails,
  PatioOsModalTouchVehicleStickyHeader,
} from '../patio/PatioOsModalTouchVehicleHero';
import {
  PatioOriginAttachmentsPicker,
  PatioOriginAttachmentsSection,
} from '../patio/PatioOriginAttachmentsPicker';
import { PatioBoardOriginIcon } from '../patio/PatioBoardOriginIcon';
import {
  PatioBoardLabTopete,
  patioBoardTopeteTopRadiusClass,
  pickPatioBoardLabTopeteStageStatus,
} from '../patio/PatioBoardLabTopete';
import {
  PATIO_WAITING_EVAL_TECH_REQUIRED_MESSAGE,
  patioRequiresTechnicianToLeaveWaitingEval,
} from '../../utils/patioWaitingEvalTechnicianGate';
import { PatioGarantiaTagBadge } from '../patio/PatioGarantiaTagBadge';
import {
  PatioOsPcLayoutProvider,
  patioOsSecModalPcClass,
  usePatioOsPcLayout,
} from '../patio/PatioOsPcLayoutContext';
import { BudgetReadModalBody } from '../budget/BudgetReadModalBody';
import { BudgetVerificationPanel } from '../budget/BudgetVerificationPanel';
import { BudgetVerifiedSeal } from '../budget/BudgetVerifiedSeal';
import { BudgetLinePositionControl } from '../budget/BudgetLinePositionControl';
import { BudgetPartSuggestionDropdown } from '../budget/BudgetPartSuggestionDropdown';
import { BudgetServiceSuggestionDropdown } from '../budget/BudgetServiceSuggestionDropdown';
import { WorkshopPartQuickViewModal } from '../budget/WorkshopPartQuickViewModal';
import {
  budgetReadFooterBtnClass,
  budgetReadFooterDangerClass,
  budgetReadModalBackdropClass,
  budgetReadModalFooterClass,
  budgetReadModalHeaderClass,
  budgetReadModalScrollClass,
  budgetReadModalShellClass,
} from '../budget/budgetReadModalTheme';
import { LabBenchSlotEditor } from '../lab/LabBenchSlotEditor';
import { LabScanModeBar } from '../lab/LabScanModeBar';
import { formatLabLocationShort, resolveLabLocation } from '../../utils/labLocation';
import type { ExternalRepair } from '../../constants/labBench';
import { MercosulPlateMockup } from '../ui/MercosulPlateMockup';
import { PatioPhotoAlbums } from '../patio/PatioPhotoAlbums';
import { VehicleBrandLogo } from '../ui/VehicleBrandLogo';
import { archivedHistoryModalShell } from '../reception/archivedHistoryModalShell';
import { DiagnosticAuthorizationSheetModal } from '../diagnostic/DiagnosticAuthorizationSheetModal';
import { DiagnosticAuthorizationSignModal } from '../diagnostic/DiagnosticAuthorizationSignModal';
import { ServiceTechnicianClosingModal } from '../patio/ServiceTechnicianClosingModal';
import { BudgetApprovalModal } from '../budget/BudgetApprovalModal';
import { LabEvaluationSection } from '../lab/LabEvaluationSection';
import {
  loadLastLabProductKind,
  saveLastLabProductKind,
} from '../../utils/labStandardServices';
import type { LabQuickService } from '../../utils/labQuickServices';
import { getVehiclePhotoPublicUrl } from '../../utils/vehicleStoragePublicUrl';

/** ID sintético até `getServiceOrderById` responder — não usar em chamadas à API. */
const SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID = '00000000-0000-4000-8000-000000000001';

function placeholderApiCustomer(displayName: string): ApiCustomer {
  const now = new Date().toISOString();
  return {
    id: SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID,
    name: displayName.trim() || 'Cliente',
    cpf: null,
    phone: '',
    email: null,
    cep: null,
    address: null,
    city: null,
    address_number: null,
    created_at: now,
  };
}

/** Detalhe mínimo para o modal abrir já com a ficha (dados do card do quadro); o fetch completa em seguida. */
function serviceOrderDetailPlaceholderFromCard(card: TrelloCard, orderType: ServiceOrderType): ServiceOrderDetail {
  const parts = parsePatioCardTitle(card.name);
  const customerName = parts.customer?.trim() || 'Cliente';
  const vehicleModel = parts.vehicle?.trim() || '';
  const plateOrModule = parts.plateOrModule?.trim() || '';
  const now = new Date().toISOString();

  return {
    id: card.id,
    os_number: card.osNumber ?? null,
    customer_id: SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID,
    vehicle_model: vehicleModel,
    module_identification: orderType === 'module' ? plateOrModule || null : null,
    plate: orderType === 'module' ? '' : (plateOrModule || '---').toUpperCase(),
    mileage_km: card.mileageKm ?? null,
    delivery_date: card.deliveryDate ?? null,
    issue_description: card.desc ?? null,
    ai_analysis: null,
    status: card.idList,
    order_type: orderType,
    vehicle_category: card.vehicleCategory ?? null,
    vehicle_brand: card.vehicleBrand ?? null,
    vehicle_color: card.vehicleColor ?? null,
    vehicle_year: card.vehicleYear ?? null,
    vehicle_engine_info: card.vehicleEngineInfo ?? null,
    vehicle_chassis: card.vehicleChassis ?? null,
    reference_links: card.referenceLinks?.length ? card.referenceLinks : null,
    external_repair: card.externalRepair ?? null,
    created_at: card.createdAt || card.dateLastActivity || now,
    updated_at: card.dateLastActivity || now,
    diagnostic_authorization_signed_at: null,
    diagnostic_authorization_signature_path: null,
    customers: placeholderApiCustomer(customerName),
  };
}

function cloneCachedAttachments(atts: TrelloAttachment[]): TrelloAttachment[] {
  return atts.map((a) => ({
    ...a,
    previews: a.previews?.map((p) => ({ ...p })),
  }));
}

function cloneCachedActions(actions: TrelloAction[]): TrelloAction[] {
  return actions.map((a) => ({
    ...a,
    data: { ...a.data },
    memberCreator: { ...a.memberCreator },
  }));
}

/** Modal de orçamento: canvas sólido, azul bem claro (sem alpha no fundo). */
const budgetModalCanvasBg = 'bg-[#f8fcfe]';
/** Modal de orçamento: cartões / áreas internas. Sempre visual de tema claro (sem variantes dark). */
const budgetModalPaperInset =
  'rounded-[16px] border border-sky-200/80 bg-white ' +
  'shadow-[0_6px_22px_-10px_rgba(14,116,144,0.18),0_2px_12px_-4px_rgba(15,23,42,0.08),0_1px_3px_rgba(14,116,144,0.06),inset_0_1px_0_rgba(255,255,255,1)]';
const budgetModalFieldLabel =
  'block text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-700/85 mb-2';
const budgetModalInput =
  'w-full rounded-xl border border-sky-200/80 bg-white px-4 py-3 text-[15px] text-slate-800 shadow-sm placeholder:text-sky-400/80 transition-[box-shadow,border-color] focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-300/35';
const budgetModalPaperShell =
  'border-0 ' + budgetModalCanvasBg + ' text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]';
const budgetModalPaperFooter =
  'border-t border-sky-200 ' + budgetModalCanvasBg;

/** Nome do cliente no cabeçalho do modal de veículo — caixa com fundo cinza. */
const vehicleModalCustomerNameBox =
  'rounded-[14px] border-0 bg-zinc-200/90 dark:bg-zinc-800/85';

/** Sombra nos glifos do nome do veículo (só tema escuro — no claro fica sem text-shadow). */
const vehicleModalTitleShadow =
  'dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.92),0_2px_10px_rgba(0,0,0,0.52),0_0_26px_rgba(0,0,0,0.35)]';

/** Mesma ideia em texto menor (modais etapa/categoria etc.). */
const vehicleModalSubtitleNameShadow =
  '[text-shadow:0_1px_1px_rgba(0,0,0,0.18),0_1px_6px_rgba(0,0,0,0.1)] dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.88),0_1px_10px_rgba(0,0,0,0.42)]';

/** Botão principal de criar/salvar orçamento — azul no modal de orçamento. */
const budgetModalCreateBudgetButton =
  'rounded-xl border border-sky-600/35 bg-sky-600 text-[15px] font-semibold text-white shadow-md transition-[transform,background-color,border-color,opacity] hover:bg-sky-700 hover:border-sky-700/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

export type OpenServiceOrderSection = 'comments' | 'budgets' | 'description' | null;

interface PatioViewProps {
  onUseCustomerData?: (data: Customer) => void;
  onCreateRegistration?: (
    mode: ServiceOrderType,
    initialModuleStatus?: ServiceOrderStatus
  ) => void;
  /** Nome exibido nos comentários: "Rei do ABS" (admin) ou nome do técnico. */
  commentAuthorName?: string;
  /** Banner macOS: orçamento criado/editado. */
  onBudgetBannerNotification?: (notification: import('../../services/apiService').Notification) => void;
  /** Clique em notificação (ex.: abrir orçamento no hub). */
  onNotificationClick?: (notification: import('../../services/apiService').Notification) => void;
  /** Callback quando há novo comentário (pop-up). */
  onNewCommentNotification?: (notification: import('../../services/apiService').Notification) => void;
  /** Identidade da sessão para omitir banner das próprias ações. */
  notificationSessionIdentity?: import('../../utils/notificationSelfFilter').SessionNotifyIdentity | null;
  /** Botão RDA Intelligence ao lado da Central de Notificações (mobile/tablet). */
  rdaHeaderControl?: React.ReactNode;
  /** Se definido, abre o modal do veículo com esta OS (vindo ex.: da central de notificações). */
  openServiceOrderId?: string | null;
  /** Muda a cada scan USB para reabrir o modal mesmo se o id da OS for o mesmo. */
  openServiceOrderScanToken?: number;
  /** Seção do modal para rolar após abrir (comentários, orçamentos, queixa). */
  openServiceOrderSection?: OpenServiceOrderSection;
  /** Após carregar orçamentos, abre o modal de leitura deste id. */
  openBudgetIdAfterLoad?: string | null;
  /** Chamado após abrir o modal e rolar à seção (para limpar o estado de navegação no pai). */
  onOpenServiceOrderHandled?: () => void;
  /** Quem está agindo (admin vs técnico) para as notificações: admin só recebe de técnicos, técnicos só de admin. */
  actorOptions?: ServiceOrderUpdateActor;
  /** Modo cinematográfico: embaçar placas em todo o app (para gravar tela / redes sociais). */
  blurPlates?: boolean;
  /** Ao mudar este número, abre o modal de Histórico automaticamente. */
  openHistoryRequested?: number;
  /** Exibir apenas veículos (Pátio) ou apenas módulos (Laboratório). */
  orderType?: ServiceOrderType;
  /** Se false, pausa refreshes periódicos (lista/lembretes) — KeepAlive mantém o componente montado fora da aba. */
  isAppTabActive?: boolean;
  /**
   * Modo PC: oculta portais (modal veículo/módulo) sem limpar estado — ex.: outro módulo na sidebar
   * ou overlay global (Central, Estoque, Configurações).
   */
  suppressVehiclePortals?: boolean;
  /** Permissões do pátio para usuários limitados. Se não passado (admin), tudo permitido. */
  patioPermissions?: {
    canDeleteCards?: boolean;
    canAssignTechnician?: boolean;
    canEditFicha?: boolean;
    canEditQueixa?: boolean;
    canEditDeliveryDate?: boolean;
    canEditMileage?: boolean;
    canEditBudgets?: boolean;
    canAddComments?: boolean;
    canArchiveCard?: boolean;
  };
  /** Admin ou full_access: badge de comentários só some ao marcar como lida. */
  requiresExplicitCommentRead?: boolean;
  /** Admin ou usuário com acesso total — conferir orçamentos e aplicar selo. */
  canVerifyBudgets?: boolean;
  /** Aprovar/reprovar itens do orçamento (modal de aprovação). */
  canApproveBudgetItems?: boolean;
  /** Pátio: abrir uma OS específica no Laboratório (troca de aba + modal). */
  onOpenLaboratoryOrder?: (serviceOrderId: string) => void;
  /** Atualiza contagem de veículos/módulos ativos (ex.: barra superior no modo PC). */
  onActiveCardsCountChange?: (count: number) => void;
  /** PC: exibe o nº da OS na barra amarela superior enquanto o modal do veículo estiver aberto. */
  onVehicleModalOsLabelChange?: (label: string | null) => void;
  /**
   * PC: ao clicar de novo no ícone do módulo na sidebar, o App incrementa este nonce
   * para fechar a OS e voltar ao quadro (sem desmontar o KeepAlive dos outros módulos).
   */
  moduleHomeNonce?: number;
  /** Fecha a página e volta ao Início (botão X no cabeçalho mobile/tablet). */
  onClosePage?: () => void;
  /** Modo da pistola no Laboratório (Consultar / Saída / Retorno). */
  labScanMode?: import('../../utils/labScanMode').LabScanMode;
  onLabScanModeChange?: (mode: import('../../utils/labScanMode').LabScanMode) => void;
}

function boardListsFromStages(stages: ReturnType<typeof getServiceOrderStages>): BoardList[] {
  return stages.map((s) => ({ id: s.id, name: s.name, pos: s.pos }));
}

/** Nome amigável do anexo (remove prefixo numérico do storage e extensão só na interface). */
function attachmentDisplayName(fileName: string): string {
  const base = fileName.split("/").pop() || fileName;
  const cleaned = base.replace(/^\d+_/, "");
  const withoutExt = cleaned.replace(/\.(jpe?g|png|gif|webp|pdf|heic|heif|bmp)$/i, "");
  const out = (withoutExt || cleaned).trim();
  return out || cleaned || base;
}

/** PDF por mime ou por extensão na URL (inclui `arquivo.pdf?token=…`). */
function isPdfAttachment(mimeType: string | undefined, url: string): boolean {
  if (mimeType === 'application/pdf') return true;
  return /\.pdf(\?|#|$)/i.test(url);
}

/** Rótulo curto do tipo de documento (só UI; não altera mime/storage). */
function attachmentDocKindLabel(
  mimeType: string | null | undefined,
  url: string,
  name: string
): string {
  if (isPdfAttachment(mimeType ?? undefined, url) || /\.pdf$/i.test(name)) return 'PDF';
  const ref = `${mimeType ?? ''} ${url} ${name}`.toLowerCase();
  if (ref.includes('video/') || /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(ref)) return 'Vídeo';
  if (ref.includes('sheet') || ref.includes('excel') || /\.(xlsx?|csv)(\?|#|$)/i.test(ref)) {
    return 'Planilha';
  }
  if (ref.includes('word') || /\.(docx?|rtf)(\?|#|$)/i.test(ref)) return 'DOC';
  if (ref.includes('text/plain') || /\.txt(\?|#|$)/i.test(ref)) return 'TXT';
  return 'Arquivo';
}

/** Remove texto legado "Categoria do veículo: ..." do início da queixa (antes era salvo junto). */
function stripLegacyVehicleCategoryFromComplaint(text: string | null | undefined): string {
  if (!text) return "";
  const lines = text.split("\n");
  const first = lines[0]?.trim() ?? "";
  if (first.startsWith("Categoria do veículo:")) {
    const rest = lines.slice(1);
    while (rest.length && rest[0].trim() === "") rest.shift();
    return rest.join("\n").trim();
  }
  return text;
}

/** Mesmo critério da Recepção — comparação de placa Mercosul / antiga. */
function normalizePatioPlate(raw: string): string {
  return normalizeBrazilianPlate(raw);
}

function buildTechnicianNameMap(technicians: SystemUserTechnician[]): Record<string, string> {
  const map: Record<string, string> = {};
  technicians.forEach((t) => {
    map[t.id] = (t.display_name || t.username || '').trim() || t.username;
  });
  return map;
}

function serviceOrderDetailToListItem(detail: ServiceOrderDetail): ServiceOrderListItem {
  const d = detail as ServiceOrderDetail & {
    assigned_technician?: string | null;
    garantia_tag?: boolean;
    temporarily_absent?: boolean;
    agenda_tag?: boolean;
  };
  return {
    id: detail.id,
    os_number: detail.os_number,
    customer_id: detail.customer_id,
    vehicle_model: detail.vehicle_model,
    module_identification: detail.module_identification,
    plate: detail.plate,
    mileage_km: detail.mileage_km,
    delivery_date: detail.delivery_date,
    vehicle_observations: detail.vehicle_observations ?? null,
    issue_description: detail.issue_description,
    ai_analysis: detail.ai_analysis,
    status: detail.status as ServiceOrderStatus,
    assigned_technician: d.assigned_technician ?? null,
    garantia_tag: d.garantia_tag,
    temporarily_absent: d.temporarily_absent,
    agenda_tag: d.agenda_tag,
    order_type: detail.order_type,
    vehicle_category: detail.vehicle_category,
    vehicle_brand: detail.vehicle_brand ?? null,
    vehicle_color: detail.vehicle_color ?? null,
    vehicle_year: detail.vehicle_year ?? null,
    vehicle_engine_info: detail.vehicle_engine_info ?? null,
    vehicle_chassis: detail.vehicle_chassis ?? null,
    reference_links: parseReferenceLinksFromApi(detail.reference_links),
    lab_service_links: Array.isArray(detail.lab_service_links) ? (detail.lab_service_links as LabServiceLink[]) : [],
    bench_slot: (detail as ServiceOrderDetail & { bench_slot?: number | null }).bench_slot ?? null,
    bench_slot_at: (detail as ServiceOrderDetail & { bench_slot_at?: string | null }).bench_slot_at ?? null,
    bench_queued_at: (detail as ServiceOrderDetail & { bench_queued_at?: string | null }).bench_queued_at ?? null,
    oficina_shelf: (detail as ServiceOrderDetail & { oficina_shelf?: string | null }).oficina_shelf ?? null,
    external_repair: (detail as ServiceOrderDetail & { external_repair?: unknown }).external_repair as never ?? null,
    lab_evaluated_service: detail.lab_evaluated_service ?? null,
    lab_evaluated_at: detail.lab_evaluated_at ?? null,
    lab_evaluated_by_name: detail.lab_evaluated_by_name ?? null,
    diagnostic_authorization_signed_at: detail.diagnostic_authorization_signed_at ?? null,
    diagnostic_authorization_signature_path: detail.diagnostic_authorization_signature_path ?? null,
    created_at: detail.created_at,
    updated_at: detail.updated_at,
    customers: detail.customers
      ? { id: detail.customers.id, name: detail.customers.name, phone: detail.customers.phone }
      : null,
    customer_name: detail.customers?.name ?? null,
  };
}

function orderToCard(o: ServiceOrderListItem, technicianNameMap?: Record<string, string>, orderType: ServiceOrderType = 'vehicle'): TrelloCard {
  const clientName = (o.customer_name ?? o.customers?.name ?? '').trim() || 'Cliente';
  const name = orderType === 'module'
    ? `${o.vehicle_model || '—'}${PATIO_CARD_TITLE_SEP}${o.module_identification || '—'}${PATIO_CARD_TITLE_SEP}${clientName}`
    : `${o.vehicle_model || 'Veículo'}${PATIO_CARD_TITLE_SEP}${(o.plate || '---').toUpperCase()}${PATIO_CARD_TITLE_SEP}${clientName}`;
  const techId = o.assigned_technician ?? null;
  const nameMap = technicianNameMap ?? {};
  const techName = techId ? (nameMap[techId] ?? o.assigned_technician_name?.trim() ?? techId) : null;
  return {
    id: o.id,
    name,
    osNumber: o.os_number ?? null,
    desc: stripLegacyVehicleCategoryFromComplaint(o.issue_description || ''),
    vehicleCategory: null,
    vehicleBrand: o.vehicle_brand ?? null,
    idList: o.status,
    url: '',
    dateLastActivity: o.updated_at,
    createdAt: o.created_at ?? null,
    pos: 0,
    members: techName ? [{ id: techId!, fullName: capitalizeFirst(techName), username: '' }] : [],
    checklists: [],
    garantiaTag: o.garantia_tag === true,
    temporarilyAbsent: o.temporarily_absent === true,
    agendaTag: o.agenda_tag === true,
    mileageKm: o.mileage_km ?? null,
    deliveryDate: o.delivery_date ?? null,
    vehicleObservations: o.vehicle_observations ?? null,
    vehicleColor: o.vehicle_color ?? null,
    vehicleYear: o.vehicle_year ?? null,
    vehicleEngineInfo: o.vehicle_engine_info ?? null,
    vehicleChassis: o.vehicle_chassis ?? null,
    referenceLinks: parseReferenceLinksFromApi(o.reference_links),
    labServiceLinks: Array.isArray(o.lab_service_links) ? (o.lab_service_links as LabServiceLink[]) : [],
    benchSlot: o.bench_slot ?? null,
    benchSlotAt: o.bench_slot_at ?? null,
    benchQueuedAt: o.bench_queued_at ?? null,
    oficinaShelf: o.oficina_shelf ?? null,
    moduleKind: o.module_kind ?? null,
    moduleIdentification: o.module_identification ?? null,
    moduleProductOther: o.module_product_other ?? null,
    moduleVehicleKind: parseModuleVehicleKind(o.module_vehicle_kind) ?? undefined,
    externalRepair: o.external_repair ?? null,
  };
}

/** Etapa cuja ordem no quadro é a de chegada (createdAt) — nunca por updated_at. */
const WAITING_EVAL_STAGE = 'AGUARDANDO_AVALIACAO';

function patioCardArrivalMs(card: TrelloCard): number {
  const created = card.createdAt ? new Date(card.createdAt).getTime() : NaN;
  if (Number.isFinite(created)) return created;
  const act = card.dateLastActivity ? new Date(card.dateLastActivity).getTime() : 0;
  return Number.isFinite(act) ? act : 0;
}

/** Mais antigo primeiro (= ordem de chegada). Empate estável por id. */
function compareWaitingEvalArrival(a: TrelloCard, b: TrelloCard): number {
  const diff = patioCardArrivalMs(a) - patioCardArrivalMs(b);
  if (diff !== 0) return diff;
  return String(a.id).localeCompare(String(b.id));
}

/** Até 24h: horas/minutos. Depois: dias (+ horas restantes). */
function formatWaitElapsedLabel(sinceIso: string | null | undefined, nowMs: number): string | null {
  if (!sinceIso) return null;
  const start = new Date(sinceIso).getTime();
  if (!Number.isFinite(start)) return null;
  const totalMin = Math.max(0, Math.floor((nowMs - start) / 60_000));
  const totalH = Math.floor(totalMin / 60);
  if (totalH < 24) {
    const m = totalMin % 60;
    return `${totalH}h ${String(m).padStart(2, '0')}m`;
  }
  const days = Math.floor(totalH / 24);
  const remH = totalH % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
}

function formatWaitElapsedTitle(sinceIso: string | null | undefined, nowMs: number): string | null {
  if (!sinceIso) return null;
  const start = new Date(sinceIso).getTime();
  if (!Number.isFinite(start)) return null;
  const totalMin = Math.max(0, Math.floor((nowMs - start) / 60_000));
  const totalH = Math.floor(totalMin / 60);
  if (totalH < 24) {
    const m = totalMin % 60;
    return `Na OS há ${totalH}h ${String(m).padStart(2, '0')}m`;
  }
  const days = Math.floor(totalH / 24);
  const remH = totalH % 24;
  const dayWord = days === 1 ? 'dia' : 'dias';
  return remH > 0
    ? `Na OS há ${days} ${dayWord} e ${remH}h`
    : `Na OS há ${days} ${dayWord}`;
}

/** Cronômetro desde a chegada da OS (todas as etapas). +30% vs tipografia base do card. */
function PatioCardWaitTimer({
  sinceIso,
  compact,
}: {
  sinceIso: string | null | undefined;
  compact?: boolean;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!sinceIso) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [sinceIso]);
  const label = formatWaitElapsedLabel(sinceIso, nowMs);
  const title = formatWaitElapsedTitle(sinceIso, nowMs);
  if (!label) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 tabular-nums font-semibold text-zinc-500 dark:text-zinc-400 ${
        compact ? 'text-[15.5px]' : 'text-[17px]'
      }`}
      title={title ?? undefined}
      aria-label={title ?? undefined}
    >
      <Clock
        className={compact ? 'h-[18.5px] w-[18.5px]' : 'h-[21.5px] w-[21.5px]'}
        strokeWidth={2.25}
        aria-hidden
      />
      {label}
    </span>
  );
}

/** Lista de arquivados: mais recentemente atualizado (arquivado) primeiro. */
function sortArchivedOrdersNewestFirst(orders: ServiceOrderListItem[]): ServiceOrderListItem[] {
  return [...orders].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

function mapArchivedOrdersToCards(
  orders: ServiceOrderListItem[],
  nameMap: Record<string, string>,
  orderType: ServiceOrderType
): TrelloCard[] {
  const cards: TrelloCard[] = [];
  for (const order of sortArchivedOrdersNewestFirst(orders)) {
    try {
      cards.push(orderToCard(order, nameMap, orderType));
    } catch (err) {
      console.warn("Histórico: ignorando OS com dados inválidos", order?.id, err);
    }
  }
  return cards;
}

function foldHistorySearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s\-_.]/g, '');
}

function archivedCardSearchFields(card: TrelloCard): {
  os: string;
  plate: string;
  customer: string;
  vehicle: string;
} {
  const title = parsePatioCardTitle(card.name);
  const vehicle =
    [card.vehicleBrand, title.vehicle].filter(Boolean).join(' ').trim() || title.vehicle || '';
  return {
    os: card.osNumber != null ? String(card.osNumber) : '',
    plate: (title.plateOrModule || card.moduleIdentification || '').trim(),
    customer: (title.customer || '').trim(),
    vehicle,
  };
}

/**
 * Busca do histórico: OS, placa, cliente ou veículo/módulo.
 * Não considera nome do técnico (`members`) — de propósito.
 */
function archivedCardMatchesSearchTerm(card: TrelloCard, termRaw: string): boolean {
  const raw = termRaw.trim();
  if (!raw) return true;
  const term = foldHistorySearchText(raw);
  const termOs = raw.replace(/^#/, '').trim();
  const fields = archivedCardSearchFields(card);
  if (fields.os && (fields.os.includes(termOs) || foldHistorySearchText(`#${fields.os}`).includes(term))) {
    return true;
  }
  if (fields.plate && foldHistorySearchText(fields.plate).includes(term)) return true;
  if (fields.customer && foldHistorySearchText(fields.customer).includes(term)) return true;
  if (fields.vehicle && foldHistorySearchText(fields.vehicle).includes(term)) return true;
  return false;
}

function formatServiceOrderPresence(iso: string | null | undefined): string {
  if (!iso?.trim()) return 'Tempo no pátio indisponível';
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return 'Tempo no pátio indisponível';
  const ms = Date.now() - start;
  if (ms < 0) return 'Há pouco no pátio';
  const hours = Math.floor(ms / (1000 * 60 * 60));
  if (hours < 1) {
    const mins = Math.max(1, Math.floor(ms / (1000 * 60)));
    return mins === 1 ? 'Há 1 minuto no pátio' : `Há ${mins} minutos no pátio`;
  }
  if (hours < 24) {
    return hours === 1 ? 'Há 1 hora no pátio' : `Há ${hours} horas no pátio`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Há 1 dia no pátio' : `Há ${days} dias no pátio`;
}

function formatServiceOrderCreatedAt(iso: string | null | undefined): string {
  if (!iso?.trim()) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Interfaces separadas para Serviços (só descrição) e Peças (descrição + quantidade)
interface BudgetServiceItem {
  id: string;
  description: string;
  /** Horas de mão de obra (lista da oficina), exibidas no orçamento */
  laborHours: number | null;
  /** Serviço terceirizado (etiqueta azul). */
  outsourced?: boolean;
}

interface BudgetPartItem {
  id: string;
  description: string;
  quantity: string;
  fromStock?: boolean;
  workshopPartId?: string;
}

function mapBudgetPartToPayload(p: BudgetPartItem): BudgetPartFields {
  const row: BudgetPartFields = {
    description: p.description.trim(),
    quantity: (p.quantity || '1').trim(),
  };
  if (p.fromStock) {
    row.fromStock = true;
    if (p.workshopPartId) row.workshopPartId = p.workshopPartId;
  }
  return row;
}

const BUDGET_SERVICE_TEXTAREA_MIN_PX = 52;

/**
 * Campo de descrição do serviço no modal de orçamento: várias linhas, altura cresce com o texto
 * (sem truncar; palavras muito longas quebram).
 */
function BudgetServiceDescriptionTextarea({
  value,
  onChange,
  onFocus,
  onBlur,
  onEnterAdd,
  inputClassName,
  autoFocus,
  dataBudgetServiceId,
}: {
  value: string;
  onChange: (v: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  /** Enter (sem Shift) adiciona um novo serviço. Shift+Enter quebra linha. */
  onEnterAdd?: () => void;
  inputClassName: string;
  autoFocus?: boolean;
  dataBudgetServiceId?: string;
}) {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const syncHeight = useCallback(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    // +2px evita barra interna por arredondamento; overflow hidden esconde qualquer sobra
    el.style.height = `${Math.max(BUDGET_SERVICE_TEXTAREA_MIN_PX, el.scrollHeight + 2)}px`;
  }, []);

  useLayoutEffect(() => {
    syncHeight();
  }, [value, syncHeight]);

  useLayoutEffect(() => {
    if (!autoFocus) return;
    taRef.current?.focus();
  }, [autoFocus]);

  return (
    <textarea
      ref={taRef}
      rows={1}
      spellCheck={false}
      data-budget-service-id={dataBudgetServiceId}
      placeholder="Serviço"
      className={`${inputClassName} shadow-none block min-h-[52px] w-full min-w-0 resize-none overflow-hidden break-words leading-snug [overflow-wrap:anywhere] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar]:bg-transparent`}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        requestAnimationFrame(syncHeight);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
        if (!onEnterAdd) return;
        e.preventDefault();
        onEnterAdd();
      }}
    />
  );
}

/** Orçamento salvo. approved = true (aprovado) / false (reprovado) pelo admin; undefined = pendente. */
export interface SavedBudget {
  id: string;
  createdAt: string;
  /** Última edição (API devolve; fallback = createdAt). */
  updatedAt?: string;
  serviceOrderId: string;
  cardName: string;
  diagnosis: string;
  services: {
    description: string;
    approved?: boolean;
    labor_hours?: number | null;
    outsourced?: boolean;
  }[];
  parts: BudgetPartFields[];
  observations: string;
  verifiedAt?: string | null;
  verifiedByName?: string | null;
}

// --- Componente Lightbox com Zoom (Pinch) e Navegação entre Fotos ---
const SWIPE_THRESHOLD = 44;

type PatioPreviewImageItem = {
  path: string;
  url: string;
  name: string;
};

const Lightbox = ({
  src: singleSrc,
  images: imagesProp,
  initialIndex = 0,
  onClose,
  onIndexChange,
  onRotate,
  isRotating = false,
  canRotate = false,
}: {
  src?: string;
  images?: string[];
  initialIndex?: number;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
  onRotate?: (direction: 'cw' | 'ccw', index: number, sourceImage: HTMLImageElement | null) => void;
  isRotating?: boolean;
  canRotate?: boolean;
}) => {
  const images = imagesProp && imagesProp.length > 0 ? imagesProp : (singleSrc ? [singleSrc] : []);
  const [currentIndex, setCurrentIndex] = useState(initialIndex >= 0 && initialIndex < images.length ? initialIndex : 0);
  const src = images[currentIndex] ?? singleSrc ?? "";

  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isSwiping, setIsSwiping] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  /** Mostra versão otimizada (menor) do Storage; só cai para a original se a otimizada falhar. */
  const [displayFailed, setDisplayFailed] = useState(false);
  /** Controles (X, girar, setas) — só após toque/clique na foto; pinça não revela. */
  const [showChrome, setShowChrome] = useState(false);
  const effectiveSrc = displayFailed ? src : storageDisplayUrl(src);
  const preloadedImagesRef = useRef<Set<string>>(new Set());

  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);
  const lastDistRef = useRef<number | null>(null);
  const lastPinchCenterRef = useRef<{ x: number; y: number } | null>(null);
  const dragStartXRef = useRef<number>(0);
  const tapOriginRef = useRef<{ x: number; y: number } | null>(null);
  const didPinchRef = useRef(false);
  const didPanOrSwipeRef = useRef(false);
  const lastTouchToggleAtRef = useRef(0);
  const singleClickTimerRef = useRef<number | null>(null);
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  /** Pan com mouse/caneta no PC — listeners síncronos (não via useEffect) para não perder o gesto. */
  const mousePanRef = useRef<{ x: number; y: number } | null>(null);
  const [isMousePanning, setIsMousePanning] = useState(false);
  const pinchContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  scaleRef.current = scale;
  translateRef.current = translate;
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  const hasMultiple = images.length > 1;
  const canGoPrev = hasMultiple && currentIndex > 0;
  const canGoNext = hasMultiple && currentIndex < images.length - 1;

  const preloadImage = React.useCallback((url?: string) => {
    if (!url || preloadedImagesRef.current.has(url)) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    preloadedImagesRef.current.add(url);
  }, []);

  useEffect(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
    setCurrentIndex(initialIndex >= 0 && initialIndex < images.length ? initialIndex : 0);
  }, [initialIndex, images.length]);

  useEffect(() => {
    onIndexChangeRef.current?.(currentIndex);
  }, [currentIndex]);

  useEffect(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
    setImageLoaded(false);
    setDisplayFailed(false);
    setShowChrome(false);
  }, [src]);

  useEffect(() => {
    return () => {
      if (singleClickTimerRef.current != null) {
        window.clearTimeout(singleClickTimerRef.current);
      }
    };
  }, []);

  // Pré-carrega imagens vizinhas (versão otimizada) para swipe ficar imediato
  useEffect(() => {
    const toDisplay = (i: number) => {
      const u = images[i];
      return u ? storageDisplayUrl(u) : undefined;
    };
    if (!hasMultiple) {
      preloadImage(storageDisplayUrl(src));
      return;
    }
    preloadImage(toDisplay(currentIndex));
    preloadImage(toDisplay(currentIndex - 1));
    preloadImage(toDisplay(currentIndex + 1));
    // Buffer adicional para navegação rápida em sequência
    preloadImage(toDisplay(currentIndex - 2));
    preloadImage(toDisplay(currentIndex + 2));
  }, [hasMultiple, images, currentIndex, src, preloadImage]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (images.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => (i > 0 ? i - 1 : i));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : i));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [images.length, onClose]);

  const goPrev = () => {
    if (canGoPrev) setCurrentIndex((i) => i - 1);
  };
  const goNext = () => {
    if (canGoNext) setCurrentIndex((i) => i + 1);
  };

  const getPinchFocalOffset = (pinchCenterX: number, pinchCenterY: number) => {
    const rect = pinchContainerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: pinchCenterX - (rect.left + rect.width / 2),
      y: pinchCenterY - (rect.top + rect.height / 2),
    };
  };

  const applyPinchZoom = (pinchCenterX: number, pinchCenterY: number, dist: number) => {
    if (!lastDistRef.current) return;
    const oldScale = scaleRef.current;
    const oldTx = translateRef.current.x;
    const oldTy = translateRef.current.y;
    const ratio = dist / lastDistRef.current;
    let newScale = Math.min(Math.max(1, oldScale * ratio), 5);
    const { x: fx, y: fy } = getPinchFocalOffset(pinchCenterX, pinchCenterY);

    if (newScale <= 1) {
      newScale = 1;
      setScale(1);
      setTranslate({ x: 0, y: 0 });
    } else {
      const zoomRatio = newScale / oldScale;
      let newTx = fx * (1 - zoomRatio) + oldTx * zoomRatio;
      let newTy = fy * (1 - zoomRatio) + oldTy * zoomRatio;
      if (lastPinchCenterRef.current) {
        newTx += pinchCenterX - lastPinchCenterRef.current.x;
        newTy += pinchCenterY - lastPinchCenterRef.current.y;
      }
      setScale(newScale);
      setTranslate({ x: newTx, y: newTy });
    }

    lastDistRef.current = dist;
    lastPinchCenterRef.current = { x: pinchCenterX, y: pinchCenterY };
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      lastTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      dragStartXRef.current = e.touches[0].clientX;
      tapOriginRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      didPinchRef.current = false;
      didPanOrSwipeRef.current = false;
      if (scaleRef.current > 1) {
        setIsDragging(true);
      } else if (hasMultiple) {
        setIsSwiping(true);
        setTranslate({ x: 0, y: 0 });
      }
    } else if (e.touches.length === 2) {
      didPinchRef.current = true;
      didPanOrSwipeRef.current = true;
      const pinchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const pinchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      lastDistRef.current = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      lastPinchCenterRef.current = { x: pinchCenterX, y: pinchCenterY };
      setIsDragging(false);
      setIsSwiping(false);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      didPinchRef.current = true;
      didPanOrSwipeRef.current = true;
      const pinchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const pinchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (!lastDistRef.current) {
        lastDistRef.current = dist;
        lastPinchCenterRef.current = { x: pinchCenterX, y: pinchCenterY };
        return;
      }
      applyPinchZoom(pinchCenterX, pinchCenterY, dist);
      return;
    }

    if (e.touches.length === 1 && lastTouchRef.current) {
      const dx = e.touches[0].clientX - lastTouchRef.current.x;
      const dy = e.touches[0].clientY - lastTouchRef.current.y;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        didPanOrSwipeRef.current = true;
      }
      if (scaleRef.current > 1) {
        setIsDragging(true);
        setTranslate((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      } else if (hasMultiple && Math.abs(dx) > Math.abs(dy)) {
        const deltaX = e.touches[0].clientX - dragStartXRef.current;
        setIsSwiping(true);
        setTranslate({ x: deltaX, y: 0 });
      }
      lastTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      lastTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lastDistRef.current = null;
      lastPinchCenterRef.current = null;
      setIsDragging(scaleRef.current > 1);
      setIsSwiping(false);
      return;
    }

    if (e.touches.length > 1) return;

    const endTouch = e.changedTouches[0];
    const endX = endTouch?.clientX ?? lastTouchRef.current?.x ?? dragStartXRef.current;
    const endY = endTouch?.clientY ?? lastTouchRef.current?.y ?? 0;
    const origin = tapOriginRef.current;
    const tapTravel =
      origin != null
        ? Math.hypot(endX - origin.x, endY - origin.y)
        : Math.abs(endX - dragStartXRef.current);

    if (scaleRef.current > 1) {
      setIsDragging(false);
    } else {
      if (hasMultiple) {
        const deltaX = endX - dragStartXRef.current;
        if (deltaX > SWIPE_THRESHOLD && canGoPrev) goPrev();
        else if (deltaX < -SWIPE_THRESHOLD && canGoNext) goNext();
      }
      setTranslate({ x: 0, y: 0 });
    }

    if (!didPinchRef.current && !didPanOrSwipeRef.current && tapTravel < 12) {
      lastTouchToggleAtRef.current = Date.now();
      setShowChrome((v) => !v);
    }

    lastTouchRef.current = null;
    lastDistRef.current = null;
    lastPinchCenterRef.current = null;
    tapOriginRef.current = null;
    setIsSwiping(false);
    if (scaleRef.current < 1) setScale(1);
  };

  const stopMousePanning = React.useCallback(() => {
    mousePanRef.current = null;
    setIsMousePanning(false);
    setIsDragging(false);
    lastTouchRef.current = null;
  }, []);

  /** Zoom com scroll / pinça do trackpad (ctrl+wheel), focalizado no cursor. */
  const applyWheelZoom = React.useCallback((clientX: number, clientY: number, deltaY: number) => {
    const oldScale = scaleRef.current;
    const oldTx = translateRef.current.x;
    const oldTy = translateRef.current.y;
    const factor = deltaY > 0 ? 0.9 : 1.1;
    let newScale = Math.min(5, Math.max(1, oldScale * factor));
    if (newScale <= 1) {
      setScale(1);
      setTranslate({ x: 0, y: 0 });
      return;
    }
    const { x: fx, y: fy } = getPinchFocalOffset(clientX, clientY);
    const zoomRatio = newScale / oldScale;
    setScale(newScale);
    setTranslate({
      x: fx * (1 - zoomRatio) + oldTx * zoomRatio,
      y: fy * (1 - zoomRatio) + oldTy * zoomRatio,
    });
  }, []);

  useEffect(() => {
    if (!src) return;
    const el = pinchContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      applyWheelZoom(e.clientX, e.clientY, e.deltaY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyWheelZoom, src]);

  const handlePointerDown = (e: React.PointerEvent) => {
    // Toque continua no fluxo touch*; evita pan duplicado.
    if (e.pointerType === 'touch') return;
    if (e.button !== 0 || scaleRef.current <= 1) return;
    e.preventDefault();
    e.stopPropagation();
    mousePanRef.current = { x: e.clientX, y: e.clientY };
    lastTouchRef.current = { x: e.clientX, y: e.clientY };
    setIsMousePanning(true);
    setIsDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || !mousePanRef.current || scaleRef.current <= 1) return;
    const dx = e.clientX - mousePanRef.current.x;
    const dy = e.clientY - mousePanRef.current.y;
    mousePanRef.current = { x: e.clientX, y: e.clientY };
    lastTouchRef.current = { x: e.clientX, y: e.clientY };
    setTranslate((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (!mousePanRef.current) return;
    stopMousePanning();
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const handleDoubleTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (singleClickTimerRef.current != null) {
      window.clearTimeout(singleClickTimerRef.current);
      singleClickTimerRef.current = null;
    }
    if (scaleRef.current > 1) {
      setScale(1);
      setTranslate({ x: 0, y: 0 });
    } else {
      setScale(2.5);
    }
  };

  const handlePhotoSurfaceClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.detail > 1) return;
    // Evita toggle duplicado do click sintético após toque.
    if (Date.now() - lastTouchToggleAtRef.current < 450) return;
    if (singleClickTimerRef.current != null) {
      window.clearTimeout(singleClickTimerRef.current);
    }
    singleClickTimerRef.current = window.setTimeout(() => {
      singleClickTimerRef.current = null;
      setShowChrome((v) => !v);
    }, 220);
  };

  if (!src) return null;

  const chromeBtn = `${mediaOverlayIconBtn} !h-8 !w-8`;
  const chromeNavBtn = `${mediaOverlayNavBtn} !h-9 !w-9`;
  const patioOsPcLayout = usePatioOsPcLayout();

  return (
    <ModalPortal>
    <div
      data-media-overlay
      data-patio-os-sec-role={patioOsPcLayout ? 'media' : undefined}
      className={patioOsSecModalPcClass(
        patioOsPcLayout,
        'fixed inset-0 z-[300] flex items-center justify-center bg-black/95 backdrop-blur-xl animate-modal-backdrop overflow-hidden overscroll-contain'
      )}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={hasMultiple ? 'Galeria de fotos — toque para controles' : 'Visualização de foto'}
    >
      {showChrome ? (
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className={chromeBtn}
            aria-label="Fechar"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      ) : null}

      {showChrome && canRotate && onRotate ? (
        <div className="absolute left-3 top-[max(1rem,env(safe-area-inset-top))] z-10 flex gap-1.5 sm:left-5">
          <button
            type="button"
            disabled={isRotating}
            onClick={(e) => { e.stopPropagation(); onRotate('ccw', currentIndex, imageRef.current); }}
            className={`${chromeNavBtn} disabled:opacity-40`}
            aria-label="Girar anti-horário"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={isRotating}
            onClick={(e) => { e.stopPropagation(); onRotate('cw', currentIndex, imageRef.current); }}
            className={`${chromeNavBtn} disabled:opacity-40`}
            aria-label="Girar horário"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {showChrome && hasMultiple && canGoPrev ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className={`absolute left-2 md:left-6 top-1/2 -translate-y-1/2 ${chromeNavBtn}`}
          aria-label="Foto anterior"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      ) : null}
      {showChrome && hasMultiple && canGoNext ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className={`absolute right-2 md:right-10 top-1/2 -translate-y-1/2 ${chromeNavBtn}`}
          aria-label="Próxima foto"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      ) : null}

      <div
        ref={pinchContainerRef}
        className={`relative w-full h-full flex items-center justify-center touch-none ${
          scale > 1 ? (isMousePanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
        onClick={handlePhotoSurfaceClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={stopMousePanning}
        onDoubleClick={handleDoubleTap}
      >
        {!imageLoaded && (
          <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center">
            <DynamicPill size="lg" />
          </div>
        )}
        <img
          key={src}
          ref={imageRef}
          src={effectiveSrc}
          alt="Preview"
          crossOrigin={src.startsWith("blob:") || src.startsWith("data:") ? undefined : "anonymous"}
          decoding="async"
          loading="eager"
          fetchPriority="high"
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            if (!displayFailed && effectiveSrc !== src) setDisplayFailed(true);
          }}
          onDragStart={(e) => {
            if (scaleRef.current > 1) e.preventDefault();
          }}
          style={{
            transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
            transition: isDragging || isSwiping || isMousePanning || scale > 1 ? "none" : "transform 0.2s ease-out",
            opacity: imageLoaded ? 1 : 0,
          }}
          className="max-w-full max-h-full object-contain"
          draggable={scale <= 1}
        />
      </div>

      {showChrome && hasMultiple ? (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-1.5 pointer-events-none">
          {images.map((_, i) => (
            <div
              key={i}
              className={`w-1.5 h-1.5 rounded-full transition-colors ${i === currentIndex ? "bg-brand-yellow" : "bg-zinc-500/60"}`}
            />
          ))}
        </div>
      ) : null}
    </div>
    </ModalPortal>
  );
};

/** Converte comentário da API para o formato TrelloAction (compatível com a UI). */
function commentToAction(c: {
  id: string;
  author_display_name: string;
  text: string;
  created_at: string;
  author_photo_url?: string | null;
  updated_at?: string | null;
  author_key?: string | null;
  views?: { reader_key: string; reader_display_name: string; viewed_at: string }[];
  reactions?: {
    id: string;
    reactor_key: string;
    reactor_display_name: string;
    emoji: string;
    created_at: string;
  }[];
}): TrelloAction {
  return {
    id: c.id,
    idMemberCreator: '',
    data: {
      text: c.text,
      edited_at: c.updated_at ?? null,
      author_key: c.author_key ?? null,
      views: c.views ?? [],
      reactions: c.reactions ?? [],
    },
    type: 'commentCard',
    date: c.created_at,
    memberCreator: {
      id: '',
      fullName: c.author_display_name,
      avatarUrl: c.author_photo_url ?? null,
    },
  };
}

const VEHICLE_MODAL_PHOTOS_BATCH = 8;

export const PatioView: React.FC<PatioViewProps> = ({
  onUseCustomerData,
  onCreateRegistration,
  commentAuthorName = 'Rei do ABS',
  onBudgetBannerNotification,
  onNotificationClick,
  onNewCommentNotification,
  notificationSessionIdentity = null,
  rdaHeaderControl = null,
  openServiceOrderId: openServiceOrderIdProp,
  openServiceOrderScanToken = 0,
  openServiceOrderSection,
  openBudgetIdAfterLoad = null,
  onOpenServiceOrderHandled,
  actorOptions,
  blurPlates = false,
  openHistoryRequested,
  orderType = 'vehicle',
  patioPermissions,
  canVerifyBudgets = false,
  requiresExplicitCommentRead = false,
  canApproveBudgetItems = false,
  isAppTabActive = true,
  suppressVehiclePortals = false,
  onOpenLaboratoryOrder,
  onActiveCardsCountChange,
  onVehicleModalOsLabelChange,
  moduleHomeNonce = 0,
  onClosePage,
  labScanMode = 'consultar',
  onLabScanModeChange,
}) => {
  /** OS arquivada aberta no modal completo (leitura) — bloqueia mutações via `can`. */
  const viewingArchivedOsRef = useRef(false);
  /** Admin: sem patioPermissions = tudo permitido. Usuário do sistema: só o que for explicitamente true. */
  const can = (key: keyof NonNullable<PatioViewProps['patioPermissions']>) => {
    const allowed = patioPermissions === undefined ? true : patioPermissions[key] === true;
    if (!viewingArchivedOsRef.current) return allowed;
    // Arquivado: esconde ações de edição/escrita; seções de conteúdo usam `viewingArchivedOs` para permanecer visíveis.
    return false;
  };
  const canVerifyBudgetsEffective =
    viewingArchivedOsRef.current
      ? false
      : patioPermissions === undefined
        ? true
        : canVerifyBudgets === true;
  const canApproveBudgetItemsEffective =
    viewingArchivedOsRef.current
      ? false
      : patioPermissions === undefined
        ? true
        : canApproveBudgetItems === true;
  const requiresExplicitCommentReadEffective = requiresExplicitCommentRead === true;
  const [lists, setLists] = useState<TrelloList[]>([]);
  const [cards, setCards] = useState<TrelloCard[]>([]);
  /**
   * Cascata de entrada dos cards ao abrir a página do Pátio/Lab.
   * `boardCascadeGen` > 0 aplica a animação; incrementa a cada visita com cards prontos.
   */
  const [boardCascadeGen, setBoardCascadeGen] = useState(0);
  const boardCascadePlayedRef = useRef(false);
  /** Depois do encaixe, a cascata não pode recomeçar nesta visita: a classe reinicia o card. */
  const [boardCascadeHold, setBoardCascadeHold] = useState(false);
  /** Cascata das linhas ao abrir/recarregar o histórico arquivado. */
  const [historyCascadeGen, setHistoryCascadeGen] = useState(0);
  /** Comentários não lidos por OS — badges no quadro (tempo real via polling). */
  const [commentUnreadByOrderId, setCommentUnreadByOrderId] = useState<Record<string, number>>({});
  const [commentReaderKey, setCommentReaderKey] = useState('');
  const [markingCommentsReadId, setMarkingCommentsReadId] = useState<string | null>(null);
  const commentsSectionRef = useRef<HTMLDivElement>(null);
  const commentsListRef = useRef<HTMLDivElement>(null);
  const customerDataSectionRef = useRef<HTMLDivElement>(null);
  const customerNameInputRef = useRef<HTMLInputElement>(null);
  const descriptionSectionRef = useRef<HTMLDivElement>(null);
  const budgetsSectionRef = useRef<HTMLDivElement>(null);
  const patioOsTouchScrollRef = useRef<HTMLDivElement>(null);
  const patioOsTouchDetailsRef = useRef<HTMLDivElement>(null);
  const patioOsStageStickyRef = useRef<HTMLDivElement>(null);
  const patioVmDesktopScrollRef = useRef<HTMLDivElement>(null);
  const patioVmDesktopChromeRef = useRef<HTMLDivElement>(null);
  /** Sentinela no topo da coluna esquerda — IO decide o chrome compacto. */
  const patioVmChromeSentinelRef = useRef<HTMLDivElement>(null);
  const [patioOsStageCompact, setPatioOsStageCompact] = useState(false);
  /** PC: chrome encolhe na rolagem (meta some; título/placa e abas ficam). */
  const [patioPcChromeCompact, setPatioPcChromeCompact] = useState(false);
  const openServiceOrderHandledRef = useRef(false);
  const lastOpenServiceOrderScanTokenRef = useRef(0);
  /** OS id: após mover para "Orçamento aprovado", abre o modal de aprovação quando os orçamentos terminarem de carregar. */
  const [allMembers, setAllMembers] = useState<TrelloMember[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Bancada do laboratório — sempre fechada ao abrir a página; só abre no clique.
  const [benchPanelOpen, setBenchPanelOpen] = useState(false);
  const [benchQueueModalOpen, setBenchQueueModalOpen] = useState(false);
  /** Módulos enviados para conserto externo (fora do quadro/bancada). */
  const [externalRepairCards, setExternalRepairCards] = useState<TrelloCard[]>([]);
  const [externalRepairModalOpen, setExternalRepairModalOpen] = useState(false);
  /** Veículos com Saída Temporária (fora do quadro principal). */
  const [absentCards, setAbsentCards] = useState<TrelloCard[]>([]);
  /** Quadro dedicado "Veículos Ausentes". */
  const [absentBoardOpen, setAbsentBoardOpen] = useState(false);
  const [temporarilyAbsentBusyId, setTemporarilyAbsentBusyId] = useState<string | null>(null);

  // Card em Visualização DETALHADA (Full Screen Modal)
  const [selectedCard, setSelectedCard] = useState<TrelloCard | null>(null);
  const [serviceOrderDetail, setServiceOrderDetail] = useState<ServiceOrderDetail | null>(null);
  const [cardDetails, setCardDetails] = useState<{ actions: TrelloAction[], attachments: TrelloAttachment[] } | null>(null);
  /** Garante que `cardDetails.actions` só aparece se for da OS aberta (evita flash de outro veículo). */
  const [cardDetailsOrderId, setCardDetailsOrderId] = useState<string | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  /** Chat: loading próprio — não espera fotos/orçamentos. */
  const [loadingComments, setLoadingComments] = useState(false);
  /** Gerações de fetch de comentários — descarta respostas atrasadas. */
  const commentsLoadGenRef = useRef(0);
  const [editFichaSaving, setEditFichaSaving] = useState(false);
  const [referenceLinksDraft, setReferenceLinksDraft] = useState<VehicleReferenceLink[]>([]);
  const [pendingReferenceLink, setPendingReferenceLink] = useState<{ label: string; url: string } | null>(null);
  const [referenceLinksSaving, setReferenceLinksSaving] = useState(false);
  const [isAnexosAddMenuOpen, setIsAnexosAddMenuOpen] = useState(false);
  const [anexosAddMenuPos, setAnexosAddMenuPos] = useState<{ top: number; right: number } | null>(null);
  const anexosAddMenuRef = useRef<HTMLDivElement>(null);
  const anexosAddMenuPanelRef = useRef<HTMLDivElement>(null);
  /** Conserto externo (laboratório): rascunho do formulário no modal. */
  const [externalRepairDraft, setExternalRepairDraft] = useState<ExternalRepairDraft>(EMPTY_EXTERNAL_REPAIR_DRAFT);
  const [externalRepairSaving, setExternalRepairSaving] = useState(false);
  /** Conserto externo: formulário começa minimizado; "Editar" expande, "Salvar" recolhe. */
  const [isExternalRepairEditing, setIsExternalRepairEditing] = useState(false);
  /** Aba ativa no modal da OS (somente layout PC). */
  const [pcOsModalTab, setPcOsModalTab] = useState<PatioOsModalPcTab>('dados');
  /** Foto dos Arquivos a destacar (clique no chat em referência). */
  const [arquivosFocusPhotoPath, setArquivosFocusPhotoPath] = useState<string | null>(null);
  const [vehicleMaintenanceHistory, setVehicleMaintenanceHistory] =
    useState<VehicleMaintenanceHistory | null>(null);
  const [vehicleMaintenanceLoading, setVehicleMaintenanceLoading] = useState(false);
  const [vehicleMaintenanceError, setVehicleMaintenanceError] = useState<string | null>(null);
  const vehicleMaintenanceLoadedForRef = useRef<string | null>(null);
  const [benchSlotSaving, setBenchSlotSaving] = useState(false);
  const [locationMoves, setLocationMoves] = useState<ServiceOrderLocationMove[]>([]);
  const [labServiceLinksDraft, setLabServiceLinksDraft] = useState<LabServiceLink[]>([]);
  const [labServiceLinksSaving, setLabServiceLinksSaving] = useState(false);
  const [creatingLabService, setCreatingLabService] = useState(false);
  const [quickSendingServiceId, setQuickSendingServiceId] = useState<string | null>(null);
  const [newLabServiceMode, setNewLabServiceMode] = useState<"budget" | "manual">("manual");
  const [newLabBudgetRef, setNewLabBudgetRef] = useState<string>("");
  const [newLabManualLabel, setNewLabManualLabel] = useState("");
  const [newLabServiceDetails, setNewLabServiceDetails] = useState("");
  const [newLabProductKind, setNewLabProductKind] = useState<ModuleKind | "">("");
  const [newLabServiceGarantia, setNewLabServiceGarantia] = useState(false);
  const [newLabProductOther, setNewLabProductOther] = useState("");
  const [labOrdersLookup, setLabOrdersLookup] = useState<Record<string, ServiceOrderDetail>>({});
  const [labLinkedStatusByOrderId, setLabLinkedStatusByOrderId] = useState<Record<string, string>>({});
  const [labLinkedStatusRefreshTick, setLabLinkedStatusRefreshTick] = useState(0);
  const [selectedPatioOriginAttachmentPaths, setSelectedPatioOriginAttachmentPaths] = useState<string[]>([]);
  const [copyingPatioOriginAttachments, setCopyingPatioOriginAttachments] = useState(false);
  const [labSourcePatio, setLabSourcePatio] = useState<{
    id: string;
    osNumber: number | null;
    photos: ServiceOrderPhoto[];
  } | null>(null);
  const [labSourcePatioPickerOpen, setLabSourcePatioPickerOpen] = useState(false);
  const [labSourcePatioSelectedPaths, setLabSourcePatioSelectedPaths] = useState<string[]>([]);
  /** Seção "Dados da ficha" no modal: começa minimizada. */
  const [isDadosFichaExpanded, setIsDadosFichaExpanded] = useState(false);
  /** Evita repor `editFichaForm` a cada `serviceOrderDetail` vindo do Realtime (apaga digitação). */
  const dadosFichaExpandedPrevRef = useRef(false);
  /** customer_id com que a ficha foi hidratada (detecta upgrade placeholder → real). */
  const editFichaHydratedCustomerIdRef = useRef<string | null>(null);
  /** Usuário editou a ficha após hidratar — não sobrescrever com sync. */
  const editFichaDirtyRef = useRef(false);
  /** Corpo rolável dos Dados da ficha no PC (wheel). */
  const customerFichaScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedCard?.id) {
      setIsDadosFichaExpanded(false);
      setIsExternalRepairEditing(false);
      setPcOsModalTab('dados');
      setArquivosFocusPhotoPath(null);
      setIsAnexosAddMenuOpen(false);
      setSelectedPatioOriginAttachmentPaths([]);
      setLabSourcePatioPickerOpen(false);
      setLabSourcePatioSelectedPaths([]);
      setLabSourcePatio(null);
      setVehicleMaintenanceHistory(null);
      setVehicleMaintenanceError(null);
      setVehicleMaintenanceLoading(false);
      vehicleMaintenanceLoadedForRef.current = null;
    }
  }, [selectedCard?.id]);

  const patioOriginAttachments = useMemo(
    () =>
      (cardDetails?.attachments ?? [])
        .map((att) => ({
          path: att.id,
          name: att.name,
          url: att.url,
        }))
        .filter((item) => item.path && !/^\d+$/.test(item.path)),
    [cardDetails?.attachments]
  );

  useEffect(() => {
    if (!isAnexosAddMenuOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        (anexosAddMenuRef.current?.contains(target) || anexosAddMenuPanelRef.current?.contains(target))
      ) {
        return;
      }
      setIsAnexosAddMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsAnexosAddMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isAnexosAddMenuOpen]);

  useLayoutEffect(() => {
    if (!isAnexosAddMenuOpen) {
      setAnexosAddMenuPos(null);
      return;
    }
    const updatePos = () => {
      const el = anexosAddMenuRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setAnexosAddMenuPos({
        top: Math.min(rect.bottom + 6, window.innerHeight - 12),
        right: Math.max(8, window.innerWidth - rect.right),
      });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [isAnexosAddMenuOpen]);

  useEffect(() => {
    if (!selectedCard?.id || orderType === 'module') return;
    const last = loadLastLabProductKind();
    if (last) setNewLabProductKind(last as ModuleKind);
  }, [selectedCard?.id, orderType]);

  /**
   * Hidrata o formulário ao expandir a secção.
   * Se a ficha abriu com placeholder e o fetch completa com cliente real,
   * re-hidrata uma vez (sem apagar digitação se o usuário já editou).
   */
  useEffect(() => {
    const prev = dadosFichaExpandedPrevRef.current;
    dadosFichaExpandedPrevRef.current = isDadosFichaExpanded;
    if (!isDadosFichaExpanded) {
      editFichaHydratedCustomerIdRef.current = null;
      editFichaDirtyRef.current = false;
      return;
    }
    if (!serviceOrderDetail) return;

    const customerId = serviceOrderDetail.customers?.id ?? null;
    const justOpened = !prev;
    const upgradedFromPlaceholder =
      !justOpened &&
      !editFichaDirtyRef.current &&
      !loadingDetails &&
      editFichaHydratedCustomerIdRef.current === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID &&
      !!customerId &&
      customerId !== SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID;

    if (!justOpened && !upgradedFromPlaceholder) return;

    const c = serviceOrderDetail.customers;
    setEditFichaForm({
      name: c?.name ?? '',
      cpf: c?.cpf ?? '',
      phone: c?.phone ?? '',
      email: c?.email ?? '',
      cep: c?.cep ?? '',
      address: c?.address ?? '',
      addressNumber: c?.address_number ?? '',
      vehicleModel: serviceOrderDetail.vehicle_model ?? '',
      vehicleBrand: serviceOrderDetail.vehicle_brand ?? '',
      moduleIdentification: serviceOrderDetail.module_identification ?? '',
      plate: (serviceOrderDetail.plate ?? '').toUpperCase(),
      mileageKm: serviceOrderDetail.mileage_km ?? '',
      vehicleColor: serviceOrderDetail.vehicle_color ?? '',
      vehicleYear: serviceOrderDetail.vehicle_year ?? '',
      vehicleEngineInfo: serviceOrderDetail.vehicle_engine_info ?? '',
      vehicleChassis: serviceOrderDetail.vehicle_chassis ?? '',
      moduleKind: parseModuleKind(serviceOrderDetail.module_kind) ?? '',
      moduleVehicleKind: parseModuleVehicleKind(serviceOrderDetail.module_vehicle_kind) ?? '',
      moduleProductOther: serviceOrderDetail.module_product_other ?? '',
      issueDescription: stripLegacyVehicleCategoryFromComplaint(
        serviceOrderDetail.issue_description ?? selectedCard?.desc ?? ''
      ),
    });
    editFichaHydratedCustomerIdRef.current = customerId;
    if (justOpened) editFichaDirtyRef.current = false;
  }, [isDadosFichaExpanded, serviceOrderDetail, selectedCard?.desc, loadingDetails]);

  const [editFichaForm, setEditFichaForm] = useState<{
    name: string; cpf: string; phone: string; email: string; cep: string; address: string; addressNumber: string;
    vehicleModel: string; vehicleBrand: string; moduleIdentification: string; plate: string; mileageKm: string;
    vehicleColor: string; vehicleYear: string; vehicleEngineInfo: string; vehicleChassis: string;
    moduleKind: ModuleKind | '';
    moduleVehicleKind: ModuleVehicleKind | '';
    moduleProductOther: string;
    issueDescription: string;
  }>({
    name: '',
    cpf: '',
    phone: '',
    email: '',
    cep: '',
    address: '',
    addressNumber: '',
    vehicleModel: '',
    vehicleBrand: '',
    moduleIdentification: '',
    plate: '',
    mileageKm: '',
    vehicleColor: '',
    vehicleYear: '',
    vehicleEngineInfo: '',
    vehicleChassis: '',
    moduleKind: '',
    moduleVehicleKind: '',
    moduleProductOther: '',
    issueDescription: '',
  });
  const [editFichaPlateLookupLoading, setEditFichaPlateLookupLoading] = useState(false);
  const [editFichaPlateLookupError, setEditFichaPlateLookupError] = useState<string | null>(null);
  const lastEditFichaPlateFetchedRef = useRef<string | null>(null);
  const [focusCustomerNameAfterExpand, setFocusCustomerNameAfterExpand] = useState(false);
  const [sendingComment, setSendingComment] = useState(false);

  // Estados para Edição de Comentário
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const newCommentRef = useRef('');
  const sendingCommentRef = useRef(false);
  const editingActionIdRef = useRef<string | null>(null);
  sendingCommentRef.current = sendingComment;
  editingActionIdRef.current = editingActionId;

  // Estados para Edição da DESCRIÇÃO (Ficha Técnica)
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [isSavingDesc, setIsSavingDesc] = useState(false);
  const [labOsLabel, setLabOsLabel] = useState<LabOsLabelInput | null>(null);
  const [patioKeyLabel, setPatioKeyLabel] = useState<PatioKeyLabelInput | null>(null);
  const [patioPecasLabel, setPatioPecasLabel] = useState<PatioPecasLabelInput | null>(null);
  const isEditingDescRef = useRef(false);
  const selectedCardRef = useRef<TrelloCard | null>(null);
  isEditingDescRef.current = isEditingDesc;
  selectedCardRef.current = selectedCard;
  const isAppTabActiveRef = useRef(isAppTabActive);
  isAppTabActiveRef.current = isAppTabActive;
  /** Portais em body só quando a aba está ativa e nenhum overlay da sidebar cobre o conteúdo. */
  const patioPortalsVisible = isAppTabActive && !suppressVehiclePortals;

  useEffect(() => {
    const root = document.documentElement;
    if (boardCascadeHold) root.setAttribute('data-rda-arrival-hold', '');
    else root.removeAttribute('data-rda-arrival-hold');
    return () => root.removeAttribute('data-rda-arrival-hold');
  }, [boardCascadeHold]);

  /** Dispara cascata uma vez por visita à aba, quando já há cards no quadro. */
  useEffect(() => {
    if (!isAppTabActive) {
      boardCascadePlayedRef.current = false;
      setBoardCascadeHold(false);
      return;
    }
    if (boardCascadePlayedRef.current) return;
    if (cards.length === 0) return;
    // O encaixe da ficha mede o card parado. A cascata desloca o retângulo e abortaria o movimento.
    if (document.documentElement.hasAttribute('data-rda-arriving')) {
      boardCascadePlayedRef.current = true;
      setBoardCascadeHold(true);
      return;
    }
    boardCascadePlayedRef.current = true;
    setBoardCascadeGen((g) => g + 1);
  }, [isAppTabActive, cards.length]);

  /** Último `{ actions, attachments }` por OS — reaproveita fotos/comentários ao reabrir modal ou histórico. */
  const vehicleCardDetailsCacheRef = useRef<Map<string, { actions: TrelloAction[]; attachments: TrelloAttachment[] }>>(
    new Map()
  );

  // Visualização de Imagem (Lightbox) — itens com URL otimizada e path para rotação
  const [previewImages, setPreviewImages] = useState<{ items: PatioPreviewImageItem[]; currentIndex: number } | null>(null);
  const previewImagesRef = useRef(previewImages);
  previewImagesRef.current = previewImages;
  const [rotatingPreviewPhoto, setRotatingPreviewPhoto] = useState(false);
  const [rotatingAttachmentPath, setRotatingAttachmentPath] = useState<string | null>(null);
  const [loadingAttachmentId, setLoadingAttachmentId] = useState<string | null>(null);
  const attachmentPreloadRef = useRef<Set<string>>(new Set());
  const [renameAttachmentId, setRenameAttachmentId] = useState<string | null>(null);
  const [renameAttachmentNewName, setRenameAttachmentNewName] = useState('');
  const [renamingAttachmentId, setRenamingAttachmentId] = useState<string | null>(null);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<string | null>(null);
  const [vehicleModalPhotoVisibleCount, setVehicleModalPhotoVisibleCount] = useState(VEHICLE_MODAL_PHOTOS_BATCH);

  useEffect(() => {
    setVehicleModalPhotoVisibleCount(VEHICLE_MODAL_PHOTOS_BATCH);
  }, [selectedCard?.id]);

  useEffect(() => {
    attachmentPreloadRef.current.clear();
  }, [selectedCard?.id]);

  useEffect(() => {
    if (!cardDetails?.attachments?.length) return;
    const imageAttachments = cardDetails.attachments.filter(
      (att) =>
        att.mimeType?.startsWith('image/') ||
        /\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/i.test(att.url)
    );
    const preloadCount = Math.min(imageAttachments.length, vehicleModalPhotoVisibleCount + 4);
    for (let i = 0; i < preloadCount; i++) {
      const att = imageAttachments[i];
      const thumbUrl = storageThumbnailUrl(att.url, {
        maxWidth: 200,
        maxHeight: 200,
        resize: 'cover',
        quality: 52,
      });
      if (!attachmentPreloadRef.current.has(thumbUrl)) {
        const img = new Image();
        img.decoding = 'async';
        if (i < 8 && 'fetchPriority' in img) {
          (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = i < 4 ? 'high' : 'low';
        }
        img.src = thumbUrl;
        attachmentPreloadRef.current.add(thumbUrl);
      }
      if (i < 4) {
        const originalUrl = att.url.split('?')[0];
        if (!attachmentPreloadRef.current.has(originalUrl)) {
          const fullImg = new Image();
          fullImg.decoding = 'async';
          fullImg.src = originalUrl;
          attachmentPreloadRef.current.add(originalUrl);
        }
      }
    }
  }, [cardDetails?.attachments, vehicleModalPhotoVisibleCount]);

  // Visualização de PDF (in-app, não abre aba do navegador)
  const [previewPdf, setPreviewPdf] = useState<{ src: string; title?: string } | null>(null);

  // Orçamento (Budget)
  const [isBudgetOpen, setIsBudgetOpen] = useState(false);
  /** Com solicitação de orçamento aberta: mostra o modal real da OS em ~80% por cima. */
  const [budgetOsPeekOpen, setBudgetOsPeekOpen] = useState(false);
  const [budgetServices, setBudgetServices] = useState<BudgetServiceItem[]>([]);
  const [budgetParts, setBudgetParts] = useState<BudgetPartItem[]>([]);
  const [budgetDiagnosis, setBudgetDiagnosis] = useState('');
  const [budgetObservations, setBudgetObservations] = useState('');
  const [sendingBudget, setSendingBudget] = useState(false);
  const [savedBudgets, setSavedBudgets] = useState<SavedBudget[]>([]);
  const [viewingBudget, setViewingBudget] = useState<SavedBudget | null>(null);
  const [budgetViewTechLines, setBudgetViewTechLines] = useState<
    Awaited<ReturnType<typeof getServiceOrderServiceTechnicians>>['lines']
  >([]);
  const [editingBudget, setEditingBudget] = useState<SavedBudget | null>(null);
  const [deletingBudgetId, setDeletingBudgetId] = useState<string | null>(null);
  const [verifyingBudgetId, setVerifyingBudgetId] = useState<string | null>(null);
  /** Orçamento em conferência no modal do veículo (quando há mais de um). */
  const [conferenceBudgetId, setConferenceBudgetId] = useState<string | null>(null);
  const [budgetPartQuickView, setBudgetPartQuickView] = useState<WorkshopPart | null>(null);
  const closeBudgetModal = useCallback(() => {
    setIsBudgetOpen(false);
    setBudgetOsPeekOpen(false);
    setEditingBudget(null);
    setBudgetPartQuickView(null);
    setSuggestionsForPartId(null);
    setSuggestionsForServiceId(null);
    setBudgetDiagnosis('');
    setBudgetServices([{ id: String(Date.now()), description: '', laborHours: null }]);
    setBudgetParts([{ id: String(Date.now() + 1), description: '', quantity: '1' }]);
    setBudgetObservations('');
  }, []);
  /** Enquanto o modal de orçamento está aberto, o live-sync não deve rehidratar a OS (trava a digitação). */
  const isBudgetOpenRef = useRef(false);
  isBudgetOpenRef.current = isBudgetOpen;
  /** Remonta o formulário isolado a cada abertura (estado de digitação fora do PatioView). */
  const [budgetEditSessionId, setBudgetEditSessionId] = useState(0);

  const [workshopServices, setWorkshopServices] = useState<WorkshopService[]>([]);
  const [workshopParts, setWorkshopParts] = useState<WorkshopPart[]>([]);
  const [systemTechnicians, setSystemTechnicians] = useState<SystemUserTechnician[]>([]);
  const [isServiceListOpen, setIsServiceListOpen] = useState(false);
  const [suggestionsForServiceId, setSuggestionsForServiceId] = useState<string | null>(null);
  const [suggestionsForPartId, setSuggestionsForPartId] = useState<string | null>(null);
  const suggestionCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const partSuggestionCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusedServiceInputRef = useRef<HTMLDivElement>(null);
  const focusedPartInputRef = useRef<HTMLDivElement>(null);
  const budgetServicesAddRef = useRef<HTMLButtonElement>(null);
  const budgetPartsAddRef = useRef<HTMLButtonElement>(null);
  const scrollBudgetServicesAddRef = useRef(false);
  const scrollBudgetPartsAddRef = useRef(false);
  const pendingFocusServiceIdRef = useRef<string | null>(null);
  const pendingFocusPartIdRef = useRef<string | null>(null);
  const [focusServiceId, setFocusServiceId] = useState<string | null>(null);
  const [focusPartId, setFocusPartId] = useState<string | null>(null);
  const [suggestionBoxPosition, setSuggestionBoxPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [partSuggestionBoxPosition, setPartSuggestionBoxPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  // Card em transição de COLUNA (Status)
  const [cardInTransition, setCardInTransition] = useState<BoardCard | null>(null);
  const moveModalCurrentStageRef = useRef<HTMLElement | null>(null);
  /** Abre fechamento de técnicos por serviço antes de ir para FINALIZADO. */
  const [serviceTechClosing, setServiceTechClosing] = useState<BoardCard | null>(null);
  /** Veículo aguardando aprovação de itens antes de ir para Orçamento aprovado. */
  const [budgetApprovalGate, setBudgetApprovalGate] = useState<{
    card: BoardCard;
    budget: SavedBudget;
  } | null>(null);
  const [budgetApprovalGateLoading, setBudgetApprovalGateLoading] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  /** Overlay de “a mover etapa” no cartão (modal ou arrastar no modo Trello). */
  const [stageChangingCardId, setStageChangingCardId] = useState<string | null>(null);

  // Card em transição de MEMBRO (Mecânico)
  const [cardForMemberAssignment, setCardForMemberAssignment] = useState<BoardCard | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  /** Etapa escolhida quando a troca foi bloqueada por falta de técnico. */
  const pendingStageAfterTechnicianRef = useRef<{
    cardId: string;
    toStatus: string;
    skipServiceTechGate?: boolean;
    skipBudgetApprovalGate?: boolean;
  } | null>(null);

  // Checklists do Pátio (templates criados pelo admin)
  const [checklistTemplates, setChecklistTemplates] = useState<ChecklistTemplate[]>([]);
  const [activeChecklistCardId, setActiveChecklistCardId] = useState<string | null>(null);
  const [activeChecklistTemplateId, setActiveChecklistTemplateId] = useState<string | null>(null);
  /** Estado dos itens (template_item_id -> complete|incomplete) para o card do modal de checklist */
  const [checklistState, setChecklistState] = useState<Record<string, 'complete' | 'incomplete'>>({});
  const [checklistStateLoading, setChecklistStateLoading] = useState(false);
  /** Inspeção de Entrada (checklist versionado, separado dos templates admin). */
  const [entryInspectionOpen, setEntryInspectionOpen] = useState(false);
  const [entryInspectionRefreshToken, setEntryInspectionRefreshToken] = useState(0);

  // Estado para arquivamento (Entregue)
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [removingGarantiaId, setRemovingGarantiaId] = useState<string | null>(null);
  /** Menu ⋯ do modal da OS do laboratório (etiqueta, ficha, garantia, excluir). */
  const [isLabOsToolsOpen, setIsLabOsToolsOpen] = useState(false);
  const labOsToolsMenuRef = useRef<HTMLDivElement>(null);
  const [unarchivingId, setUnarchivingId] = useState<string | null>(null);
  const [unarchiveError, setUnarchiveError] = useState<string | null>(null);

  // Estados para HISTÓRICO (Search & Use)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historySearchPlate, setHistorySearchPlate] = useState('');
  const historySearchPlateRef = useRef(historySearchPlate);
  historySearchPlateRef.current = historySearchPlate;
  const [archivedCards, setArchivedCards] = useState<TrelloCard[]>([]);
  /** Últimos veículos arquivados (carregados ao abrir o modal); usados quando a busca não retorna resultados. */
  const [recentArchivedCards, setRecentArchivedCards] = useState<TrelloCard[]>([]);
  const [historyShowingFallback, setHistoryShowingFallback] = useState(false);
  /** Abre a OS arquivada no modal completo (como ativa), só leitura + tema de inativa. */
  const [viewingArchivedOs, setViewingArchivedOs] = useState(false);
  viewingArchivedOsRef.current = viewingArchivedOs;
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedHistoryCard, setSelectedHistoryCard] = useState<BoardCard | null>(null);
  const [loadingHistoryDetails, setLoadingHistoryDetails] = useState(false);
  const [loadingHistoryComments, setLoadingHistoryComments] = useState(false);
  const [historyCardDetails, setHistoryCardDetails] = useState<{ actions: BoardAction[], attachments: BoardAttachment[] } | null>(null);
  const [historyServiceOrderDetail, setHistoryServiceOrderDetail] = useState<ServiceOrderDetail | null>(null);
  const [historySavedBudgets, setHistorySavedBudgets] = useState<SavedBudget[]>([]);
  const selectedHistoryCardRef = useRef<BoardCard | null>(null);
  selectedHistoryCardRef.current = selectedHistoryCard;

  // Lembretes do Pátio/Laboratório — persistidos na API (Supabase), visíveis para toda a oficina
  type Reminder = { id: string; text: string; createdAt: string; done: boolean; createdBy?: string };
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [reminderSubmitting, setReminderSubmitting] = useState(false);
  const [reminderSaveError, setReminderSaveError] = useState<string | null>(null);
  const [newReminder, setNewReminder] = useState('');
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [editingReminderText, setEditingReminderText] = useState('');
  const [reminderEditSaving, setReminderEditSaving] = useState(false);
  const [reminderEditError, setReminderEditError] = useState<string | null>(null);
  const remindersStorageKey = orderType === 'module' ? 'patio-reminders-module' : 'patio-reminders-vehicle';
  const isModuleMode = orderType === 'module';
  const flowKind: ServiceOrderFlowKind = isModuleMode ? 'module' : 'vehicle';

  const loadVehicleMaintenanceHistory = useCallback(
    async (
      serviceOrderId: string,
      opts?: { force?: boolean; plate?: string | null }
    ) => {
      if (!serviceOrderId || isModuleMode) return;
      const plateKey = String(opts?.plate ?? '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase();
      const cacheKey = plateKey.length >= 5 ? `plate:${plateKey}` : `os:${serviceOrderId}`;
      if (!opts?.force && vehicleMaintenanceLoadedForRef.current === cacheKey) return;
      setVehicleMaintenanceLoading(true);
      setVehicleMaintenanceError(null);
      try {
        const data = await getVehicleMaintenanceHistory(serviceOrderId, {
          plate: plateKey.length >= 5 ? plateKey : null,
        });
        setVehicleMaintenanceHistory(data);
        vehicleMaintenanceLoadedForRef.current =
          data.plateKey && String(data.plateKey).length >= 5
            ? `plate:${String(data.plateKey).toUpperCase()}`
            : cacheKey;
      } catch (err: unknown) {
        setVehicleMaintenanceError(
          err instanceof Error ? err.message : 'Falha ao carregar histórico de manutenções.'
        );
      } finally {
        setVehicleMaintenanceLoading(false);
      }
    },
    [isModuleMode]
  );

  useEffect(() => {
    if (!isModuleMode || !selectedCard?.id) {
      setLabSourcePatio(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const origin = await getLabOrderSourcePatio(selectedCard.id);
        if (cancelled) return;
        setLabSourcePatio(
          origin.found
            ? { id: origin.id, osNumber: origin.osNumber, photos: origin.photos }
            : null
        );
      } catch {
        if (!cancelled) setLabSourcePatio(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isModuleMode, selectedCard?.id]);

  useEffect(() => {
    const orderId = selectedCard?.id ?? selectedHistoryCard?.id;
    if (!viewingBudget || !orderId || isModuleMode) {
      setBudgetViewTechLines([]);
      return;
    }
    let cancelled = false;
    void getServiceOrderServiceTechnicians(orderId)
      .then((res) => {
        if (!cancelled) setBudgetViewTechLines(res.lines);
      })
      .catch(() => {
        if (!cancelled) setBudgetViewTechLines([]);
      });
    return () => {
      cancelled = true;
    };
  }, [viewingBudget?.id, selectedCard?.id, selectedHistoryCard?.id, isModuleMode]);

  const viewingBudgetTechnicians = useMemo(() => {
    if (!viewingBudget || isModuleMode || budgetViewTechLines.length === 0) return undefined;
    return buildBudgetServiceTechnicians(
      budgetViewTechLines,
      viewingBudget.id,
      viewingBudget.services
    ).map((t) => {
      if (!t) return null;
      const tech = systemTechnicians.find((x) => x.id === t.technicianId);
      return {
        name: t.name,
        accentColor: tech?.accent_color ?? null,
      };
    });
  }, [viewingBudget, isModuleMode, budgetViewTechLines, systemTechnicians]);

  const boardStages = useMemo(() => getServiceOrderStages(flowKind), [flowKind]);
  const [diagnosticAuthSheetOpen, setDiagnosticAuthSheetOpen] = useState(false);
  const [diagnosticAuthSignOpen, setDiagnosticAuthSignOpen] = useState(false);
  const [diagnosticAuthSaving, setDiagnosticAuthSaving] = useState(false);
  const diagnosticAuthSheetContext = useMemo(() => {
    if (isModuleMode) return null;
    const d = selectedHistoryCard ? historyServiceOrderDetail : serviceOrderDetail;
    const path = d?.diagnostic_authorization_signature_path;
    if (!path) return null;
    const src = getVehiclePhotoPublicUrl(path);
    if (!src) return null;
    return { src, signedAt: d.diagnostic_authorization_signed_at ?? null };
  }, [isModuleMode, selectedHistoryCard, historyServiceOrderDetail, serviceOrderDetail]);
  const canCollectDiagAuth =
    !isModuleMode &&
    !!selectedCard &&
    !selectedHistoryCard &&
    !!serviceOrderDetail &&
    !serviceOrderDetail.diagnostic_authorization_signature_path;
  const canResignDiagAuth =
    !isModuleMode &&
    !!selectedCard &&
    !selectedHistoryCard &&
    !!serviceOrderDetail?.diagnostic_authorization_signature_path;
  const handleConfirmDiagAuthSignature = useCallback(
    (blob: Blob) => {
      const osId = selectedCard?.id;
      if (!osId) return;
      void (async () => {
        setDiagnosticAuthSaving(true);
        try {
          const uploaded = await uploadServiceOrderPhoto(
            osId,
            blob,
            `AUTORIZACAO_DIAGNOSTICO_${Date.now()}.png`
          );
          await updateServiceOrderDiagnosticAuthorization(
            osId,
            { signaturePath: uploaded.path },
            actorOptions
          );
          const order = await getServiceOrderById(osId);
          if (selectedCardRef.current?.id === osId) {
            setServiceOrderDetail(order);
          }
          setDiagnosticAuthSignOpen(false);
          setDiagnosticAuthSheetOpen(true);
        } catch (err) {
          console.error(err);
          window.alert(
            err instanceof Error
              ? err.message
              : 'Não foi possível salvar a assinatura. Tente novamente.'
          );
        } finally {
          setDiagnosticAuthSaving(false);
        }
      })();
    },
    [selectedCard?.id, actorOptions]
  );
  useEffect(() => {
    setDiagnosticAuthSheetOpen(false);
    setDiagnosticAuthSignOpen(false);
  }, [selectedCard?.id, selectedHistoryCard?.id]);
  /** Mesmos ícones iOS da Home para cabeçalhos de modais do Pátio / Laboratório. */
  const patioOrLabModuleIcon = (
    <img
      src={isModuleMode ? '/icons/laboratorio-ios.png' : '/icons/patio-ios.png'}
      alt=""
      className="h-full w-full object-cover"
    />
  );
  const remindersScopeApi = orderType === 'module' ? ('module' as const) : ('vehicle' as const);
  const remindersBadgeCount = reminders.length;

  type PatioBoardLayoutMode = 'lista' | 'standard' | 'trello' | 'by_mechanic' | 'recent_first';
  /** Ordem das peças na visão Lista do laboratório. */
  type LabListaSortMode = 'oldest_first' | 'by_stage' | 'newest_first';
  /** Zoom dos cartões por modo de visualização (lista / padrão / trello / mecânico / recentes). */
  const patioZoomScope: BoardCardZoomScope = isModuleMode ? 'patio-module' : 'patio-vehicle';
  const [boardLayoutMode, setBoardLayoutMode] = useState<PatioBoardLayoutMode>(
    isModuleMode ? 'lista' : 'standard'
  );
  const [locationChangingCardId, setLocationChangingCardId] = useState<string | null>(null);
  const labListaSortStorageKey = isModuleMode ? 'lab-lista-sort-v1' : 'patio-lista-sort-v1';
  const [labListaSortMode, setLabListaSortMode] = useState<LabListaSortMode>(() => {
    try {
      const raw = localStorage.getItem(isModuleMode ? 'lab-lista-sort-v1' : 'patio-lista-sort-v1');
      if (raw === 'oldest_first' || raw === 'by_stage' || raw === 'newest_first') return raw;
    } catch {
      /* ignore */
    }
    return 'by_stage';
  });
  const setLabListaSortModePersist = React.useCallback((mode: LabListaSortMode) => {
    setLabListaSortMode(mode);
    try {
      localStorage.setItem(labListaSortStorageKey, mode);
    } catch {
      /* ignore */
    }
  }, [labListaSortStorageKey]);
  const [cardZoomStep, setCardZoomStep] = useState(() =>
    readBoardCardZoomStepIndex(isModuleMode ? 'patio-module' : 'patio-vehicle', 'standard')
  );
  const [trelloColStep, setTrelloColStep] = useState(() =>
    readTrelloColumnWidthStepIndex(isModuleMode ? 'patio-module' : 'patio-vehicle', 'standard')
  );
  const [gridColStep, setGridColStep] = useState(() =>
    readGridColumnCountStepIndex(isModuleMode ? 'patio-module' : 'patio-vehicle', 'standard')
  );
  const boardPanoramic = boardCardZoomPrefersDenseGrid(boardCardZoomValueFromStep(cardZoomStep));
  const patioGridColumnCount = gridColumnCountFromStep(gridColStep);
  const patioTrelloColumnRem = trelloColumnWidthRemFromStep(trelloColStep);
  const { isDesktop, isTablet, isSmartphone, viewportWidth } = useDeviceTypeContext();
  const desktopShell = useDesktopShellLayout();
  const { setChrome: setTouchModuleChrome } = useTouchModuleChrome();

  // PR-A: instrumentação DEV do quadro (sem PII). Ativar com ?patioPerf=1 ou localStorage patio_perf_dev=1.
  useEffect(() => {
    if (!isPatioSmartphonePerfDevEnabled()) return;
    patioPerfEnsureLongTaskObserver();
    patioPerfMark('enter', { cardCount: cards.length, detail: isSmartphone ? 'smartphone' : 'other' });
  }, []);
  useEffect(() => {
    if (!isPatioSmartphonePerfDevEnabled()) return;
    if (selectedCard || isBudgetOpen) return;
    patioPerfNoteBoardCommit(cards.length);
  }, [cards, selectedCard, isBudgetOpen]);
  const selectedCardIdForPerf = selectedCard?.id ?? null;
  const prevSelectedCardIdForPerfRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isPatioSmartphonePerfDevEnabled()) return;
    const prev = prevSelectedCardIdForPerfRef.current;
    if (!prev && selectedCardIdForPerf) {
      patioPerfMark('open_os', { cardCount: cards.length });
    } else if (prev && !selectedCardIdForPerf) {
      patioPerfMark('close_os', { cardCount: cards.length });
    }
    prevSelectedCardIdForPerfRef.current = selectedCardIdForPerf;
  }, [selectedCardIdForPerf, cards.length]);

  /** Visualização da bancada em tela cheia. */
  const [benchFullscreenOpen, setBenchFullscreenOpen] = useState(false);
  /** Arrastar (pan) o quadro estilo Trello clicando em espaços vazios (PC). */
  const boardDragScrollRef = useDragScroll<HTMLDivElement>();
  /** Modal de veículo em layout PC: duas colunas (shell OnMotor ou viewport ≥1024px). */
  /** Com a bancada em tela cheia, o modal da OS abre como card flutuante (layout não-PC) por cima dela. */
  const isPatioPcModal = (desktopShell || (isDesktop && viewportWidth >= 1024)) && !benchFullscreenOpen;

  /**
   * Histórico pela placa: atualiza toda vez que entra na aba Manutenções (PC)
   * ou quando o modal tablet/mobile mostra a seção.
   */
  useEffect(() => {
    if (!selectedCard?.id || isModuleMode) return;
    const tabVisible = !isPatioPcModal || pcOsModalTab === 'historico';
    if (!tabVisible) return;
    const plateFromCard = selectedCard.name
      ? parsePatioCardTitle(selectedCard.name).plateOrModule
      : null;
    const plate =
      (serviceOrderDetail?.id === selectedCard.id ? serviceOrderDetail.plate : null) ||
      plateFromCard ||
      null;
    void loadVehicleMaintenanceHistory(selectedCard.id, { force: true, plate });
  }, [
    selectedCard?.id,
    selectedCard?.name,
    isModuleMode,
    isPatioPcModal,
    pcOsModalTab,
    serviceOrderDetail?.id,
    serviceOrderDetail?.plate,
    loadVehicleMaintenanceHistory,
  ]);

  /** Retrato: encolhe o quadro inteiro (como o zoom do modo “5 colunas”) sem depender do toggle panorâmico. */
  const [isPortraitOrientation, setIsPortraitOrientation] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(orientation: portrait)').matches : false
  );
  /**
   * Modal do veículo em tablet vertical — ajustes de layout só neste modo
   * (não smartphone, não PC/shell desktop).
   */
  const isPatioTabletPortrait =
    !desktopShell &&
    !isSmartphone &&
    !isPatioPcModal &&
    isPortraitOrientation &&
    isTablet;

  const handleJumpToCustomerNameEdit = useCallback(() => {
    if (isPatioPcModal) {
      // PC (RDA Native): abre modal centralizado "Dados da ficha".
      setIsDadosFichaExpanded(true);
      setFocusCustomerNameAfterExpand(true);
      return;
    }
    // Tablet / mobile: abre modal de dados da ficha, sem focar/selecionar o nome
    setFocusCustomerNameAfterExpand(false);
    setIsDadosFichaExpanded(true);
  }, [isPatioPcModal]);

  const patioVehicleVm = useMemo(
    () => getPatioVehicleModalLayout(isPatioPcModal, isPatioTabletPortrait),
    [isPatioPcModal, isPatioTabletPortrait]
  );
  /** Celular e tablet vertical compartilham o layout compacto do modal de veículo. */
  const isPatioTabletLikeModal =
    !isPatioPcModal && (isPatioTabletPortrait || patioVehicleVm.mode === 'mobile');

  useEffect(() => {
    if (!onVehicleModalOsLabelChange) return;
    // Laboratório: OS# só no cabeçalho (ao lado de “Laboratório”). Pátio: só no PC.
    const shouldShow =
      !!selectedCard && (isModuleMode || isPatioPcModal);
    if (!shouldShow) {
      onVehicleModalOsLabelChange(null);
      return;
    }
    const os = serviceOrderDetail?.os_number ?? selectedCard.osNumber;
    onVehicleModalOsLabelChange(os != null ? `OS #${os}` : null);
    return () => onVehicleModalOsLabelChange(null);
  }, [
    onVehicleModalOsLabelChange,
    isPatioPcModal,
    isModuleMode,
    selectedCard,
    selectedCard?.id,
    selectedCard?.osNumber,
    serviceOrderDetail?.os_number,
  ]);

  const isPatioVmMetaPcLike = patioVehicleVm.isMetaPcLike;
  const patioVmInsetCard = patioVehicleVm.insetCard;
  const patioVmInputClass = patioVehicleVm.input;
  const patioHistoryVm = useMemo(() => getPatioHistoryModalLayout(isPatioPcModal), [isPatioPcModal]);
  /** Piloto Apple Design: motion só no modal da OS em PC (não tablet/mobile/peek). */
  const patioVmMotionPilotClass =
    isPatioPcModal && !(isBudgetOpen && budgetOsPeekOpen) ? 'patio-vm-motion-pilot' : '';
  /** RDA Native: ficha no PC é modal centralizado — não expande o chrome da OS. */
  const patioPcFichaOpen = false;
  const patioVehicleModalOverlayClass = useMemo(() => {
    const fichaOpenClass = patioPcFichaOpen ? ' patio-vm-ficha-open' : '';
    if (isBudgetOpen && budgetOsPeekOpen) {
      return 'fixed inset-0 z-[250] flex items-center justify-center bg-black/40 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] sm:p-5 animate-in fade-in duration-200';
    }
    if (benchFullscreenOpen) {
      return patioVehicleVm.overlay.replace('z-[100]', 'z-[320]');
    }
    if (desktopShell) {
      return `${desktopShellViewportOverlayClass(true)} patio-vehicle-modal patio-vehicle-modal--desktop patio-vm-shell-v1 rda-native-os-surface${fichaOpenClass} ${patioVmMotionPilotClass} flex min-h-0 flex-col overflow-hidden bg-[var(--rda-canvas)] animate-in fade-in duration-200`;
    }
    return `${patioVehicleVm.overlay}${fichaOpenClass} ${patioVmMotionPilotClass}`.trim();
  }, [
    isBudgetOpen,
    budgetOsPeekOpen,
    benchFullscreenOpen,
    desktopShell,
    patioVehicleVm.overlay,
    patioVmMotionPilotClass,
    patioPcFichaOpen,
  ]);
  const patioVehicleModalShellClass = useMemo(() => {
    if (isBudgetOpen && budgetOsPeekOpen) {
      // Mini-tela: sempre tema claro (sem dark:).
      return 'budget-os-peek-shell relative flex h-[84dvh] max-h-[84dvh] w-full max-w-3xl min-h-0 flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#F2F2F7] text-zinc-900 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.45)]';
    }
    return patioVehicleVm.shell;
  }, [isBudgetOpen, budgetOsPeekOpen, patioVehicleVm.shell]);
  const { setHost: setModalPortalHost } = useModalPortalHost();
  const setBudgetOsPeekShellNode = useCallback(
    (el: HTMLDivElement | null) => {
      if (isBudgetOpen && budgetOsPeekOpen) {
        setModalPortalHost(el);
      } else if (!el) {
        setModalPortalHost(null);
      }
    },
    [isBudgetOpen, budgetOsPeekOpen, setModalPortalHost]
  );
  useEffect(() => {
    if (!isBudgetOpen || !budgetOsPeekOpen) {
      setModalPortalHost(null);
    }
  }, [isBudgetOpen, budgetOsPeekOpen, setModalPortalHost]);

  /** Ver OS (peek): força tema claro do sistema enquanto o mini-modal estiver aberto. */
  useEffect(() => {
    if (!budgetOsPeekOpen) return;
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    if (wasDark) {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    return () => {
      if (!wasDark) return;
      root.classList.remove('light');
      root.classList.add('dark');
    };
  }, [budgetOsPeekOpen]);

  /** Peek Ver OS: sai da aba Orçamentos (ocultada) para Dados. */
  useEffect(() => {
    if (!budgetOsPeekOpen) return;
    setPcOsModalTab((prev) => (prev === 'orcamentos' ? 'dados' : prev));
  }, [budgetOsPeekOpen]);
  const patioHistoryModalOverlayClass = useMemo(() => {
    if (desktopShell) {
      return `${desktopShellViewportOverlayClass(true)} patio-vehicle-modal patio-vehicle-modal--desktop flex min-h-0 flex-col overflow-hidden overscroll-none bg-[#E8E8ED] dark:bg-[#0a0a0a] animate-in fade-in duration-200`;
    }
    return patioHistoryVm.overlay;
  }, [desktopShell, patioHistoryVm.overlay]);
  /** Zoom dos cards no quadro: PC ou tablet em paisagem (não smartphone). */
  const isDesktopLandscape =
    !isSmartphone && !isPortraitOrientation && (isDesktop || isTablet);
  /** Layout de PC (desktop ≥1024 ou shell OnMotor) — distinto de tablet. */
  const isPcLayout = desktopShell || (isDesktop && viewportWidth >= 1024);
  /**
   * Cabeçalho compacto com ações numa linha centralizada (tablet).
   * Respeita smartphone forçado nas Configurações (não usa só a largura da tela).
   */
  const patioHeaderActionsCentered =
    !desktopShell && !isSmartphone && (isTablet || viewportWidth >= 768);
  /** Cabeçalho do laboratório em uma única linha (apenas PC): botões da bancada embutidos. */
  const headerActionsOneLine = isModuleMode && isPcLayout;
  /** Tamanho dos botões de ação do cabeçalho — menores quando tudo fica numa linha (PC laboratório). */
  const headerPillSize = headerActionsOneLine
    ? 'gap-1.5 px-3 py-2 text-[12.5px]'
    : 'gap-2 px-4 py-2.5 text-sm sm:px-5 sm:py-3';
  /** Menu ⋯ do cabeçalho: zoom da grade, busca/atualizar, histórico (portal em body para ficar acima dos cards). */
  const [isPatioHeaderToolsOpen, setIsPatioHeaderToolsOpen] = useState(false);
  const patioHeaderToolsTriggerRef = useRef<HTMLButtonElement>(null);
  const patioHeaderToolsPopoverRef = useRef<HTMLDivElement>(null);
  const [patioToolsPopoverStyle, setPatioToolsPopoverStyle] = useState<React.CSSProperties>({});
  const updatePatioToolsPopoverPosition = useCallback(() => {
    const btn = patioHeaderToolsTriggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const menuWidth = Math.min(vw - 24, 17.75 * 16);
    const estimatedMenuH = Math.min(vh * 0.7, 28 * 16);
    let left = rect.right - menuWidth;
    left = Math.max(12, Math.min(left, vw - menuWidth - 12));
    const spaceBelow = vh - rect.bottom - 12;
    const openUp = !desktopShell || spaceBelow < Math.min(estimatedMenuH, 220);
    const top = openUp
      ? Math.max(12, rect.top - 8 - estimatedMenuH)
      : rect.bottom + 8;
    setPatioToolsPopoverStyle({
      position: 'fixed',
      top,
      left,
      width: menuWidth,
      maxHeight: openUp ? Math.max(160, rect.top - 20) : undefined,
      zIndex: 99999,
    });
  }, [desktopShell]);
  useEffect(() => {
    // Migração: se o usuário tinha “encolher cartões” antigo e ainda não salvou zoom por modo.
    try {
      const legacyKey = isModuleMode ? 'patio-board-panoramic-module' : 'patio-board-panoramic-vehicle';
      const legacy = localStorage.getItem(legacyKey) === '1';
      const storeRaw = localStorage.getItem('rda_board_card_zoom_v1');
      const store = storeRaw ? (JSON.parse(storeRaw) as Record<string, number>) : {};
      const key = `${patioZoomScope}::${boardLayoutMode}`;
      if (legacy && typeof store[key] !== 'number') {
        const idx = storeBoardCardZoomStepIndex(patioZoomScope, boardLayoutMode, 2);
        setCardZoomStep(idx);
      }
    } catch {
      /* ignore */
    }
  }, [isModuleMode, patioZoomScope, boardLayoutMode]);

  /**
   * Preferência por escopo (Pátio vs Lab) e por superfície (PC vs touch).
   * Touch do Pátio: padrão = grade. Touch/PC do Lab: padrão = lista.
   */
  const boardLayoutStorageKey = isModuleMode
    ? desktopShell
      ? 'patio-board-layout-module-v2'
      : 'patio-board-layout-module-touch-v1'
    : desktopShell
      ? 'patio-board-layout-vehicle'
      : 'patio-board-layout-vehicle-touch-v1';
  useEffect(() => {
    const defaultMode: PatioBoardLayoutMode = isModuleMode ? 'lista' : 'standard';
    try {
      const raw = localStorage.getItem(boardLayoutStorageKey);
      let mode: PatioBoardLayoutMode =
        raw === 'lista' ||
        raw === 'trello' ||
        raw === 'by_mechanic' ||
        raw === 'recent_first' ||
        raw === 'standard'
          ? raw
          : defaultMode;
      // Tablet/mobile: Trello e Por mecânico ficam exclusivos do PC.
      if (!desktopShell && (mode === 'trello' || mode === 'by_mechanic')) {
        mode = isModuleMode ? 'lista' : 'standard';
      }
      setBoardLayoutMode(mode);
      setCardZoomStep(readBoardCardZoomStepIndex(patioZoomScope, mode));
      setTrelloColStep(readTrelloColumnWidthStepIndex(patioZoomScope, mode));
      setGridColStep(readGridColumnCountStepIndex(patioZoomScope, mode));
    } catch {
      setBoardLayoutMode(defaultMode);
      setCardZoomStep(getDefaultBoardCardZoomStepIndex(patioZoomScope, defaultMode));
      setTrelloColStep(readTrelloColumnWidthStepIndex(patioZoomScope, defaultMode));
      setGridColStep(readGridColumnCountStepIndex(patioZoomScope, defaultMode));
    }
  }, [boardLayoutStorageKey, patioZoomScope, isModuleMode, desktopShell]);
  const setBoardLayoutModePersist = React.useCallback(
    (mode: PatioBoardLayoutMode) => {
      const next =
        !desktopShell && (mode === 'trello' || mode === 'by_mechanic')
          ? isModuleMode
            ? 'lista'
            : 'standard'
          : mode;
      setBoardLayoutMode(next);
      setCardZoomStep(readBoardCardZoomStepIndex(patioZoomScope, next));
      setTrelloColStep(readTrelloColumnWidthStepIndex(patioZoomScope, next));
      setGridColStep(readGridColumnCountStepIndex(patioZoomScope, next));
      try {
        localStorage.setItem(boardLayoutStorageKey, next);
      } catch (_) {}
    },
    [boardLayoutStorageKey, patioZoomScope, desktopShell, isModuleMode]
  );
  useEffect(() => {
    if (desktopShell) return;
    if (boardLayoutMode === 'trello' || boardLayoutMode === 'by_mechanic') {
      setBoardLayoutModePersist(isModuleMode ? 'lista' : 'standard');
    }
  }, [desktopShell, boardLayoutMode, setBoardLayoutModePersist, isModuleMode]);
  const handlePatioCardZoomStepChange = React.useCallback(
    (nextIndex: number) => {
      const saved = storeBoardCardZoomStepIndex(patioZoomScope, boardLayoutMode, nextIndex);
      setCardZoomStep(saved);
    },
    [patioZoomScope, boardLayoutMode]
  );
  const handlePatioTrelloColStepChange = React.useCallback(
    (nextIndex: number) => {
      setTrelloColStep(storeTrelloColumnWidthStepIndex(patioZoomScope, boardLayoutMode, nextIndex));
    },
    [patioZoomScope, boardLayoutMode]
  );
  const handlePatioGridColStepChange = React.useCallback(
    (nextIndex: number) => {
      setGridColStep(storeGridColumnCountStepIndex(patioZoomScope, boardLayoutMode, nextIndex));
    },
    [patioZoomScope, boardLayoutMode]
  );
  const [trelloDragCardId, setTrelloDragCardId] = useState<string | null>(null);
  const [trelloDragOverListId, setTrelloDragOverListId] = useState<string | null>(null);
  const patioTrelloSkipClickRef = useRef(false);
  /** Fonte de verdade do card em arraste (MIME custom falha em alguns browsers). */
  const trelloDragCardIdRef = useRef<string | null>(null);
  const trelloDragOriginListIdRef = useRef<string | null>(null);
  const cardsRef = useRef<TrelloCard[]>([]);
  cardsRef.current = cards;
  /** Evita Realtime/poll sobrescrever etapa otimista no meio do PUT. */
  const stageChangingCardIdRef = useRef<string | null>(null);
  const performStageChangeForCardRef = useRef<
    (card: BoardCard, newListId: string) => void | Promise<void>
  >(() => undefined);

  const appleBoardDrag = useAppleBoardPointerDrag({
    enabled: true,
    columnSelector: '[data-stage-id]',
    onHoverList: (listId) => {
      setTrelloDragOverListId(listId);
      if (listId) setTrelloDragCardId(trelloDragCardIdRef.current);
    },
    onDrop: (cardId, targetListId) => {
      const c = cardsRef.current.find((x) => x.id === cardId);
      trelloDragCardIdRef.current = null;
      trelloDragOriginListIdRef.current = null;
      setTrelloDragOverListId(null);
      setTrelloDragCardId(null);
      patioTrelloSkipClickRef.current = true;
      window.setTimeout(() => {
        patioTrelloSkipClickRef.current = false;
      }, 120);
      if (!c || c.idList === targetListId) return;
      void performStageChangeForCardRef.current(c, targetListId);
    },
    onCancel: () => {
      trelloDragCardIdRef.current = null;
      trelloDragOriginListIdRef.current = null;
      setTrelloDragOverListId(null);
      setTrelloDragCardId(null);
      patioTrelloSkipClickRef.current = true;
      window.setTimeout(() => {
        patioTrelloSkipClickRef.current = false;
      }, 120);
    },
  });

  useLayoutEffect(() => {
    if (!isPatioHeaderToolsOpen) return;
    updatePatioToolsPopoverPosition();
  }, [isPatioHeaderToolsOpen, updatePatioToolsPopoverPosition]);

  useEffect(() => {
    if (!isPatioHeaderToolsOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (patioHeaderToolsTriggerRef.current?.contains(t)) return;
      if (patioHeaderToolsPopoverRef.current?.contains(t)) return;
      setIsPatioHeaderToolsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setIsPatioHeaderToolsOpen(false);
    };
    window.addEventListener('resize', updatePatioToolsPopoverPosition);
    window.addEventListener('scroll', updatePatioToolsPopoverPosition, true);
    document.addEventListener('click', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePatioToolsPopoverPosition);
      window.removeEventListener('scroll', updatePatioToolsPopoverPosition, true);
      document.removeEventListener('click', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [isPatioHeaderToolsOpen, updatePatioToolsPopoverPosition]);

  const selectedCardTitleParts = selectedCard ? parsePatioCardTitle(selectedCard.name) : null;
  const historyCardTitleParts = selectedHistoryCard ? parsePatioCardTitle(selectedHistoryCard.name) : null;
  const serviceTechClosingTitleParts = serviceTechClosing ? parsePatioCardTitle(serviceTechClosing.name) : null;

  const flushPatioPrimaryOverlays = useCallback(() => {
    setPreviewImages(null);
    const clearCard = () => setSelectedCard(null);
    if (isSmartphone) startTransition(clearCard);
    else clearCard();
    setSelectedHistoryCard(null);
    setHistoryServiceOrderDetail(null);
    setHistorySavedBudgets([]);
    setViewingArchivedOs(false);
    viewingArchivedOsRef.current = false;
    setViewingBudget(null);
    setIsBudgetOpen(false);
    setBudgetOsPeekOpen(false);
    setIsVehicleEditOpen(false);
    setIsDeleteVehicleOpen(false);
    setIsPurgeArchivedOsOpen(false);
    setPurgeArchivedPassword('');
    setPurgeArchivedError(null);
    setIsDadosFichaExpanded(false);
    setUnarchiveError(null);
    setEntryInspectionOpen(false);
  }, [isSmartphone]);

  const patioPrimaryOverlayOpen = !!(selectedCard || selectedHistoryCard);
  const {
    exiting: primaryModalExiting,
    requestClose: closePatioPrimaryOverlays,
    closeImmediate: closePatioPrimaryOverlaysImmediate,
  } = useAnimatedModalClose(patioPrimaryOverlayOpen, flushPatioPrimaryOverlays);


  const requestClosePatioPrimary = closePatioPrimaryOverlays;

  /** Sidebar: clique no ícone do módulo atual → volta ao quadro (fecha OS). */
  const moduleHomeNonceSeenRef = useRef(moduleHomeNonce);
  useEffect(() => {
    if (moduleHomeNonce === moduleHomeNonceSeenRef.current) return;
    moduleHomeNonceSeenRef.current = moduleHomeNonce;
    if (!isAppTabActive || moduleHomeNonce <= 0) return;
    if (!selectedCardRef.current && !selectedHistoryCard) return;
    requestClosePatioPrimary();
  }, [moduleHomeNonce, isAppTabActive, selectedHistoryCard, requestClosePatioPrimary]);

  /** PC: atalhos de teclado das abas da OS (D/O/A/M/S). */
  useEffect(() => {
    if (!isPatioPcModal || !selectedCard || !patioPortalsVisible) return;

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = (target as HTMLInputElement).type || 'text';
        if (
          ['button', 'checkbox', 'radio', 'file', 'submit', 'reset', 'range', 'color', 'hidden'].includes(
            type
          )
        ) {
          return false;
        }
        return true;
      }
      return target.isContentEditable;
    };

    const hidden = new Set<PatioOsModalPcTab>([
      ...(isModuleMode
        ? (['laboratorio', 'conserto_externo', 'historico'] as PatioOsModalPcTab[])
        : (['conserto_externo'] as PatioOsModalPcTab[])),
      ...(budgetOsPeekOpen ? (['orcamentos'] as PatioOsModalPcTab[]) : []),
    ]);

    const keyToTab: Record<string, PatioOsModalPcTab> = {
      d: 'dados',
      o: 'orcamentos',
      a: 'arquivos',
      m: 'historico',
      s: 'laboratorio',
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.repeat) return;
      if (isEditableTarget(e.target)) return;
      const tab = keyToTab[e.key.toLowerCase()];
      if (!tab || hidden.has(tab)) return;
      e.preventDefault();
      setPcOsModalTab(tab);
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isPatioPcModal,
    selectedCard,
    patioPortalsVisible,
    isModuleMode,
    budgetOsPeekOpen,
  ]);

  const {
    exiting: budgetModalExiting,
    requestClose: requestCloseBudgetModal,
  } = useAnimatedModalClose(isBudgetOpen && patioPortalsVisible, closeBudgetModal);

  const {
    exiting: viewingBudgetExiting,
    requestClose: requestCloseViewingBudget,
  } = useAnimatedModalClose(!!viewingBudget && patioPortalsVisible, () => setViewingBudget(null));

  const historyHubActive = isHistoryOpen && patioPortalsVisible;
  const {
    exiting: historyHubExiting,
    requestClose: requestCloseHistoryHub,
  } = useAnimatedModalClose(historyHubActive, () => {
    markProgrammaticHistoryBack();
    setIsHistoryOpen(false);
  });
  const remindersPresence = useModalExitPresence(isRemindersOpen && patioPortalsVisible);
  const {
    displayed: moveCardDisplayed,
    exiting: moveModalExiting,
  } = useModalExitValue(patioPortalsVisible ? cardInTransition : null);
  const cardInTransitionTitleParts = moveCardDisplayed
    ? parsePatioCardTitle(moveCardDisplayed.name)
    : null;
  /** Em Garantia (lab): só em análise, finalizado, aguardando peças e pronto pra entrega. */
  const moveModalLists = useMemo(() => {
    if (!isModuleMode || !moveCardDisplayed) return lists;
    const inGarantia =
      moveCardDisplayed.idList === 'GARANTIA' || moveCardDisplayed.garantiaTag === true;
    if (!inGarantia) return lists;
    const allowed = new Set<string>(LABORATORY_GARANTIA_MOVE_STATUSES);
    return lists.filter(
      (list) => allowed.has(list.id) || list.id === moveCardDisplayed.idList
    );
  }, [isModuleMode, moveCardDisplayed, lists]);
  const {
    displayed: assignCardDisplayed,
    exiting: assignModalExiting,
  } = useModalExitValue(patioPortalsVisible ? cardForMemberAssignment : null);

  useEffect(() => {
    if (!patioPortalsVisible) {
      pendingStageAfterTechnicianRef.current = null;
    }
  }, [patioPortalsVisible]);
  const checklistModalOpen = !!(
    activeChecklistCardId &&
    activeChecklistTemplateId &&
    patioPortalsVisible
  );
  const {
    exiting: checklistModalExiting,
    requestClose: requestCloseChecklistModal,
  } = useAnimatedModalClose(checklistModalOpen, () => {
    setActiveChecklistCardId(null);
    setActiveChecklistTemplateId(null);
  });
  const dadosFichaModalOpen = !!(
    isDadosFichaExpanded &&
    !isPatioPcModal &&
    selectedCard &&
    patioPortalsVisible
  );
  const dadosFichaPresence = useModalExitPresence(dadosFichaModalOpen);

  const patioPrimaryOverlayShown = patioPrimaryOverlayOpen && patioPortalsVisible;
  /** Sincroniza com o painel de chat: sombra extra só em modo claro sobre este modal. */
  useEffect(() => {
    const source = isModuleMode ? ('laboratorio' as const) : ('patio' as const);
    window.dispatchEvent(
      new CustomEvent('patio-vehicle-sheet-open', { detail: { open: patioPrimaryOverlayShown, source } })
    );
    return () => {
      window.dispatchEvent(new CustomEvent('patio-vehicle-sheet-open', { detail: { open: false, source } }));
    };
  }, [patioPrimaryOverlayShown, isModuleMode]);
  useBrowserBackLayer(patioPrimaryOverlayShown, requestClosePatioPrimary);
  useBrowserBackLayer(historyHubActive, requestCloseHistoryHub);
  /** Pilha acima do modal do veículo: gesto voltar fecha só o orçamento e mantém a ficha aberta. */
  useBrowserBackLayer(isBudgetOpen && budgetOsPeekOpen && patioPortalsVisible, () => {
    setBudgetOsPeekOpen(false);
  });
  /** Esc/voltar do orçamento: o formulário (ModalPortal) trata dirty + confirmação. */
  useBrowserBackLayer(isPatioHeaderToolsOpen && patioPortalsVisible, () => setIsPatioHeaderToolsOpen(false));
  useBrowserBackLayer(isLabOsToolsOpen && patioPortalsVisible, () => setIsLabOsToolsOpen(false));
  useBrowserBackLayer(isRemindersOpen && patioPortalsVisible, () => setIsRemindersOpen(false));
  useBrowserBackLayer(
    absentBoardOpen && !isModuleMode && patioPortalsVisible && !selectedCard && !historyHubActive,
    () => setAbsentBoardOpen(false)
  );
  /** PC: Esc/voltar fecha só a ficha do cliente (acima da OS na pilha). */
  useBrowserBackLayer(
    isPatioPcModal && isDadosFichaExpanded && patioPortalsVisible,
    () => setIsDadosFichaExpanded(false)
  );

  useEffect(() => {
    if (!selectedCard) setIsLabOsToolsOpen(false);
  }, [selectedCard?.id]);

  /** Tablet/mobile: Voltar/⋯ na ModuleTopbar enquanto OS ou Histórico estão em tela cheia. */
  useEffect(() => {
    if (desktopShell) {
      if (absentBoardOpen && !isModuleMode && patioPortalsVisible && !selectedCard && !historyHubActive) {
        setTouchModuleChrome({
          backMode: 'back',
          backLabel: 'Voltar',
          onBack: () => setAbsentBoardOpen(false),
          title: 'Veículos Ausentes',
        });
        return () => setTouchModuleChrome(null);
      }
      setTouchModuleChrome(null);
      return;
    }
    if (selectedCard && patioPortalsVisible) {
      const osTitle = isModuleMode
        ? labProductDisplayLabel(
            selectedCard.moduleKind,
            selectedCard.moduleProductOther
          ) || 'Peça'
        : parsePatioCardTitle(selectedCard.name).vehicle || 'Veículo';
      setTouchModuleChrome({
        backMode: 'back',
        backLabel: 'Voltar',
        onBack: () => requestClosePatioPrimary(),
        title: osTitle,
        centerSlot: (
          <button
            type="button"
            className="desktop-shell-topbar-btn"
            onClick={() => setIsLabOsToolsOpen((o) => !o)}
            aria-expanded={isLabOsToolsOpen}
            aria-haspopup="menu"
            aria-label="Mais opções"
            title="Mais opções"
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
          </button>
        ),
      });
      return () => setTouchModuleChrome(null);
    }
    if (historyHubActive) {
      setTouchModuleChrome({
        backMode: 'back',
        backLabel: 'Voltar',
        onBack: () => requestCloseHistoryHub(),
        title: isModuleMode ? 'Histórico' : 'Histórico',
      });
      return () => setTouchModuleChrome(null);
    }
    if (absentBoardOpen && !isModuleMode && patioPortalsVisible) {
      setTouchModuleChrome({
        backMode: 'back',
        backLabel: 'Voltar',
        onBack: () => setAbsentBoardOpen(false),
        title: 'Veículos Ausentes',
      });
      return () => setTouchModuleChrome(null);
    }
    setTouchModuleChrome(null);
    return () => setTouchModuleChrome(null);
  }, [
    desktopShell,
    selectedCard,
    selectedCard?.id,
    selectedCard?.name,
    selectedCard?.moduleKind,
    selectedCard?.moduleProductOther,
    patioPortalsVisible,
    historyHubActive,
    absentBoardOpen,
    isModuleMode,
    isLabOsToolsOpen,
    requestClosePatioPrimary,
    requestCloseHistoryHub,
    setTouchModuleChrome,
  ]);

  /**
   * PC: ao rolar a coluna esquerda (queixa, mídia…), o chrome encolhe
   * (esconde Cliente/Km/Entrada/Técnico; mantém nome + placa; abas sobem junto).
   *
   * Root = .patio-vm-desktop-left (scroll próprio). IntersectionObserver na
   * sentinela do miolo — não depende de scrollTop, que oscila quando o collapse
   * muda a altura do sticky. Trava curta evita tremer.
   */
  useEffect(() => {
    if (!isPatioPcModal || !selectedCard || patioPcFichaOpen) {
      setPatioPcChromeCompact(false);
      return;
    }
    const root = patioVmDesktopScrollRef.current;
    const sentinel = patioVmChromeSentinelRef.current;
    if (!root || !sentinel || typeof IntersectionObserver === 'undefined') return;

    let compact = false;
    let settling = false;
    let settleTimer = 0;
    const SETTLE_MS = 300;

    const clearSettle = () => {
      if (!settleTimer) return;
      window.clearTimeout(settleTimer);
      settleTimer = 0;
    };

    const applyCompact = (next: boolean) => {
      if (settling || next === compact) return;
      compact = next;
      settling = true;
      setPatioPcChromeCompact(next);
      clearSettle();
      settleTimer = window.setTimeout(() => {
        settling = false;
        settleTimer = 0;
      }, SETTLE_MS);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        // Sentinela sumiu do topo do scrollport → compactar.
        applyCompact(!entry.isIntersecting);
      },
      {
        root,
        // ~80px abaixo do topo: só compacta depois de rolar um pouco os cards.
        rootMargin: '-80px 0px 0px 0px',
        threshold: 0,
      }
    );

    observer.observe(sentinel);
    return () => {
      clearSettle();
      observer.disconnect();
    };
  }, [isPatioPcModal, selectedCard?.id, patioPcFichaOpen, pcOsModalTab]);

  /**
   * Tablet/mobile: etapa sticky compacta quando Cliente/Chassi/… saem da vista.
   * Mesma estratégia estável do PC — scroll + histerese + trava até a animação assentar;
   * sem compensar scrollTop (brigava com o dedo no meio da transição).
   */
  useEffect(() => {
    if (!(isPatioTabletLikeModal && !isModuleMode && selectedCard)) {
      setPatioOsStageCompact(false);
      return;
    }
    const root = patioOsTouchScrollRef.current;
    const target = patioOsTouchDetailsRef.current;
    if (!root || !target) return;

    let compact = false;
    let settling = false;
    let settleTimer = 0;
    const SETTLE_MS = 340;

    const clearSettle = () => {
      if (!settleTimer) return;
      window.clearTimeout(settleTimer);
      settleTimer = 0;
    };

    const syncFromScroll = () => {
      if (settling) return;
      // Detalhes ficam fora da rolagem: compacta a etapa pelo scroll do corpo da OS.
      const ENTER_AT = 28;
      const EXIT_AT = 8;
      const y = root.scrollTop;
      const next = compact ? y > EXIT_AT : y >= ENTER_AT;
      if (next === compact) return;
      compact = next;
      settling = true;
      setPatioOsStageCompact(next);
      clearSettle();
      settleTimer = window.setTimeout(() => {
        settling = false;
        settleTimer = 0;
        syncFromScroll();
      }, SETTLE_MS);
    };

    syncFromScroll();
    root.addEventListener('scroll', syncFromScroll, { passive: true });
    return () => {
      clearSettle();
      root.removeEventListener('scroll', syncFromScroll);
    };
  }, [isPatioTabletLikeModal, isModuleMode, selectedCard?.id]);

  useEffect(() => {
    if (!isLabOsToolsOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (labOsToolsMenuRef.current && !labOsToolsMenuRef.current.contains(t)) {
        setIsLabOsToolsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLabOsToolsOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [isLabOsToolsOpen]);

  const fetchReminders = useCallback(async () => {
    setRemindersLoading(true);
    try {
      const rows = await getWorkshopReminders(remindersScopeApi);
      setReminders(
        rows.map((r) => ({
          id: r.id,
          text: r.text,
          createdAt: r.createdAt,
          done: r.done,
          createdBy: r.createdBy || commentAuthorName || (isModuleMode ? 'Laboratório' : 'Pátio'),
        }))
      );
    } catch {
      // mantém lista anterior em falha de rede
    } finally {
      setRemindersLoading(false);
    }
  }, [remindersScopeApi, commentAuthorName, isModuleMode]);

  const fetchRemindersRef = useRef(fetchReminders);
  fetchRemindersRef.current = fetchReminders;

  useEffect(() => {
    if (!isAppTabActive) return;
    fetchReminders();
  }, [fetchReminders, isAppTabActive]);

  /** Com aba visível: polling curto como antes (Realtime + isto = sensação “ao vivo”). */
  useEffect(() => {
    if (!isAppTabActive) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (isBudgetOpenRef.current) return;
      fetchRemindersRef.current();
    }, 12000);
    return () => window.clearInterval(id);
  }, [isAppTabActive]);

  const refreshCommentUnreadCounts = useCallback(async () => {
    try {
      const data = await getServiceOrderCommentUnreadCounts(orderType);
      setCommentUnreadByOrderId(data.counts);
      if (data.readerKey) setCommentReaderKey(data.readerKey);
    } catch {
      /* tabela pode ainda não existir */
    }
  }, [orderType]);

  const refreshCommentUnreadCountsRef = useRef(refreshCommentUnreadCounts);
  refreshCommentUnreadCountsRef.current = refreshCommentUnreadCounts;

  useEffect(() => {
    if (!isAppTabActive) return;
    void refreshCommentUnreadCounts();
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (isBudgetOpenRef.current) return;
      void refreshCommentUnreadCountsRef.current();
    }, selectedCard ? 3500 : 8000);
    return () => window.clearInterval(id);
  }, [isAppTabActive, refreshCommentUnreadCounts, selectedCard?.id]);

  const markSelectedCommentsRead = useCallback(
    async (orderId: string, opts?: { silent?: boolean }) => {
      if (!orderId) return;
      if (!opts?.silent) setMarkingCommentsReadId(orderId);
      try {
        await markServiceOrderCommentsRead(orderId);
        setCommentUnreadByOrderId((prev) => {
          if (!prev[orderId]) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
        });
      } catch (err) {
        if (!opts?.silent) {
          alert(err instanceof Error ? err.message : 'Erro ao marcar como lida.');
        }
      } finally {
        if (!opts?.silent) setMarkingCommentsReadId(null);
      }
    },
    []
  );

  /** Usuários sem acesso total: ao abrir o modal, marca comentários como lidos. */
  useEffect(() => {
    if (!selectedCard?.id) return;
    if (requiresExplicitCommentReadEffective) return;
    if (!(commentUnreadByOrderId[selectedCard.id] > 0)) return;
    void markSelectedCommentsRead(selectedCard.id, { silent: true });
  }, [
    selectedCard?.id,
    requiresExplicitCommentReadEffective,
    commentUnreadByOrderId,
    markSelectedCommentsRead,
  ]);

  useEffect(() => {
    if (isRemindersOpen) fetchReminders();
  }, [isRemindersOpen, fetchReminders]);

  /** Migra lembretes antigos do localStorage para a API (uma vez por chave). */
  useEffect(() => {
    const flag = `workshop-reminders-migrated-${remindersStorageKey}`;
    const lockKey = `workshop-reminders-migrate-lock-${remindersStorageKey}`;
    const run = async () => {
      if (typeof localStorage === 'undefined') return;
      if (localStorage.getItem(flag)) return;
      try {
        const server = await getWorkshopReminders(remindersScopeApi);
        const raw = localStorage.getItem(remindersStorageKey);
        if (server.length > 0) {
          if (raw) localStorage.removeItem(remindersStorageKey);
          localStorage.setItem(flag, '1');
          return;
        }
        if (!raw) {
          localStorage.setItem(flag, '1');
          return;
        }
        const parsed = JSON.parse(raw) as Reminder[];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          localStorage.setItem(flag, '1');
          return;
        }
        if (localStorage.getItem(lockKey)) return;
        localStorage.setItem(lockKey, '1');
        try {
          for (const r of parsed) {
            if (!r.text?.trim()) continue;
            const created = await createWorkshopReminder({
              scope: remindersScopeApi,
              text: r.text.trim(),
              createdBy: r.createdBy || commentAuthorName || 'Importado',
            });
            if (r.done) {
              await updateWorkshopReminderRemote(created.id, { scope: remindersScopeApi, done: true });
            }
          }
          localStorage.removeItem(remindersStorageKey);
          localStorage.setItem(flag, '1');
          await fetchReminders();
        } finally {
          localStorage.removeItem(lockKey);
        }
      } catch {
        // tenta de novo em outro carregamento se falhar
      }
    };
    run();
  }, [remindersStorageKey, remindersScopeApi, commentAuthorName, fetchReminders]);

  /** Sincroniza quando outra aba atualiza lembretes via API. */
  useEffect(() => {
    const onSync = (e: Event) => {
      const ce = e as CustomEvent<{ scope?: string }>;
      const scope = ce.detail?.scope;
      const mine: 'patio' | 'laboratorio' = orderType === 'module' ? 'laboratorio' : 'patio';
      if (scope && scope !== mine) return;
      fetchReminders();
    };
    window.addEventListener('workshop-reminders-updated', onSync);
    return () => window.removeEventListener('workshop-reminders-updated', onSync);
  }, [fetchReminders, orderType]);

  const syncOpenVehicleModalFromServer = React.useCallback(async () => {
    const id = selectedCardRef.current?.id;
    if (!id) return;
    // Evita refetch + setState em massa enquanto o usuário edita o orçamento (lab/pátio).
    if (isBudgetOpenRef.current) return;
    // Queixa em edição: não re-renderiza o modal gigante no Mac.
    if (isEditingDescRef.current) return;
    try {
      // Comentários primeiro: chat não espera fotos/orçamentos.
      const commentsPromise = getServiceOrderComments(id);
      const restPromise = Promise.all([
        getServiceOrderById(id),
        getServiceOrderPhotos(id),
        getServiceOrderBudgets(id),
      ]);

      void commentsPromise
        .then((comments) => {
          if (isBudgetOpenRef.current) return;
          if (selectedCardRef.current?.id !== id) return;
          const skipCommentsRefresh =
            !!newCommentRef.current.trim() ||
            !!editingActionIdRef.current ||
            sendingCommentRef.current;
          if (skipCommentsRefresh) return;
          const actions = (comments ?? []).map(commentToAction);
          setCardDetailsOrderId(id);
          setCardDetails((prev) => {
            const next = { actions, attachments: prev?.attachments ?? [] };
            vehicleCardDetailsCacheRef.current.set(id, {
              actions: cloneCachedActions(actions),
              attachments: cloneCachedAttachments(next.attachments),
            });
            return next;
          });
        })
        .catch(() => {});

      const [order, photos, budgets] = await restPromise;
      if (isBudgetOpenRef.current) return;
      if (selectedCardRef.current?.id !== id) return;
      setServiceOrderDetail(order);
      const listItem = serviceOrderDetailToListItem(order);
      const nameMap = buildTechnicianNameMap(systemTechnicians);
      const freshCard = orderToCard(listItem, nameMap, orderType);
      setSelectedCard((prev) => (prev?.id === id ? freshCard : prev));
      setCards((prev) => prev.map((c) => (c.id === id ? freshCard : c)));
      setAbsentCards((prev) => prev.map((c) => (c.id === id ? freshCard : c)));
      setExternalRepairCards((prev) => prev.map((c) => (c.id === id ? freshCard : c)));
      const nextAttachments = photos.map((p, i) => ({
        id: p.path || String(i),
        name: p.name,
        url: p.url,
        mimeType: attachmentMimeType(p.name),
        previews: [{ url: p.url, width: 200, height: 200 }],
      }));
      setCardDetails((prev) => ({
        actions: prev?.actions ?? [],
        attachments: nextAttachments,
      }));
      // Comentários podem ter chegado depois: aplica de novo se já resolvido.
      try {
        const comments = await commentsPromise;
        if (!isBudgetOpenRef.current && selectedCardRef.current?.id === id) {
          const skipCommentsRefresh =
            !!newCommentRef.current.trim() ||
            !!editingActionIdRef.current ||
            sendingCommentRef.current;
          if (!skipCommentsRefresh) {
            const actions = (comments ?? []).map(commentToAction);
            setCardDetailsOrderId(id);
            setCardDetails((prev) => {
              const next = {
                actions,
                attachments: prev?.attachments ?? nextAttachments,
              };
              vehicleCardDetailsCacheRef.current.set(id, {
                actions: cloneCachedActions(actions),
                attachments: cloneCachedAttachments(next.attachments),
              });
              return next;
            });
          }
        }
      } catch {
        /* already logged above */
      }
      setSavedBudgets(budgets);
      setViewingBudget((prev) => {
        if (!prev) return null;
        const next = budgets.find((b) => b.id === prev.id);
        return next ?? null;
      });
      void fetchReminders();
      void refreshCommentUnreadCountsRef.current();
    } catch (e) {
      console.error("syncOpenVehicleModalFromServer", e);
    }
  }, [orderType, systemTechnicians, fetchReminders]);

  useServiceOrderLiveSync(selectedCard?.id ?? null, syncOpenVehicleModalFromServer, {
    enabled: !!selectedCard,
    subscribeWorkshopReminders: false,
    /** Comentários/recibos: poll curto se Realtime falhar. */
    fallbackPollMs: 4_000,
    debounceMs: 150,
    realtimeCustomerId: serviceOrderDetail?.customer_id,
    realtimeWorkshopId: serviceOrderDetail?.workshop_id,
  });

  /** Após fechar o orçamento, aplica um sync que ficou em espera (Realtime/poll). */
  const wasBudgetOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasBudgetOpenRef.current;
    wasBudgetOpenRef.current = isBudgetOpen;
    if (!wasOpen || isBudgetOpen) return;
    if (!selectedCard?.id) return;
    void syncOpenVehicleModalFromServer();
  }, [isBudgetOpen, selectedCard?.id, syncOpenVehicleModalFromServer]);

  const syncHistoryDetailFromServer = React.useCallback(async () => {
    const card = selectedHistoryCardRef.current;
    if (!card?.id) return;
    try {
      const [order, photos, comments, budgets] = await Promise.all([
        getServiceOrderById(card.id),
        getServiceOrderPhotos(card.id),
        getServiceOrderComments(card.id),
        getServiceOrderBudgets(card.id),
      ]);
      setHistoryServiceOrderDetail(order);
      setHistorySavedBudgets(budgets);
      setHistoryCardDetails({
        actions: (comments ?? []).map(commentToAction),
        attachments: photos.map((p, i) => {
          const mime = attachmentMimeType(p.name);
          const isPdf = mime === 'application/pdf' || p.url.toLowerCase().endsWith('.pdf');
          return {
            id: p.path || String(i),
            name: p.name,
            url: p.url,
            mimeType: mime,
            previews: isPdf ? [] : [{ url: p.url, width: 200, height: 200 }],
          };
        }),
      });
    } catch (e) {
      console.error('syncHistoryDetailFromServer', e);
    }
  }, []);

  useServiceOrderLiveSync(
    selectedHistoryCard && isHistoryOpen ? selectedHistoryCard.id : null,
    syncHistoryDetailFromServer,
    {
      enabled: !!selectedHistoryCard && isHistoryOpen,
      subscribeWorkshopReminders: false,
      realtimeCustomerId: historyServiceOrderDetail?.customer_id,
      realtimeWorkshopId: historyServiceOrderDetail?.workshop_id,
    }
  );

  // --- Attachment States ---
  const [isUploading, setIsUploading] = useState(false);
  const [photoAlbumsRefreshKey, setPhotoAlbumsRefreshKey] = useState(0);
  const [activePhotoFolderTarget, setActivePhotoFolderTarget] = useState<{
    folderId?: string;
    folderSlug?: string;
  } | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  /** Câmera nativa do dispositivo (`capture` no input). */
  const cameraInputRef = useRef<HTMLInputElement>(null);
  /** Seletor de documentos/arquivos (sem imagens — galeria fica no outro input). */
  const filesInputRef = useRef<HTMLInputElement>(null);

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  /** Nome opcional ao enviar foto tirada na câmera (modal de prévia). */
  const [photoUploadLabel, setPhotoUploadLabel] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Quilometragem editável no modal do veículo
  const [mileageEditValue, setMileageEditValue] = useState('');
  const [lastSavedMileage, setLastSavedMileage] = useState('');
  const [savingMileage, setSavingMileage] = useState(false);
  const [mileageSavedMessage, setMileageSavedMessage] = useState(false);

  // Data de entrega editável no modal do veículo
  const [deliveryDateEditValue, setDeliveryDateEditValue] = useState('');
  const [lastSavedDeliveryDate, setLastSavedDeliveryDate] = useState('');
  const [savingDeliveryDate, setSavingDeliveryDate] = useState(false);
  const [deliveryDateSavedMessage, setDeliveryDateSavedMessage] = useState(false);

  // Observações internas do veículo (modal Pátio) — lista serializada em vehicle_observations
  const [savingVehicleObservations, setSavingVehicleObservations] = useState(false);

  // Modal editar nome do veículo / placa
  const [isVehicleEditOpen, setIsVehicleEditOpen] = useState(false);
  const [isDeleteVehicleOpen, setIsDeleteVehicleOpen] = useState(false);
  const [isPurgeArchivedOsOpen, setIsPurgeArchivedOsOpen] = useState(false);
  const [deleteVehiclePassword, setDeleteVehiclePassword] = useState('');
  const [deleteVehiclePasswordReadonly, setDeleteVehiclePasswordReadonly] = useState(true);
  const [deleteVehicleSaving, setDeleteVehicleSaving] = useState(false);
  const [deleteVehicleError, setDeleteVehicleError] = useState<string | null>(null);
  const deleteVehiclePasswordInputRef = useRef<HTMLInputElement>(null);
  const [purgeArchivedPassword, setPurgeArchivedPassword] = useState('');
  const [purgeArchivedPasswordReadonly, setPurgeArchivedPasswordReadonly] = useState(true);
  const purgeArchivedPasswordInputRef = useRef<HTMLInputElement>(null);
  const [purgeArchivedSaving, setPurgeArchivedSaving] = useState(false);
  const [purgeArchivedError, setPurgeArchivedError] = useState<string | null>(null);
  /** Em OS arquivada o `can()` bloqueia tudo — exclusão permanente usa a permissão bruta. */
  const canPurgeArchivedOs =
    patioPermissions === undefined ? true : patioPermissions.canDeleteCards === true;
  const [vehicleEditModel, setVehicleEditModel] = useState('');
  const [vehicleEditPlate, setVehicleEditPlate] = useState('');
  const [savingVehicleEdit, setSavingVehicleEdit] = useState(false);
  const vehicleEditPresence = useModalExitPresence(
    isVehicleEditOpen && !!selectedCard && patioPortalsVisible
  );

  /** Busca por placa no Pátio (cards ativos) + consulta PlacaFipe se não houver OS local. */
  const [patioPlateSearchInput, setPatioPlateSearchInput] = useState('');
  const [patioPlateSearchLoading, setPatioPlateSearchLoading] = useState(false);
  const [patioPlateSearchMessage, setPatioPlateSearchMessage] = useState<string | null>(null);
  const [patioPlateSearchInPatioCards, setPatioPlateSearchInPatioCards] = useState<TrelloCard[]>([]);
  const [patioPlateSearchApiInfo, setPatioPlateSearchApiInfo] = useState<PlacaFipeLookupResult | null>(null);
  const [isPatioPlateSearchModalOpen, setIsPatioPlateSearchModalOpen] = useState(false);
  const patioPlateSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDeleteVehicleOpen) {
      setDeleteVehiclePasswordReadonly(true);
      return;
    }
    setDeleteVehiclePassword('');
  }, [isDeleteVehicleOpen]);

  useLayoutEffect(() => {
    if (!isDeleteVehicleOpen) return;
    const input = deleteVehiclePasswordInputRef.current;
    if (!input) return;
    // Libera o campo na hora para o primeiro caractere não se perder no readOnly do anti-preenchimento.
    input.readOnly = false;
    setDeleteVehiclePasswordReadonly(false);
    input.focus({ preventScroll: true });
  }, [isDeleteVehicleOpen]);

  useEffect(() => {
    if (!isPurgeArchivedOsOpen) {
      setPurgeArchivedPasswordReadonly(true);
      return;
    }
    setPurgeArchivedPassword('');
  }, [isPurgeArchivedOsOpen]);

  useLayoutEffect(() => {
    if (!isPurgeArchivedOsOpen) return;
    const input = purgeArchivedPasswordInputRef.current;
    if (!input) return;
    input.readOnly = false;
    setPurgeArchivedPasswordReadonly(false);
    input.focus({ preventScroll: true });
  }, [isPurgeArchivedOsOpen]);

  const closeDeleteVehicleModal = useCallback(() => {
    setIsDeleteVehicleOpen(false);
    setDeleteVehiclePassword('');
    setDeleteVehiclePasswordReadonly(true);
    setDeleteVehicleError(null);
  }, []);

  const closePurgeArchivedOsModal = useCallback(() => {
    if (purgeArchivedSaving) return;
    setIsPurgeArchivedOsOpen(false);
    setPurgeArchivedPassword('');
    setPurgeArchivedPasswordReadonly(true);
    setPurgeArchivedError(null);
  }, [purgeArchivedSaving]);

  const closePatioPlateSearchModal = useCallback(() => {
    setIsPatioPlateSearchModalOpen(false);
    setPatioPlateSearchMessage(null);
    setPatioPlateSearchInPatioCards([]);
    setPatioPlateSearchApiInfo(null);
    setPatioPlateSearchLoading(false);
  }, []);

  // Helper para normalizar texto (remover acentos e lowercase) para comparações seguras
  const normalizeText = (text: string) => {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, "");
  };

  const handlePatioPlateSearch = useCallback(async () => {
    if (isModuleMode) return;
    const norm = normalizePatioPlate(patioPlateSearchInput);
    setPatioPlateSearchApiInfo(null);
    setPatioPlateSearchInPatioCards([]);
    if (norm.length < 7) {
      setPatioPlateSearchMessage('Informe a placa completa (mín. 7 caracteres).');
      return;
    }
    setPatioPlateSearchLoading(true);
    setPatioPlateSearchMessage(null);
    try {
      const matches = cards.filter((c) => {
        const parts = parsePatioCardTitle(c.name);
        return brazilianPlatesMatch(parts.plateOrModule || '', norm);
      });
      if (matches.length > 0) {
        setPatioPlateSearchInPatioCards(matches);
        setPatioPlateSearchMessage(
          matches.length === 1
            ? 'Este veículo já está cadastrado no Pátio.'
            : `Existem ${matches.length} ordens ativas com esta placa no Pátio.`
        );
        return;
      }
      const api = await consultPlacaFipe(norm);
      setPatioPlateSearchApiInfo(api);
      setPatioPlateSearchMessage(null);
    } catch (e) {
      setPatioPlateSearchMessage(e instanceof Error ? e.message : 'Erro ao consultar a placa.');
    } finally {
      setPatioPlateSearchLoading(false);
    }
  }, [cards, isModuleMode, patioPlateSearchInput]);

  useEffect(() => {
    if (!isPatioPlateSearchModalOpen) return;
    const id = window.requestAnimationFrame(() => patioPlateSearchInputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [isPatioPlateSearchModalOpen]);

  /** Evita corridas: várias chamadas em paralelo (Realtime + poll 15s + carga inicial) podiam aplicar respostas fora de ordem e “sumir” cards. */
  const patioBoardFetchChainRef = useRef(Promise.resolve());
  /** Já carregou o quadro pelo menos uma vez nesta montagem (keep-alive): revisita usa refresh silencioso. */
  const hasLoadedBoardOnceRef = useRef(false);

  const fetchDataImpl = async (isBackground = false) => {
    // Evita setState em massa no quadro enquanto o usuário digita o orçamento (PC trava).
    if (isBackground && isBudgetOpenRef.current) return;
    if (!isBackground) {
      setError(null);
      setInitialLoading(true);
    }
    try {
      const fetchOrders = isBackground
        ? getServiceOrders(undefined, orderType)
        : getServiceOrdersWarm(undefined, orderType);
      const [orders, technicians] = await Promise.all([
        fetchOrders,
        getSystemUserTechniciansWarm().catch(() => [] as SystemUserTechnician[]),
      ]);
      setSystemTechnicians(technicians);
      setLists(boardListsFromStages(boardStages));
      const nameMap = buildTechnicianNameMap(technicians);
      const onlyActive = orders.filter((o) => o.status !== 'CANCELLED');
      // Módulos em conserto externo saem do quadro/bancada e vão para a aba dedicada.
      const externalRepairOrders =
        flowKind === 'module'
          ? onlyActive.filter((o) => o.status === EXTERNAL_REPAIR_STATUS)
          : [];
      const boardOrders =
        flowKind === 'module'
          ? onlyActive.filter((o) => o.status !== EXTERNAL_REPAIR_STATUS)
          : onlyActive;
      // Veículos em Saída Temporária saem do quadro principal (só no fluxo veículo).
      const absentOrders =
        flowKind === 'vehicle'
          ? boardOrders.filter((o) => o.temporarily_absent === true)
          : [];
      const presentOrders =
        flowKind === 'vehicle'
          ? boardOrders.filter((o) => o.temporarily_absent !== true)
          : boardOrders;
      const byId = new Map<string, TrelloCard>();
      for (const o of presentOrders) {
        const row: ServiceOrderListItem = {
          ...o,
          status: normalizeStatusForFlow(o.status, flowKind),
        };
        const card = orderToCard(row, nameMap, orderType);
        byId.set(card.id, card);
      }
      const nextBoardCards = [...byId.values()].sort(
        (a, b) => new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime()
      );
      const nextAbsentCards = absentOrders
        .map((o) => {
          const row: ServiceOrderListItem = {
            ...o,
            status: normalizeStatusForFlow(o.status, flowKind),
          };
          return orderToCard(row, nameMap, orderType);
        })
        .sort((a, b) => new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime());
      const movingId = stageChangingCardIdRef.current;
      const mergedBoardCards =
        movingId
          ? nextBoardCards.map((c) => {
              if (c.id !== movingId) return c;
              const local = cardsRef.current.find((x) => x.id === movingId);
              if (!local || local.idList === c.idList) return c;
              // Mantém a etapa otimista até o PUT concluir.
              return {
                ...c,
                idList: local.idList,
                garantiaTag: local.garantiaTag,
                dateLastActivity: local.dateLastActivity,
              };
            })
          : nextBoardCards;
      const nextExternalCards = externalRepairOrders
        .map((o) =>
          orderToCard({ ...o, status: EXTERNAL_REPAIR_STATUS } as ServiceOrderListItem, nameMap, orderType)
        )
        .sort((a, b) => new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime());
      setCards(mergedBoardCards);
      setAbsentCards(nextAbsentCards);
      setExternalRepairCards(nextExternalCards);
      setAllMembers([]);
      setError(null);

      // Mantém o modal aberto alinhado ao quadro (etapa/status) sem fechar/reabrir.
      const openId = selectedCardRef.current?.id;
      if (openId) {
        const fresh =
          mergedBoardCards.find((c) => c.id === openId) ??
          nextAbsentCards.find((c) => c.id === openId) ??
          nextExternalCards.find((c) => c.id === openId) ??
          null;
        if (fresh) {
          setSelectedCard((prev) => {
            if (!prev || prev.id !== openId) return prev;
            if (
              prev.idList === fresh.idList &&
              prev.garantiaTag === fresh.garantiaTag &&
              prev.temporarilyAbsent === fresh.temporarilyAbsent &&
              prev.dateLastActivity === fresh.dateLastActivity &&
              prev.benchSlot === fresh.benchSlot &&
              prev.benchQueuedAt === fresh.benchQueuedAt
            ) {
              return prev;
            }
            return fresh;
          });
          setServiceOrderDetail((prev) => {
            if (!prev || prev.id !== openId) return prev;
            if (String(prev.status) === String(fresh.idList)) return prev;
            return { ...prev, status: fresh.idList as ServiceOrderStatus };
          });
        }
      }
      hasLoadedBoardOnceRef.current = true;
    } catch (err: any) {
      if (!isBackground) setError(err?.message ?? 'Erro ao carregar ordens.');
      else console.error('Erro na sincronização:', err);
    } finally {
      if (!isBackground) setInitialLoading(false);
    }
  };

  const fetchData = (isBackground = false) => {
    patioBoardFetchChainRef.current = patioBoardFetchChainRef.current
      .then(() => fetchDataImpl(isBackground))
      .catch(() => {});
  };

  const fetchDataRef = useRef(fetchData);
  fetchDataRef.current = fetchData;

  /** O encaixe espera o card já no quadro. Atualiza com a mesma carga de fundo da revisita, sem atrasar a troca de aba. */
  useEffect(() => {
    if (isModuleMode) return;
    const refreshForArrival = () => {
      void fetchDataRef.current(true);
    };
    window.addEventListener('rda-patio-board-refresh', refreshForArrival);
    return () => window.removeEventListener('rda-patio-board-refresh', refreshForArrival);
  }, [isModuleMode]);

  /** Bancada: mover manualmente uma OS de módulo para um compartimento (ou liberar com null). */
  const handleBenchMove = useCallback(async (cardId: string, slot: number | null) => {
    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              benchSlot: slot,
              benchQueuedAt: slot != null ? null : c.benchQueuedAt,
              ...(slot != null ? { oficinaShelf: null } : {}),
            }
          : c
      )
    );
    try {
      await updateServiceOrderBenchSlot(cardId, slot);
      if (selectedCard?.id === cardId) {
        setSelectedCard((c) =>
          c
            ? {
                ...c,
                benchSlot: slot,
                benchQueuedAt: slot != null ? null : c.benchQueuedAt,
                ...(slot != null ? { oficinaShelf: null } : {}),
              }
            : c
        );
        setServiceOrderDetail((d) =>
          d
            ? {
                ...d,
                bench_slot: slot,
                bench_slot_at: slot != null ? new Date().toISOString() : null,
                bench_queued_at: slot != null ? null : d.bench_queued_at,
                ...(slot != null ? { oficina_shelf: null } : {}),
              }
            : d
        );
      }
    } catch (err: any) {
      window.alert(err?.message ?? 'Falha ao mover o compartimento.');
    } finally {
      fetchDataRef.current(true);
    }
  }, [selectedCard?.id]);

  const unassignedBenchCount = useMemo(
    () =>
      cards.filter(
        (c) =>
          c.benchSlot == null &&
          !c.benchQueuedAt &&
          statusUsesBench(c.idList)
      ).length,
    [cards]
  );

  const benchQueueCount = useMemo(
    () => cards.filter((c) => c.benchQueuedAt && c.benchSlot == null).length,
    [cards]
  );

  const occupiedBenchSlotsForEditor = useMemo(() => {
    const occupied: number[] = [];
    for (const c of cards) {
      if (c.id === selectedCard?.id) continue;
      if (typeof c.benchSlot === 'number') occupied.push(c.benchSlot);
    }
    return occupied;
  }, [cards, selectedCard?.id]);

  const handleBenchSlotFromDetail = useCallback(
    async (slot: number | null) => {
      if (!selectedCard) return;
      setBenchSlotSaving(true);
      try {
        await handleBenchMove(selectedCard.id, slot);
      } finally {
        setBenchSlotSaving(false);
      }
    },
    [selectedCard, handleBenchMove]
  );

  const occupiedOficinaShelvesForEditor = useMemo(() => {
    const occupied: string[] = [];
    for (const c of cards) {
      if (c.id === selectedCard?.id) continue;
      const letter =
        typeof c.oficinaShelf === 'string' ? c.oficinaShelf.trim().toUpperCase() : '';
      if (/^[A-X]$/.test(letter)) occupied.push(letter);
    }
    return occupied;
  }, [cards, selectedCard?.id]);

  const handleOficinaShelfFromDetail = useCallback(
    async (letter: string | null) => {
      if (!selectedCard) return;
      const cardId = selectedCard.id;
      const normalized =
        letter == null || letter === ''
          ? null
          : /^[A-Xa-x]$/.test(letter.trim())
            ? letter.trim().toUpperCase()
            : null;
      setCards((prev) =>
        prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                oficinaShelf: normalized,
                ...(normalized ? { benchQueuedAt: null } : {}),
              }
            : c
        )
      );
      setSelectedCard((c) =>
        c
          ? {
              ...c,
              oficinaShelf: normalized,
              ...(normalized ? { benchQueuedAt: null } : {}),
            }
          : c
      );
      setServiceOrderDetail((d) =>
        d
          ? {
              ...d,
              oficina_shelf: normalized,
              ...(normalized ? { bench_queued_at: null } : {}),
            }
          : d
      );
      setBenchSlotSaving(true);
      try {
        await updateServiceOrderOficinaShelf(cardId, normalized);
      } catch (err: unknown) {
        window.alert(err instanceof Error ? err.message : 'Falha ao salvar localização da oficina.');
        fetchDataRef.current(true);
      } finally {
        setBenchSlotSaving(false);
      }
    },
    [selectedCard]
  );

  useEffect(() => {
    if (!isModuleMode || !selectedCard?.id) {
      setLocationMoves([]);
      return;
    }
    let cancelled = false;
    void getServiceOrderLocationMoves(selectedCard.id)
      .then((rows) => {
        if (!cancelled) setLocationMoves(rows);
      })
      .catch(() => {
        if (!cancelled) setLocationMoves([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isModuleMode, selectedCard?.id, serviceOrderDetail?.oficina_shelf, serviceOrderDetail?.bench_slot]);

  /** Lista PC: troca Oficina ↔ Laboratório (usa Saída/Retorno com auto-atribuição). */
  const handleListaLocationChange = useCallback(
    async (card: TrelloCard, target: LabListaUiLocation) => {
      const loc = resolveLabLocation(card);
      const currentUi: LabListaUiLocation | null =
        loc.kind === 'oficina'
          ? 'oficina'
          : loc.kind === 'deposito' || loc.kind === 'fila'
            ? 'laboratorio'
            : null;
      if (currentUi === target) return;

      const actorName =
        actorOptions?.actorDisplayName ||
        actorOptions?.actorTechnicianName ||
        (actorOptions?.actor === 'admin' ? 'Admin' : null);
      const actorUserId =
        actorOptions?.actor === 'technician' ? actorOptions.actorTechnicianSlug ?? null : null;
      const needsForce =
        (target === 'laboratorio' && loc.kind !== 'oficina') ||
        (target === 'oficina' && loc.kind !== 'deposito' && loc.kind !== 'fila');

      setLocationChangingCardId(card.id);
      try {
        const result =
          target === 'laboratorio'
            ? await registerOficinaSaida(card.id, {
                actorName,
                actorUserId,
                force: needsForce,
              })
            : await registerOficinaRetorno(card.id, {
                actorName,
                actorUserId,
                force: needsForce,
              });
        const nextShelf =
          typeof (result as { oficina_shelf?: string | null }).oficina_shelf === 'string'
            ? (result as { oficina_shelf: string }).oficina_shelf
            : null;
        const nextSlot =
          typeof (result as { bench_slot?: number | null }).bench_slot === 'number'
            ? (result as { bench_slot: number }).bench_slot
            : null;
        const nextQueued =
          typeof (result as { bench_queued_at?: string | null }).bench_queued_at === 'string' &&
          (result as { bench_queued_at: string }).bench_queued_at
            ? (result as { bench_queued_at: string }).bench_queued_at
            : null;
        setCards((prev) =>
          prev.map((c) =>
            c.id === card.id
              ? {
                  ...c,
                  oficinaShelf: nextShelf,
                  benchSlot: nextSlot,
                  benchQueuedAt: nextQueued,
                }
              : c
          )
        );
        if (selectedCardRef.current?.id === card.id) {
          setSelectedCard((c) =>
            c
              ? {
                  ...c,
                  oficinaShelf: nextShelf,
                  benchSlot: nextSlot,
                  benchQueuedAt: nextQueued,
                }
              : c
          );
          setServiceOrderDetail((d) =>
            d
              ? {
                  ...d,
                  oficina_shelf: nextShelf,
                  bench_slot: nextSlot,
                  bench_queued_at: nextQueued,
                  bench_slot_at: nextSlot != null ? new Date().toISOString() : null,
                }
              : d
          );
        }
        void fetchDataRef.current(true);
      } catch (err: unknown) {
        window.alert(
          err instanceof Error ? err.message : 'Falha ao alterar a localização da peça.'
        );
        fetchDataRef.current(true);
      } finally {
        setLocationChangingCardId(null);
      }
    },
    [actorOptions]
  );

  const handleBenchPanelToggle = useCallback(() => {
    setBenchPanelOpen((prev) => !prev);
  }, []);

  const handleOpenBenchPanelFromQueue = useCallback(() => {
    setBenchPanelOpen(true);
  }, []);

  /** Retrato/paisagem: matchMedia falha ou “pisca” em alguns móveis ao rotacionar; debounce + dimensões evita zoom errado e sumiço de camada (WebKit). Após orientação, um refresh em fila re-alinha os dados. */
  const patioOrientationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const patioPostOrientFetchAtRef = useRef(0);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const computePortrait = () =>
      window.matchMedia('(orientation: portrait)').matches ||
      (window.innerWidth > 0 && window.innerHeight > window.innerWidth + 2);
    const applyPortrait = () => {
      setIsPortraitOrientation(computePortrait());
    };
    const debouncedPortrait = () => {
      if (patioOrientationDebounceRef.current) clearTimeout(patioOrientationDebounceRef.current);
      patioOrientationDebounceRef.current = setTimeout(() => {
        patioOrientationDebounceRef.current = null;
        applyPortrait();
      }, 140);
    };
    const onOrientationChange = () => {
      debouncedPortrait();
      window.setTimeout(() => {
        applyPortrait();
        const now = Date.now();
        if (now - patioPostOrientFetchAtRef.current < 900) return;
        patioPostOrientFetchAtRef.current = now;
        if (isAppTabActiveRef.current && document.visibilityState === 'visible') {
          fetchDataRef.current(true);
        }
      }, 280);
    };
    applyPortrait();
    window.addEventListener('orientationchange', onOrientationChange);
    window.addEventListener('resize', debouncedPortrait);
    return () => {
      if (patioOrientationDebounceRef.current) clearTimeout(patioOrientationDebounceRef.current);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.removeEventListener('resize', debouncedPortrait);
    };
  }, []);

  // Realtime do quadro enquanto a view está montada (keep-alive), não só com a aba focada.
  usePatioBoardLiveSync({
    orderType,
    enabled: true,
    onBoardRefresh: () => fetchDataRef.current(true),
    onRemindersRefresh: () => fetchRemindersRef.current(),
  });

  useEffect(() => {
    if (selectedCard) {
      const km = selectedCard.mileageKm ?? '';
      setMileageEditValue(km);
      setLastSavedMileage(km);
      setMileageSavedMessage(false);
      const dd = selectedCard.deliveryDate ?? '';
      setDeliveryDateEditValue(dd);
      setLastSavedDeliveryDate(dd);
      setDeliveryDateSavedMessage(false);
    }
  }, [selectedCard?.id, selectedCard?.mileageKm, selectedCard?.deliveryDate]);

  /** Etapa do modal acompanha o card (Realtime/quadro) mesmo se o detail estiver defasado. */
  useEffect(() => {
    if (!selectedCard?.id || !serviceOrderDetail?.id) return;
    if (selectedCard.id !== serviceOrderDetail.id) return;
    if (String(serviceOrderDetail.status) === String(selectedCard.idList)) return;
    setServiceOrderDetail((prev) =>
      prev?.id === selectedCard.id
        ? { ...prev, status: selectedCard.idList as ServiceOrderStatus }
        : prev
    );
  }, [selectedCard?.id, selectedCard?.idList, serviceOrderDetail?.id, serviceOrderDetail?.status]);

  useEffect(() => {
    onActiveCardsCountChange?.(cards.length);
  }, [cards.length, onActiveCardsCountChange]);

  // Abrir modal ao escanear QR / notificação (navegação externa)
  useEffect(() => {
    if (!openServiceOrderIdProp) return;

    // Novo scan USB (mesmo id ou outro): libera o pedido para abrir de novo.
    if (
      openServiceOrderScanToken > 0 &&
      openServiceOrderScanToken !== lastOpenServiceOrderScanTokenRef.current
    ) {
      lastOpenServiceOrderScanTokenRef.current = openServiceOrderScanToken;
      openServiceOrderHandledRef.current = false;
    }

    if (openServiceOrderHandledRef.current) return;
    // Espera a 1ª carga do quadro para não descartar o id cedo demais.
    if (initialLoading) return;

    const card =
      cards.find((c) => c.id === openServiceOrderIdProp) ??
      absentCards.find((c) => c.id === openServiceOrderIdProp) ??
      externalRepairCards.find((c) => c.id === openServiceOrderIdProp) ??
      null;

    if (card) {
      setSelectedHistoryCard(null);
      setViewingArchivedOs(false);
      viewingArchivedOsRef.current = false;
      if (!isModuleMode && card.temporarilyAbsent) setAbsentBoardOpen(true);
      setSelectedCard(card);
      // Sem seção para rolar: libera o pedido já (senão o id fica preso no pai e cada refresh da lista reabre o modal).
      if (!openServiceOrderSection) {
        openServiceOrderHandledRef.current = true;
        onOpenServiceOrderHandled?.();
      }
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const detail = await getServiceOrderById(openServiceOrderIdProp);
        if (cancelled) return;
        // Scan de etiqueta do lab: se a OS for de outro tipo, libera o pedido neste quadro.
        if (detail.order_type && detail.order_type !== orderType) {
          openServiceOrderHandledRef.current = true;
          onOpenServiceOrderHandled?.();
          return;
        }
        const listItem = serviceOrderDetailToListItem(detail);
        const nameMap = buildTechnicianNameMap(systemTechnicians);
        const nextCard = orderToCard(
          {
            ...listItem,
            status: normalizeStatusForFlow(listItem.status, flowKind),
          },
          nameMap,
          orderType
        );
        // OS arquivada: abre o modal completo em leitura (tema de inativa), sem desarquivar.
        if (detail.status === CANCELLED_STATUS || listItem.status === CANCELLED_STATUS) {
          handleOpenHistoryCardDetails(nextCard);
          openServiceOrderHandledRef.current = true;
          onOpenServiceOrderHandled?.();
          return;
        }
        setSelectedHistoryCard(null);
        setViewingArchivedOs(false);
        viewingArchivedOsRef.current = false;
        if (!isModuleMode && nextCard.temporarilyAbsent) setAbsentBoardOpen(true);
        setSelectedCard(nextCard);
        if (!openServiceOrderSection) {
          openServiceOrderHandledRef.current = true;
          onOpenServiceOrderHandled?.();
        }
      } catch {
        if (cancelled) return;
        openServiceOrderHandledRef.current = true;
        onOpenServiceOrderHandled?.();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    openServiceOrderIdProp,
    openServiceOrderScanToken,
    cards,
    absentCards,
    externalRepairCards,
    initialLoading,
    onOpenServiceOrderHandled,
    openServiceOrderSection,
    orderType,
    flowKind,
    isModuleMode,
    systemTechnicians,
  ]);

  // Rolar à seção (comentários, orçamentos, queixa) após abrir o modal e carregar detalhes
  useEffect(() => {
    if (!selectedCard || !openServiceOrderSection || selectedCard.id !== openServiceOrderIdProp) return;
    if (openServiceOrderHandledRef.current) return;
    const scrollToSection = () => {
      const ref = openServiceOrderSection === 'comments' ? commentsSectionRef : openServiceOrderSection === 'budgets' ? budgetsSectionRef : descriptionSectionRef;
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (openServiceOrderSection === 'budgets' && openBudgetIdAfterLoad) {
        return;
      }
      openServiceOrderHandledRef.current = true;
      onOpenServiceOrderHandled?.();
    };
    if (openServiceOrderSection === 'comments' || openServiceOrderSection === 'budgets') {
      if (openServiceOrderSection === 'budgets') setPcOsModalTab('orcamentos');
      if (!loadingDetails) setTimeout(scrollToSection, 150);
    } else {
      setTimeout(scrollToSection, 300);
    }
  }, [selectedCard?.id, openServiceOrderSection, openServiceOrderIdProp, loadingDetails, onOpenServiceOrderHandled, openBudgetIdAfterLoad]);

  useEffect(() => {
    if (!openBudgetIdAfterLoad || !selectedCard || loadingDetails) return;
    if (selectedCard.id !== openServiceOrderIdProp) return;
    const b = savedBudgets.find((x) => x.id === openBudgetIdAfterLoad);
    if (b) {
      setViewingBudget(b);
      setConferenceBudgetId(b.id);
    }
    openServiceOrderHandledRef.current = true;
    onOpenServiceOrderHandled?.();
  }, [
    openBudgetIdAfterLoad,
    selectedCard?.id,
    savedBudgets,
    loadingDetails,
    openServiceOrderIdProp,
    onOpenServiceOrderHandled,
  ]);

  useEffect(() => {
    if (!openServiceOrderIdProp) openServiceOrderHandledRef.current = false;
  }, [openServiceOrderIdProp]);

  /** Comentários só desta OS — nunca reaproveita lista de outro veículo aberta antes. */
  const openModalCommentActions = useMemo(() => {
    if (!selectedCard?.id || cardDetailsOrderId !== selectedCard.id) return [];
    return cardDetails?.actions ?? [];
  }, [selectedCard?.id, cardDetailsOrderId, cardDetails?.actions]);
  const openModalCommentsReady =
    !!selectedCard?.id && cardDetailsOrderId === selectedCard.id && !loadingComments;

  // Manter a última mensagem visível: rolar ao fim ao carregar comentários ou ao enviar novo
  useEffect(() => {
    if (!openModalCommentsReady || !openModalCommentActions.length) return;
    const el = commentsListRef.current;
    if (!el) return;
    const scrollToBottom = () => {
      el.scrollTop = el.scrollHeight;
    };
    requestAnimationFrame(() => requestAnimationFrame(scrollToBottom));
  }, [selectedCard?.id, openModalCommentsReady, openModalCommentActions.length]);

  // Roda/trackpad no chat: captura não-passiva para o aside não engolir o gesto.
  useEffect(() => {
    const el = commentsListRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 1) return;
      const next = Math.min(maxScroll, Math.max(0, el.scrollTop + e.deltaY));
      const canMove =
        next !== el.scrollTop ||
        (e.deltaY < 0 && el.scrollTop > 0) ||
        (e.deltaY > 0 && el.scrollTop < maxScroll - 0.5);
      if (!canMove) return;
      e.preventDefault();
      e.stopPropagation();
      el.scrollTop = next;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [selectedCard?.id, openModalCommentsReady]);

  // PC: wheel só na ficha (fundo travado — não encaminha para o scroll da página).
  useEffect(() => {
    if (!isPatioPcModal || !isDadosFichaExpanded) return;
    const el = customerFichaScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented) return;
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 1) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const next = Math.min(maxScroll, Math.max(0, el.scrollTop + e.deltaY));
      e.preventDefault();
      e.stopPropagation();
      el.scrollTop = next;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isPatioPcModal, isDadosFichaExpanded, selectedCard?.id]);

  // Qualquer digitação na ficha aberta marca dirty (não sobrescrever no upgrade placeholder→real).
  useEffect(() => {
    if (!isDadosFichaExpanded) return;
    const root = customerFichaScrollRef.current ?? customerDataSectionRef.current;
    if (!root) return;
    const onInput = () => {
      editFichaDirtyRef.current = true;
    };
    root.addEventListener('input', onInput);
    return () => root.removeEventListener('input', onInput);
  }, [isDadosFichaExpanded, isPatioPcModal]);

  /** Pré-aquece cache de comentários ao passar o mouse no card (abertura mais rápida). */
  const prefetchVehicleComments = useCallback((orderId: string) => {
    if (!orderId) return;
    const cached = vehicleCardDetailsCacheRef.current.get(orderId);
    if ((cached?.actions?.length ?? 0) > 0) return;
    void getServiceOrderComments(orderId)
      .then((comments) => {
        const actions = (comments ?? []).map(commentToAction);
        const prev = vehicleCardDetailsCacheRef.current.get(orderId);
        vehicleCardDetailsCacheRef.current.set(orderId, {
          actions: cloneCachedActions(actions),
          attachments: prev ? cloneCachedAttachments(prev.attachments) : [],
        });
        if (selectedCardRef.current?.id === orderId) {
          setCardDetailsOrderId(orderId);
          setCardDetails((cur) => ({
            actions,
            attachments: cur?.attachments ?? prev?.attachments ?? [],
          }));
          setLoadingComments(false);
        }
      })
      .catch(() => {});
  }, []);

  const openVehicleCard = useCallback(
    (card: TrelloCard) => {
      prefetchVehicleComments(card.id);
      setViewingArchivedOs(false);
      viewingArchivedOsRef.current = false;
      // Smartphone: abertura em transição para não bloquear o toque / scroll do quadro.
      if (isSmartphone) {
        startTransition(() => setSelectedCard(card));
      } else {
        setSelectedCard(card);
      }
    },
    [prefetchVehicleComments, isSmartphone]
  );

  useEffect(() => {
    if (!selectedCard?.id || loadingDetails || !cardDetails) return;
    // Só cacheia se o estado ainda for desta OS (evita gravar comentários de outro veículo).
    if (cardDetailsOrderId !== selectedCard.id) return;
    vehicleCardDetailsCacheRef.current.set(selectedCard.id, {
      actions: cloneCachedActions(cardDetails.actions),
      attachments: cloneCachedAttachments(cardDetails.attachments),
    });
  }, [selectedCard?.id, loadingDetails, cardDetails, cardDetailsOrderId]);

  /**
   * Antes do paint: troca comentários para o cache desta OS (ou vazio).
   * Sem isso, um frame ainda mostra comentários do veículo anterior.
   */
  useLayoutEffect(() => {
    const id = selectedCard?.id ?? null;
    if (!id) {
      setCardDetails(null);
      setCardDetailsOrderId(null);
      setLoadingComments(false);
      return;
    }
    const cached = vehicleCardDetailsCacheRef.current.get(id);
    const hasCachedComments = (cached?.actions?.length ?? 0) > 0;
    setCardDetailsOrderId(id);
    setCardDetails(
      cached
        ? {
            actions: cloneCachedActions(cached.actions),
            attachments: cloneCachedAttachments(cached.attachments),
          }
        : { actions: [], attachments: [] }
    );
    // Com cache: mostra na hora; ainda revalida em background no efeito abaixo.
    setLoadingComments(!hasCachedComments);
  }, [selectedCard?.id]);

  /** Só depende do id da OS: `setSelectedCard` no Realtime cria novo objeto a cada sync e não pode re-disparar este efeito (loading infinito / botões a piscar). */
  useEffect(() => {
    const card = selectedCardRef.current;
    if (!card) {
      setServiceOrderDetail(null);
      setSavedBudgets([]);
      setLoadingDetails(false);
      setLoadingComments(false);
      return;
    }
    const loadId = card.id;
    const gen = ++commentsLoadGenRef.current;
    setIsEditingDesc(false);
    setLoadingDetails(true);
    setServiceOrderDetail(serviceOrderDetailPlaceholderFromCard(card, orderType));

    // Comentários em paralelo e aplicados assim que chegam (não esperam fotos/orçamentos).
    const commentsPromise = getServiceOrderComments(loadId)
      .then((comments) => {
        if (commentsLoadGenRef.current !== gen) return;
        if (selectedCardRef.current?.id !== loadId) return;
        const actions = (comments ?? []).map(commentToAction);
        setCardDetailsOrderId(loadId);
        setCardDetails((prev) => {
          const attachments =
            prev?.attachments?.length
              ? prev.attachments
              : (vehicleCardDetailsCacheRef.current.get(loadId)?.attachments ?? []);
          const next = { actions, attachments };
          // Atualiza cache na hora para a próxima abertura ser instantânea.
          vehicleCardDetailsCacheRef.current.set(loadId, {
            actions: cloneCachedActions(actions),
            attachments: cloneCachedAttachments(attachments),
          });
          return next;
        });
      })
      .catch((err) => console.error('Erro ao carregar comentários', err))
      .finally(() => {
        if (commentsLoadGenRef.current === gen && selectedCardRef.current?.id === loadId) {
          setLoadingComments(false);
        }
      });

    const detailsPromise = Promise.all([
      getServiceOrderById(loadId),
      getServiceOrderPhotos(loadId),
      getServiceOrderBudgets(loadId),
    ])
      .then(([order, photos, budgets]) => {
        if (selectedCardRef.current?.id !== order.id) return;
        setServiceOrderDetail(order);
        const nextAttachments = photos.map((p, i) => ({
          id: p.path || String(i),
          name: p.name,
          url: p.url,
          mimeType: attachmentMimeType(p.name),
          previews: [{ url: p.url, width: 200, height: 200 }],
        }));
        setCardDetails((prev) => {
          const actions = prev?.actions ?? [];
          const next = { actions, attachments: nextAttachments };
          const cached = vehicleCardDetailsCacheRef.current.get(loadId);
          vehicleCardDetailsCacheRef.current.set(loadId, {
            actions: cloneCachedActions(cached?.actions?.length ? cached.actions : actions),
            attachments: cloneCachedAttachments(nextAttachments),
          });
          return next;
        });
        setSavedBudgets(budgets);
      })
      .catch((err) => console.error('Erro ao carregar detalhes', err))
      .finally(() => {
        const currentId = selectedCardRef.current?.id;
        if (currentId != null && currentId !== loadId) return;
        setLoadingDetails(false);
      });

    void Promise.all([commentsPromise, detailsPromise]);
  }, [selectedCard?.id, orderType]);

  useEffect(() => {
    if (!serviceOrderDetail) {
      setReferenceLinksDraft([]);
      setPendingReferenceLink(null);
      return;
    }
    setReferenceLinksDraft(parseReferenceLinksFromApi(serviceOrderDetail.reference_links));
    setPendingReferenceLink(null);
  }, [serviceOrderDetail?.id, serviceOrderDetail?.updated_at]);

  useEffect(() => {
    if (!serviceOrderDetail) {
      setExternalRepairDraft(EMPTY_EXTERNAL_REPAIR_DRAFT);
      return;
    }
    if (isExternalRepairEditing) return;
    // Leitura: só dados gravados em external_repair (sem fallbacks de produto/pátio).
    const saved =
      (serviceOrderDetail as ServiceOrderDetail & { external_repair?: ExternalRepair | null })
        .external_repair ??
      selectedCard?.externalRepair ??
      null;
    setExternalRepairDraft(externalRepairRecordToDraft(saved));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceOrderDetail?.id, serviceOrderDetail?.updated_at, isExternalRepairEditing, selectedCard?.externalRepair]);

  useEffect(() => {
    if (!serviceOrderDetail) {
      setLabServiceLinksDraft(selectedCard?.labServiceLinks ?? []);
      return;
    }
    const fromDetail = Array.isArray(serviceOrderDetail.lab_service_links)
      ? (serviceOrderDetail.lab_service_links as LabServiceLink[])
      : [];
    // Fallback defensivo: evita sumir no modal caso venha payload parcial durante refresh.
    if (fromDetail.length === 0 && (selectedCard?.labServiceLinks?.length ?? 0) > 0) {
      setLabServiceLinksDraft(selectedCard?.labServiceLinks ?? []);
      return;
    }
    setLabServiceLinksDraft(fromDetail);
  }, [serviceOrderDetail?.id, serviceOrderDetail?.updated_at, selectedCard?.labServiceLinks]);

  /** Atualiza os detalhes da OS no modal (serviceOrderDetail) sem fechar o modal nem mostrar loading. */
  const refreshModalDetails = React.useCallback(async () => {
    if (!selectedCard) return;
    try {
      const order = await getServiceOrderById(selectedCard.id);
      setServiceOrderDetail(order);
    } catch (e) {
      console.error('Erro ao atualizar detalhes do modal', e);
    }
  }, [selectedCard?.id]);

  /**
   * Primeira visita: carga com loading. Revisitas (keep-alive): refresh silencioso
   * para não “recarregar a página” toda vez que volta na aba.
   */
  useEffect(() => {
    if (!isAppTabActive) return;
    const softRefresh = hasLoadedBoardOnceRef.current;
    fetchDataRef.current(softRefresh);
    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (isBudgetOpenRef.current) return;
      fetchDataRef.current(true);
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [isAppTabActive]);

  // Carregar templates de checklist do Pátio (criados pelo admin)
  useEffect(() => {
    if (!isAppTabActive) return;
    let cancelled = false;
    getChecklistTemplates()
      .then((list) => { if (!cancelled) setChecklistTemplates(list); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isAppTabActive]);

  // Estado do checklist: só quando o modal de checklist está aberto
  useEffect(() => {
    const orderId = activeChecklistCardId;
    if (!orderId) {
      setChecklistState({});
      return;
    }
    let cancelled = false;
    setChecklistStateLoading(true);
    getServiceOrderChecklistState(orderId)
      .then((state) => { if (!cancelled) setChecklistState(state); })
      .catch(() => { if (!cancelled) setChecklistState({}); })
      .finally(() => { if (!cancelled) setChecklistStateLoading(false); });
    return () => { cancelled = true; };
  }, [activeChecklistCardId, activeChecklistTemplateId]);

  // Deriva o cartão ativo e o template ativo
  const activeChecklistCard = cards.find(c => c.id === activeChecklistCardId);
  const activeChecklistTemplate = checklistTemplates.find(t => t.id === activeChecklistTemplateId);
  const activeChecklistCardTitleParts = activeChecklistCard
    ? parsePatioCardTitle(activeChecklistCard.name)
    : null;

  /** Carrega os últimos veículos arquivados (limitado — abre rápido). */
  const loadRecentArchived = useCallback(async () => {
    setIsLoadingHistory(true);
    setHistoryShowingFallback(false);
    try {
      const orders = await getServiceOrders('CANCELLED', orderType, { limit: 100 });
      const nameMap = buildTechnicianNameMap(systemTechnicians);
      const list = mapArchivedOrdersToCards(orders, nameMap, orderType);
      setRecentArchivedCards(list);
      const term = historySearchPlateRef.current.trim();
      if (term) {
        setArchivedCards(list.filter((card) => archivedCardMatchesSearchTerm(card, term)));
      } else {
        setArchivedCards(list);
      }
      setHistoryCascadeGen((g) => g + 1);
    } catch (err) {
      console.error('loadRecentArchived', err);
      setArchivedCards([]);
      const message = err instanceof Error ? err.message : 'Erro ao carregar histórico.';
      alert(message);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [orderType, systemTechnicians]);

  const loadRecentArchivedRef = useRef(loadRecentArchived);
  loadRecentArchivedRef.current = loadRecentArchived;

  const handleSearchHistoryRef = useRef<(term?: string) => Promise<void>>(async () => {});

  const applyHistorySearchLocally = useCallback(
    (termRaw: string, sourceCards: TrelloCard[] = recentArchivedCards) => {
      const term = termRaw.trim();
      if (!term) {
        setArchivedCards(sourceCards);
        setHistoryShowingFallback(false);
        return;
      }
      // Só OS / placa / cliente / veículo — nunca técnico.
      const matched = sourceCards.filter((card) => archivedCardMatchesSearchTerm(card, term));
      setArchivedCards(matched);
      setHistoryShowingFallback(false);
    },
    [recentArchivedCards]
  );

  const handleHistorySearchInputChange = (value: string) => {
    setHistorySearchPlate(value);
    applyHistorySearchLocally(value);
  };

  /** Busca no conjunto já carregado (sem rebaixar o arquivo inteiro). */
  const handleSearchHistory = async (termToSearch: string = historySearchPlate) => {
    const term = (termToSearch ?? historySearchPlate).trim();
    if (recentArchivedCards.length === 0) {
      await loadRecentArchivedRef.current();
      return;
    }
    applyHistorySearchLocally(term);
    setHistoryCascadeGen((g) => g + 1);
  };

  handleSearchHistoryRef.current = handleSearchHistory;

  // Ao abrir o modal de histórico, carregar os últimos veículos arquivados
  useEffect(() => {
    if (!isHistoryOpen) return;
    setHistoryShowingFallback(false);
    void loadRecentArchivedRef.current();
  }, [isHistoryOpen]);

  /** Histórico sem polling automático para não perder posição durante a rolagem. */

  // Abrir histórico quando solicitado pela Recepção
  useEffect(() => {
    if (typeof openHistoryRequested !== 'number') return;
    if (openHistoryRequested <= 0) return;
    setIsHistoryOpen(true);
  }, [openHistoryRequested]);

  useEffect(() => {
    if (!selectedHistoryCard?.id || loadingHistoryDetails || !historyCardDetails) return;
    vehicleCardDetailsCacheRef.current.set(selectedHistoryCard.id, {
      actions: cloneCachedActions(historyCardDetails.actions),
      attachments: cloneCachedAttachments(historyCardDetails.attachments),
    });
  }, [selectedHistoryCard?.id, loadingHistoryDetails, historyCardDetails]);

  /** Abre OS arquivada no mesmo modal completo das ativas (leitura + tema inativa). */
  const handleOpenHistoryCardDetails = (card: TrelloCard) => {
    setUnarchiveError(null);
    setSelectedHistoryCard(null);
    setHistoryServiceOrderDetail(null);
    setHistorySavedBudgets([]);
    setHistoryCardDetails(null);
    setViewingArchivedOs(true);
    viewingArchivedOsRef.current = true;
    const archivedCard: TrelloCard = {
      ...card,
      idList: CANCELLED_STATUS,
    };
    if (isSmartphone) startTransition(() => setSelectedCard(archivedCard));
    else setSelectedCard(archivedCard);
  };

  const handleUseRegistration = async (card: BoardCard) => {
    try {
      const detail = await getServiceOrderById(card.id);
      const c = detail.customers;
      const customerData: Customer = {
        name: c?.name ?? '',
        cpf: c?.cpf ?? '',
        phone: c?.phone ?? '',
        email: c?.email ?? undefined,
        cep: c?.cep ?? '',
        address: c?.address ?? '',
        city: c?.city ?? '',
        addressNumber: c?.address_number ?? '',
        vehicleModel: detail.vehicle_model ?? '',
        vehicleBrand: detail.vehicle_brand ?? '',
        moduleIdentification: detail.module_identification ?? undefined,
        moduleKind: parseModuleKind(detail.module_kind) ?? undefined,
        moduleVehicleKind: parseModuleVehicleKind(detail.module_vehicle_kind) ?? undefined,
        moduleProductOther: (detail.module_product_other ?? '').trim() || undefined,
        plate: (detail.plate || '').toUpperCase(),
        vehicleColor: detail.vehicle_color ?? '',
        vehicleYear: detail.vehicle_year ?? '',
        vehicleEngineInfo: detail.vehicle_engine_info ?? '',
        vehicleChassis: detail.vehicle_chassis ?? '',
        /** Nova OS: km sempre em branco para informar o valor atual na recepção. */
        mileageKm: '',
        issueDescription: '',
      };
      // Garantir que a Recepção abra já no modo correto (veículo ou módulo)
      try {
        localStorage.setItem('app_reception_mode', isModuleMode ? 'module' : 'vehicle');
      } catch (_) {}
      setSelectedHistoryCard(null);
      setHistoryServiceOrderDetail(null);
      setHistorySavedBudgets([]);
      setViewingArchivedOs(false);
      viewingArchivedOsRef.current = false;
      setSelectedCard(null);
      markProgrammaticHistoryBack();
      setIsHistoryOpen(false);
      if (onUseCustomerData) onUseCustomerData(customerData);
    } catch (e: any) {
      alert(e?.message ?? "Erro ao carregar dados.");
    }
  };

  const handleOpenMoveModal = (card: BoardCard, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCardInTransition(card);
  };

  useLayoutEffect(() => {
    if (!cardInTransition || !patioPortalsVisible) return;
    const scrollCurrentStageIntoView = () => {
      const el = moveModalCurrentStageRef.current;
      if (!el) return;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
    };
    const raf1 = window.requestAnimationFrame(() => {
      scrollCurrentStageIntoView();
      window.requestAnimationFrame(scrollCurrentStageIntoView);
    });
    const t = window.setTimeout(scrollCurrentStageIntoView, 80);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(t);
    };
  }, [cardInTransition?.id, cardInTransition?.idList, patioPortalsVisible]);

  const beginBudgetApprovalGateForCard = async (card: BoardCard) => {
    if (!canApproveBudgetItemsEffective) {
      alert(
        'Você não tem permissão para aprovar itens do orçamento. Peça a um supervisor para mover este veículo para Orçamento aprovado.'
      );
      return;
    }
    setBudgetApprovalGateLoading(true);
    try {
      const budgets = await getServiceOrderBudgets(card.id);
      if (!budgets.length) {
        alert('Cadastre um orçamento antes de mover o veículo para Orçamento aprovado.');
        return;
      }
      const sorted = [...budgets].sort(
        (a, b) => budgetLastActivityMs(b) - budgetLastActivityMs(a)
      );
      const budget = sorted.find(
        (b) => (b.services?.length ?? 0) > 0 || (b.parts?.length ?? 0) > 0
      );
      if (!budget) {
        alert('O orçamento precisa ter pelo menos um serviço ou peça para aprovação.');
        return;
      }
      setBudgetApprovalGate({ card, budget });
    } catch (err: unknown) {
      alert((err as Error)?.message ?? 'Não foi possível carregar os orçamentos deste veículo.');
    } finally {
      setBudgetApprovalGateLoading(false);
    }
  };

  const performStageChangeForCard = async (
    card: BoardCard,
    newListId: string,
    options?: { skipServiceTechGate?: boolean; skipBudgetApprovalGate?: boolean }
  ) => {
    if (!newListId || card.idList === newListId) return;
    // keep ref fresh for pointer-drag drops (hook montado acima)

    if (
      patioRequiresTechnicianToLeaveWaitingEval({
        isModuleMode,
        fromStatus: card.idList,
        toStatus: newListId,
        hasTechnician: Boolean(card.members?.[0]?.id),
      })
    ) {
      setCardInTransition(null);
      alert(PATIO_WAITING_EVAL_TECH_REQUIRED_MESSAGE);
      if (can('canAssignTechnician')) {
        pendingStageAfterTechnicianRef.current = {
          cardId: card.id,
          toStatus: newListId,
          skipServiceTechGate: options?.skipServiceTechGate,
          skipBudgetApprovalGate: options?.skipBudgetApprovalGate,
        };
        setCardForMemberAssignment(card);
      } else {
        pendingStageAfterTechnicianRef.current = null;
      }
      return;
    }

    if (
      !options?.skipServiceTechGate &&
      !isModuleMode &&
      newListId === 'FINALIZADO' &&
      card.idList !== 'FINALIZADO'
    ) {
      setCardInTransition(null);
      setServiceTechClosing(card);
      return;
    }

    if (
      !options?.skipBudgetApprovalGate &&
      !isModuleMode &&
      newListId === 'ORCAMENTO_APROVADO' &&
      card.idList !== 'ORCAMENTO_APROVADO'
    ) {
      setCardInTransition(null);
      await beginBudgetApprovalGateForCard(card);
      return;
    }

    const previousListId = card.idList;
    const previousGarantiaTag = Boolean(card.garantiaTag);
    const nextGarantiaTag = newListId === 'GARANTIA' || previousGarantiaTag;
    const previousBenchSlot = card.benchSlot ?? null;
    const previousBenchQueuedAt = card.benchQueuedAt ?? null;
    const movedAt = new Date().toISOString();

    const applyLocalStage = (
      listId: string,
      garantiaTag: boolean,
      activityAt: string,
      bench?: { benchSlot: number | null; benchQueuedAt: string | null }
    ) => {
      const patchCard = (c: TrelloCard): TrelloCard =>
        c.id === card.id
          ? {
              ...c,
              idList: listId,
              garantiaTag,
              dateLastActivity: activityAt,
              ...(bench
                ? { benchSlot: bench.benchSlot, benchQueuedAt: bench.benchQueuedAt }
                : {}),
            }
          : c;
      setCards((prev) => prev.map(patchCard));
      setAbsentCards((prev) => prev.map(patchCard));
      const sel = selectedCardRef.current;
      if (sel?.id === card.id) {
        setSelectedCard({
          ...sel,
          idList: listId,
          garantiaTag,
          dateLastActivity: activityAt,
          ...(bench
            ? { benchSlot: bench.benchSlot, benchQueuedAt: bench.benchQueuedAt }
            : {}),
        });
        setServiceOrderDetail((prev) =>
          prev?.id === card.id
            ? {
                ...prev,
                status: listId as ServiceOrderStatus,
                updated_at: activityAt,
                ...(bench
                  ? {
                      bench_slot: bench.benchSlot,
                      bench_queued_at: bench.benchQueuedAt,
                      bench_slot_at:
                        bench.benchSlot != null ? activityAt : prev.bench_slot_at ?? null,
                    }
                  : {}),
              }
            : prev
        );
      }
    };

    // Atualização otimista: a coluna do Kanban deriva de `card.idList` (= status da OS).
    applyLocalStage(newListId, nextGarantiaTag, movedAt);
    stageChangingCardIdRef.current = card.id;
    setStageChangingCardId(card.id);
    setIsMoving(true);
    try {
      const updated = await updateServiceOrderStatus(
        card.id,
        newListId as ServiceOrderStatus,
        actorOptions
      );
      const nextBenchSlot =
        typeof updated?.bench_slot === 'number' ? updated.bench_slot : null;
      const nextBenchQueuedAt =
        typeof updated?.bench_queued_at === 'string' && updated.bench_queued_at
          ? updated.bench_queued_at
          : null;
      applyLocalStage(newListId, nextGarantiaTag || updated?.garantia_tag === true, movedAt, {
        benchSlot: nextBenchSlot,
        benchQueuedAt: nextBenchQueuedAt,
      });
      void fetchDataRef.current(true);
    } catch (err: unknown) {
      console.error('Failed to move', err);
      applyLocalStage(previousListId, previousGarantiaTag, card.dateLastActivity || movedAt, {
        benchSlot: previousBenchSlot,
        benchQueuedAt: previousBenchQueuedAt,
      });
      alert((err as Error)?.message ?? 'Erro ao mover. O card voltou para a etapa anterior.');
    } finally {
      stageChangingCardIdRef.current = null;
      setIsMoving(false);
      setStageChangingCardId(null);
    }
  };
  performStageChangeForCardRef.current = performStageChangeForCard;

  const handleMoveCard = async (newListId: string) => {
    if (!cardInTransition || !newListId) return;
    await performStageChangeForCard(cardInTransition, newListId);
    setCardInTransition(null);
  };

  const handleRemoveGarantia = async (cardOverride?: TrelloCard | null) => {
    const target = cardOverride || selectedCard;
    if (!target || !target.garantiaTag) return;
    const cardId = target.id;
    const wasGarantiaStage = target.idList === 'GARANTIA';
    setRemovingGarantiaId(cardId);
    try {
      await updateServiceOrderGarantiaTag(cardId, false, actorOptions);
      const clearGarantia = (c: TrelloCard) =>
        c.id === cardId ? { ...c, garantiaTag: false } : c;
      setCards((prev) => prev.map(clearGarantia));
      setAbsentCards((prev) => prev.map(clearGarantia));
      setSelectedCard((prev) =>
        prev && prev.id === cardId ? { ...prev, garantiaTag: false } : prev
      );
      if (wasGarantiaStage) {
        await performStageChangeForCard(
          { ...target, garantiaTag: false },
          'AGUARDANDO_AVALIACAO'
        );
      }
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao remover etiqueta garantia.');
    } finally {
      setRemovingGarantiaId(null);
    }
  };

  const handleAddGarantia = async () => {
    if (!selectedCard || selectedCard.garantiaTag) return;
    const cardId = selectedCard.id;
    setRemovingGarantiaId(cardId);
    try {
      if (isModuleMode) {
        // Laboratório: etiqueta ativa a etapa Garantia.
        await performStageChangeForCard(selectedCard, 'GARANTIA');
      } else {
        await updateServiceOrderGarantiaTag(cardId, true, actorOptions);
        const markGarantia = (c: TrelloCard) =>
          c.id === cardId ? { ...c, garantiaTag: true } : c;
        setCards((prev) => prev.map(markGarantia));
        setAbsentCards((prev) => prev.map(markGarantia));
        setSelectedCard((prev) =>
          prev && prev.id === cardId ? { ...prev, garantiaTag: true } : prev
        );
      }
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao marcar como Garantia.');
    } finally {
      setRemovingGarantiaId(null);
    }
  };

  const applyTemporarilyAbsentLocal = (card: TrelloCard, absent: boolean) => {
    const next = { ...card, temporarilyAbsent: absent };
    if (absent) {
      setCards((prev) => prev.filter((c) => c.id !== card.id));
      setAbsentCards((prev) => {
        const without = prev.filter((c) => c.id !== card.id);
        return [next, ...without].sort(
          (a, b) => new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime()
        );
      });
    } else {
      setAbsentCards((prev) => prev.filter((c) => c.id !== card.id));
      setCards((prev) => {
        const without = prev.filter((c) => c.id !== card.id);
        return [next, ...without].sort(
          (a, b) => new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime()
        );
      });
    }
    setSelectedCard((prev) => (prev && prev.id === card.id ? next : prev));
  };

  const handleTemporarilyAbsentChange = async (absent: boolean) => {
    if (!selectedCard || isModuleMode) return;
    if (Boolean(selectedCard.temporarilyAbsent) === absent) return;
    const cardId = selectedCard.id;
    setTemporarilyAbsentBusyId(cardId);
    try {
      await updateServiceOrderTemporarilyAbsent(cardId, absent, actorOptions);
      applyTemporarilyAbsentLocal(selectedCard, absent);
      if (absent) {
        // Após saída, o card deixa o quadro presente — fecha a ficha se estiver no pátio.
        if (!absentBoardOpen) {
          closePatioPrimaryOverlays();
        }
      } else {
        // Retorno: volta ao Pátio e dispara cascata nos cards.
        setAbsentBoardOpen(false);
        closePatioPrimaryOverlays();
        boardCascadePlayedRef.current = true;
        setBoardCascadeHold(false);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setBoardCascadeGen((g) => g + 1);
          });
        });
      }
    } catch (err: any) {
      alert(err?.message ?? (absent ? 'Erro ao registrar saída temporária.' : 'Erro ao registrar retorno.'));
    } finally {
      setTemporarilyAbsentBusyId(null);
    }
  };

  const handleSaveMileage = async () => {
    if (!selectedCard) return;
    const value = mileageEditValue.trim();
    setSavingMileage(true);
    setMileageSavedMessage(false);
    try {
      await updateServiceOrderMileage(selectedCard.id, value || null, actorOptions);
      const updated = { ...selectedCard, mileageKm: value || null };
      setSelectedCard(updated);
      setCards(prev => prev.map(c => c.id === selectedCard.id ? updated : c));
      setLastSavedMileage(value);
      setMileageSavedMessage(true);
      setTimeout(() => setMileageSavedMessage(false), 2500);
      refreshModalDetails();
    } catch (e: any) {
      alert(e?.message ?? 'Erro ao salvar Km.');
    } finally {
      setSavingMileage(false);
    }
  };

  const handleSaveDeliveryDate = async () => {
    if (!selectedCard) return;
    const value = deliveryDateEditValue.trim();
    setSavingDeliveryDate(true);
    setDeliveryDateSavedMessage(false);
    try {
      await updateServiceOrderDeliveryDate(selectedCard.id, value || null, actorOptions);
      const updated = { ...selectedCard, deliveryDate: value || null };
      setSelectedCard(updated);
      setCards(prev => prev.map(c => c.id === selectedCard.id ? updated : c));
      setLastSavedDeliveryDate(value);
      setDeliveryDateSavedMessage(true);
      setTimeout(() => setDeliveryDateSavedMessage(false), 2500);
      refreshModalDetails();
    } catch (e: any) {
      alert(e?.message ?? 'Erro ao salvar data de entrega.');
    } finally {
      setSavingDeliveryDate(false);
    }
  };

  const displayedVehicleObservations = (
    selectedCard
      ? (
          serviceOrderDetail?.id === selectedCard.id
            ? serviceOrderDetail?.vehicle_observations
            : selectedCard.vehicleObservations
        ) ?? ''
      : (historyServiceOrderDetail?.vehicle_observations ?? '')
  ).trim();

  const handleSaveVehicleObservationsList = async (serialized: string | null) => {
    const orderId = selectedCard?.id ?? selectedHistoryCard?.id;
    if (!orderId) return;
    setSavingVehicleObservations(true);
    try {
      await updateServiceOrderVehicleObservations(orderId, serialized, actorOptions);
      if (selectedCard?.id === orderId) {
        const updated = { ...selectedCard, vehicleObservations: serialized };
        setSelectedCard(updated);
        setCards((prev) => prev.map((c) => (c.id === orderId ? updated : c)));
        setServiceOrderDetail((prev) =>
          prev?.id === orderId ? { ...prev, vehicle_observations: serialized } : prev
        );
      }
      if (selectedHistoryCard?.id === orderId) {
        setHistoryServiceOrderDetail((prev) =>
          prev?.id === orderId ? { ...prev, vehicle_observations: serialized } : prev
        );
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Erro ao salvar observações do veículo.';
      alert(message);
      throw e instanceof Error ? e : new Error(message);
    } finally {
      setSavingVehicleObservations(false);
    }
  };

  const openVehicleEditModal = () => {
    if (!selectedCard) return;
    const { vehicle, plateOrModule } = parsePatioCardTitle(selectedCard.name);
    setVehicleEditModel(vehicle);
    setVehicleEditPlate(plateOrModule);
    setIsVehicleEditOpen(true);
  };

  const handleSaveVehicleEdit = async () => {
    if (!selectedCard) return;
    const model = vehicleEditModel.trim();
    const plate = vehicleEditPlate.trim().toUpperCase();
    if (!model) {
      alert('Informe o nome do veículo.');
      return;
    }
    if (!plate) {
      alert('Informe a placa.');
      return;
    }
    setSavingVehicleEdit(true);
    try {
      await updateServiceOrderVehicle(selectedCard.id, { vehicleModel: model, plate }, actorOptions);
      const { customer } = parsePatioCardTitle(selectedCard.name);
      const customerPart = customer || 'Cliente';
      const newName = `${model}${PATIO_CARD_TITLE_SEP}${plate}${PATIO_CARD_TITLE_SEP}${customerPart}`;
      setCards((prev) =>
        prev.map((c) => (c.id === selectedCard.id ? { ...c, name: newName } : c))
      );
      setSelectedCard((prev) => (prev?.id === selectedCard.id ? { ...prev, name: newName } : prev));
      setIsVehicleEditOpen(false);
      refreshModalDetails();
    } catch (e: any) {
      alert(e?.message ?? 'Erro ao salvar.');
    } finally {
      setSavingVehicleEdit(false);
    }
  };

  const handleConfirmDeleteVehicle = async (passwordOverride?: string) => {
    const password = (passwordOverride ?? deleteVehiclePassword).trim();
    if (!selectedCard || !password || deleteVehicleSaving) return;
    setDeleteVehicleError(null);
    setDeleteVehicleSaving(true);
    try {
      await deleteServiceOrderWithPassword(selectedCard.id, password);
      setCards((prev) => prev.filter((c) => c.id !== selectedCard.id));
      setAbsentCards((prev) => prev.filter((c) => c.id !== selectedCard.id));
      closePatioPrimaryOverlaysImmediate();
      setIsDeleteVehicleOpen(false);
      setDeleteVehiclePassword('');
      setDeleteVehiclePasswordReadonly(true);
    } catch (e: any) {
      const message = typeof e?.message === 'string' ? e.message : '';
      const wrongPassword = /senha incorreta/i.test(message) && !/sessão encerrada/i.test(message);
      setDeleteVehicleError(wrongPassword ? 'Senha incorreta' : message || 'Erro ao excluir.');
      requestAnimationFrame(() => deleteVehiclePasswordInputRef.current?.focus({ preventScroll: true }));
    } finally {
      setDeleteVehicleSaving(false);
    }
  };

  const handleConfirmPurgeArchivedOs = async (passwordOverride?: string) => {
    const password = (passwordOverride ?? purgeArchivedPassword).trim();
    if (!selectedCard || !viewingArchivedOs || !password || purgeArchivedSaving) return;
    setPurgeArchivedError(null);
    setPurgeArchivedSaving(true);
    const purgedId = selectedCard.id;
    try {
      await purgeArchivedServiceOrderWithPassword(purgedId, password);
      setArchivedCards((prev) => prev.filter((c) => c.id !== purgedId));
      setRecentArchivedCards((prev) => prev.filter((c) => c.id !== purgedId));
      setCards((prev) => prev.filter((c) => c.id !== purgedId));
      setIsPurgeArchivedOsOpen(false);
      setPurgeArchivedPassword('');
      setPurgeArchivedPasswordReadonly(true);
      closePatioPrimaryOverlaysImmediate();
    } catch (e: unknown) {
      setPurgeArchivedError(e instanceof Error ? e.message : 'Erro ao excluir permanentemente.');
      requestAnimationFrame(() => purgeArchivedPasswordInputRef.current?.focus({ preventScroll: true }));
    } finally {
      setPurgeArchivedSaving(false);
    }
  };

  const closeAssignTechnicianModal = () => {
    pendingStageAfterTechnicianRef.current = null;
    setCardForMemberAssignment(null);
  };

  const openAssignTechnicianModal = (card: BoardCard) => {
    const pending = pendingStageAfterTechnicianRef.current;
    if (pending && pending.cardId !== card.id) {
      pendingStageAfterTechnicianRef.current = null;
    }
    setCardForMemberAssignment(card);
  };

  const handleAssignTechnician = async (technician: { id: string; name: string } | null) => {
    if (!cardForMemberAssignment) return;
    const assignedCard = cardForMemberAssignment;
    setIsAssigning(true);
    try {
      await updateServiceOrderTechnician(assignedCard.id, technician?.id ?? null, actorOptions);
      const newMembers = technician ? [{ id: technician.id, fullName: capitalizeFirst(technician.name), username: '' }] : [];
      setCards(prev =>
        prev.map(c =>
          c.id === assignedCard.id
            ? { ...c, members: newMembers }
            : c
        )
      );
      if (selectedCard?.id === assignedCard.id) {
        setSelectedCard(prev => prev ? { ...prev, members: newMembers } : null);
        refreshModalDetails();
      }
      const pending = pendingStageAfterTechnicianRef.current;
      pendingStageAfterTechnicianRef.current = null;
      setCardForMemberAssignment(null);
      if (
        technician?.id &&
        pending &&
        pending.cardId === assignedCard.id
      ) {
        const latest =
          cardsRef.current.find((c) => c.id === assignedCard.id) ??
          (selectedCardRef.current?.id === assignedCard.id ? selectedCardRef.current : null) ??
          assignedCard;
        await performStageChangeForCard(
          { ...latest, members: newMembers },
          pending.toStatus,
          {
            skipServiceTechGate: pending.skipServiceTechGate,
            skipBudgetApprovalGate: pending.skipBudgetApprovalGate,
          }
        );
      }
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao atribuir técnico.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleToggleChecklistItem = async (templateItemId: string, currentState: 'complete' | 'incomplete') => {
    if (!activeChecklistCardId) return;
    const nextState = currentState === 'complete' ? 'incomplete' as const : 'complete' as const;
    setChecklistState((prev) => ({ ...prev, [templateItemId]: nextState }));
    try {
      await updateServiceOrderChecklistItem(activeChecklistCardId, templateItemId, nextState);
    } catch {
      setChecklistState((prev) => ({ ...prev, [templateItemId]: currentState }));
    }
  };

  const handleSendComment = async (payload: {
    text: string;
    files: File[];
    photoRefs?: OsChatPhotoRef[];
  }) => {
    if (!selectedCard) return;
    const files = Array.isArray(payload.files) ? payload.files.filter(Boolean) : [];
    const photoRefs = Array.isArray(payload.photoRefs)
      ? payload.photoRefs.filter((p) => p && String(p.path || '').trim())
      : [];
    const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
    if (!rawText && files.length === 0 && photoRefs.length === 0) return;
    const orderId = selectedCard.id;
    const authorUserId =
      commentReaderKey ||
      (actorOptions?.actor === 'technician'
        ? actorOptions?.actorTechnicianSlug ?? null
        : actorOptions?.actor === 'admin'
          ? 'admin'
          : null);

    const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const optimisticBlobUrls = files.map((f) => URL.createObjectURL(f));
    const refMarkers: OsChatPhotoRef[] = photoRefs.map((p) => ({
      path: String(p.path).trim(),
      name: String(p.name || '').trim() || 'foto.jpg',
      source: 'arquivos' as const,
    }));
    const optimisticText = appendOsChatPhotosMarker(rawText, refMarkers);
    const optimisticAction: BoardAction = {
      id: optimisticId,
      idMemberCreator: '',
      type: 'commentCard',
      date: new Date().toISOString(),
      data: {
        text: optimisticText || rawText || ' ',
        author_key: authorUserId,
        send_status: 'pending',
        optimistic_photo_urls:
          optimisticBlobUrls.length > 0 ? optimisticBlobUrls : undefined,
        views: [],
        reactions: [],
      },
      memberCreator: {
        id: '',
        fullName: commentAuthorName,
        avatarUrl: null,
      },
    };

    setCardDetailsOrderId(orderId);
    setCardDetails((prev) => ({
      actions: [...(prev?.actions ?? []), optimisticAction],
      attachments: prev?.attachments ?? [],
    }));
    setSendingComment(true);

    const revokeOptimisticBlobs = () => {
      for (const u of optimisticBlobUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          /* ignore */
        }
      }
    };

    const removeOptimistic = () => {
      setCardDetails((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          actions: (prev.actions ?? []).filter((a) => a.id !== optimisticId),
        };
      });
      revokeOptimisticBlobs();
    };

    try {
      const uploadedPhotos: { path: string; name: string; url: string }[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const stamp = Date.now();
        const safeBase =
          (file.name || 'foto').replace(/[^\w.\-()+ ]+/g, '_').slice(0, 80) || 'foto.jpg';
        const name = `CHAT_${stamp}_${i + 1}_${safeBase}`;
        const uploaded = await uploadServiceOrderPhoto(orderId, file, name);
        uploadedPhotos.push({
          path: uploaded.path,
          name: uploaded.name || name,
          url: uploaded.url,
        });
      }

      const photoMarkerList: OsChatPhotoRef[] = [
        ...refMarkers,
        ...uploadedPhotos.map((p) => ({
          path: p.path,
          name: p.name,
          source: 'upload' as const,
        })),
      ];

      const text = appendOsChatPhotosMarker(rawText, photoMarkerList);
      if (!text.trim()) {
        throw new Error('Nada para enviar.');
      }

      await addServiceOrderComment(
        orderId,
        text,
        commentAuthorName,
        actorOptions?.actor,
        authorUserId
      );
      // Responder = visualizar as mensagens recebidas (some botão/badge).
      try {
        await markServiceOrderCommentsRead(orderId);
        setCommentUnreadByOrderId((prev) => {
          if (!prev[orderId]) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
        });
      } catch {
        /* envio já ok; recibo pode falhar sem bloquear */
      }
      const [comments, photos] = await Promise.all([
        getServiceOrderComments(orderId),
        uploadedPhotos.length
          ? getServiceOrderPhotos(orderId).catch(() => [] as Awaited<ReturnType<typeof getServiceOrderPhotos>>)
          : Promise.resolve([] as Awaited<ReturnType<typeof getServiceOrderPhotos>>),
      ]);
      revokeOptimisticBlobs();
      if (selectedCardRef.current?.id !== orderId) return;
      const actions = comments.map(commentToAction);
      setCardDetailsOrderId(orderId);
      setCardDetails((prev) => {
        const nextAttachments =
          uploadedPhotos.length > 0
            ? photos.length > 0
              ? mapPhotosToAttachments(photos)
              : [
                  ...(prev?.attachments ?? []),
                  ...mapPhotosToAttachments(uploadedPhotos),
                ]
            : prev?.attachments ?? [];
        const next = {
          actions,
          attachments: nextAttachments,
        };
        vehicleCardDetailsCacheRef.current.set(orderId, {
          actions: cloneCachedActions(actions),
          attachments: cloneCachedAttachments(next.attachments),
        });
        return next;
      });
      void refreshCommentUnreadCounts();
    } catch (err: any) {
      removeOptimistic();
      alert(err?.message ?? 'Erro ao enviar comentário.');
      throw err;
    } finally {
      setSendingComment(false);
    }
  };

  // --- Funções de Edição/Exclusão de Comentários ---

  const handleStartEdit = (actionId: string) => {
    setEditingActionId(actionId);
  };

  const handleCancelEdit = () => {
    setEditingActionId(null);
  };

  /** Verifica se o usuário atual é o autor do comentário (para exibir Editar/Excluir só ao autor). */
  const isAuthorOfComment = (
    authorDisplayName: string,
    authorKey?: string | null
  ): boolean => {
    // Chave estável (admin | uuid) — evita badge/botão no próprio envio.
    if (commentReaderKey && authorKey && authorKey === commentReaderKey) return true;
    const norm = (s: string) =>
      (s ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    const author = norm(authorDisplayName);
    if (!author) return false;
    const me = norm(commentAuthorName ?? '');
    if (me && author === me) return true;
    // Admin / gerência: aliases comuns (display name configurável ≠ "Rei do ABS")
    const meIsAdminAlias =
      me.includes('rei do abs') ||
      me.includes('gerencia') ||
      me === 'admin' ||
      commentReaderKey === 'admin' ||
      actorOptions?.actor === 'admin';
    if (meIsAdminAlias) {
      if (
        author.includes('rei do abs') ||
        author.includes('gerencia') ||
        author === 'admin'
      ) {
        return true;
      }
    }
    if (author.includes('rei do abs') && (me.includes('rei do abs') || !me)) return true;
    // Técnico: slug/username às vezes difere do display_name salvo no comentário
    if (
      actorOptions?.actor === 'technician' &&
      actorOptions.actorTechnicianName &&
      author === norm(actorOptions.actorTechnicianName)
    ) {
      return true;
    }
    return false;
  };

  /** Badge/banner do modal: nunca conta mensagem do próprio usuário. */
  const selectedModalCommentsUnread = (() => {
    if (!selectedCard) return 0;
    if (cardDetailsOrderId === selectedCard.id && requiresExplicitCommentReadEffective) {
      return openModalCommentActions.filter((action) => {
        if (isAuthorOfComment(action.memberCreator.fullName, action.data.author_key)) return false;
        const views = action.data.views ?? [];
        if (!commentReaderKey) return true;
        return !views.some((v) => v.reader_key === commentReaderKey);
      }).length;
    }
    return commentUnreadByOrderId[selectedCard.id] ?? 0;
  })();

  /** Alinha badge do quadro com o cálculo local (exclui próprias mensagens). */
  useEffect(() => {
    if (!selectedCard?.id || !requiresExplicitCommentReadEffective) return;
    if (cardDetailsOrderId !== selectedCard.id) return;
    const orderId = selectedCard.id;
    const local = selectedModalCommentsUnread;
    setCommentUnreadByOrderId((prev) => {
      const server = prev[orderId] ?? 0;
      if (server === local) return prev;
      const next = { ...prev };
      if (local <= 0) delete next[orderId];
      else next[orderId] = local;
      return next;
    });
  }, [
    selectedCard?.id,
    selectedModalCommentsUnread,
    requiresExplicitCommentReadEffective,
    cardDetails?.actions,
  ]);

  const applyCommentsToOpenCard = (orderId: string, comments: Awaited<ReturnType<typeof getServiceOrderComments>>) => {
    if (selectedCardRef.current?.id !== orderId) return;
    const actions = comments.map(commentToAction);
    setCardDetailsOrderId(orderId);
    setCardDetails((prev) => {
      const next = {
        actions,
        attachments: prev?.attachments ?? [],
      };
      vehicleCardDetailsCacheRef.current.set(orderId, {
        actions: cloneCachedActions(actions),
        attachments: cloneCachedAttachments(next.attachments),
      });
      return next;
    });
  };

  const handleUpdateComment = async (actionId: string, nextText: string) => {
    if (!selectedCard || !actionId || !nextText.trim()) {
      setEditingActionId(null);
      return;
    }
    const orderId = selectedCard.id;
    setActionLoadingId(actionId);
    try {
      await updateServiceOrderComment(orderId, actionId, nextText.trim());
      const comments = await getServiceOrderComments(orderId);
      applyCommentsToOpenCard(orderId, comments);
      setEditingActionId(null);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao atualizar comentário.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteComment = async (actionId: string) => {
    if (!selectedCard || !actionId) return;
    if (!confirm('Excluir este comentário? Esta ação não pode ser desfeita.')) return;
    const orderId = selectedCard.id;
    setActionLoadingId(actionId);
    try {
      await deleteServiceOrderComment(orderId, actionId);
      const comments = await getServiceOrderComments(orderId);
      applyCommentsToOpenCard(orderId, comments);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao excluir comentário.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const reloadCommentsQuiet = async (orderId: string) => {
    const comments = await getServiceOrderComments(orderId);
    applyCommentsToOpenCard(orderId, comments);
  };

  const handleMarkSingleCommentRead = async (commentId: string) => {
    if (!selectedCard?.id || !commentId) return;
    setActionLoadingId(commentId);
    try {
      await markServiceOrderCommentViewed(selectedCard.id, commentId);
      await reloadCommentsQuiet(selectedCard.id);
      void refreshCommentUnreadCounts();
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao marcar mensagem como lida.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleToggleCommentReaction = async (commentId: string, emoji: string) => {
    if (!selectedCard?.id || !commentId || !emoji) return;
    try {
      await toggleServiceOrderCommentReaction(selectedCard.id, commentId, emoji);
      await reloadCommentsQuiet(selectedCard.id);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao reagir.');
    }
  };

  const handleSaveDescription = async (nextText: string) => {
    if (!selectedCard) return;
    setIsSavingDesc(true);
    try {
      await updateServiceOrderDescription(selectedCard.id, nextText, actorOptions);
      const updatedCard = { ...selectedCard, desc: nextText };
      setSelectedCard(updatedCard);
      setCards(prev => prev.map(c => c.id === updatedCard.id ? updatedCard : c));
      setIsEditingDesc(false);
      refreshModalDetails();
    } catch (err: any) {
      alert(err?.message ?? "Erro ao atualizar a descrição.");
    } finally {
      setIsSavingDesc(false);
    }
  };

  const discardDadosFichaChanges = useCallback(() => {
    if (!serviceOrderDetail) {
      setIsDadosFichaExpanded(false);
      return;
    }
    const c = serviceOrderDetail.customers;
    setEditFichaForm({
      name: c?.name ?? '',
      cpf: c?.cpf ?? '',
      phone: c?.phone ?? '',
      email: c?.email ?? '',
      cep: c?.cep ?? '',
      address: c?.address ?? '',
      addressNumber: c?.address_number ?? '',
      vehicleModel: serviceOrderDetail.vehicle_model ?? '',
      vehicleBrand: serviceOrderDetail.vehicle_brand ?? '',
      moduleIdentification: serviceOrderDetail.module_identification ?? '',
      plate: (serviceOrderDetail.plate ?? '').toUpperCase(),
      mileageKm: serviceOrderDetail.mileage_km ?? '',
      vehicleColor: serviceOrderDetail.vehicle_color ?? '',
      vehicleYear: serviceOrderDetail.vehicle_year ?? '',
      vehicleEngineInfo: serviceOrderDetail.vehicle_engine_info ?? '',
      vehicleChassis: serviceOrderDetail.vehicle_chassis ?? '',
      moduleKind: parseModuleKind(serviceOrderDetail.module_kind) ?? '',
      moduleVehicleKind: parseModuleVehicleKind(serviceOrderDetail.module_vehicle_kind) ?? '',
      moduleProductOther: serviceOrderDetail.module_product_other ?? '',
      issueDescription: stripLegacyVehicleCategoryFromComplaint(
        serviceOrderDetail.issue_description ?? selectedCard?.desc ?? ''
      ),
    });
    editFichaDirtyRef.current = false;
    setIsDadosFichaExpanded(false);
  }, [serviceOrderDetail, selectedCard?.desc]);

  const handleSaveEditFicha = async () => {
    if (!selectedCard || !serviceOrderDetail?.customers?.id) return;
    if (loadingDetails || serviceOrderDetail.customers.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) return;
    if (isModuleMode) {
      if (!editFichaForm.moduleKind) {
        alert('Selecione o tipo de peça.');
        return;
      }
      if (editFichaForm.moduleKind === 'outro' && !editFichaForm.moduleProductOther.trim()) {
        alert('Descreva qual peça entrou (campo "Outra peça").');
        return;
      }
      if (!editFichaForm.moduleVehicleKind) {
        alert('Selecione se a peça é de automóvel ou de motocicleta.');
        return;
      }
    }
    setEditFichaSaving(true);
    try {
      await updateCustomer(serviceOrderDetail.customers.id, {
        name: editFichaForm.name.trim(),
        cpf: editFichaForm.cpf.trim() || null,
        phone: editFichaForm.phone.trim(),
        email: editFichaForm.email.trim() || null,
        cep: editFichaForm.cep.trim() || null,
        address: editFichaForm.address.trim() || null,
        addressNumber: editFichaForm.addressNumber.trim() || null,
      });
      await updateServiceOrderVehicle(selectedCard.id, {
        vehicleModel: editFichaForm.vehicleModel.trim(),
        vehicleBrand: isModuleMode ? undefined : editFichaForm.vehicleBrand.trim() || null,
        moduleIdentification: isModuleMode ? (editFichaForm.moduleIdentification.trim() || null) : undefined,
        plate: isModuleMode ? undefined : editFichaForm.plate.trim().toUpperCase(),
        vehicleColor: isModuleMode ? undefined : editFichaForm.vehicleColor.trim() || null,
        vehicleYear: isModuleMode ? undefined : editFichaForm.vehicleYear.trim() || null,
        vehicleEngineInfo: isModuleMode ? undefined : editFichaForm.vehicleEngineInfo.trim() || null,
        vehicleChassis: isModuleMode ? undefined : editFichaForm.vehicleChassis.trim() || null,
        moduleKind: isModuleMode ? editFichaForm.moduleKind || null : undefined,
        moduleVehicleKind: isModuleMode ? editFichaForm.moduleVehicleKind || null : undefined,
        moduleProductOther:
          isModuleMode && editFichaForm.moduleKind === 'outro'
            ? editFichaForm.moduleProductOther.trim() || null
            : isModuleMode
              ? null
              : undefined,
      }, actorOptions);
      if (!isModuleMode) {
        await updateServiceOrderMileage(selectedCard.id, editFichaForm.mileageKm.trim() || null, actorOptions);
      }
      if (!isModuleMode && can('canEditQueixa')) {
        const nextDesc = editFichaForm.issueDescription.trim();
        const prevDesc = stripLegacyVehicleCategoryFromComplaint(
          serviceOrderDetail.issue_description ?? selectedCard.desc ?? ''
        ).trim();
        if (nextDesc !== prevDesc) {
          await updateServiceOrderDescription(selectedCard.id, nextDesc, actorOptions);
        }
      }
      const updated = await getServiceOrderById(selectedCard.id);
      setServiceOrderDetail(updated);
      const newName = isModuleMode
        ? `${updated.vehicle_model || '—'} - ${updated.module_identification || '—'} - ${updated.customers?.name || 'Cliente'}`
        : `${updated.vehicle_model || 'Veículo'} - ${(updated.plate || '---').toUpperCase()} - ${updated.customers?.name || 'Cliente'}`;
      const updatedCard = {
        ...selectedCard,
        name: newName,
        desc: stripLegacyVehicleCategoryFromComplaint(updated.issue_description || ''),
        osNumber: updated.os_number ?? selectedCard.osNumber,
        mileageKm: updated.mileage_km ?? null,
        deliveryDate: updated.delivery_date ?? selectedCard.deliveryDate,
        dateLastActivity: updated.updated_at,
        vehicleColor: updated.vehicle_color ?? null,
        vehicleYear: updated.vehicle_year ?? null,
        vehicleEngineInfo: updated.vehicle_engine_info ?? null,
        vehicleChassis: updated.vehicle_chassis ?? null,
        vehicleBrand: updated.vehicle_brand ?? null,
        referenceLinks: parseReferenceLinksFromApi(updated.reference_links),
      };
      setSelectedCard(updatedCard);
      setCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
      setIsDadosFichaExpanded(false);
    } catch (err: any) {
      alert(err?.message ?? "Erro ao salvar alterações.");
    } finally {
      setEditFichaSaving(false);
    }
  };

  const handleEditFichaPlateLookup = async (force?: boolean) => {
    if (isModuleMode) return;
    const normalized = editFichaForm.plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (normalized.length < 7) {
      setEditFichaPlateLookupError('Informe a placa completa (mín. 7 caracteres).');
      return;
    }
    if (!force && lastEditFichaPlateFetchedRef.current === normalized) return;
    setEditFichaPlateLookupError(null);
    setEditFichaPlateLookupLoading(true);
    try {
      const result = await consultPlacaFipe(normalized);
      // Preservar a placa digitada (Mercosul); PlacaFipe pode devolver formato antigo.
      lastEditFichaPlateFetchedRef.current = normalized;
      setEditFichaForm((prev) => ({
        ...prev,
        plate: (prev.plate?.replace(/[^A-Za-z0-9]/g, '') || normalized).toUpperCase(),
        vehicleBrand: result.vehicleBrand?.trim() || prev.vehicleBrand,
        vehicleModel: result.vehicleModel?.trim() || prev.vehicleModel,
        vehicleColor: result.vehicleColor?.trim() || prev.vehicleColor,
        vehicleYear: result.vehicleYear?.trim() || prev.vehicleYear,
        vehicleEngineInfo: result.vehicleEngineInfo?.trim() || prev.vehicleEngineInfo,
        vehicleChassis: result.vehicleChassis?.trim() || prev.vehicleChassis,
      }));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Falha ao consultar placa.';
      setEditFichaPlateLookupError(msg);
    } finally {
      setEditFichaPlateLookupLoading(false);
    }
  };

  useEffect(() => {
    if (!isPatioPcModal) return;
    if (!isDadosFichaExpanded || !focusCustomerNameAfterExpand || !can('canEditFicha')) return;
    const id = window.setTimeout(() => {
      customerNameInputRef.current?.focus();
      customerNameInputRef.current?.select();
      setFocusCustomerNameAfterExpand(false);
    }, 80);
    return () => window.clearTimeout(id);
  }, [isPatioPcModal, isDadosFichaExpanded, focusCustomerNameAfterExpand, can]);

  const persistReferenceLinks = async (links: VehicleReferenceLink[]) => {
    if (!selectedCard || !serviceOrderDetail) return;
    if (loadingDetails || serviceOrderDetail.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) return;
    const filtered = links
      .map((l) => ({
        id: l.id,
        label: l.label.trim(),
        url: l.url.trim(),
      }))
      .filter((l) => l.url.length > 0);
    setReferenceLinksSaving(true);
    try {
      await updateServiceOrderReferenceLinks(selectedCard.id, filtered, actorOptions);
      const updated = await getServiceOrderById(selectedCard.id);
      setServiceOrderDetail(updated);
      setReferenceLinksDraft(parseReferenceLinksFromApi(updated.reference_links));
      const updatedCard = {
        ...selectedCard,
        referenceLinks: parseReferenceLinksFromApi(updated.reference_links),
        dateLastActivity: updated.updated_at,
      };
      setSelectedCard(updatedCard);
      setCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao salvar links.');
      throw err;
    } finally {
      setReferenceLinksSaving(false);
    }
  };

  const handleSaveReferenceLinks = async () => {
    if (!pendingReferenceLink) return;
    const urlTrim = pendingReferenceLink.url.trim();
    if (!urlTrim) return;
    const labelTrim = pendingReferenceLink.label.trim();
    const newLink: VehicleReferenceLink = {
      id: crypto.randomUUID(),
      label: labelTrim || urlTrim,
      url: urlTrim,
    };
    try {
      await persistReferenceLinks([...referenceLinksDraft, newLink]);
      setPendingReferenceLink(null);
    } catch {
      /* persistReferenceLinks já exibiu o alerta */
    }
  };

  const handleDeleteReferenceLink = async (linkId: string) => {
    const next = referenceLinksDraft.filter((l) => l.id !== linkId);
    try {
      await persistReferenceLinks(next);
    } catch {
      /* persistReferenceLinks já exibiu o alerta */
    }
  };

  const handleSaveExternalRepair = async () => {
    if (!selectedCard || !serviceOrderDetail) return;
    if (loadingDetails || serviceOrderDetail.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) return;
    const payload = draftToExternalRepairPayload(externalRepairDraft);
    setExternalRepairSaving(true);
    try {
      await updateServiceOrderExternalRepair(selectedCard.id, payload);
      const updated = await getServiceOrderById(selectedCard.id);
      setServiceOrderDetail(updated);
      const updatedCard = { ...selectedCard, externalRepair: payload, dateLastActivity: updated.updated_at };
      setSelectedCard(updatedCard);
      setCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
      setExternalRepairCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
      setIsExternalRepairEditing(false);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao salvar conserto externo.');
    } finally {
      setExternalRepairSaving(false);
    }
  };

  /** Registra o envio do módulo ao conserto externo: sai do quadro e vai para a aba. */
  const handleSendToExternalRepair = async (cardId: string) => {
    const boardCard =
      cards.find((c) => c.id === cardId) ??
      externalRepairCards.find((c) => c.id === cardId) ??
      (selectedCard?.id === cardId ? selectedCard : null);
    const currentStatus =
      selectedCard?.id === cardId
        ? (serviceOrderDetail?.status ?? selectedCard.idList)
        : boardCard?.idList;
    if (isExternalRepairStatus(currentStatus)) return;

    try {
      let repairPayload: ReturnType<typeof draftToExternalRepairPayload> = null;
      if (selectedCard?.id === cardId) {
        repairPayload =
          draftToExternalRepairPayload(externalRepairDraft) ??
          selectedCard.externalRepair ??
          serviceOrderDetail?.external_repair ??
          null;
      } else {
        repairPayload = boardCard?.externalRepair ?? null;
      }

      if (repairPayload) {
        await updateServiceOrderExternalRepair(cardId, repairPayload);
      } else {
        alert(
          'Abra a peça, preencha a seção Conserto externo (fornecedor, tipo de peça, etc.) e tente novamente.'
        );
        return;
      }

      await updateServiceOrderStatus(cardId, EXTERNAL_REPAIR_STATUS, actorOptions);
      setSelectedCard((prev) => (prev?.id === cardId ? null : prev));
      setCardInTransition((prev) => (prev?.id === cardId ? null : prev));
      setIsExternalRepairEditing(false);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao registrar envio ao conserto externo.');
    } finally {
      fetchDataRef.current(true);
    }
  };

  /** Registra o retorno do conserto externo: move para “Finalizado”. */
  const handleRegisterExternalReturn = async (cardId: string) => {
    try {
      await updateServiceOrderStatus(cardId, 'FINALIZADO', actorOptions);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao registrar chegada do conserto.');
    } finally {
      fetchDataRef.current(true);
    }
  };

  const budgetServiceOptions = useMemo(() => {
    if (!selectedCard) return [] as { key: string; label: string; budgetId: string; serviceIndex: number }[];
    return savedBudgets
      .filter((b) => b.serviceOrderId === selectedCard.id)
      .flatMap((budget) =>
        (Array.isArray(budget.services) ? budget.services : [])
          .map((svc, idx) => {
            const description = String(svc?.description ?? "").trim();
            if (!description) return null;
            return {
              key: `${budget.id}:${idx}`,
              label: description,
              budgetId: budget.id,
              serviceIndex: idx,
            };
          })
          .filter((row): row is { key: string; label: string; budgetId: string; serviceIndex: number } => !!row)
      );
  }, [savedBudgets, selectedCard]);

  useEffect(() => {
    if (!selectedCard || isModuleMode || labServiceLinksDraft.length === 0) {
      setLabOrdersLookup({});
      return;
    }
    let cancelled = false;
    const ids = [...new Set(labServiceLinksDraft.map((l) => l.laboratoryOrderId).filter(Boolean))];
    if (ids.length === 0) {
      setLabOrdersLookup({});
      return;
    }
    const run = async () => {
      const entries = await Promise.all(
        ids.map(async (id) => {
          try {
            const detail = await getServiceOrderById(id);
            return [id, detail] as const;
          } catch {
            return [id, null] as const;
          }
        })
      );
      if (cancelled) return;
      const map: Record<string, ServiceOrderDetail> = {};
      entries.forEach(([id, detail]) => {
        if (detail) map[id] = detail;
      });
      setLabOrdersLookup(map);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [selectedCard?.id, isModuleMode, labServiceLinksDraft]);

  useEffect(() => {
    if (isModuleMode) {
      setLabLinkedStatusByOrderId({});
      return;
    }
    const ids = [
      ...new Set(
        cards.flatMap((c) =>
          (Array.isArray(c.labServiceLinks) ? c.labServiceLinks : [])
            .map((l) => l.laboratoryOrderId)
            .filter(Boolean)
        )
      ),
    ];
    if (ids.length === 0) {
      setLabLinkedStatusByOrderId({});
      return;
    }
    let cancelled = false;
    const run = async () => {
      const rows = await Promise.all(
        ids.map(async (id) => {
          try {
            const d = await getServiceOrderById(id);
            return [id, d.status] as const;
          } catch {
            return [id, ""] as const;
          }
        })
      );
      if (cancelled) return;
      const map: Record<string, string> = {};
      rows.forEach(([id, st]) => {
        if (st) map[id] = st;
      });
      setLabLinkedStatusByOrderId(map);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [cards, isModuleMode, labLinkedStatusRefreshTick]);

  useEffect(() => {
    if (isModuleMode) return;
    const id = window.setInterval(() => {
      if (isBudgetOpenRef.current) return;
      setLabLinkedStatusRefreshTick((v) => v + 1);
    }, 8000);
    return () => window.clearInterval(id);
  }, [isModuleMode]);

  const handleSaveLabServiceLinks = useCallback(
    async (nextLinks: LabServiceLink[]) => {
      if (!selectedCard) return;
      setLabServiceLinksSaving(true);
      try {
        await updateServiceOrderLabServiceLinks(selectedCard.id, nextLinks, actorOptions);
        const updated = await getServiceOrderById(selectedCard.id);
        setServiceOrderDetail(updated);
        const normalizedLinks = Array.isArray(updated.lab_service_links)
          ? (updated.lab_service_links as LabServiceLink[])
          : [];
        setLabServiceLinksDraft(normalizedLinks);
        const updatedCard = {
          ...selectedCard,
          labServiceLinks: normalizedLinks,
          dateLastActivity: updated.updated_at,
        };
        setSelectedCard(updatedCard);
        setCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
      } catch (err: any) {
        alert(err?.message ?? "Erro ao salvar vínculo com laboratório.");
      } finally {
        setLabServiceLinksSaving(false);
      }
    },
    [actorOptions, selectedCard]
  );

  const copyPatioAttachmentsToLabOrder = async (
    laboratoryOrderId: string,
    paths: string[],
    sourceOrderId?: string
  ): Promise<boolean> => {
    const fromId = sourceOrderId || selectedCard?.id;
    if (!fromId || paths.length === 0) return false;
    setCopyingPatioOriginAttachments(true);
    try {
      const result = await copyServiceOrderPhotosFrom(laboratoryOrderId, fromId, paths);
      if (result.copied.length === 0) {
        alert('Não foi possível copiar os arquivos selecionados.');
        return false;
      }
      if (result.failed.length > 0) {
        alert(
          `${result.copied.length} arquivo${result.copied.length === 1 ? '' : 's'} copiado${result.copied.length === 1 ? '' : 's'}. ${result.failed.length} falharam.`
        );
      }
      if (isModuleMode && selectedCard?.id === laboratoryOrderId) {
        const photos = await getServiceOrderPhotos(selectedCard.id);
        setCardDetails((prev) => ({
          actions: prev?.actions ?? [],
          attachments: mapPhotosToAttachments(photos),
        }));
      }
      return true;
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Não foi possível copiar os anexos para o laboratório.');
      return false;
    } finally {
      setCopyingPatioOriginAttachments(false);
    }
  };

  const handleCreateLabServiceFromVehicle = async (overrideServiceLabel?: string) => {
    if (!selectedCard || !serviceOrderDetail?.customers?.id) return;
    if (serviceOrderDetail.customers.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) return;

    const selectedBudgetService = budgetServiceOptions.find((x) => x.key === newLabBudgetRef);
    const serviceLabel =
      (overrideServiceLabel ?? '').trim() ||
      (newLabServiceMode === "budget"
        ? selectedBudgetService?.label?.trim() ?? ""
        : newLabManualLabel.trim());
    if (!serviceLabel) {
      alert("Informe o serviço a enviar para o laboratório.");
      return;
    }

    if (!newLabProductKind) {
      alert("Selecione o item ou marque a opção para digitar o nome manualmente.");
      return;
    }
    if (newLabProductKind === OTHER_MODULE_KIND_ID && !newLabProductOther.trim()) {
      alert("Informe o nome da peça.");
      return;
    }

    saveLastLabProductKind(
      newLabProductKind === OTHER_MODULE_KIND_ID ? OTHER_MODULE_KIND_ID : newLabProductKind
    );

    const serviceDetails = newLabServiceDetails.trim();
    const patioOsRef = serviceOrderDetail.os_number ?? "—";
    let issueDescription = `Serviço enviado do pátio (OS #${patioOsRef}): ${serviceLabel}`;
    if (serviceDetails) {
      issueDescription += `\n\nDetalhes do serviço:\n${serviceDetails}`;
    }

    setCreatingLabService(true);
    try {
      const vehicleDisplay =
        [serviceOrderDetail.vehicle_brand, serviceOrderDetail.vehicle_model]
          .map((s) => String(s ?? "").trim())
          .filter(Boolean)
          .join(" ")
          .trim() || "Serviço de laboratório";

      const created = await createServiceOrder({
        customerId: serviceOrderDetail.customers.id,
        orderType: "module",
        vehicleModel: vehicleDisplay,
        moduleIdentification: serviceLabel,
        moduleKind: newLabProductKind,
        moduleVehicleKind: "carro",
        moduleProductOther:
          newLabProductKind === OTHER_MODULE_KIND_ID ? newLabProductOther.trim() || null : null,
        issueDescription,
        garantiaTag: newLabServiceGarantia ? true : undefined,
      });
      const linkSource = overrideServiceLabel ? "manual" : newLabServiceMode;
      const next: LabServiceLink[] = [
        ...labServiceLinksDraft,
        {
          id: crypto.randomUUID(),
          serviceLabel,
          serviceDetails: serviceDetails || null,
          source: linkSource,
          sourceBudgetId: selectedBudgetService?.budgetId ?? null,
          sourceBudgetItemIndex: selectedBudgetService?.serviceIndex ?? null,
          laboratoryOrderId: created.id,
          createdAt: new Date().toISOString(),
        },
      ];
      await handleSaveLabServiceLinks(next);
      if (selectedPatioOriginAttachmentPaths.length > 0) {
        await copyPatioAttachmentsToLabOrder(
          created.id,
          selectedPatioOriginAttachmentPaths,
          selectedCard.id
        );
      }
      // Novo envio: limpa campos e arquivos como se nada tivesse sido preenchido.
      setNewLabServiceMode("manual");
      setNewLabManualLabel("");
      setNewLabBudgetRef("");
      setNewLabServiceDetails("");
      setNewLabServiceGarantia(false);
      setNewLabProductKind("");
      setNewLabProductOther("");
      setSelectedPatioOriginAttachmentPaths([]);
    } catch (err: any) {
      alert(err?.message ?? "Não foi possível criar o serviço no laboratório.");
    } finally {
      setCreatingLabService(false);
    }
  };

  const handleQuickSendFromPatio = async (preset: LabQuickService) => {
    if (!newLabProductKind) {
      const last = loadLastLabProductKind();
      if (last) setNewLabProductKind(last as ModuleKind);
    }
    const kind = newLabProductKind || loadLastLabProductKind();
    if (!kind) {
      alert('Selecione o item antes do envio rápido.');
      return;
    }
    if (!newLabProductKind) setNewLabProductKind(kind as ModuleKind);
    setQuickSendingServiceId(preset.id);
    try {
      await handleCreateLabServiceFromVehicle(preset.label);
    } finally {
      setQuickSendingServiceId(null);
    }
  };

  const handleLabEvaluationSubmit = useCallback(
    async (payload: import('../lab/LabEvaluationSection').LabEvaluationSubmitPayload) => {
      if (!selectedCard) return;
      const updated = await saveServiceOrderLabEvaluation(selectedCard.id, {
        ...payload,
        evaluatedByName: commentAuthorName,
      });
      setServiceOrderDetail(updated);
      const newStatus = updated.status as ServiceOrderStatus;
      setSelectedCard((prev) => (prev ? { ...prev, idList: newStatus } : prev));
      setCards((prev) =>
        prev.map((c) => (c.id === selectedCard.id ? { ...c, idList: newStatus } : c))
      );
      window.dispatchEvent(new CustomEvent('rda-patio-budgets-changed'));
      void fetchDataRef.current(true);
    },
    [selectedCard, commentAuthorName]
  );

  const handleLabEvaluationDelete = useCallback(async () => {
    if (!selectedCard) return;
    const updated = await deleteServiceOrderLabEvaluation(selectedCard.id);
    setServiceOrderDetail(updated);
    const newStatus = updated.status as ServiceOrderStatus;
    setSelectedCard((prev) => (prev ? { ...prev, idList: newStatus } : prev));
    setCards((prev) =>
      prev.map((c) => (c.id === selectedCard.id ? { ...c, idList: newStatus } : c))
    );
    window.dispatchEvent(new CustomEvent('rda-patio-budgets-changed'));
    void fetchDataRef.current(true);
  }, [selectedCard]);

  const handleLabMarkUnrepairable = useCallback(
    async (payload: import('../lab/LabEvaluationSection').LabUnrepairablePayload) => {
      if (!selectedCard) return;
      const reason = payload.reason.trim();
      if (!reason) throw new Error('Informe o motivo.');

      const commentText = `Sem conserto — motivo:\n${reason}`;
      await addServiceOrderComment(
        selectedCard.id,
        commentText,
        commentAuthorName,
        actorOptions?.actor,
        actorOptions?.actor === 'technician' ? actorOptions.actorTechnicianSlug : undefined
      );

      for (let i = 0; i < payload.files.length; i++) {
        const file = payload.files[i];
        const originalName = file.name?.trim() || `foto_${Date.now()}_${i + 1}`;
        const safeName = /(^|_)sem_conserto_/i.test(originalName)
          ? originalName
          : `sem_conserto_${originalName}`;
        await uploadServiceOrderPhoto(selectedCard.id, file, safeName, {
          folderSlug: 'sem-conserto',
        });
      }

      await updateServiceOrderStatus(selectedCard.id, 'SEM_CONSERTO', actorOptions);
      const updated = await getServiceOrderById(selectedCard.id);
      setServiceOrderDetail(updated);
      setPhotoAlbumsRefreshKey((k) => k + 1);
      try {
        const photos = await getServiceOrderPhotos(selectedCard.id);
        setCardDetails((prev) => ({
          actions: prev?.actions ?? [],
          attachments: photos.map((p, i) => {
            const n = (p.name || '').toLowerCase();
            const mimeType = n.endsWith('.pdf')
              ? 'application/pdf'
              : /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/.test(n)
                ? 'image/*'
                : 'application/octet-stream';
            return {
              id: p.path || String(i),
              name: p.name,
              url: p.url,
              mimeType,
              previews: [{ url: p.url, width: 200, height: 200 }],
            };
          }),
        }));
      } catch {
        /* pastas ainda carregam via refreshKey */
      }
      const newStatus = (updated.status ?? 'SEM_CONSERTO') as ServiceOrderStatus;
      setSelectedCard((prev) =>
        prev
          ? {
              ...prev,
              idList: newStatus,
              dateLastActivity: updated.updated_at,
            }
          : prev
      );
      setCards((prev) =>
        prev.map((c) =>
          c.id === selectedCard.id
            ? { ...c, idList: newStatus, dateLastActivity: updated.updated_at }
            : c
        )
      );
      void fetchDataRef.current(true);
    },
    [selectedCard, commentAuthorName, actorOptions]
  );

  const handleDeleteExternalRepair = async () => {
    if (!selectedCard || !serviceOrderDetail) return;
    if (loadingDetails || serviceOrderDetail.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) return;
    const saved =
      (serviceOrderDetail as ServiceOrderDetail & { external_repair?: ExternalRepair | null })
        .external_repair ??
      selectedCard.externalRepair ??
      null;
    if (!hasExternalRepairData(saved)) {
      setExternalRepairDraft(EMPTY_EXTERNAL_REPAIR_DRAFT);
      setIsExternalRepairEditing(false);
      return;
    }
    if (
      !window.confirm(
        'Excluir os dados de conserto externo desta peça?\n\nEssa ação remove fornecedor, serviço e demais informações registradas nesta seção.'
      )
    ) {
      return;
    }
    setExternalRepairSaving(true);
    try {
      await updateServiceOrderExternalRepair(selectedCard.id, null);
      const wasExternal = isExternalRepairStatus(serviceOrderDetail.status ?? selectedCard.idList);
      if (wasExternal) {
        await updateServiceOrderStatus(selectedCard.id, 'AVALIACAO_TECNICA', actorOptions);
      }
      const updated = await getServiceOrderById(selectedCard.id);
      // Garante que o estado local não reutilize fallbacks de produto/pátio.
      setServiceOrderDetail({
        ...updated,
        external_repair: null,
      } as ServiceOrderDetail);
      setExternalRepairDraft(EMPTY_EXTERNAL_REPAIR_DRAFT);
      setIsExternalRepairEditing(false);
      const newStatus = (updated.status ?? 'AVALIACAO_TECNICA') as ServiceOrderStatus;
      const updatedCard = {
        ...selectedCard,
        externalRepair: null,
        idList: newStatus,
        dateLastActivity: updated.updated_at,
      };
      setSelectedCard(updatedCard);
      setCards((prev) => prev.map((c) => (c.id === selectedCard.id ? updatedCard : c)));
      setExternalRepairCards((prev) => prev.filter((c) => c.id !== selectedCard.id));
      void fetchDataRef.current(true);
    } catch (err: any) {
      alert(err?.message ?? 'Erro ao excluir conserto externo.');
    } finally {
      setExternalRepairSaving(false);
    }
  };

  const startExternalRepairEditing = () => {
    if (!serviceOrderDetail) return;
    setExternalRepairDraft(
      buildExternalRepairDraft(
        serviceOrderDetail as ServiceOrderDetail & {
          external_repair?: ExternalRepair | null;
        },
        selectedCard?.externalRepair ?? null
      )
    );
    setIsExternalRepairEditing(true);
  };

  const handleRemoveLabServiceLink = async (linkId: string) => {
    const link = labServiceLinksDraft.find((l) => l.id === linkId);
    if (!link) return;
    const label = link.serviceLabel?.trim() || "este serviço";
    if (
      !window.confirm(
        `Remover "${label}" e excluir também a OS/card correspondente no laboratório?\n\nEssa ação arquiva a ordem do laboratório. Não será preciso excluir nos dois lugares.`
      )
    ) {
      return;
    }
    const next = labServiceLinksDraft.filter((l) => l.id !== linkId);
    await handleSaveLabServiceLinks(next);
    void fetchDataRef.current(true);
  };

  // --- Budget Functions ---

  const openBudgetModal = (budgetToEdit?: SavedBudget | null) => {
    const isEdit = budgetToEdit && typeof budgetToEdit === 'object' && 'id' in budgetToEdit && 'services' in budgetToEdit && Array.isArray(budgetToEdit.services);
    if (isEdit && budgetToEdit) {
      setEditingBudget(budgetToEdit);
      setBudgetDiagnosis(budgetToEdit.diagnosis ?? '');
      setBudgetServices(budgetToEdit.services.length > 0
        ? budgetToEdit.services.map((s, i) => ({
            id: `s-${budgetToEdit.id}-${i}`,
            description: s.description,
            laborHours:
              s.labor_hours != null && Number.isFinite(Number(s.labor_hours)) ? Number(s.labor_hours) : null,
            outsourced: s.outsourced === true,
            sourceIndex: i,
          }))
        : [{ id: '1', description: '', laborHours: null }]);
      setBudgetParts(
        budgetToEdit.parts.length > 0
          ? budgetToEdit.parts.map((p, i) => ({
              id: `p-${budgetToEdit.id}-${i}`,
              description: p.description,
              quantity: p.quantity || '1',
              fromStock: p.fromStock === true,
              workshopPartId: p.workshopPartId,
              sourceIndex: i,
            }))
          : [{ id: '1', description: '', quantity: '1' }]
      );
      setBudgetObservations(budgetToEdit.observations ?? '');
    } else {
      setEditingBudget(null);
      setBudgetServices([{ id: '1', description: '', laborHours: null }]);
      setBudgetParts([{ id: '1', description: '', quantity: '1' }]);
      // Diagnóstico do orçamento começa vazio; a queixa da OS vai em `clientComplaint`.
      setBudgetDiagnosis('');
      setBudgetObservations('');
    }
    setBudgetEditSessionId((n) => n + 1);
    setBudgetOsPeekOpen(false);
    setIsBudgetOpen(true);
    getWorkshopServices().then(setWorkshopServices).catch(() => setWorkshopServices([]));
    void getWorkshopParts()
      .then((catalog) => {
        setWorkshopParts(catalog);
        if (isEdit && budgetToEdit && budgetToEdit.parts.length > 0) {
          setBudgetParts(
            budgetToEdit.parts.map((p, i) => {
              const flags = resolveBudgetPartStockFlags(p.description, catalog, p);
              return {
                id: `p-${budgetToEdit.id}-${i}`,
                description: p.description,
                quantity: p.quantity || '1',
                sourceIndex: i,
                ...flags,
              };
            })
          );
        }
      })
      .catch(() => setWorkshopParts([]));
  };

  const openBudgetForView = useCallback(
    (budget: SavedBudget) => {
      setViewingBudget(budget);
      if (selectedCard && budget.serviceOrderId === selectedCard.id) {
        setConferenceBudgetId(budget.id);
      }
    },
    [selectedCard?.id]
  );

  const handleVerifyBudget = async (budgetId: string) => {
    if (!selectedCard || !canVerifyBudgetsEffective) return;
    const budget = savedBudgets.find((b) => b.id === budgetId);
    if (!budget) return;
    setVerifyingBudgetId(budgetId);
    try {
      const updated = await verifyServiceOrderBudget(
        selectedCard.id,
        budgetId,
        { verifiedByName: commentAuthorName?.trim() || 'Administrador' },
        actorOptions
      );
      const mergedBudgets = savedBudgets.map((b) => (b.id === updated.id ? { ...b, ...updated } : b));
      setSavedBudgets(mergedBudgets);
      setViewingBudget((prev) => (prev?.id === updated.id ? { ...prev, ...updated } : prev));
      const siblings = mergedBudgets
        .filter((b) => b.serviceOrderId === selectedCard.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const nextPending = siblings.find((b) => b.id !== updated.id && !isBudgetVerified(b));
      if (nextPending) {
        setConferenceBudgetId(nextPending.id);
      }
      window.dispatchEvent(new CustomEvent('rda-patio-budgets-changed'));
    } catch (err: unknown) {
      alert((err as Error)?.message ?? 'Erro ao verificar orçamento.');
    } finally {
      setVerifyingBudgetId(null);
    }
  };

  useEffect(() => {
    if (!selectedCard?.id) {
      setConferenceBudgetId(null);
      return;
    }
    const list = savedBudgets
      .filter((b) => b.serviceOrderId === selectedCard.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    if (list.length === 0) {
      setConferenceBudgetId(null);
      return;
    }
    setConferenceBudgetId((prev) => {
      if (prev && list.some((b) => b.id === prev)) return prev;
      const pending = list.find((b) => !isBudgetVerified(b));
      return pending?.id ?? list[list.length - 1].id;
    });
  }, [selectedCard?.id, savedBudgets]);

  const handleDeleteBudget = async () => {
    if (!selectedCard || !viewingBudget) return;
    if (!confirm('Tem certeza que deseja excluir este orçamento? Esta ação não pode ser desfeita.')) return;
    setDeletingBudgetId(viewingBudget.id);
    try {
      await deleteServiceOrderBudget(selectedCard.id, viewingBudget.id);
      setSavedBudgets((prev) => prev.filter((b) => b.id !== viewingBudget.id));
      setViewingBudget(null);
      window.dispatchEvent(new CustomEvent("rda-patio-budgets-changed"));
    } catch (err: unknown) {
      alert((err as Error)?.message ?? 'Erro ao excluir orçamento.');
    } finally {
      setDeletingBudgetId(null);
    }
  };

  const printBudget = (budget: SavedBudget, mileageKm?: string | null) => {
    printBudgetWithDetail(budget, serviceOrderDetail ?? historyServiceOrderDetail ?? null, {
      isModuleMode,
      mileageKm: mileageKm ?? null,
    });
  };

  const printBudgetMechanicCopy = (budget: SavedBudget, mileageKm?: string | null) => {
    printBudgetMechanicWithDetail(budget, serviceOrderDetail ?? historyServiceOrderDetail ?? null, {
      isModuleMode,
      mileageKm: mileageKm ?? null,
    });
  };

  const handlePrintLabModuleFicha = useCallback(() => {
    if (!isModuleMode || !serviceOrderDetail || !selectedCard) return;
    const photoUrls = (cardDetails?.attachments ?? [])
      .map((a) => a.url)
      .filter((u): u is string => !!u?.trim() && !isPdfAttachmentUrl(u));
    printLabModuleFicha({
      detail: serviceOrderDetail,
      complaint: stripLegacyVehicleCategoryFromComplaint(
        serviceOrderDetail.issue_description ?? selectedCard.desc ?? ''
      ),
      statusLabel: lists.find((l) => l.id === selectedCard.idList)?.name,
      photoUrls,
      technicianName: selectedCard.members?.[0]?.fullName ?? null,
      deliveryDate: serviceOrderDetail.delivery_date ?? selectedCard.deliveryDate ?? null,
      referenceLinks: parseReferenceLinksFromApi(serviceOrderDetail.reference_links),
    });
  }, [isModuleMode, serviceOrderDetail, selectedCard, cardDetails, lists]);

  const handleOpenLabOsLabel = useCallback(() => {
    if (!isModuleMode || !selectedCard) return;
    const title = parsePatioCardTitle(selectedCard.name);
    const customerName =
      (serviceOrderDetail?.customers?.name ?? title.customer ?? '').trim() || 'Cliente';
    const vehicleName =
      (serviceOrderDetail?.vehicle_model ?? title.vehicle ?? '').trim() || 'Veículo';
    const prepared = prepareLabOsLabelComplaint(
      stripLegacyVehicleCategoryFromComplaint(
        serviceOrderDetail?.issue_description ?? selectedCard.desc ?? ''
      )
    );
    setLabOsLabel({
      serviceOrderId: selectedCard.id,
      customerName,
      vehicleName,
      complaint: prepared.complaint,
      fromPatio: prepared.fromPatio,
      benchSlot:
        typeof serviceOrderDetail?.bench_slot === 'number'
          ? serviceOrderDetail.bench_slot
          : typeof selectedCard.benchSlot === 'number'
            ? selectedCard.benchSlot
            : null,
      oficinaShelf:
        typeof serviceOrderDetail?.oficina_shelf === 'string'
          ? serviceOrderDetail.oficina_shelf
          : typeof selectedCard.oficinaShelf === 'string'
            ? selectedCard.oficinaShelf
            : null,
    });
  }, [isModuleMode, selectedCard, serviceOrderDetail]);

  /** Etiqueta da OS do laboratório a partir de um vínculo na aba Serviços Laboratório do veículo. */
  const handlePrintLabServiceLinkLabel = useCallback(
    async (laboratoryOrderId: string) => {
      if (!laboratoryOrderId) return;
      const link = labServiceLinksDraft.find((l) => l.laboratoryOrderId === laboratoryOrderId);
      let linked = labOrdersLookup[laboratoryOrderId] ?? null;
      if (!linked) {
        try {
          linked = await getServiceOrderById(laboratoryOrderId);
          setLabOrdersLookup((prev) => ({ ...prev, [laboratoryOrderId]: linked! }));
        } catch {
          linked = null;
        }
      }
      const title = selectedCard ? parsePatioCardTitle(selectedCard.name) : null;
      const customerName =
        (
          linked?.customers?.name ??
          serviceOrderDetail?.customers?.name ??
          title?.customer ??
          ''
        ).trim() || 'Cliente';
      const vehicleFromPatio = [serviceOrderDetail?.vehicle_brand, serviceOrderDetail?.vehicle_model]
        .map((s) => String(s ?? '').trim())
        .filter(Boolean)
        .join(' ');
      const vehicleName =
        (linked?.vehicle_model?.trim() ||
          vehicleFromPatio ||
          title?.vehicle?.trim() ||
          '').trim() || 'Veículo';
      const prepared = prepareLabOsLabelComplaint(
        stripLegacyVehicleCategoryFromComplaint(linked?.issue_description ?? '')
      );
      // Etiqueta: só o nome do serviço — sem «Detalhes do serviço».
      const complaint =
        prepared.complaint ||
        link?.serviceLabel?.trim() ||
        'Serviço de laboratório';
      setLabOsLabel({
        serviceOrderId: laboratoryOrderId,
        customerName,
        vehicleName,
        complaint,
        // Vínculo na aba Serviços Laboratório do veículo = origem pátio.
        fromPatio: true,
        benchSlot: typeof linked?.bench_slot === 'number' ? linked.bench_slot : null,
        oficinaShelf:
          typeof linked?.oficina_shelf === 'string' ? linked.oficina_shelf : null,
      });
    },
    [
      labServiceLinksDraft,
      labOrdersLookup,
      serviceOrderDetail,
      selectedCard,
    ]
  );

  const handleOpenPatioKeyLabel = useCallback(() => {
    if (isModuleMode || !selectedCard) return;
    const title = parsePatioCardTitle(selectedCard.name);
    const customerName =
      (serviceOrderDetail?.customers?.name ?? title.customer ?? '').trim() || '—';
    const vehicleModel =
      (serviceOrderDetail?.vehicle_model ?? title.vehicle ?? '').trim() || '—';
    const vehicleColor =
      (serviceOrderDetail?.vehicle_color ?? selectedCard.vehicleColor ?? '').trim() || '—';
    const plate = (
      serviceOrderDetail?.plate ??
      title.plateOrModule ??
      ''
    )
      .trim()
      .toUpperCase() || '—';
    setPatioKeyLabel({
      customerName,
      vehicleModel,
      vehicleColor,
      plate,
    });
  }, [isModuleMode, selectedCard, serviceOrderDetail]);

  const handleOpenPatioPecasLabel = useCallback(() => {
    if (isModuleMode || !selectedCard) return;
    const title = parsePatioCardTitle(selectedCard.name);
    const vehicleModel =
      (serviceOrderDetail?.vehicle_model ?? title.vehicle ?? '').trim() || '—';
    const vehicleColor =
      (serviceOrderDetail?.vehicle_color ?? selectedCard.vehicleColor ?? '').trim() || '—';
    const plate = (
      serviceOrderDetail?.plate ??
      title.plateOrModule ??
      ''
    )
      .trim()
      .toUpperCase() || '—';
    const customerName =
      (serviceOrderDetail?.customers?.name ?? title.customer ?? '').trim() || '—';
    const yearRaw = serviceOrderDetail?.vehicle_year;
    const vehicleYear =
      typeof yearRaw === 'string' && yearRaw.trim() ? yearRaw.trim() : null;
    setPatioPecasLabel({
      vehicleModel,
      vehicleColor,
      plate,
      customerName,
      vehicleYear,
    });
  }, [isModuleMode, selectedCard, serviceOrderDetail]);

  const addServiceRow = () => {
    const newId = Date.now().toString();
    scrollBudgetServicesAddRef.current = true;
    pendingFocusServiceIdRef.current = newId;
    setSuggestionsForServiceId(null);
    setBudgetServices((prev) => [...prev, { id: newId, description: '', laborHours: null }]);
  };

  const addPartRow = () => {
    const newId = Date.now().toString();
    scrollBudgetPartsAddRef.current = true;
    pendingFocusPartIdRef.current = newId;
    setSuggestionsForPartId(null);
    setBudgetParts((prev) => [...prev, { id: newId, description: '', quantity: '1' }]);
  };

  const removeServiceRow = (id: string) => {
    setBudgetServices(budgetServices.filter(i => i.id !== id));
  };

  const removePartRow = (id: string) => {
    setBudgetParts(budgetParts.filter(i => i.id !== id));
  };

  const moveServiceRowToIndex = (id: string, toIndex: number) => {
    setBudgetServices((prev) => {
      const from = prev.findIndex((item) => item.id === id);
      if (from < 0) return prev;
      return moveItemInList(prev, from, toIndex);
    });
  };

  const movePartRowToIndex = (id: string, toIndex: number) => {
    setBudgetParts((prev) => {
      const from = prev.findIndex((item) => item.id === id);
      if (from < 0) return prev;
      return moveItemInList(prev, from, toIndex);
    });
  };

  const keepPartSuggestionsOpen = () => {
    if (partSuggestionCloseTimerRef.current) {
      clearTimeout(partSuggestionCloseTimerRef.current);
      partSuggestionCloseTimerRef.current = null;
    }
  };

  const updateServiceDescription = (id: string, value: string) => {
    setBudgetServices((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const trimmed = value.trim();
        const match = workshopServices.find((ws) => ws.name.trim() === trimmed);
        const outsourced = !trimmed ? false : item.outsourced === true;
        return {
          ...item,
          description: value,
          laborHours: match ? (match.labor_hours ?? null) : null,
          outsourced,
        };
      })
    );
  };

  const updatePartDescription = (id: string, value: string) => {
    setBudgetParts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const flags = resolveBudgetPartStockFlags(value, workshopParts, item);
        return { ...item, description: value, ...flags };
      })
    );
  };

  const updatePartQuantity = (id: string, delta: number) => {
    setBudgetParts(budgetParts.map(item => {
      if (item.id === id) {
        const currentQty = parseInt(item.quantity) || 0;
        const newQty = Math.max(1, currentQty + delta);
        return { ...item, quantity: newQty.toString() };
      }
      return item;
    }));
  };

  const addServiceFromList = (svc: WorkshopService) => {
    scrollBudgetServicesAddRef.current = true;
    const outsourced = isBudgetOutsourcedSuggestion(svc);
    setBudgetServices((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        description: svc.name,
        laborHours: outsourced ? null : (svc.labor_hours ?? null),
        outsourced,
      },
    ]);
    setIsServiceListOpen(false);
  };

  const getServiceSuggestions = (description: string) => {
    const q = normalizeText(description.trim());
    if (!q) return [];
    const out: WorkshopService[] = [];
    for (const s of workshopServices) {
      if (normalizeText(s.name).includes(q)) {
        out.push(s);
        if (out.length >= 12) break;
      }
    }
    return out;
  };

  const workshopPartsSearchIndex = useMemo(
    () => workshopParts.map((p) => ({ part: p, key: normalizeText(p.name) })),
    [workshopParts]
  );

  const getPartSuggestions = (description: string) => {
    const q = normalizeText(description.trim());
    if (!q) return [];
    const out: WorkshopPart[] = [];
    for (const entry of workshopPartsSearchIndex) {
      if (entry.key.includes(q)) {
        out.push(entry.part);
        if (out.length >= 12) break;
      }
    }
    return out;
  };

  const budgetPartQuickViewCatalogNumber = useMemo(() => {
    if (!budgetPartQuickView) return undefined;
    const idx = workshopParts.findIndex((p) => p.id === budgetPartQuickView.id);
    return idx >= 0 ? idx + 1 : undefined;
  }, [budgetPartQuickView, workshopParts]);

  const focusedServiceDescription = suggestionsForServiceId
    ? budgetServices.find((s) => s.id === suggestionsForServiceId)?.description
    : undefined;

  useEffect(() => {
    const update = () => {
      if (suggestionsForServiceId && focusedServiceInputRef.current) {
        const rect = focusedServiceInputRef.current.getBoundingClientRect();
        const next = { top: rect.bottom + 4, left: rect.left, width: rect.width };
        setSuggestionBoxPosition((prev) =>
          prev && prev.top === next.top && prev.left === next.left && prev.width === next.width
            ? prev
            : next
        );
      } else {
        setSuggestionBoxPosition(null);
      }
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [suggestionsForServiceId]);

  // Textarea de serviço cresce com o texto — só reposiciona a janela, sem rebind a cada tecla na lista.
  useLayoutEffect(() => {
    if (!suggestionsForServiceId || !focusedServiceInputRef.current) return;
    const rect = focusedServiceInputRef.current.getBoundingClientRect();
    const next = { top: rect.bottom + 4, left: rect.left, width: rect.width };
    setSuggestionBoxPosition((prev) =>
      prev && prev.top === next.top && prev.left === next.left && prev.width === next.width
        ? prev
        : next
    );
  }, [suggestionsForServiceId, focusedServiceDescription]);

  useEffect(() => {
    const update = () => {
      if (suggestionsForPartId && focusedPartInputRef.current) {
        const rect = focusedPartInputRef.current.getBoundingClientRect();
        const next = { top: rect.bottom + 4, left: rect.left, width: rect.width };
        setPartSuggestionBoxPosition((prev) =>
          prev && prev.top === next.top && prev.left === next.left && prev.width === next.width
            ? prev
            : next
        );
      } else {
        setPartSuggestionBoxPosition(null);
      }
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [suggestionsForPartId]);

  useEffect(() => {
    if (!scrollBudgetServicesAddRef.current) return;
    scrollBudgetServicesAddRef.current = false;
    const focusId = pendingFocusServiceIdRef.current;
    pendingFocusServiceIdRef.current = null;
    if (focusId) setFocusServiceId(focusId);
    const timer = window.setTimeout(() => {
      budgetServicesAddRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [budgetServices.length]);

  useEffect(() => {
    if (!scrollBudgetPartsAddRef.current) return;
    scrollBudgetPartsAddRef.current = false;
    const focusId = pendingFocusPartIdRef.current;
    pendingFocusPartIdRef.current = null;
    if (focusId) setFocusPartId(focusId);
    const timer = window.setTimeout(() => {
      budgetPartsAddRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [budgetParts.length]);

  useEffect(() => {
    if (!focusServiceId) return;
    const timer = window.setTimeout(() => setFocusServiceId(null), 400);
    return () => window.clearTimeout(timer);
  }, [focusServiceId]);

  useLayoutEffect(() => {
    if (!focusPartId) return;
    const el = document.querySelector(
      `[data-budget-part-id="${focusPartId}"]`
    ) as HTMLInputElement | null;
    el?.focus();
  }, [focusPartId]);

  useEffect(() => {
    if (!focusPartId) return;
    const timer = window.setTimeout(() => setFocusPartId(null), 400);
    return () => window.clearTimeout(timer);
  }, [focusPartId]);

  const keepServiceSuggestionsOpen = () => {
    if (suggestionCloseTimerRef.current) {
      clearTimeout(suggestionCloseTimerRef.current);
      suggestionCloseTimerRef.current = null;
    }
  };

  const handleServiceInputFocus = (id: string) => {
    if (suggestionCloseTimerRef.current) {
      clearTimeout(suggestionCloseTimerRef.current);
      suggestionCloseTimerRef.current = null;
    }
    setSuggestionsForServiceId(id);
  };

  const handleServiceInputBlur = () => {
    suggestionCloseTimerRef.current = setTimeout(() => setSuggestionsForServiceId(null), 280);
  };

  const handlePartInputFocus = (id: string) => {
    if (partSuggestionCloseTimerRef.current) {
      clearTimeout(partSuggestionCloseTimerRef.current);
      partSuggestionCloseTimerRef.current = null;
    }
    setSuggestionsForPartId(id);
  };

  const handlePartInputBlur = () => {
    partSuggestionCloseTimerRef.current = setTimeout(() => setSuggestionsForPartId(null), 280);
  };

  const applySuggestion = (itemId: string, svc: WorkshopService) => {
    const outsourced = isBudgetOutsourcedSuggestion(svc);
    setBudgetServices((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              description: svc.name,
              laborHours: outsourced ? null : (svc.labor_hours ?? null),
              outsourced,
            }
          : item
      )
    );
    setSuggestionsForServiceId(null);
  };

  const applyPartSuggestion = (itemId: string, part: WorkshopPart) => {
    setBudgetParts((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const flags = resolveBudgetPartStockFlags(part.name, workshopParts, {
          fromStock: true,
          workshopPartId: part.id,
        });
        return { ...item, description: part.name, ...flags };
      })
    );
    setSuggestionsForPartId(null);
  };

  const handleCreateBudget = async (draft: PatioBudgetEditDraft) => {
    if (!selectedCard) return;

    const validServices = draft.services.filter(
      (s) => s.description.trim() || s.outsourced === true
    );
    const validParts = draft.parts.filter((p) => p.description.trim());

    if (validServices.length === 0 && validParts.length === 0 && !draft.diagnosis.trim()) {
      alert("Adicione pelo menos um serviço, peça ou diagnóstico.");
      return;
    }

    const nextServices = validServices.map((s) => {
      const previous =
        editingBudget && s.sourceIndex != null ? editingBudget.services[s.sourceIndex] : undefined;
      const row: Record<string, unknown> = previous ? { ...previous } : {};
      delete row.approved;
      row.description = resolveOutsourcedServiceDescription({
        description: s.description,
        outsourced: s.outsourced,
      });
      row.labor_hours =
        s.laborHours != null && Number.isFinite(Number(s.laborHours)) ? Number(s.laborHours) : null;
      row.outsourced = s.outsourced === true;
      return row;
    });
    const nextParts = validParts.map((p) => {
      const previous =
        editingBudget && p.sourceIndex != null ? editingBudget.parts[p.sourceIndex] : undefined;
      const mapped = mapPatioBudgetPartToPayload(p);
      const row: Record<string, unknown> = previous ? { ...previous } : {};
      delete row.approved;
      row.description = mapped.description;
      row.quantity = mapped.quantity;
      if (mapped.fromStock) {
        row.fromStock = true;
        if (mapped.workshopPartId) row.workshopPartId = mapped.workshopPartId;
        else delete row.workshopPartId;
      } else {
        delete row.fromStock;
        delete row.workshopPartId;
      }
      return row;
    });
    const retained = editingBudget
      ? retainBudgetApprovalsAfterEdit(editingBudget, { services: nextServices, parts: nextParts })
      : { services: nextServices, parts: nextParts };

    const payload = {
      cardName: selectedCard.name,
      diagnosis: draft.diagnosis.trim(),
      services: retained.services,
      parts: retained.parts,
      observations: draft.observations.trim(),
    };

    setSendingBudget(true);
    try {
      if (editingBudget) {
        const updated = await updateServiceOrderBudget(
          selectedCard.id,
          editingBudget.id,
          payload as Parameters<typeof updateServiceOrderBudget>[2],
          actorOptions
        );
        setSavedBudgets(prev => prev.map(b => b.id === editingBudget.id ? updated : b));
        setConferenceBudgetId(editingBudget.id);
        requestCloseBudgetModal();
        window.dispatchEvent(new CustomEvent("rda-patio-budgets-changed"));
        // Manutenções deriva serviços aprovados do orçamento + fechamento;
        // após rename no orçamento (ex.: fechamento em Finalizado), recarrega.
        if (!isModuleMode) {
          const plateFromCard = selectedCard.name
            ? parsePatioCardTitle(selectedCard.name).plateOrModule
            : null;
          const plate =
            (serviceOrderDetail?.id === selectedCard.id ? serviceOrderDetail.plate : null) ||
            plateFromCard ||
            null;
          void loadVehicleMaintenanceHistory(selectedCard.id, { force: true, plate });
        }
      } else {
        const budget = await createServiceOrderBudget(
          selectedCard.id,
          payload as Parameters<typeof createServiceOrderBudget>[1],
          actorOptions
        );
        setSavedBudgets(prev => [budget, ...prev]);
        setConferenceBudgetId(budget.id);
        requestCloseBudgetModal();
        window.dispatchEvent(new CustomEvent("rda-patio-budgets-changed"));
      }
    } catch (err: any) {
      alert(err?.message ?? "Erro ao salvar orçamento.");
    } finally {
      setSendingBudget(false);
    }
  };

  const handleDeliverVehicle = async (cardId: string) => {
    setArchivingId(cardId);
    try {
      await updateServiceOrderStatus(cardId, 'CANCELLED', actorOptions);
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setAbsentCards((prev) => prev.filter((c) => c.id !== cardId));
    } catch (error: any) {
      alert(error?.message ?? "Erro ao arquivar.");
    } finally {
      setArchivingId(null);
    }
  };

  /** Arquiva OS do laboratório vinculada (Recebido no modal do veículo). */
  const handleReceiveLabOrder = async (laboratoryOrderId: string) => {
    if (archivingId) return;
    const msg =
      'Confirmar recebimento desta peça do laboratório? A OS do laboratório será arquivada e irá para o histórico.';
    if (!window.confirm(msg)) return;
    setArchivingId(laboratoryOrderId);
    try {
      await updateServiceOrderStatus(laboratoryOrderId, 'CANCELLED', actorOptions);
      setLabLinkedStatusByOrderId((prev) => ({ ...prev, [laboratoryOrderId]: 'CANCELLED' }));
      setLabOrdersLookup((prev) => {
        const existing = prev[laboratoryOrderId];
        if (!existing) return prev;
        return { ...prev, [laboratoryOrderId]: { ...existing, status: 'CANCELLED' } };
      });
    } catch (error: any) {
      alert(error?.message ?? 'Erro ao arquivar.');
    } finally {
      setArchivingId(null);
    }
  };

  const handleUnarchive = async (card: BoardCard) => {
    if (unarchivingId) return;
    setUnarchiveError(null);
    setUnarchivingId(card.id);
    try {
      await updateServiceOrderStatus(
        card.id,
        isModuleMode ? 'PRONTO_PRA_RETIRADA' : 'FINALIZADO',
        actorOptions
      );
      setSelectedHistoryCard(null);
      setHistoryServiceOrderDetail(null);
      setHistorySavedBudgets([]);
      setViewingArchivedOs(false);
      viewingArchivedOsRef.current = false;
      setSelectedCard(null);
      setArchivedCards((prev) => prev.filter((c) => c.id !== card.id));
      setRecentArchivedCards((prev) => prev.filter((c) => c.id !== card.id));
      await fetchData(true);
      if (historySearchPlate.trim()) {
        void handleSearchHistory(historySearchPlate);
      }
    } catch (e: any) {
      setUnarchiveError(e?.message ?? 'Erro ao desarquivar.');
    } finally {
      setUnarchivingId(null);
    }
  };

  const getStatusConfig = (listName: string, listId?: string) => {
    if (isExternalRepairStatus(listId)) {
      return {
        style: EXTERNAL_REPAIR_STAGE.style,
        label: EXTERNAL_REPAIR_STAGE.name,
        ringClass: EXTERNAL_REPAIR_STAGE.ringClass,
      };
    }
    const byName = boardStages.find(
      (s) => s.name.toLowerCase() === listName.toLowerCase()
    );
    if (byName) return { style: byName.style, label: byName.name, ringClass: byName.ringClass };
    if (listId === "CANCELLED")
      return { style: "bg-zinc-600 text-zinc-300 border-zinc-600", label: "Arquivado", ringClass: getStageRingClass("CANCELLED") };
    return { style: getStageStyle(listId || "", flowKind), label: listName, ringClass: getStageRingClass(listId || "", flowKind) };
  };

  /** Etapa exibida no modal da OS (inclui "Em conserto", que não é coluna do quadro). */
  const resolveCardStageStatus = (card: TrelloCard): string =>
    String(serviceOrderDetail?.status ?? card.idList ?? "").trim();

  const resolveCardStageLabel = (card: TrelloCard): string => {
    const status = resolveCardStageStatus(card);
    if (isExternalRepairStatus(status)) return EXTERNAL_REPAIR_STAGE.name;
    return lists.find((l) => l.id === status)?.name ?? getStatusConfig("", status).label;
  };

  // Mapa de accent_color (perfil do técnico) para classes Tailwind
  const accentColorToStyle = (accent: string | null | undefined): string => {
    const c = (accent || 'zinc').toLowerCase();
    const map: Record<string, string> = {
      blue: 'bg-blue-600 text-white border-blue-600',
      emerald: 'bg-emerald-600 text-white border-emerald-600',
      violet: 'bg-violet-600 text-white border-violet-600',
      amber: 'bg-amber-500 text-white border-amber-500',
      rose: 'bg-rose-600 text-white border-rose-600',
      cyan: 'bg-cyan-600 text-white border-cyan-600',
      orange: 'bg-orange-500 text-white border-orange-500',
      zinc: 'bg-zinc-600 text-white border-zinc-600',
    };
    return map[c] ?? map.zinc;
  };

  // Lista de técnicos para o modal: usuários do sistema (com cor e foto do perfil)
  const defaultTechStyle = 'bg-zinc-600 text-white border-zinc-600';
  const TECHNICIANS = systemTechnicians.map((t) => ({
    id: t.id,
    name: capitalizeFirst((t.display_name || t.username || '').trim() || t.username),
    style: accentColorToStyle(t.accent_color) || defaultTechStyle,
    photo_url: t.photo_url ?? null,
  }));

  const getTechById = (id: string | null | undefined) => id ? systemTechnicians.find((t) => t.id === id) : undefined;

  const getMechanicButtonStyle = (mechanicName: string, memberId?: string | null) => {
    const tech = memberId ? getTechById(memberId) : undefined;
    if (tech) return accentColorToStyle(tech.accent_color);
    return defaultTechStyle;
  };

  const getCommentAuthorAvatar = (authorName: string, photoUrlFromComment?: string | null): { initial: string; avatarClass: string; useLogo: boolean; photoUrl?: string | null } => {
    const name = (authorName ?? '').trim();
    const initial = name ? name.charAt(0).toUpperCase() : '?';
    const normalized = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (normalized.includes('rei do abs')) {
      return { initial: '', avatarClass: '', useLogo: true };
    }
    if (photoUrlFromComment?.trim()) {
      return { initial, avatarClass: 'bg-zinc-600 text-white border-zinc-600', useLogo: false, photoUrl: photoUrlFromComment.trim() };
    }
    const tech = systemTechnicians.find(
      (t) =>
        (t.display_name && normalized.includes(String(t.display_name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) ||
        normalized.includes(String(t.username).toLowerCase())
    );
    if (tech) {
      return {
        initial,
        avatarClass: accentColorToStyle(tech.accent_color),
        useLogo: false,
        photoUrl: tech.photo_url ?? null,
      };
    }
    return { initial, avatarClass: 'bg-zinc-600 text-white border-zinc-600', useLogo: false };
  };

  // --- Attachment Functions ---
  /** Infere mimeType pelo nome do arquivo para exibir PDFs na seção Documentos. */
  const attachmentMimeType = (name: string): string => {
    const n = (name || "").toLowerCase();
    if (n.endsWith(".pdf")) return "application/pdf";
    if (/\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/.test(n)) return "image/*";
    return "application/octet-stream";
  };

  const mapPhotosToAttachments = useCallback(
    (photos: { path: string; name: string; url: string }[]): TrelloAttachment[] =>
      photos.map((p, i) => ({
        id: p.path || String(i),
        name: p.name,
        url: p.url,
        mimeType: attachmentMimeType(p.name),
        previews: [{ url: p.url, width: 200, height: 200 }],
      })),
    []
  );

  const albumFallbackPhotos = useMemo(() => {
    return (cardDetails?.attachments ?? [])
      .filter(
        (att) =>
          att.mimeType?.startsWith('image/') ||
          /\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/i.test(att.url || att.name || '')
      )
      .map((att) => ({
        url: att.url,
        name: att.name,
        path: String(att.id),
      }))
      .filter((p) => p.path && !/^\d+$/.test(p.path));
  }, [cardDetails?.attachments]);


  const preloadLightboxUrl = useCallback((url: string) => {
    const originalUrl = url.split('?')[0];
    if (!originalUrl || attachmentPreloadRef.current.has(originalUrl)) return;
    const img = new Image();
    img.decoding = 'async';
    // Pré-carrega a versão otimizada (mesma que o lightbox exibe) para abrir instantâneo.
    img.src = storageDisplayUrl(originalUrl);
    attachmentPreloadRef.current.add(originalUrl);
  }, []);

  const mapRotatedAttachments = useCallback(
    (
      attachments: TrelloAttachment[],
      path: string,
      previousBase: string,
      freshUrl: string,
      freshName: string
    ) =>
      attachments.map((a) =>
        a.id === path || a.url.split('?')[0] === previousBase
          ? {
              ...a,
              name: freshName,
              url: freshUrl,
              previews: [{ url: freshUrl, width: 200, height: 200 }],
            }
          : a
      ),
    []
  );

  const applyRotatedPhoto = useCallback(
    (
      path: string,
      previousUrl: string,
      freshUrl: string,
      freshName: string,
      serviceOrderId?: string
    ) => {
      const previousBase = previousUrl.split('?')[0];
      setCardDetails((prev) =>
        prev
          ? {
              ...prev,
              attachments: mapRotatedAttachments(
                prev.attachments,
                path,
                previousBase,
                freshUrl,
                freshName
              ),
            }
          : null
      );
      if (serviceOrderId) {
        const cached = vehicleCardDetailsCacheRef.current.get(serviceOrderId);
        if (cached) {
          vehicleCardDetailsCacheRef.current.set(serviceOrderId, {
            actions: cached.actions,
            attachments: mapRotatedAttachments(
              cached.attachments,
              path,
              previousBase,
              freshUrl,
              freshName
            ),
          });
        }
      }
      setPreviewImages((prev) => {
        if (!prev) return null;
        const items = prev.items.map((it) =>
          it.path === path || it.url.split('?')[0] === previousBase
            ? { ...it, url: freshUrl, name: freshName }
            : it
        );
        return { ...prev, items };
      });
      for (const cached of [...attachmentPreloadRef.current]) {
        if (cached.includes(previousBase) || cached.includes(freshUrl.split('?')[0])) {
          attachmentPreloadRef.current.delete(cached);
        }
      }
      preloadLightboxUrl(freshUrl);
    },
    [mapRotatedAttachments, preloadLightboxUrl]
  );

  const pendingRotationBlobUrlsRef = useRef<Set<string>>(new Set());
  const rotationUploadSeqRef = useRef<Map<string, number>>(new Map());
  const rotationBlobRetainRef = useRef<Map<string, Blob>>(new Map());

  const revokePendingBlobUrl = useCallback((blobUrl: string) => {
    if (!blobUrl.startsWith('blob:')) return;
    if (!pendingRotationBlobUrlsRef.current.has(blobUrl)) return;
    URL.revokeObjectURL(blobUrl);
    pendingRotationBlobUrlsRef.current.delete(blobUrl);
  }, []);

  const rotateAttachmentPhoto = useCallback(
    async (
      path: string,
      url: string,
      name: string,
      direction: 'cw' | 'ccw',
      sourceImage?: HTMLImageElement | null
    ) => {
      const serviceOrderId = selectedCardRef.current?.id;
      if (!serviceOrderId || !path || /^\d+$/.test(String(path))) return;
      const previousUrl = url;
      const retainKey = `${serviceOrderId}:${path}`;

      const rotated = await resolveRotatedImageBlob(direction, {
        url,
        name,
        sourceImage,
      });

      const previewUrl = URL.createObjectURL(rotated);
      pendingRotationBlobUrlsRef.current.add(previewUrl);
      rotationBlobRetainRef.current.set(retainKey, rotated);
      revokePendingBlobUrl(previousUrl);
      applyRotatedPhoto(path, previousUrl, previewUrl, name, serviceOrderId);

      const uploadSeq = (rotationUploadSeqRef.current.get(path) ?? 0) + 1;
      rotationUploadSeqRef.current.set(path, uploadSeq);

      void (async () => {
        try {
          const result = await rotateServiceOrderPhoto(serviceOrderId, path, rotated, name);
          if (rotationUploadSeqRef.current.get(path) !== uploadSeq) return;

          const freshUrl = bustStoragePublicUrl(result.url);
          revokePendingBlobUrl(previewUrl);
          rotationBlobRetainRef.current.delete(retainKey);
          applyRotatedPhoto(path, previewUrl, freshUrl, result.name || name, serviceOrderId);
        } catch (err) {
          if (rotationUploadSeqRef.current.get(path) !== uploadSeq) return;
          revokePendingBlobUrl(previewUrl);
          rotationBlobRetainRef.current.delete(retainKey);
          applyRotatedPhoto(path, previewUrl, previousUrl, name, serviceOrderId);
          const message = err instanceof Error ? err.message : 'Erro ao salvar foto girada.';
          alert(message);
        }
      })();

      return previewUrl;
    },
    [applyRotatedPhoto, revokePendingBlobUrl]
  );

  const handlePreviewIndexChange = useCallback((index: number) => {
    setPreviewImages((prev) =>
      prev && prev.currentIndex !== index ? { ...prev, currentIndex: index } : prev
    );
  }, []);

  const handleRotatePreviewPhoto = async (
    direction: 'cw' | 'ccw',
    index: number,
    sourceImage: HTMLImageElement | null
  ) => {
    const preview = previewImagesRef.current;
    if (!preview || !selectedCard || rotatingPreviewPhoto) return;
    const item = preview.items[index];
    if (!item?.path) return;

    setRotatingPreviewPhoto(true);
    try {
      await rotateAttachmentPhoto(item.path, item.url, item.name, direction, sourceImage);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao girar foto.';
      alert(message);
    } finally {
      setRotatingPreviewPhoto(false);
    }
  };

  const handleRotateGridPhoto = async (
    e: React.MouseEvent,
    path: string,
    url: string,
    name: string,
    direction: 'cw' | 'ccw'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (rotatingAttachmentPath === path) return;
    setRotatingAttachmentPath(path);
    try {
      await rotateAttachmentPhoto(path, url, name, direction);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao girar foto.';
      alert(message);
    } finally {
      setRotatingAttachmentPath(null);
    }
  };

  const handleDeleteAttachment = async (att: { id: string; url: string; name?: string }) => {
    if (!selectedCard) return;
    const path = String(att.id || '');
    if (!path || /^\d+$/.test(path)) {
      alert('Não foi possível localizar este arquivo para excluir.');
      return;
    }
    if (!window.confirm("Excluir este anexo permanentemente?")) return;
    setDeletingAttachmentId(att.id);
    try {
      await deleteServiceOrderPhoto(selectedCard.id, path);
      const photos = await getServiceOrderPhotos(selectedCard.id);
      setCardDetails((prev) => (prev ? { ...prev, attachments: mapPhotosToAttachments(photos) } : null));
      if (renameAttachmentId === att.id) {
        setRenameAttachmentId(null);
        setRenameAttachmentNewName("");
      }
      setPreviewImages((prev) => {
        if (!prev) return null;
        const urlBase = att.url.split('?')[0];
        const newItems = prev.items.filter((it) => it.url.split('?')[0] !== urlBase);
        if (newItems.length === 0) return null;
        const oldIdx = prev.items.findIndex((it) => it.url.split('?')[0] === urlBase);
        if (oldIdx === -1) return { items: newItems, currentIndex: Math.min(prev.currentIndex, newItems.length - 1) };
        let newIndex = prev.currentIndex;
        if (oldIdx < prev.currentIndex) newIndex = prev.currentIndex - 1;
        else if (oldIdx === prev.currentIndex) newIndex = Math.min(prev.currentIndex, newItems.length - 1);
        return { items: newItems, currentIndex: newIndex };
      });
      setPreviewPdf((prev) => (prev?.src === att.url ? null : prev));
    } catch (err: any) {
      alert(err?.message ?? "Erro ao excluir anexo.");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const handleRenameAttachment = async (att: { id: string; name: string }) => {
    if (!selectedCard) return;
    const path = String(att.id || '');
    const newName = renameAttachmentNewName.trim();
    if (!path || /^\d+$/.test(path)) {
      alert('Não foi possível localizar este arquivo para renomear.');
      return;
    }
    if (!newName) return;
    setRenamingAttachmentId(att.id);
    try {
      await renameServiceOrderPhoto(selectedCard.id, path, newName);
      const photos = await getServiceOrderPhotos(selectedCard.id);
      setCardDetails((prev) =>
        prev ? { ...prev, attachments: mapPhotosToAttachments(photos) } : null
      );
      setRenameAttachmentId(null);
      setRenameAttachmentNewName('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao renomear.');
    } finally {
      setRenamingAttachmentId(null);
    }
  };

  /** Compartilha imagem via Web Share API (WhatsApp, etc.). Tenta enviar como arquivo; fallback para URL. */
  const handleShareImage = async (e: React.MouseEvent, att: { url: string; name: string }) => {
    e.preventDefault();
    e.stopPropagation();
    if (!navigator.share) {
      window.open(att.url, '_blank');
      return;
    }
    try {
      const res = await fetch(att.url, { mode: 'cors' });
      const blob = await res.blob();
      const ext = (att.name.split('.').pop() || 'jpg').toLowerCase().replace(/jpeg/, 'jpg');
      const file = new File([blob], att.name || `image.${ext}`, { type: blob.type || 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: att.name });
        return;
      }
    } catch (_) {
      // CORS ou canShare não suportado: compartilhar URL
    }
    try {
      await navigator.share({ title: att.name, url: att.url });
    } catch (err: any) {
      if (err?.name !== 'AbortError') window.open(att.url, '_blank');
    }
  };

  const uploadAttachmentFiles = async (files: File[]) => {
    if (!selectedCard || files.length === 0) return;
    setIsUploading(true);
    try {
      for (const file of files) {
        const folderOpts =
          isAttachmentImageFile(file, file.name) && activePhotoFolderTarget
            ? {
                ...(activePhotoFolderTarget.folderId
                  ? { folderId: activePhotoFolderTarget.folderId }
                  : {}),
                ...(activePhotoFolderTarget.folderSlug
                  ? { folderSlug: activePhotoFolderTarget.folderSlug }
                  : {}),
              }
            : undefined;
        await uploadServiceOrderPhoto(selectedCard.id, file, file.name, folderOpts);
      }
      const photos = await getServiceOrderPhotos(selectedCard.id);
      setCardDetails((prev) => ({
        actions: prev?.actions ?? [],
        attachments: mapPhotosToAttachments(photos),
      }));
      setPhotoAlbumsRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao enviar arquivo(s).';
      alert(message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAttachmentInputChange =
    (inputRef: React.RefObject<HTMLInputElement | null>) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!e.target.files || e.target.files.length === 0) return;
      const files = Array.from(e.target.files);
      await uploadAttachmentFiles(files);
      if (inputRef.current) inputRef.current.value = '';
    };

  const handleFilesInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const picked = Array.from(e.target.files);
    const documents = picked.filter((f) => isAttachmentDocumentFile(f, f.name));
    const images = picked.filter((f) => isAttachmentImageFile(f, f.name));
    if (documents.length === 0) {
      if (images.length > 0) {
        alert('Para fotos, use o botão Galeria ou Câmera. O botão Arquivos é para documentos (PDF, Word, etc.).');
      }
      if (filesInputRef.current) filesInputRef.current.value = '';
      return;
    }
    if (images.length > 0) {
      alert('Alguns itens ignorados: fotos devem ser enviadas pela Galeria ou Câmera.');
    }
    await uploadAttachmentFiles(documents);
    if (filesInputRef.current) filesInputRef.current.value = '';
  };

  // Camera Functions
  const startCamera = () => {
    setIsCameraOpen(true);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    const initCamera = async () => {
      if (isCameraOpen) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
          });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch (err) {
          console.error("Error accessing camera:", err);
          alert("Erro ao acessar a câmera. Verifique as permissões.");
          setIsCameraOpen(false);
        }
      } else {
        // Cleanup if closed
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
      }
    };

    initCamera();

    return () => {
      // Cleanup on unmount or change
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [isCameraOpen]);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob((blob) => {
          if (blob) {
            setPhotoBlob(blob);
            setPhotoPreview(URL.createObjectURL(blob));
            stopCamera();
          }
        }, 'image/jpeg', 0.8);
      }
    }
  };

  const uploadPhoto = async () => {
    if (!selectedCard || !photoBlob) return;
    setIsUploading(true);
    try {
      const raw = photoUploadLabel.trim();
      let fileName: string;
      if (!raw) {
        fileName = `foto_patio_${Date.now()}.jpg`;
      } else {
        let s = raw
          .normalize("NFD")
          .replace(/\p{M}/gu, "")
          .replace(/\s+/g, "_")
          .replace(/[^\w.\-]/g, "_");
        if (!/\.(jpe?g|png|webp)$/i.test(s)) s += ".jpg";
        fileName = s;
      }
      await uploadServiceOrderPhoto(
        selectedCard.id,
        photoBlob,
        fileName,
        activePhotoFolderTarget
          ? {
              ...(activePhotoFolderTarget.folderId
                ? { folderId: activePhotoFolderTarget.folderId }
                : {}),
              ...(activePhotoFolderTarget.folderSlug
                ? { folderSlug: activePhotoFolderTarget.folderSlug }
                : {}),
            }
          : undefined
      );
      setPhotoAlbumsRefreshKey((k) => k + 1);
      const photos = await getServiceOrderPhotos(selectedCard.id);
      setCardDetails(prev => ({
        actions: prev?.actions ?? [],
        attachments: photos.map((p, i) => ({
          id: p.path || String(i),
          name: p.name,
          url: p.url,
          mimeType: attachmentMimeType(p.name),
          previews: [{ url: p.url, width: 200, height: 200 }],
        })),
      }));
      setPhotoBlob(null);
      setPhotoPreview(null);
      setPhotoUploadLabel("");
    } catch (err: any) {
      alert(err?.message ?? "Erro ao enviar foto.");
    } finally {
      setIsUploading(false);
    }
  };

  const clearPhoto = () => {
    setPhotoBlob(null);
    setPhotoPreview(null);
    setPhotoUploadLabel("");
  };

  if (initialLoading) {
    return (
      <PatioBoardSkeleton
        isModuleMode={isModuleMode}
        onClosePage={onClosePage}
        desktopShell={desktopShell}
      />
    );
  }

  if (error) {
    return (
      <div
        className={`relative flex min-h-[75vh] w-full flex-col items-center justify-center px-4 py-12${
          desktopShell && isModuleMode ? ' rda-native-lab-home' : ''
        }`}
      >
        <div className={`${iosPageGlass} w-full max-w-md px-8 py-10 text-center sm:px-10`}>
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/12 dark:bg-red-500/15">
            <AlertCircle className="h-7 w-7 text-red-600" strokeWidth={2} />
          </div>
          <p className="text-[17px] font-semibold leading-snug text-zinc-900 dark:text-white">Não foi possível carregar</p>
          <p className="mt-2 text-[15px] leading-relaxed text-zinc-500 dark:text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={() => fetchData(false)}
            className={`${iosPrimaryButton} mt-8 w-full max-w-xs`}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  // Membros permitidos: apenas técnicos cadastrados na tela inicial
  const allowedMembers = allMembers.filter(m =>
    systemTechnicians.some(t => t.id === m.id || m.fullName.toLowerCase().includes(t.display_name?.toLowerCase() ?? ""))
  );

  const boardCards = !isModuleMode && absentBoardOpen ? absentCards : cards;
  const activeBoardCount = cards.length;
  const absentBoardCount = absentCards.length;
  const activeBoardCountUnit = isModuleMode
    ? activeBoardCount === 1
      ? 'módulo'
      : 'módulos'
    : activeBoardCount === 1
      ? 'veículo'
      : 'veículos';
  const activeBoardCountContext = isModuleMode ? 'no laboratório' : 'no pátio';

  const patioCompactActionBtn = patioHeaderActionsCentered
    ? 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border-0 bg-white px-3 py-2 text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 active:scale-[0.98] dark:bg-zinc-900/75 dark:text-zinc-100 dark:hover:bg-zinc-900'
    : 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border-0 bg-white px-3 py-2.5 text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 active:scale-[0.98] dark:bg-zinc-900/75 dark:text-zinc-100 dark:hover:bg-zinc-900 sm:px-3.5';
  const patioCompactCreateBtn = isModuleMode
    ? patioHeaderActionsCentered
      ? 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border-0 bg-[#A855F7] px-4 py-2 text-[13px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]'
      : 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border-0 bg-[#A855F7] px-3.5 py-2.5 text-[13px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] sm:px-4'
    : patioHeaderActionsCentered
      ? 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border-0 bg-[#007AFF] px-4 py-2 text-[13px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]'
      : 'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border-0 bg-[#007AFF] px-3.5 py-2.5 text-[13px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] sm:px-4';

  const patioActiveCountBadge = (
    <span
      className="patio-active-count-badge inline-flex items-center gap-2 rounded-full border-0 bg-white/90 px-3.5 py-1.5 text-[13px] font-semibold text-zinc-800 tabular-nums dark:bg-zinc-900/60 dark:text-zinc-100"
      aria-live="polite"
      aria-label={`${activeBoardCount} ${activeBoardCountUnit} ${activeBoardCountContext}`}
    >
      <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-[#007AFF]/12 px-1.5 text-[12px] font-bold leading-none text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#7ab8ff]">
        {activeBoardCount}
      </span>
      <span className="whitespace-nowrap">{activeBoardCountUnit}</span>
    </span>
  );

  /** Contagem discreta ao lado do título no tablet (ex.: “17 veículos”). */
  const patioTabletCountChip = (
    <span
      className="inline-flex shrink-0 items-center rounded-md border-0 bg-[#007AFF]/[0.1] px-2 py-0.5 text-[12px] font-semibold tabular-nums tracking-tight text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#8cc8ff]"
      aria-live="polite"
      aria-label={`${activeBoardCount} ${activeBoardCountUnit} ${activeBoardCountContext}`}
    >
      {activeBoardCount} {activeBoardCountUnit}
    </span>
  );

  const patioHeaderToolsMenuInner = (
            <>
            {isModuleMode && (
              <div className="border-b border-zinc-100 px-3 pb-2 dark:border-white/[0.07]">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">Bancada</p>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                    onClick={() => {
                      setBenchQueueModalOpen(true);
                      setIsPatioHeaderToolsOpen(false);
                    }}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-violet-100 dark:bg-violet-950/50">
                      <ListOrdered className="h-5 w-5 text-violet-700 dark:text-violet-300" strokeWidth={2.2} aria-hidden />
                      {benchQueueCount > 0 ? (
                        <span className="absolute -right-1 -top-1 inline-flex min-h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-violet-600 px-1 text-[9px] font-bold text-white">
                          {benchQueueCount > 99 ? '99+' : benchQueueCount}
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-snug">Fila da bancada</span>
                      <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                        Peças aguardando vaga nos compartimentos 1–24
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                    onClick={() => {
                      setExternalRepairModalOpen(true);
                      setIsPatioHeaderToolsOpen(false);
                    }}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-purple-100 dark:bg-purple-950/50">
                      <Wrench className="h-5 w-5 text-purple-700 dark:text-purple-300" strokeWidth={2.2} aria-hidden />
                      {externalRepairCards.length > 0 ? (
                        <span className="absolute -right-1 -top-1 inline-flex min-h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-purple-600 px-1 text-[9px] font-bold text-white">
                          {externalRepairCards.length > 99 ? '99+' : externalRepairCards.length}
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-snug">Conserto externo</span>
                      <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                        Peças enviadas a terceiros
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08] ${
                      benchPanelOpen
                        ? 'text-[#007AFF] dark:text-[#64B5FF]'
                        : 'text-zinc-800 dark:text-zinc-100'
                    }`}
                    onClick={() => {
                      handleBenchPanelToggle();
                      setIsPatioHeaderToolsOpen(false);
                    }}
                  >
                    <span
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-sm ${
                        benchPanelOpen
                          ? 'border-[#007AFF]/45 bg-[#007AFF]/15 dark:border-[#0A84FF]/45 dark:bg-[#0A84FF]/18'
                          : 'border-zinc-200/80 bg-zinc-50 dark:border-white/[0.1] dark:bg-white/[0.06]'
                      }`}
                    >
                      <ChevronDown
                        className={`h-5 w-5 drop-shadow-sm transition-transform ${benchPanelOpen ? '' : '-rotate-90'}`}
                        strokeWidth={2.2}
                        aria-hidden
                      />
                      {!benchPanelOpen && (benchQueueCount > 0 || unassignedBenchCount > 0) ? (
                        <span
                          className={`absolute -right-1 -top-1 inline-flex min-h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
                            benchQueueCount > 0 ? 'bg-violet-600' : 'bg-amber-500'
                          }`}
                        >
                          {(benchQueueCount > 0 ? benchQueueCount : unassignedBenchCount) > 99
                            ? '99+'
                            : benchQueueCount > 0
                              ? benchQueueCount
                              : unassignedBenchCount}
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-snug">Bancada do laboratório</span>
                      <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                        {benchPanelOpen ? 'Ocultar painel dos compartimentos' : 'Mostrar painel dos compartimentos'}
                      </span>
                    </span>
                    {benchPanelOpen ? (
                      <Check className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2.5} aria-hidden />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                    onClick={() => {
                      setBenchFullscreenOpen(true);
                      setIsPatioHeaderToolsOpen(false);
                    }}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-violet-100 dark:bg-violet-950/50">
                      <LayoutGrid className="h-5 w-5 text-[#A855F7] dark:text-violet-300" strokeWidth={2.2} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-snug">Visualizar bancada (tela cheia)</span>
                      <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                        Abre o balcão ocupando toda a tela do laboratório
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            )}
            <div className="border-b border-zinc-100 px-3 pb-2 dark:border-white/[0.07]">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">Visualização do quadro</p>
              <div className="flex flex-col gap-1">
                {(
                  [
                    ...(isModuleMode
                      ? ([
                          {
                            mode: 'lista' as const,
                            icon: List,
                            title: 'Lista',
                            desc: 'Tabela com localização e etapa clicáveis (padrão no Lab)',
                          },
                          {
                            mode: 'standard' as const,
                            icon: LayoutGrid,
                            title: 'Padrão',
                            desc: 'Grade na ordem das etapas do fluxo',
                          },
                        ] as const)
                      : ([
                          {
                            mode: 'standard' as const,
                            icon: LayoutGrid,
                            title: 'Padrão',
                            desc: desktopShell
                              ? 'Grade na ordem das etapas do fluxo'
                              : 'Grade na ordem das etapas (norma no tablet/celular)',
                          },
                          {
                            mode: 'lista' as const,
                            icon: List,
                            title: 'Lista',
                            desc: 'Cartões com placa, marca, técnico e etapa',
                          },
                        ] as const)),
                    ...(desktopShell
                      ? ([
                          {
                            mode: 'trello' as const,
                            icon: Columns3,
                            title: 'Estilo Trello',
                            desc: 'Colunas por etapa — arraste o cartão para mudar a fase',
                          },
                          {
                            mode: 'by_mechanic' as const,
                            icon: Users,
                            title: 'Por mecânico',
                            desc: 'Colunas por técnico atribuído',
                          },
                        ] as const)
                      : []),
                    { mode: 'recent_first' as const, icon: SortDesc, title: 'Recentes primeiro', desc: 'Mesma grade, OS alteradas recentemente no topo' },
                  ] as const
                ).map(({ mode, icon: Icon, title, desc }) => (
                  <button
                    key={mode}
                    type="button"
                    role="menuitem"
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08] ${
                      boardLayoutMode === mode ? 'text-[#007AFF] dark:text-[#64B5FF]' : 'text-zinc-800 dark:text-zinc-100'
                    }`}
                    onClick={() => {
                      setBoardLayoutModePersist(mode);
                      setIsPatioHeaderToolsOpen(false);
                    }}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-sm ${
                        boardLayoutMode === mode
                          ? 'border-[#007AFF]/45 bg-[#007AFF]/15 dark:border-[#0A84FF]/45 dark:bg-[#0A84FF]/18'
                          : 'border-zinc-200/80 bg-zinc-50 dark:border-white/[0.1] dark:bg-white/[0.06]'
                      }`}
                    >
                      <Icon className="h-5 w-5 drop-shadow-sm" strokeWidth={2.1} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-snug">{title}</span>
                      <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">{desc}</span>
                    </span>
                    {boardLayoutMode === mode ? (
                      <Check className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2.5} aria-hidden />
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
            {boardLayoutMode === 'lista' ? (
              <div className="border-b border-zinc-100 px-3 pb-2 dark:border-white/[0.07]">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  Ordem da lista
                </p>
                <div className="flex flex-col gap-1">
                  {(
                    [
                      {
                        mode: 'oldest_first' as const,
                        icon: SortAsc,
                        title: 'Mais antigo → mais novo',
                        desc: 'Peças que entraram primeiro no topo',
                      },
                      {
                        mode: 'by_stage' as const,
                        icon: ListOrdered,
                        title: 'Por etapas',
                        desc: 'Garantia primeiro, depois a ordem do fluxo',
                      },
                      {
                        mode: 'newest_first' as const,
                        icon: SortDesc,
                        title: 'Mais novo → mais antigo',
                        desc: 'Peças mais recentes no topo',
                      },
                    ] as const
                  ).map(({ mode, icon: Icon, title, desc }) => (
                    <button
                      key={mode}
                      type="button"
                      role="menuitem"
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08] ${
                        labListaSortMode === mode
                          ? 'text-[#007AFF] dark:text-[#64B5FF]'
                          : 'text-zinc-800 dark:text-zinc-100'
                      }`}
                      onClick={() => {
                        setLabListaSortModePersist(mode);
                        setIsPatioHeaderToolsOpen(false);
                      }}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-sm ${
                          labListaSortMode === mode
                            ? 'border-[#007AFF]/45 bg-[#007AFF]/15 dark:border-[#0A84FF]/45 dark:bg-[#0A84FF]/18'
                            : 'border-zinc-200/80 bg-zinc-50 dark:border-white/[0.1] dark:bg-white/[0.06]'
                        }`}
                      >
                        <Icon className="h-5 w-5 drop-shadow-sm" strokeWidth={2.1} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold leading-snug">{title}</span>
                        <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                          {desc}
                        </span>
                      </span>
                      {labListaSortMode === mode ? (
                        <Check className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2.5} aria-hidden />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {!isModuleMode ? (
              <div className="border-b border-zinc-100 px-3 py-2 dark:border-white/[0.07]">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">Buscar placa</p>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                  onClick={() => {
                    setPatioPlateSearchMessage(null);
                    setPatioPlateSearchInPatioCards([]);
                    setPatioPlateSearchApiInfo(null);
                    setIsPatioPlateSearchModalOpen(true);
                    setIsPatioHeaderToolsOpen(false);
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-zinc-100 dark:bg-white/[0.06]">
                    <Search className="h-5 w-5 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-snug">Consulta completa por placa</span>
                    <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                      Inclui dados PlacaFipe se o veículo não estiver no pátio
                    </span>
                  </span>
                </button>
              </div>
            ) : (
              <div className="border-b border-zinc-100 px-3 py-2 dark:border-white/[0.07]">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">Atualizar lista</p>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                  onClick={() => {
                    void fetchData(false);
                    setIsPatioHeaderToolsOpen(false);
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-zinc-100 dark:bg-white/[0.06]">
                    <RefreshCw className="h-5 w-5 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-snug">Recarregar laboratório</span>
                    <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                      Buscar novamente os módulos na oficina
                    </span>
                  </span>
                </button>
              </div>
            )}
            <div className="px-3 pt-2">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">Histórico</p>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-zinc-800 transition-colors hover:bg-zinc-100/90 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                onClick={() => {
                  setIsHistoryOpen(true);
                  setIsPatioHeaderToolsOpen(false);
                }}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-0 bg-zinc-100 dark:bg-white/[0.06]">
                  <History className="h-5 w-5 text-[#007AFF] dark:text-[#64B5FF]" strokeWidth={2} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-snug">OS arquivadas</span>
                  <span className="mt-0.5 block text-[11px] font-normal leading-snug text-zinc-500 dark:text-zinc-400">
                    Consultar entregas e veículos já finalizados
                  </span>
                </span>
              </button>
            </div>
            <BoardCardZoomMenuSection
              scope={patioZoomScope}
              modeLabel={
                boardLayoutMode === 'lista'
                  ? 'Lista'
                  : boardLayoutMode === 'trello'
                    ? 'Estilo Trello'
                    : boardLayoutMode === 'by_mechanic'
                      ? 'Por mecânico'
                      : boardLayoutMode === 'recent_first'
                        ? 'Recentes primeiro'
                        : 'Padrão'
              }
              stepIndex={cardZoomStep}
              onStepChange={handlePatioCardZoomStepChange}
              trelloMode={isTrelloLikeBoardMode(boardLayoutMode)}
              trelloColStepIndex={trelloColStep}
              onTrelloColStepChange={handlePatioTrelloColStepChange}
              gridColStepIndex={gridColStep}
              onGridColStepChange={handlePatioGridColStepChange}
            />
            </>
  );

  const patioHeaderToolsMenu =
    isPatioHeaderToolsOpen && typeof document !== 'undefined'
      ? createPortal(
          !desktopShell ? (
            <div
              className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[6px] animate-in fade-in duration-150"
              role="presentation"
              onClick={() => setIsPatioHeaderToolsOpen(false)}
            >
              <div
                ref={patioHeaderToolsPopoverRef}
                role="menu"
                aria-label="Mais opções"
                className="patio-mais-modal-scroll max-h-[min(72vh,calc(100dvh-5rem))] w-full max-w-[22rem] overflow-y-auto overscroll-contain rounded-[1.35rem] border border-zinc-200/90 bg-white py-2 text-zinc-900 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.45)] backdrop-blur-xl dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100"
                onClick={(e) => e.stopPropagation()}
              >
                {patioHeaderToolsMenuInner}
              </div>
            </div>
          ) : (
            <div
              ref={patioHeaderToolsPopoverRef}
              role="menu"
              style={patioToolsPopoverStyle}
              className={`max-h-[min(70vh,calc(100dvh-5rem))] overflow-y-auto overscroll-contain rounded-2xl border border-zinc-200/90 bg-white py-2 text-zinc-900 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.25)] backdrop-blur-xl dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100 dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.55)]${
                isModuleMode ? ' rda-native-lab-tools' : ''
              }`}
            >
              {patioHeaderToolsMenuInner}
            </div>
          ),
          document.body
        )
      : null;

  /**
   * Lista do lab no PC: cabeçalho fixo; só a tabela rola.
   * No tablet/mobile a página inteira rola (senão overflow-hidden + bancada
   * esmagam a lista e o toque não consegue rolar).
   */
  const labListaPinnedHeader = boardLayoutMode === 'lista' && isPcLayout;

  return (
    <PatioOsPcLayoutProvider value={isPatioPcModal && !!selectedCard}>
    <div
      data-lab-lista-pinned={labListaPinnedHeader ? 'true' : undefined}
      className={`${desktopShell && isModuleMode ? 'rda-native-lab-home ' : ''}${
        labListaPinnedHeader
          ? `relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden ${
              isSmartphone
                ? 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 motion-reduce:animate-none'
                : 'animate-in fade-in duration-500'
            }`
          : isModuleMode
            ? `relative flex h-full min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] ${
                desktopShell ? 'pb-8' : 'pb-28'
              } ${
                isSmartphone
                  ? 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 motion-reduce:animate-none'
                  : 'animate-in fade-in duration-500'
              }`
            : `relative min-h-full w-full ${desktopShell ? '' : 'pb-28'} ${
                isSmartphone
                  ? 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 motion-reduce:animate-none'
                  : 'animate-in fade-in duration-500'
              }`
      }`}
    >
      {/* PR-B: blurs decorativos de página inteira só fora do smartphone (custo de composite). */}
      {!isSmartphone ? (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 left-1/2 h-[min(480px,75vw)] w-[min(880px,100vw)] -translate-x-1/2 rounded-full bg-gradient-to-br from-cyan-400/[0.09] via-sky-400/[0.05] to-violet-500/[0.08] blur-[90px] dark:from-cyan-500/[0.08] dark:via-transparent dark:to-violet-600/[0.12]" />
          <div className="absolute bottom-0 right-0 h-[380px] w-[min(520px,90vw)] translate-x-[15%] rounded-full bg-gradient-to-tl from-amber-400/[0.07] to-transparent blur-[100px] dark:from-amber-500/[0.08]" />
          <div className="absolute bottom-1/4 left-0 h-[220px] w-[320px] -translate-x-1/3 rounded-full bg-[#007AFF]/[0.04] blur-[80px] dark:bg-[#007AFF]/[0.06]" />
        </div>
      ) : null}

      <div
        className={`relative z-0 mx-auto shrink-0 overflow-visible pt-0 md:pt-1 lg:pt-2 ${
          isModuleMode
            ? 'max-w-none px-2 sm:px-3 md:px-3 lg:px-4'
            : 'max-w-[100rem] px-3 sm:px-5 md:px-6'
        } ${labListaPinnedHeader ? 'w-full' : ''}`}
      >
        {/* PC: ações no cabeçalho. Touch: barra flutuante inferior. */}
        {desktopShell ? (
        <header
          className={`relative z-50 shrink-0 overflow-visible ${
            labListaPinnedHeader
              ? 'mb-3 pb-0.5 sm:mb-3.5 lg:mb-4'
              : headerActionsOneLine
                ? 'mb-5 pb-0.5 sm:mb-6 lg:mb-8'
                : 'mb-3 sm:mb-4 md:mb-5 lg:mb-7'
          }`}
        >
            {isModuleMode && typeof onLabScanModeChange === 'function' ? (
              <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:gap-2.5">
                <LabScanModeBar
                  mode={labScanMode}
                  onChange={onLabScanModeChange}
                  compact
                  className="shrink-0"
                />
                <div className="min-w-2 flex-1" aria-hidden />
                <button
                  type="button"
                  onClick={() => onCreateRegistration?.('module')}
                  className={`${patioCompactCreateBtn} shrink-0`}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.75} aria-hidden />
                  <span>Criar OS</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReminderSaveError(null);
                    setIsRemindersOpen(true);
                  }}
                  className={`${patioCompactActionBtn} ${headerPillSize} shrink-0`}
                >
                  {remindersBadgeCount > 0 && (
                    <span className="pointer-events-none absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold leading-none text-white dark:border-zinc-900">
                      {remindersBadgeCount > 99 ? '99+' : remindersBadgeCount}
                    </span>
                  )}
                  <ReminderIcon className="h-4 w-4 text-[#007AFF]" strokeWidth={2} />
                  <span>Lembretes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className={`${patioCompactActionBtn} ${headerPillSize} shrink-0`}
                  title="Consultar histórico de módulos arquivados"
                >
                  <History className="h-4 w-4 text-[#007AFF]" strokeWidth={2} />
                  <span>Histórico</span>
                </button>
                <div className="shrink-0">
                  <button
                    type="button"
                    ref={patioHeaderToolsTriggerRef}
                    onClick={() => setIsPatioHeaderToolsOpen((o) => !o)}
                    aria-expanded={isPatioHeaderToolsOpen}
                    aria-haspopup="menu"
                    aria-label="Mais opções"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-0 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#007AFF] active:scale-95 dark:border-white/[0.1] dark:bg-zinc-900/75 dark:text-zinc-300"
                  >
                    <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                  </button>
                  {patioHeaderToolsMenu}
                </div>
              </div>
            ) : (
            <div className="grid w-full grid-cols-1 items-center gap-y-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-x-4">
              <div className="hidden min-w-0 md:flex md:justify-self-start md:items-center">
                {!isModuleMode ? (
                  absentBoardOpen ? (
                    <button
                      type="button"
                      onClick={() => setAbsentBoardOpen(false)}
                      className={`${patioCompactActionBtn} ${headerActionsOneLine ? headerPillSize : ''}`}
                    >
                      <ChevronLeft className="h-4 w-4 text-[#007AFF]" strokeWidth={2.4} aria-hidden />
                      <span>Pátio</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAbsentBoardOpen(true)}
                      className={`${patioCompactActionBtn} ${headerActionsOneLine ? headerPillSize : ''}`}
                      title="Veículos com saída temporária"
                    >
                      {absentBoardCount > 0 ? (
                        <span className="pointer-events-none absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold leading-none text-white dark:border-zinc-900">
                          {absentBoardCount > 99 ? '99+' : absentBoardCount}
                        </span>
                      ) : null}
                      <CarFront className="h-4 w-4 text-[#FF3B30]" strokeWidth={2} aria-hidden />
                      <span>Veículos Ausentes</span>
                    </button>
                  )
                ) : null}
              </div>
              <div className="relative z-10 flex justify-center md:justify-self-center md:px-2">
                <button
                  type="button"
                  onClick={() =>
                    onCreateRegistration?.(isModuleMode ? 'module' : 'vehicle')
                  }
                  className={patioCompactCreateBtn}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.75} aria-hidden />
                  <span>Criar OS</span>
                </button>
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 md:justify-self-end">
                <button
                  type="button"
                  onClick={() => {
                    setReminderSaveError(null);
                    setIsRemindersOpen(true);
                  }}
                  className={`${patioCompactActionBtn} ${headerActionsOneLine ? headerPillSize : ''}`}
                >
                  {remindersBadgeCount > 0 && (
                    <span className="pointer-events-none absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold leading-none text-white dark:border-zinc-900">
                      {remindersBadgeCount > 99 ? '99+' : remindersBadgeCount}
                    </span>
                  )}
                  <ReminderIcon className="h-4 w-4 text-[#007AFF]" strokeWidth={2} />
                  <span>Lembretes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className={`${patioCompactActionBtn} ${headerActionsOneLine ? headerPillSize : ''}`}
                  title={
                    isModuleMode
                      ? 'Consultar histórico de módulos arquivados'
                      : 'Consultar histórico de veículos arquivados'
                  }
                >
                  <History className="h-4 w-4 text-[#007AFF]" strokeWidth={2} />
                  <span>Histórico</span>
                </button>
                <div className="shrink-0">
                  <button
                    type="button"
                    ref={patioHeaderToolsTriggerRef}
                    onClick={() => setIsPatioHeaderToolsOpen((o) => !o)}
                    aria-expanded={isPatioHeaderToolsOpen}
                    aria-haspopup="menu"
                    aria-label="Mais opções"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-0 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#007AFF] active:scale-95 dark:border-white/[0.1] dark:bg-zinc-900/75 dark:text-zinc-300"
                  >
                    <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                  </button>
                  {patioHeaderToolsMenu}
                </div>
              </div>
            </div>
            )}
        </header>
        ) : null}
      </div>

      {/* Tablet/mobile: dock estilo Apple (material translúcido + blur) — só na aba ativa. */}
      {!desktopShell && patioPortalsVisible && typeof document !== 'undefined'
        ? createPortal(
            <nav
              className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-4 pb-[max(0.4rem,env(safe-area-inset-bottom))]"
              aria-label={isModuleMode ? 'Ações do laboratório' : 'Ações do pátio'}
            >
              <div className={`pointer-events-auto flex w-full items-center gap-0.5 rounded-[1.85rem] border border-white/55 bg-white/72 px-1.5 py-1.5 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.28),0_2px_10px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/[0.12] dark:bg-zinc-900/68 dark:shadow-[0_14px_44px_-14px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] ${
                isModuleMode ? 'max-w-[21.5rem]' : 'max-w-[26.5rem]'
              }`}>
                <button
                  type="button"
                  onClick={() => {
                    setReminderSaveError(null);
                    setIsRemindersOpen(true);
                  }}
                  className="relative flex min-h-[3rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.15rem] px-0.5 py-1 text-[#1C1C1E] transition-colors hover:bg-black/[0.04] active:scale-[0.96] dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                >
                  {remindersBadgeCount > 0 ? (
                    <span className="pointer-events-none absolute right-1.5 top-0.5 inline-flex min-h-[1rem] min-w-[1rem] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[8px] font-bold leading-none text-white ring-2 ring-white/90 dark:ring-zinc-900/80">
                      {remindersBadgeCount > 99 ? '99+' : remindersBadgeCount}
                    </span>
                  ) : null}
                  <ReminderIcon className="h-[1.15rem] w-[1.15rem] text-[#007AFF] dark:text-[#0A84FF]" strokeWidth={1.85} />
                  <span className="max-w-full truncate text-[10px] font-medium tracking-[-0.01em] text-[#3A3A3C] dark:text-zinc-300">
                    Lembretes
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className="flex min-h-[3rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.15rem] px-0.5 py-1 text-[#1C1C1E] transition-colors hover:bg-black/[0.04] active:scale-[0.96] dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                  title={
                    isModuleMode
                      ? 'Consultar histórico de módulos arquivados'
                      : 'Consultar histórico de veículos arquivados'
                  }
                >
                  <History className="h-[1.15rem] w-[1.15rem] text-[#007AFF] dark:text-[#0A84FF]" strokeWidth={1.9} />
                  <span className="max-w-full truncate text-[10px] font-medium tracking-[-0.01em] text-[#3A3A3C] dark:text-zinc-300">
                    Histórico
                  </span>
                </button>
                {!isModuleMode ? (
                  <button
                    type="button"
                    onClick={() => setAbsentBoardOpen((o) => !o)}
                    className={`relative flex min-h-[3rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.15rem] px-0.5 py-1 transition-colors hover:bg-black/[0.04] active:scale-[0.96] dark:hover:bg-white/[0.08] ${
                      absentBoardOpen
                        ? 'bg-[#FF3B30]/12 text-[#FF3B30] dark:bg-[#FF453A]/18 dark:text-[#FF6961]'
                        : 'text-[#1C1C1E] dark:text-zinc-100'
                    }`}
                    title="Veículos ausentes"
                    aria-pressed={absentBoardOpen}
                  >
                    {absentBoardCount > 0 ? (
                      <span className="pointer-events-none absolute right-1.5 top-0.5 inline-flex min-h-[1rem] min-w-[1rem] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[8px] font-bold leading-none text-white ring-2 ring-white/90 dark:ring-zinc-900/80">
                        {absentBoardCount > 99 ? '99+' : absentBoardCount}
                      </span>
                    ) : null}
                    <CarFront
                      className={`h-[1.15rem] w-[1.15rem] ${
                        absentBoardOpen ? 'text-[#FF3B30] dark:text-[#FF6961]' : 'text-[#007AFF] dark:text-[#0A84FF]'
                      }`}
                      strokeWidth={1.9}
                      aria-hidden
                    />
                    <span className="max-w-full truncate text-[10px] font-medium tracking-[-0.01em] text-[#3A3A3C] dark:text-zinc-300">
                      Ausentes
                    </span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    onCreateRegistration?.(isModuleMode ? 'module' : 'vehicle')
                  }
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[1.2rem] text-white shadow-[0_8px_20px_-6px_rgba(0,122,255,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] transition-[filter,transform] hover:brightness-110 active:scale-[0.94] ${
                    isModuleMode
                      ? 'bg-[#AF52DE] shadow-[0_8px_20px_-6px_rgba(175,82,222,0.55),inset_0_1px_0_rgba(255,255,255,0.28)]'
                      : 'bg-[#007AFF]'
                  }`}
                  aria-label="Criar OS"
                >
                  <Plus className="h-6 w-6" strokeWidth={2.4} aria-hidden />
                </button>
                <div className="relative min-w-0 flex-1">
                  <button
                    type="button"
                    ref={patioHeaderToolsTriggerRef}
                    onClick={() => setIsPatioHeaderToolsOpen((o) => !o)}
                    aria-expanded={isPatioHeaderToolsOpen}
                    aria-haspopup="menu"
                    aria-label="Mais opções"
                    className="flex min-h-[3rem] w-full flex-col items-center justify-center gap-0.5 rounded-[1.15rem] px-0.5 py-1 text-[#1C1C1E] transition-colors hover:bg-black/[0.04] active:scale-[0.96] dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                  >
                    <MoreHorizontal className="h-[1.15rem] w-[1.15rem] text-[#007AFF] dark:text-[#0A84FF]" strokeWidth={2.1} aria-hidden />
                    <span className="max-w-full truncate text-[10px] font-medium tracking-[-0.01em] text-[#3A3A3C] dark:text-zinc-300">
                      Mais
                    </span>
                  </button>
                  {patioHeaderToolsMenu}
                </div>
              </div>
            </nav>,
            document.body
          )
        : null}

      {/* Bancada do laboratório — painel visual (abre pelo menu ⋯) */}
      {isModuleMode && benchPanelOpen ? (
        <div
          className={`relative z-0 mx-auto w-full shrink-0 pb-2 ${
            isModuleMode ? 'max-w-none px-2 sm:px-3 md:px-3 lg:px-4' : 'max-w-[100rem] px-3 sm:px-5 md:px-6'
          }`}
        >
          <LabBenchPanel
            cards={cards}
            onOpenCard={openVehicleCard}
            onMoveCard={handleBenchMove}
          />
        </div>
      ) : null}

      {/* Grid / lista — laboratório usa quase toda a largura útil (sem invadir a sidebar). */}
      <div
        className={`relative z-0 mx-auto w-full ${
          isModuleMode
            ? 'max-w-none px-1 sm:px-1.5 md:px-2 lg:px-2.5'
            : 'max-w-[128rem] px-0.5 sm:px-1 md:px-2 lg:px-3'
        } ${
          labListaPinnedHeader
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
            : ''
        }`}
      >
      {/*
        Mac/PC/tablet: desmonta o board com OS/orçamento aberto (evita reconciliar cards na digitação).
        Smartphone: mantém o board montado (display:none) para abrir/fechar a OS sem remount caro.
      */}
      {(isBudgetOpen || selectedCard) && !isSmartphone ? (
        <div
          className="min-h-[min(50vh,28rem)] rounded-2xl bg-zinc-100/70 dark:bg-zinc-900/35"
          aria-hidden
        />
      ) : (
      <div
        className={
          isSmartphone && (isBudgetOpen || selectedCard)
            ? 'hidden'
            : labListaPinnedHeader
              ? 'flex h-full min-h-0 flex-1 flex-col'
              : undefined
        }
        aria-hidden={isSmartphone && !!(isBudgetOpen || selectedCard) ? true : undefined}
      >
      {(() => {
        const stageOrder = boardStages.map((s) => s.id as string);
        const byStage = (a: TrelloCard, b: TrelloCard) => {
          const ia = stageOrder.indexOf(a.idList);
          const ib = stageOrder.indexOf(b.idList);
          if (ia !== ib) return ia - ib;
          // Aguardando avaliação: ordem de chegada fixa (createdAt), ignora edição de ficha/queixa.
          if (a.idList === WAITING_EVAL_STAGE && b.idList === WAITING_EVAL_STAGE) {
            return compareWaitingEvalArrival(a, b);
          }
          return new Date(b.dateLastActivity).getTime() - new Date(a.dateLastActivity).getTime();
        };
        const byRecentGlobal = (a: TrelloCard, b: TrelloCard) => {
          if (a.idList === WAITING_EVAL_STAGE && b.idList === WAITING_EVAL_STAGE) {
            return compareWaitingEvalArrival(a, b);
          }
          const ta = new Date(a.dateLastActivity).getTime();
          const tb = new Date(b.dateLastActivity).getTime();
          if (tb !== ta) return tb - ta;
          const ia = stageOrder.indexOf(a.idList);
          const ib = stageOrder.indexOf(b.idList);
          return ia - ib;
        };
        const sortedCardsList =
          boardLayoutMode === 'recent_first'
            ? [...boardCards].sort(byRecentGlobal)
            : [...boardCards].sort(byStage);
        const stageColumnsSorted = [...boardStages].sort((a, b) => a.pos - b.pos);
        const techIdsKnown = new Set(TECHNICIANS.map((t) => t.id));
        const showMechanicOtherCol = boardCards.some((c) => {
          const mid = c.members?.[0]?.id;
          return Boolean(mid && !techIdsKnown.has(mid));
        });
        const mechanicColumns: { key: string; label: string; style: string; photo: string | null }[] = [
          ...TECHNICIANS.map((t) => ({
            key: t.id,
            label: t.name,
            style: t.style,
            photo: t.photo_url ?? null,
          })),
          ...(showMechanicOtherCol
            ? [{ key: '__other__', label: 'Outros', style: defaultTechStyle, photo: null as string | null }]
            : []),
          { key: '__none__', label: 'Sem técnico', style: defaultTechStyle, photo: null },
        ];
        const cardsInMechanicCol = (colKey: string): TrelloCard[] => {
          const base = [...boardCards].sort(byStage);
          if (colKey === '__none__') return base.filter((c) => !c.members?.length);
          if (colKey === '__other__')
            return base.filter((c) => {
              const mid = c.members?.[0]?.id;
              return Boolean(mid && !techIdsKnown.has(mid));
            });
          return base.filter((c) => c.members?.[0]?.id === colKey);
        };
        const cardsForStageColumn = (listId: string) => {
          const filtered = boardCards.filter((c) => c.idList === listId);
          if (listId === WAITING_EVAL_STAGE) {
            return [...filtered].sort(compareWaitingEvalArrival);
          }
          return [...filtered].sort(byStage);
        };

        const gridCols = Math.max(3, Math.min(6, patioGridColumnCount));
        // PR-B: no smartphone, sem perspective 3D e sem transição de gap (paint mais barato).
        const gridClassName = `relative z-0 grid items-start gap-3 sm:gap-3.5 ${
          isSmartphone
            ? ''
            : 'perspective-[1400px] transition-[gap] duration-500 ease-[cubic-bezier(0.34,1.35,0.25,1)] motion-reduce:transition-none'
        } ${
          isPortraitOrientation
            ? boardPanoramic
              ? 'grid-cols-2 portrait:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
            : ''
        }`;
        const gridTemplateStyle =
          !isPortraitOrientation || isPcLayout
            ? ({ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` } as React.CSSProperties)
            : undefined;
        // Densidade: mantém `zoom` (tamanho dos cards). No phone: sem will-change nem transição de zoom.
        const zoomOuterClass = isSmartphone
          ? 'origin-top'
          : 'origin-top will-change-[zoom] motion-safe:transition-[zoom] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.34,1.35,0.25,1)]';
        const patioBoardZoomFor = (variant: 'grid' | 'hscroll') => {
          let z = boardCardZoomValueFromStep(cardZoomStep);
          // Retrato: limita o tamanho máximo para caber mais cartões.
          if (isPortraitOrientation) {
            z = Math.min(z, 0.78);
          }
          if (variant === 'hscroll' && isPortraitOrientation) {
            z *= BOARD_PORTRAIT_HSCROLL_ZOOM_MULT;
          }
          if (desktopShell) {
            z *= 0.9;
          }
          return z;
        };
        const zoomWrap = (node: React.ReactNode, variant: 'grid' | 'hscroll' = 'grid') => (
          <div
            className={`${zoomOuterClass} isolate`}
            style={
              {
                zoom: patioBoardZoomFor(variant),
                ...(isSmartphone
                  ? {}
                  : { transition: 'zoom 0.55s cubic-bezier(0.34, 1.35, 0.25, 1)' }),
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              } as React.CSSProperties & { zoom?: number; WebkitBackfaceVisibility?: string }
            }
          >
            {node}
          </div>
        );

        const cardRadiusClass = getPatioBoardCardRadiusClass(isPcLayout, boardPanoramic);
        const boardColumnShellClass = getPatioBoardColumnShellClass(isPcLayout, {
          opaquePaint: isSmartphone,
        });
        const boardColumnHeaderTopClass = getPatioBoardColumnHeaderTopClass(isPcLayout);
        const boardCardMotionClass = isSmartphone
          ? 'active:scale-[0.99] transition-transform duration-100 ease-out motion-reduce:transition-none motion-reduce:active:scale-100'
          : 'active:scale-[0.99] transition-[transform,box-shadow,background-color] duration-200 ease-out';

        const renderPatioBoardCard = (
          card: TrelloCard,
          trelloDrag: boolean,
          cascadeIndex = 0
        ) => {
          const titleParts = parsePatioCardTitle(card.name);
          const model = firstTwoNames(titleParts.vehicle || card.name);
          const plate = isModuleMode ? '' : (titleParts.plateOrModule || '---');
          const customerName = titleParts.customer || '';
          const cascadeActive = boardCascadeGen > 0 && isAppTabActive && !boardCascadeHold;
          const cascadeDelayMs = Math.min(Math.max(cascadeIndex, 0), 18) * (isSmartphone ? 28 : 36);
          
          const currentList = lists.find(l => l.id === card.idList);
          const listName = currentList ? currentList.name : 'Desconhecido';
          const listNameLower = listName.toLowerCase();
          
          const member = card.members && card.members.length > 0 ? card.members[0] : null;
          const mechanic = member ? member.fullName : null;
          const hasMechanic = !!mechanic;
          
          const statusConfig = getStatusConfig(listName, card.idList);

          const canAssignMember = can('canAssignTechnician'); 
          
          // ENTREGAR: Finalizado / Não Aprovado (pátio) ou pronto pra entrega (lab)
          const isNotApprovedStage =
            card.idList === 'ORCAMENTO_NAO_APROVADO' ||
            listNameLower.includes('não aprovado') ||
            listNameLower.includes('nao aprovado');
          const showDeliverButton =
            (!isModuleMode &&
              (card.idList === 'FINALIZADO' ||
                listNameLower.includes('finalizado') ||
                isNotApprovedStage)) ||
            (isModuleMode &&
              (card.idList === 'PRONTO_PRA_RETIRADA' ||
                listNameLower.includes('pronto pra entrega') ||
                listNameLower.includes('pronto pra retirada') ||
                isNotApprovedStage));
          const showNotApprovedDeliverButton = isNotApprovedStage;
          // Só no Pátio e só em Finalizado: Entregar volta para dentro do botão da etapa,
          // no mesmo visual do Laboratório. Não Aprovado e o modo laboratório ficam como estão.
          const showFinalizadoNestedDeliver =
            !isModuleMode &&
            can('canArchiveCard') &&
            !isNotApprovedStage &&
            (card.idList === 'FINALIZADO' || listNameLower.includes('finalizado'));
          const showStandaloneDeliverButton =
            can('canArchiveCard') &&
            !showFinalizadoNestedDeliver &&
            (showDeliverButton || showNotApprovedDeliverButton);

          const confirmDeliverFromCard = () => {
            if (archivingId === card.id) return;
            const msg = showNotApprovedDeliverButton
              ? isModuleMode
                ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                : 'Confirmar entrega deste veículo não aprovado? Ele será arquivado e irá para o histórico.'
              : isModuleMode
                ? 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.'
                : 'Confirmar entrega deste veículo finalizado? Ele será arquivado e irá para o histórico.';
            if (window.confirm(msg)) {
              handleDeliverVehicle(card.id);
            }
          };

          const renderFinalizadoDeliverInsideStage = (compact: boolean) => (
            <span
              role="button"
              tabIndex={0}
              title="Entregar"
              aria-label="Entregar"
              data-patio-finalizado-deliver=""
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                confirmDeliverFromCard();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                e.stopPropagation();
                confirmDeliverFromCard();
              }}
              className={`pointer-events-auto inline-flex shrink-0 cursor-pointer items-center rounded-full border border-zinc-300/80 bg-zinc-900/90 font-semibold text-white shadow-sm hover:bg-zinc-800 dark:border-white/15 dark:bg-zinc-800/90 ${
                compact
                  ? 'gap-0.5 px-2 py-0.5 text-[9px]'
                  : 'min-w-[5.75rem] justify-center gap-1 px-3.5 py-1 text-[10px]'
              }`}
            >
              {archivingId === card.id ? (
                <DynamicPill size="compact" />
              ) : (
                <ArrowRight className="h-3 w-3" strokeWidth={2.5} aria-hidden />
              )}
              Entregar
            </span>
          );

          const isGarantia = card.garantiaTag === true;
          const fromPatio = isModuleMode && isLabModuleFromPatio(card.desc);
          const linkedLabServices = !isModuleMode && Array.isArray(card.labServiceLinks) ? card.labServiceLinks : [];
          const hasLabUndelivered = linkedLabServices.some((l) => {
            const st = labLinkedStatusByOrderId[l.laboratoryOrderId];
            // Enquanto não estiver CANCELLED (entregue/arquivado), mantém ícone + filtro.
            return st !== "CANCELLED";
          });
          const hasLabReady = linkedLabServices.some(
            (l) => labLinkedStatusByOrderId[l.laboratoryOrderId] === "PRONTO_PRA_RETIRADA"
          );
          const labModuleReady =
            fromPatio &&
            (card.idList === 'PRONTO_PRA_RETIRADA' ||
              listNameLower.includes('pronto pra entrega') ||
              listNameLower.includes('pronto pra retirada'));
          const showOriginCue = hasLabUndelivered || fromPatio;
          const originReady = hasLabUndelivered ? hasLabReady : labModuleReady;
          const originTint: 'violet' | 'amber' | 'green' | null = !showOriginCue
            ? null
            : originReady
              ? 'green'
              : hasLabUndelivered
                ? 'violet'
                : 'amber';
          /** Veículo com peças no lab: topete no lugar do filtro violeta (sem crescer o card). */
          const showLabTopete = !isModuleMode && hasLabUndelivered;
          const originTintOverlay: 'amber' | 'green' | null = showLabTopete
            ? null
            : originTint === 'green' || originTint === 'amber'
              ? originTint
              : null;
          /** Com topete: aro violeta fixo (pronto pra retirada = bolinha no topete, sem aro verde). */
          const labTopeteStageStatus = showLabTopete
            ? pickPatioBoardLabTopeteStageStatus(
                linkedLabServices.map((l) => labLinkedStatusByOrderId[l.laboratoryOrderId])
              )
            : null;
          const cardRingClass = showLabTopete
            ? 'border-2 border-violet-500/75 dark:border-violet-400/70'
            : originTint === 'green'
              ? 'border-2 border-green-500/75 dark:border-green-400/70'
              : originTint === 'violet'
                ? 'border-2 border-violet-500/75 dark:border-violet-400/70'
                : originTint === 'amber'
                  ? 'border-2 border-amber-500/75 dark:border-amber-400/70'
                  : 'border-0';
          /** Shell do card: com topete o padding lateral sai (topete full-bleed). */
          const cardPadClass = showLabTopete
            ? `gap-0 p-0 ${cardRadiusClass}`
            : boardPanoramic
              ? `gap-[calc(0.625rem*1.6146)] ${cardRadiusClass} px-3 py-[calc(0.75rem*1.6146)] sm:px-3.5 sm:py-[calc(0.875rem*1.6146)]`
              : `gap-3 ${cardRadiusClass} p-4 sm:p-5`;
          /** Corpo abaixo do topete — padding do card (sem apertar o conteúdo). */
          const contentBodyClass = showLabTopete
            ? boardPanoramic
              ? 'gap-[calc(0.5rem*1.6146)] px-3 pb-[calc(0.75rem*1.6146)] pt-[calc(0.55rem*1.6146)] sm:px-3.5 sm:pb-[calc(0.875rem*1.6146)]'
              : 'gap-2.5 px-4 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-3.5'
            : boardPanoramic
              ? 'gap-[calc(0.5rem*1.6146)]'
              : 'gap-2.5';
          const titleBlockMbClass = boardPanoramic
            ? 'mb-[calc(0.25rem*1.6146)] portrait:mb-1'
            : 'mb-1.5 portrait:mb-1';
          const customerPadClass = boardPanoramic
            ? 'min-h-[2.35rem] px-2.5 py-2 portrait:min-h-[2.1rem] portrait:px-2 portrait:py-1.5'
            : 'min-h-[2.6rem] px-3 py-2.5 portrait:min-h-[2.35rem] portrait:px-2.5 portrait:py-2';
          const techRowMtClass =
            customerName || card.createdAt
              ? boardPanoramic
                ? 'mt-1.5'
                : 'mt-2'
              : boardPanoramic
                ? 'mt-0.5'
                : 'mt-1';

          return (
            <div
              key={`${card.id}-g${boardCascadeGen}`}
              data-no-drag-scroll
              onPointerDown={
                trelloDrag
                  ? (e) => {
                      trelloDragCardIdRef.current = card.id;
                      trelloDragOriginListIdRef.current = card.idList;
                      setTrelloDragCardId(card.id);
                      patioTrelloSkipClickRef.current = false;
                      appleBoardDrag.beginCardPointerDown(e, {
                        cardId: card.id,
                        originListId: card.idList,
                      });
                    }
                  : undefined
              }
              style={
                cascadeActive
                  ? ({ animationDelay: `${cascadeDelayMs}ms` } as React.CSSProperties)
                  : undefined
              }
              className={`h-auto w-full self-start transition-opacity duration-200 ease-out ${
                cascadeActive ? 'animate-patio-board-card-in' : ''
              } ${
                trelloDrag && (trelloDragCardId === card.id || appleBoardDrag.isDraggingCard(card.id))
                  ? 'opacity-50'
                  : ''
              } ${
                trelloDrag &&
                trelloDragCardId &&
                trelloDragCardId !== card.id &&
                !appleBoardDrag.isDraggingCard(card.id)
                  ? 'pointer-events-none'
                  : ''
              }`}
            >
              <div
                data-apple-board-card={card.id}
                onMouseEnter={() => prefetchVehicleComments(card.id)}
                onPointerDown={() => prefetchVehicleComments(card.id)}
                onClick={() => {
                  if (patioTrelloSkipClickRef.current || appleBoardDrag.drag) {
                    patioTrelloSkipClickRef.current = false;
                    return;
                  }
                  openVehicleCard(card);
                }}
                className={`
                  group relative flex h-auto min-h-0 w-full flex-col overflow-hidden
                  ${isSmartphone ? 'bg-white dark:bg-zinc-900' : 'bg-white dark:bg-zinc-900/70'}
                  ${patioBoardGlassCardShadow}
                  ${boardCardMotionClass}
                  ${trelloDrag ? 'cursor-grab select-none active:cursor-grabbing' : 'cursor-pointer'}
                  ${cardPadClass}
                  ${cardRingClass}
                `}
              >
              {showLabTopete ? (
                <PatioBoardLabTopete
                  compact={boardPanoramic}
                  topRadiusClass={patioBoardTopeteTopRadiusClass(cardRadiusClass)}
                  labStageStatus={labTopeteStageStatus}
                />
              ) : null}
              {(() => {
                const unread = commentUnreadByOrderId[card.id] ?? 0;
                if (unread <= 0) return null;
                return (
                  <span
                    className={`absolute right-2.5 z-20 inline-flex min-h-[1.35rem] min-w-[1.35rem] items-center justify-center rounded-full bg-[#FF3B30] px-1.5 text-[10px] font-bold tabular-nums leading-none text-white shadow-[0_4px_12px_rgba(255,59,48,0.45)] ring-2 ring-white dark:ring-zinc-900 ${
                      showLabTopete
                        ? boardPanoramic
                          ? 'top-7'
                          : 'top-8 sm:top-9'
                        : 'top-2.5'
                    }`}
                    title={
                      unread === 1
                        ? '1 comentário não lido'
                        : `${unread} comentários não lidos`
                    }
                    aria-label={
                      unread === 1
                        ? '1 comentário não lido'
                        : `${unread} comentários não lidos`
                    }
                  >
                    {unread > 99 ? '99+' : unread}
                  </span>
                );
              })()}
              {/* Filtro só por dentro do card + borda colorida acima (lab no pátio usa topete, sem véu). */}
              {originTintOverlay ? (
                <div
                  className={`pointer-events-none absolute inset-0 z-[1] rounded-[inherit] ${
                    originTintOverlay === 'green'
                      ? 'bg-green-500/[0.14] dark:bg-green-400/[0.16]'
                      : 'bg-amber-500/[0.18] dark:bg-amber-400/[0.16]'
                  }`}
                  aria-hidden
                />
              ) : null}

              {/* Overlay de Loading (Geral para Card) */}
              {(isMoving && (cardInTransition?.id === card.id || stageChangingCardId === card.id)) || (isAssigning && cardForMemberAssignment?.id === card.id) || (archivingId === card.id) || (removingGarantiaId === card.id) ? (
                <div className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden rounded-[inherit] bg-white/95 dark:bg-zinc-950/90">
                   <DynamicPill size="lg" />
                </div>
              ) : null}

              {/* Conteúdo interativo (padding aqui quando há topete full-bleed) */}
              <div
                className={`relative z-10 flex min-h-0 w-full flex-col ${contentBodyClass}`}
                style={
                  isDesktopLandscape
                    ? ({
                        zoom: DESKTOP_LANDSCAPE_CARD_ZOOM,
                      } as React.CSSProperties & { zoom?: number })
                    : undefined
                }
              >
              {/* Layout: 1) nome do carro  2) cliente  3) técnico | placa */}
              <div className="min-w-0">
                {/* Nome do carro (fonte um pouco menor); portrait: −15% via escala */}
                <div
                  className={`flex min-w-0 items-start gap-2 ${titleBlockMbClass}`}
                >
                  <div className="min-w-0 flex-1">
                    <h3
                      className={`font-vehicle ${getPatioBoardModelTitleClass(model, boardPanoramic, true)} font-bold text-zinc-900 dark:text-white uppercase leading-[0.9] tracking-tight break-words portrait:inline-block portrait:w-full portrait:origin-top-left portrait:scale-[0.85] ${vehicleCardTitleShadow}`}
                    >
                      {model}
                    </h3>
                    {!isModuleMode && (card.vehicleColor ?? '').trim() ? (
                      <p
                        className="mt-1 max-w-full truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400/75 dark:text-zinc-500/85"
                        title={`Cor: ${(card.vehicleColor ?? '').trim()}`}
                      >
                        {(card.vehicleColor ?? '').trim()}
                      </p>
                    ) : null}
                  </div>
                  {!isModuleMode ? (
                    <VehicleBrandLogo
                      brand={card.vehicleBrand}
                      size={isPcLayout ? 'cardPc' : 'card'}
                      className="shrink-0"
                    />
                  ) : null}
                </div>

                {/* Cliente + cronômetro à direita (todas as etapas) */}
                {customerName || card.createdAt ? (
                  <div
                    className={`mb-0 flex max-w-full items-center gap-2 rounded-2xl border-0 bg-zinc-100/90 dark:bg-white/[0.06] portrait:rounded-xl ${customerPadClass}`}
                  >
                    {customerName ? (
                      <>
                        <User className={`shrink-0 text-[#007AFF] ${boardPanoramic ? 'h-3.5 w-3.5' : 'h-4 w-4'}`} strokeWidth={2} />
                        <span
                          className={`min-w-0 flex-1 truncate font-semibold tracking-tight text-zinc-700 dark:text-zinc-200 ${
                            boardPanoramic
                              ? 'text-[1.049rem] portrait:text-[0.8392rem]'
                              : 'text-[1.199rem] portrait:text-[0.9592rem]'
                          }`}
                        >
                          {firstTwoNames(customerName)}
                        </span>
                      </>
                    ) : (
                      <span className="min-w-0 flex-1" aria-hidden />
                    )}
                    <PatioCardWaitTimer sinceIso={card.createdAt} compact={boardPanoramic} />
                  </div>
                ) : null}

                {/* Técnico + garantia + ícone de origem (centro) + placa */}
                <div
                  className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 ${techRowMtClass}`}
                >
                  <div className="flex min-w-0 items-center gap-1.5 justify-self-start">
                    <button
                      type="button"
                      disabled={!canAssignMember}
                      onClick={(e) => { e.stopPropagation(); canAssignMember && openAssignTechnicianModal(card); }}
                      className={`
                        inline-flex max-w-full items-center justify-start gap-1.5 rounded-2xl border-0 px-2.5 transition-colors
                        ${boardPanoramic ? 'py-1.5' : 'py-1.5'}
                        ${canAssignMember
                          ? 'cursor-pointer bg-zinc-100 text-zinc-700 hover:bg-zinc-200/90 active:scale-[0.97] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.12]'
                          : 'cursor-default bg-zinc-100/80 text-zinc-500 dark:bg-white/[0.05]'}
                      `}
                    >
                      {hasMechanic ? (
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl shadow-md portrait:h-[1.45rem] portrait:w-[1.45rem] portrait:rounded-lg ${getMechanicButtonStyle(mechanic!, member?.id)}`}
                        >
                          <Wrench
                            className="h-3.5 w-3.5 text-white opacity-95 [filter:drop-shadow(0_1px_1px_rgba(0,0,0,0.35))] portrait:h-[0.75rem] portrait:w-[0.75rem]"
                            strokeWidth={2.35}
                            aria-hidden
                          />
                        </div>
                      ) : null}
                      <span
                        className={`truncate font-bold ${
                          boardPanoramic ? 'text-[0.95rem] portrait:text-[0.78rem]' : 'text-[1.05rem] portrait:text-[0.88rem]'
                        } ${!hasMechanic && canAssignMember ? 'text-brand-yellow' : ''}`}
                      >
                        {mechanic ? capitalizeFirst(mechanic) : (canAssignMember ? '+ Técnico' : 'Sem técnico')}
                      </span>
                    </button>
                    {isGarantia ? (
                      <PatioGarantiaTagBadge
                        size={isModuleMode || boardPanoramic ? 'cardCompact' : 'card'}
                        canRemove={can('canEditFicha')}
                        removing={removingGarantiaId === card.id}
                        onConfirmRemove={() => handleRemoveGarantia(card)}
                      />
                    ) : null}
                  </div>
                  <div className="flex justify-self-center">
                    {/* Cards do pátio com peças no lab: sem ícone de laboratório (o topete já indica). */}
                    {showOriginCue && !hasLabUndelivered ? (
                      <PatioBoardOriginIcon
                        kind="patio"
                        ready={originReady}
                        size={boardPanoramic ? 'cardCompact' : 'card'}
                      />
                    ) : (
                      <span className="inline-block w-0" aria-hidden />
                    )}
                  </div>
                  <div className="flex justify-self-end">
                    {!isModuleMode ? (
                      <MercosulPlateMockup
                        plate={plate}
                        blurPlates={blurPlates}
                        size={boardPanoramic ? 'cardCompact' : 'cardGrid'}
                      />
                    ) : null}
                  </div>
                </div>
                {isModuleMode &&
                (typeof card.benchSlot === 'number' ||
                  card.benchQueuedAt ||
                  statusUsesBench(card.idList)) ? (
                  <div className={boardPanoramic ? 'mt-2' : 'mt-2.5'}>
                    {card.benchQueuedAt && card.benchSlot == null ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-xl border-0 bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-900 dark:bg-violet-950/50 dark:text-violet-100"
                        title="Na fila: será posicionado quando um compartimento liberar (1–24)"
                      >
                        Fila da bancada · aguardando vaga
                      </span>
                    ) : typeof card.benchSlot === 'number' ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-xl border-0 bg-violet-100/90 px-2.5 py-1 text-[11px] font-semibold text-violet-800 dark:bg-violet-950/45 dark:text-violet-200"
                        title="Bancada do laboratório — vaga fixa"
                      >
                        Bancada · Cx. {card.benchSlot}
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-xl border-0 bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/45 dark:text-amber-100"
                        title="Defina o compartimento na bancada (painel acima ou na ficha)"
                      >
                        Sem compartimento na bancada
                      </span>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Em Trello/por mecânico: sem botão de alterar etapa (arraste/coluna ou ficha). */}
              {boardLayoutMode === 'trello' || boardLayoutMode === 'by_mechanic' ? (
                boardLayoutMode === 'by_mechanic' ||
                showFinalizadoNestedDeliver ||
                showStandaloneDeliverButton ? (
                <div
                  className={`relative w-full shrink-0 ${
                    boardPanoramic ? 'space-y-[calc(0.375rem*1.6146)]' : 'space-y-2'
                  }`}
                >
                  {boardLayoutMode === 'by_mechanic' || showFinalizadoNestedDeliver ? (
                    <div
                      className={`
                        flex w-full items-center gap-2 rounded-2xl border-0 shadow-none pointer-events-none
                        ${
                          boardPanoramic
                            ? 'min-h-[calc(40px*1.6146)] py-[calc(0.4rem*1.6146)] pl-3.5 pr-2.5 text-[13px]'
                            : 'min-h-[44px] py-2 pl-5 pr-3'
                        }
                        ${statusConfig.style}
                      `}
                      aria-label={`Etapa: ${statusConfig.label}`}
                    >
                      <span className="min-w-0 flex-1 truncate text-left text-[15px] font-semibold uppercase leading-snug tracking-wide !text-black dark:!text-black sm:text-[16px] portrait:text-[12px]">
                        {statusConfig.label}
                      </span>
                      {showFinalizadoNestedDeliver
                        ? renderFinalizadoDeliverInsideStage(boardPanoramic || isSmartphone)
                        : null}
                    </div>
                  ) : null}
                  {showStandaloneDeliverButton ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        confirmDeliverFromCard();
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-zinc-300/80 bg-zinc-100/90 font-semibold text-zinc-800 shadow-sm transition-colors hover:bg-zinc-200/90 dark:border-white/15 dark:bg-zinc-800/80 dark:text-zinc-100 dark:hover:bg-zinc-700/90 ${
                        boardPanoramic
                          ? 'min-h-[calc(40px*1.6146)] px-3 py-2 text-[11px]'
                          : 'min-h-[44px] px-3 py-2.5 text-[12px]'
                      }`}
                    >
                      {archivingId === card.id ? (
                        <DynamicPill size="compact" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                      )}
                      Entregar
                    </button>
                  ) : null}
                </div>
                ) : null
              ) : (
              <div
                className={`relative flex w-full shrink-0 items-stretch gap-2 ${
                  boardPanoramic ? '' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleOpenMoveModal(card, e); }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`
                    flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-2xl border-0 shadow-none transition-[filter,transform] duration-200 ease-out
                    ${
                      boardPanoramic
                        ? 'min-h-[calc(50px*1.6146)] py-[calc(0.5rem*1.6146)] pl-3.5 pr-2.5 text-[13px]'
                        : 'min-h-[57px] py-2.5 pl-5 pr-3'
                    }
                    ${statusConfig.style}
                    hover:brightness-110 active:scale-[0.98]
                  `}
                >
                  <span className="min-w-0 flex-1 truncate text-left text-[17.6px] font-semibold uppercase leading-snug tracking-wide !text-black dark:!text-black sm:text-[18.7px] portrait:text-[12.67px] portrait:sm:text-[13.46px]">
                    {statusConfig.label}
                  </span>
                  {showFinalizadoNestedDeliver
                    ? renderFinalizadoDeliverInsideStage(boardPanoramic || isSmartphone)
                    : null}
                  <ChevronDown
                    className={`shrink-0 text-black opacity-90 dark:text-black ${boardPanoramic ? 'h-4 w-4 portrait:h-[10.8px] portrait:w-[10.8px]' : 'h-[18px] w-[18px] portrait:h-[12.96px] portrait:w-[12.96px]'}`}
                    strokeWidth={2.5}
                    aria-hidden
                  />
                </button>
                {showStandaloneDeliverButton ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      confirmDeliverFromCard();
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-zinc-300/80 bg-zinc-900/90 font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 dark:border-white/15 dark:bg-zinc-800/90 dark:hover:bg-zinc-700 ${
                      boardPanoramic
                        ? 'min-h-[calc(50px*1.6146)] min-w-[6.75rem] px-4 text-[11px]'
                        : 'min-h-[57px] min-w-[7.25rem] px-5 text-[12px]'
                    }`}
                    title="Entregar"
                    aria-label="Entregar"
                  >
                    {archivingId === card.id ? (
                      <DynamicPill size="compact" />
                    ) : (
                      <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                    )}
                    Entregar
                  </button>
                ) : null}
              </div>
              )}

              </div>
              </div>
            </div>
          );
        };

        const layoutMotion =
          'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:ease-out';

        return (
          <div
            key={boardLayoutMode}
            data-patio-board-root=""
            className={`${layoutMotion}${
              labListaPinnedHeader ? ' flex h-full min-h-0 flex-1 flex-col' : ''
            }`}
          >
            {boardLayoutMode === 'lista'
              ? (
                  <LabListaBoard
                    variant={isModuleMode ? 'lab' : 'patio'}
                    cards={[...boardCards].sort((a, b) => {
                      const cardTime = (c: TrelloCard) => {
                        const created = c.createdAt ? new Date(c.createdAt).getTime() : NaN;
                        if (!Number.isNaN(created)) return created;
                        const act = c.dateLastActivity ? new Date(c.dateLastActivity).getTime() : 0;
                        return Number.isNaN(act) ? 0 : act;
                      };
                      if (labListaSortMode === 'oldest_first') {
                        const diff = cardTime(a) - cardTime(b);
                        if (diff !== 0) return diff;
                        return byStage(a, b);
                      }
                      if (labListaSortMode === 'newest_first') {
                        const diff = cardTime(b) - cardTime(a);
                        if (diff !== 0) return diff;
                        return byStage(a, b);
                      }
                      // by_stage — Garantia (pos 0) primeiro, depois o fluxo
                      return byStage(a, b);
                    })}
                    lists={lists}
                    getStatusConfig={getStatusConfig}
                    stageOptions={stageColumnsSorted.map((s) => ({
                      id: s.id,
                      name: s.name,
                      style: s.style,
                    }))}
                    locationBusyId={locationChangingCardId}
                    stageBusyId={stageChangingCardId || (isMoving && cardInTransition ? cardInTransition.id : null)}
                    onOpenCard={openVehicleCard}
                    onChangeStage={(card, stageId) => {
                      void performStageChangeForCard(card, stageId);
                    }}
                    onChangeLocation={(card, target) => {
                      if (!isModuleMode) return;
                      void handleListaLocationChange(card, target);
                    }}
                    fillHeight={labListaPinnedHeader}
                    canDeliver={can('canArchiveCard')}
                    archivingId={archivingId}
                    onDeliver={(card) => {
                      void handleDeliverVehicle(card.id);
                    }}
                    blurPlates={blurPlates}
                    cascadeGen={boardCascadeGen}
                    canAssignTechnician={can('canAssignTechnician')}
                    onAssignTechnician={(card) => openAssignTechnicianModal(card)}
                    resolveTechnicianAccent={(memberId, fullName) => {
                      if (memberId) {
                        const byId = systemTechnicians.find((t) => t.id === memberId);
                        if (byId?.accent_color) return byId.accent_color;
                      }
                      const normalized = fullName
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '');
                      const byName = systemTechnicians.find((t) => {
                        const dn = (t.display_name || '')
                          .toLowerCase()
                          .normalize('NFD')
                          .replace(/[\u0300-\u036f]/g, '');
                        const un = (t.username || '').toLowerCase();
                        return (dn && normalized.includes(dn)) || (un && normalized.includes(un));
                      });
                      return byName?.accent_color ?? null;
                    }}
                  />
                )
              : boardLayoutMode === 'trello'
              ? zoomWrap(
                  <div ref={boardDragScrollRef} className={`patio-board-hscroll flex max-w-full cursor-grab gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 pt-1 [-webkit-overflow-scrolling:touch] portrait:gap-2 portrait:pb-1.5 sm:gap-4 sm:pb-2.5 ${trelloDragCardId ? '' : 'scroll-smooth'}`}>
                    {stageColumnsSorted.map((stage) => (
                      <div
                        key={stage.id}
                        data-patio-kanban-column={stage.id}
                        data-stage-id={stage.id}
                        className={`flex shrink-0 snap-start snap-always flex-col ${boardColumnShellClass} ${
                          trelloDragOverListId === stage.id || appleBoardDrag.overListId === stage.id
                            ? 'scale-[1.01] ring-2 ring-[#007AFF]/55 ring-offset-2 ring-offset-zinc-100/80 dark:ring-[#64B5FF]/60 dark:ring-offset-zinc-950/90'
                            : ''
                        }`}
                        style={{
                          width: `min(${patioTrelloColumnRem}rem, calc(100vw - 2.5rem))`,
                          minWidth: `min(${Math.max(11, patioTrelloColumnRem - 2)}rem, calc(92vw - 1.25rem))`,
                        }}
                      >
                        <div
                          className={`sticky top-0 z-[1] flex shrink-0 items-center justify-between gap-2 ${boardColumnHeaderTopClass} border-b border-zinc-200/60 px-3 py-2.5 dark:border-white/[0.08] sm:px-3.5 ${stage.style}`}
                        >
                          <span className="min-w-0 truncate text-[12px] font-bold uppercase tracking-wide sm:text-[13px]">
                            {stage.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {isModuleMode && onCreateRegistration ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCreateRegistration('module', stage.id as ServiceOrderStatus);
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/15 text-black/90 transition hover:bg-black/25 dark:bg-white/15 dark:text-white dark:hover:bg-white/25"
                                title={`Cadastrar peça em ${stage.name}`}
                                aria-label={`Cadastrar peça em ${stage.name}`}
                              >
                                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                              </button>
                            ) : null}
                            <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-black/80 dark:bg-white/15 dark:text-white/90">
                              {cardsForStageColumn(stage.id).length}
                            </span>
                          </div>
                        </div>
                        <div className="flex min-h-[min(12rem,40vh)] flex-1 flex-col gap-3 p-2.5 portrait:gap-2.5 portrait:p-2 sm:min-h-[14rem] sm:gap-3.5 sm:p-3">
                          {cardsForStageColumn(stage.id).map((c, cardIdx) =>
                            renderPatioBoardCard(c, true, cardIdx)
                          )}
                        </div>
                      </div>
                    ))}
                  </div>,
                  'hscroll'
                )
              : boardLayoutMode === 'by_mechanic'
                ? zoomWrap(
                    <div ref={boardDragScrollRef} className="patio-board-hscroll flex max-w-full cursor-grab gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 pt-1 [-webkit-overflow-scrolling:touch] scroll-smooth portrait:gap-2 portrait:pb-1.5 sm:gap-4 sm:pb-2.5">
                      {mechanicColumns.map((col) => (
                        <div
                          key={col.key}
                          className={`flex shrink-0 snap-start snap-always flex-col ${boardColumnShellClass}`}
                          style={{
                            width: `min(${patioTrelloColumnRem}rem, calc(100vw - 2.5rem))`,
                            minWidth: `min(${Math.max(11, patioTrelloColumnRem - 2)}rem, calc(92vw - 1.25rem))`,
                          }}
                        >
                          <div
                              className={`flex shrink-0 items-center gap-2 ${boardColumnHeaderTopClass} border-b border-zinc-200/60 bg-white/60 px-3 py-2.5 dark:border-white/[0.08] dark:bg-zinc-950/50 sm:px-3.5`}
                          >
                            {col.photo ? (
                              <img
                                src={col.photo}
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-white/80 dark:ring-zinc-800"
                              />
                            ) : (
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow ${col.style}`}
                              >
                                {col.label.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-zinc-800 dark:text-zinc-100">
                              {col.label}
                            </span>
                            <span className="shrink-0 rounded-full bg-zinc-900/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-zinc-600 dark:bg-white/10 dark:text-zinc-200">
                              {cardsInMechanicCol(col.key).length}
                            </span>
                          </div>
                          <div className="flex flex-1 flex-col gap-3 p-2.5 portrait:gap-2.5 portrait:p-2 sm:gap-3.5 sm:p-3">
                            {cardsInMechanicCol(col.key).map((c, cardIdx) =>
                              renderPatioBoardCard(c, false, cardIdx)
                            )}
                          </div>
                        </div>
                      ))}
                    </div>,
                    'hscroll'
                  )
                : zoomWrap(
                    <div className={gridClassName} style={gridTemplateStyle}>
                      {sortedCardsList.map((c, cardIdx) =>
                        renderPatioBoardCard(c, false, cardIdx)
                      )}
                    </div>
                  )}
          </div>
        );
      })()}
      </div>
      )}

      {appleBoardDrag.drag?.ghost && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="apple-board-drag-ghost overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-white/10 dark:bg-zinc-900"
              style={{
                left: appleBoardDrag.drag.ghost.left,
                top: appleBoardDrag.drag.ghost.top,
                width: appleBoardDrag.drag.ghost.width,
                height: appleBoardDrag.drag.ghost.height,
                transform: 'scale(1.02) rotate(0.5deg)',
              }}
              dangerouslySetInnerHTML={{ __html: appleBoardDrag.drag.ghost.html }}
            />,
            document.body
          )
        : null}

      {boardCards.length === 0 && !isBudgetOpen && (
          <div className={`${iosPageGlass} !border-0 !shadow-none ring-0 flex flex-col items-center justify-center py-16 text-center sm:py-20`}>
            {!(absentBoardOpen && !isModuleMode) ? (
              <div className="mb-5">
                {isModuleMode ? (
                  <IosAccentIconSquircle variant="tile" strokeWidth={2.2}>
                    <img src="/icons/laboratorio-ios.png" alt="" className="h-full w-full object-cover" />
                  </IosAccentIconSquircle>
                ) : (
                  <IosAccentIconSquircle variant="tile" strokeWidth={2.2}>
                    <img src="/icons/patio-ios.png" alt="" className="h-full w-full object-cover" />
                  </IosAccentIconSquircle>
                )}
              </div>
            ) : null}
            <p className="text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              {isModuleMode
                ? 'Nenhum módulo no laboratório'
                : absentBoardOpen
                  ? 'Nenhum veículo ausente'
                  : 'Nenhum veículo no pátio'}
            </p>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-yellow" />
              {absentBoardOpen && !isModuleMode
                ? 'Use Saída Temporária no menu ⋯ da OS para registrar ausência.'
                : 'Quando houver OS ativas, aparecem aqui em cartões de vidro.'}
            </p>
          </div>
      )}
      </div>

      {/* --- MODAL DE HISTÓRICO (BUSCA) — portal em body para ficar acima da TabBar --- */}
      {historyHubActive ? (
        <ModalPortal manageBackLayer={false}>
          <div className={withModalExitOverlayClass(patioHistoryModalOverlayClass, historyHubExiting)}>
            <div
              className={`${patioHistoryVm.shell} ${archivedHistoryModalShell} ${modalWpAppAnimClass(historyHubExiting)}${
                !isModuleMode ? ' !rounded-t-none sm:!rounded-t-none' : ''
              }${
                desktopShell && isSmartphone
                  ? ' !h-auto max-h-[min(78vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-2.5rem))] max-w-[24rem] origin-center scale-[0.92]'
                  : ''
              }`}
            >
              {desktopShell ? (
                <button
                  type="button"
                  onClick={requestCloseHistoryHub}
                  className={`${patioHistoryVm.closeBtn} !h-9 !w-9 !top-4 !right-4 sm:!top-5 sm:!right-5`}
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}

              <div className="shrink-0 border-b border-zinc-200/70 bg-white px-4 pb-3.5 pt-4 dark:border-white/[0.07] dark:bg-zinc-950/20 sm:px-6 sm:pt-5">
                <div className={`flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3 ${desktopShell ? 'pr-10' : ''}`}>
                  {desktopShell || isModuleMode ? (
                    <div className="flex min-w-0 items-center gap-2.5 sm:shrink-0">
                      {isModuleMode ? (
                        <IosAccentIconSquircle variant="modal" strokeWidth={2.2}>
                          {patioOrLabModuleIcon}
                        </IosAccentIconSquircle>
                      ) : null}
                      <h2 className="min-w-0 text-[18px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white sm:text-[20px]">
                        {isModuleMode ? 'Histórico de módulos' : 'Histórico de veículos'}
                      </h2>
                    </div>
                  ) : null}
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <input
                        type="text"
                        placeholder="OS, placa, cliente ou veículo"
                        value={historySearchPlate}
                        onChange={(e) => handleHistorySearchInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSearchHistory();
                        }}
                        className={`${iosInput} w-full rounded-xl border border-zinc-200/90 bg-white py-2 pl-9 pr-3 text-[13px] shadow-sm dark:border-white/[0.1] dark:bg-zinc-950/50 dark:shadow-none`}
                      />
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#007AFF]/90 dark:text-[#7ab8ff]" strokeWidth={2} />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSearchHistory()}
                      disabled={isLoadingHistory && archivedCards.length === 0}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[#007AFF]/60 bg-[#007AFF] px-4 text-[13px] font-semibold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-45 sm:px-5"
                    >
                      Buscar
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col bg-white px-3 py-4 dark:bg-zinc-950/25 sm:px-5 sm:py-5 lg:px-6">
                {isLoadingHistory && archivedCards.length === 0 ? (
                  <ArchivedHistorySkeleton rows={10} variant="table" isModuleMode={isModuleMode} />
                ) : archivedCards.length > 0 ? (
                  <ArchivedHistoryListaBoard
                    className="min-h-0 flex-1"
                    cards={archivedCards}
                    isModuleMode={isModuleMode}
                    blurPlates={blurPlates}
                    garantiaOnPlate={!desktopShell && !isModuleMode}
                    cascadeGen={historyCascadeGen}
                    onOpenCard={handleOpenHistoryCardDetails}
                    resolveTechnicianAccent={(memberId, fullName) => {
                      if (memberId) {
                        const byId = systemTechnicians.find((t) => t.id === memberId);
                        if (byId?.accent_color) return byId.accent_color;
                      }
                      const normalized = fullName
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '');
                      const byName = systemTechnicians.find((t) => {
                        const dn = (t.display_name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        const un = (t.username || '').toLowerCase();
                        return (dn && normalized.includes(dn)) || (un && normalized.includes(un));
                      });
                      return byName?.accent_color ?? null;
                    }}
                    banner={
                      historyShowingFallback ? (
                        <div className="rounded-[1.25rem] border border-zinc-200/80 bg-zinc-50/95 p-4 text-[13px] text-zinc-600 shadow-[0_5px_14px_-6px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:bg-zinc-900/40 dark:text-zinc-300 dark:shadow-none">
                          {isModuleMode
                            ? 'Nenhum resultado para a busca. Exibindo os últimos módulos arquivados.'
                            : 'Nenhum resultado para a busca. Exibindo os últimos veículos arquivados.'}
                        </div>
                      ) : null
                    }
                  />
                ) : (
                  <div
                    className={`mx-auto flex min-h-[240px] max-w-lg flex-col items-center justify-center rounded-[2rem] border border-zinc-200/80 bg-white p-10 text-center shadow-[0_6px_20px_-8px_rgba(0,0,0,0.1)] dark:border-white/[0.08] dark:bg-zinc-900/40 dark:shadow-none`}
                  >
                    <History className="mb-4 h-14 w-14 text-zinc-300 dark:text-zinc-600" strokeWidth={1.25} />
                    <p className="text-[15px] font-medium text-zinc-600 dark:text-zinc-400">Nenhum registro encontrado.</p>
                    <p className="mt-1 max-w-sm text-[13px] text-zinc-500">Ajuste os termos da busca ou confira os filtros da oficina.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      ) : null}

      {/* --- DETALHES DO CARD ARQUIVADO — portal em body para ficar acima da TabBar --- */}
      {selectedHistoryCard && patioPortalsVisible && (
         <ModalPortal manageBackLayer={false}>
         <div className={withModalExitOverlayClass(patioHistoryModalOverlayClass, primaryModalExiting)}>
            <div
              className={`${patioHistoryVm.shell} ${archivedHistoryModalShell} ${
                isPatioPcModal
                  ? modalWpAppAnimClass(primaryModalExiting)
                  : modalSheetAnimClass(primaryModalExiting)
              }`}
            >
               <div className={`shrink-0 border-b border-zinc-200/60 dark:border-white/[0.07] ${isPatioPcModal ? 'px-10 py-4 xl:px-14' : 'px-4 py-3 sm:px-6'}`}>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleUnarchive(selectedHistoryCard)}
                    disabled={unarchivingId === selectedHistoryCard.id}
                    className="inline-flex items-center gap-2 rounded-2xl bg-zinc-900 px-5 py-2.5 text-[15px] font-semibold text-white shadow-md transition-transform hover:opacity-95 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 dark:bg-white/12 dark:text-white"
                  >
                    {unarchivingId === selectedHistoryCard.id ? (
                      <DynamicPill size="compact" decorative />
                    ) : (
                      <ArchiveRestore className="h-4 w-4" />
                    )}
                    {unarchivingId === selectedHistoryCard.id ? 'Desarquivando…' : 'Desarquivar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUseRegistration(selectedHistoryCard)}
                    disabled={unarchivingId === selectedHistoryCard.id}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#007AFF] px-5 py-2.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-500/25 transition-transform hover:opacity-95 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55"
                  >
                    <Copy className="h-4 w-4" />
                    Usar cadastro
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closePatioPrimaryOverlays();
                    }}
                    className={patioVehicleVm.closeBtn}
                    aria-label="Fechar"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  </div>
                  {unarchiveError ? (
                    <div
                      role="alert"
                      className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] font-medium text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-100"
                    >
                      {unarchiveError}
                    </div>
                  ) : null}
               </div>

               <div className="min-h-0 flex-1 overflow-y-auto overscroll-none custom-scrollbar">
                  <div className={isPatioPcModal ? 'px-10 py-8 pb-4 xl:px-14 xl:py-10 max-w-[1680px] mx-auto w-full' : 'px-6 py-6 pb-4 md:px-10 md:py-8'}>
                     <div className="mb-6 flex flex-col gap-3">
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-zinc-200/80 bg-zinc-100/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-zinc-300">
                          Arquivado
                        </span>
                        {isModuleMode ? (
                          <LabOsModalPartHero
                            moduleKind={
                              historyServiceOrderDetail?.module_kind ??
                              selectedHistoryCard.moduleKind
                            }
                            moduleProductOther={
                              historyServiceOrderDetail?.module_product_other ??
                              selectedHistoryCard.moduleProductOther
                            }
                            vehicleModel={
                              historyServiceOrderDetail?.vehicle_model ??
                              historyCardTitleParts?.vehicle
                            }
                            moduleIdentification={
                              historyServiceOrderDetail?.module_identification ??
                              selectedHistoryCard.moduleIdentification
                            }
                            titleClassName={
                              isPatioPcModal
                                ? patioVehicleVm.title
                                : 'text-[1.74375rem] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white md:text-[2.79rem] portrait:text-[2.19375rem] portrait:md:text-[3.51rem]'
                            }
                            titleShadowClassName={vehicleModalTitleShadow}
                          />
                        ) : (
                          <h1
                            className={`${isPatioPcModal ? patioVehicleVm.title : 'text-[1.74375rem] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white md:text-[2.79rem] portrait:text-[2.19375rem] portrait:md:text-[3.51rem]'} ${vehicleModalTitleShadow}`}
                          >
                            {historyCardTitleParts?.vehicle}
                          </h1>
                        )}
                        {!isModuleMode && (selectedHistoryCard?.vehicleBrand ?? '').trim() ? (
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500/90 dark:text-zinc-400">
                            {(selectedHistoryCard?.vehicleBrand ?? '').trim()}
                          </p>
                        ) : null}
                        {!isModuleMode && (selectedHistoryCard?.vehicleColor ?? '').trim() ? (
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500/90 dark:text-zinc-400">
                            Cor · {(selectedHistoryCard?.vehicleColor ?? '').trim()}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-col gap-3 text-zinc-700 dark:text-zinc-300 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6 lg:gap-y-2">
                         {!isModuleMode && (
                           <div className="flex shrink-0 items-center gap-2.5">
                              <VehicleBrandLogo
                                brand={selectedHistoryCard?.vehicleBrand}
                                size={isPatioPcModal ? patioVehicleVm.brandLogoSize : 'modal'}
                              />
                              <div className={`inline-flex items-center ${isPatioPcModal ? 'gap-2.5' : 'gap-3.5'}`}>
                                <MercosulPlateMockup
                                  plate={historyCardTitleParts?.plateOrModule || '---'}
                                  blurPlates={blurPlates}
                                  size={isPatioPcModal ? patioVehicleVm.plateMockupSize : 'modal'}
                                />
                              </div>
                           </div>
                         )}
                         {isModuleMode && isLabModuleFromPatio(selectedHistoryCard.desc) ? (
                           <div className="flex shrink-0 items-center">
                             <PatioBoardOriginIcon kind="patio" size="modal" />
                           </div>
                         ) : null}
                         <div
                           className={`${vehicleModalCustomerNameBox} flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 lg:max-w-xl lg:flex-1`}
                         >
                            <User className="h-5 w-5 shrink-0 text-zinc-500 dark:text-zinc-400" />
                            <span className="truncate text-[16px] font-medium text-zinc-900 dark:text-white">{historyCardTitleParts?.customer}</span>
                         </div>
                         <div className={`${iosModalInsetCard} flex shrink-0 items-center gap-2 px-4 py-2.5`}>
                            <Wrench className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" strokeWidth={2} />
                            <span className="truncate text-[14px] font-medium text-zinc-800 dark:text-zinc-100">
                              {selectedHistoryCard.members?.[0]?.fullName
                                ? capitalizeFirst(selectedHistoryCard.members[0].fullName)
                                : 'Sem técnico'}
                            </span>
                         </div>
                         {selectedHistoryCard.due && (
                           <div className={`${iosModalInsetCard} flex shrink-0 items-center gap-2 px-4 py-2.5`}>
                              <Calendar className="h-4 w-4 text-zinc-500" />
                              <span className="text-[14px] font-medium text-zinc-800 dark:text-zinc-100">
                                Entrega: {new Date(selectedHistoryCard.due).toLocaleDateString('pt-BR')}
                              </span>
                           </div>
                         )}
                        </div>
                        <p className="mt-2 flex items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-yellow" />
                          Registro encerrado — leitura, anexos e reabertura
                        </p>
                     </div>
                  </div>

                  <div className="mx-auto h-px max-w-[92%] bg-zinc-200/80 dark:bg-white/[0.08]" />

                  <div className="grid grid-cols-1 gap-10 px-6 py-8 md:px-10 lg:grid-cols-3 lg:gap-12">
                      <div className="space-y-10 lg:col-span-2">
                        <div>
                           <p className={uiSectionTitleRow}>
                              <img src="/icons/queixa-ios.png" alt="" className="h-3.5 w-3.5 rounded-[0.25rem] object-cover" />
                              Queixa do cliente
                           </p>
                           <div className={`${iosModalInsetCard} p-5 ${uiReadBody} sm:p-6`}>
                              <ReactMarkdown remarkPlugins={[remarkBreaks]} components={markdownComponentsApp}>
                                 {stripLegacyVehicleCategoryFromComplaint(historyServiceOrderDetail?.issue_description || selectedHistoryCard.desc || "") || "Nenhuma descrição disponível."}
                              </ReactMarkdown>
                           </div>
                        </div>

                        {!isModuleMode ? (
                          <div>
                            <VehicleObservationsSection
                              insetCardClass={patioVmInsetCard}
                              inputClass={patioVmInputClass}
                              rawValue={displayedVehicleObservations}
                              canEdit={can('canEditFicha')}
                              saving={savingVehicleObservations}
                              onSave={handleSaveVehicleObservationsList}
                            />
                          </div>
                        ) : null}

                        <div>
                           <p className={uiSectionTitleRow}>
                             Atividades e comentários
                          </p>
                          <div className={`${iosVehicleModalInsetCard} overflow-hidden shadow-none`}>
                             <div
                               data-os-comments-scroll=""
                               onWheel={(e) => {
                                 const el = e.currentTarget;
                                 if (el.scrollHeight <= el.clientHeight + 1) return;
                                 e.stopPropagation();
                               }}
                               className="os-comments-scroll max-h-[min(40vh,18rem)] space-y-2.5 overflow-y-auto overscroll-contain bg-[#F2F2F7]/80 p-3 custom-scrollbar dark:bg-black/25 sm:max-h-[min(42vh,19rem)] sm:p-3.5"
                             >
                                {historyCardDetails?.actions && historyCardDetails.actions.length > 0 ? (
                                   historyCardDetails.actions.map(action => {
                                      const avatar = getCommentAuthorAvatar(action.memberCreator.fullName, action.memberCreator.avatarUrl);
                                      return (
                                      <div key={action.id} className="flex gap-3 sm:gap-4">
                                         <div className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-full ${avatar.useLogo ? 'bg-[#007AFF]' : ''}`}>
                                            {avatar.useLogo ? (
                                               <img src="/logo.png" alt="Rei do ABS" className="absolute inset-0 size-full min-h-0 min-w-0 object-cover object-center" />
                                            ) : avatar.photoUrl ? (
                                               <img src={avatar.photoUrl} alt={action.memberCreator.fullName} className="absolute inset-0 size-full min-h-0 min-w-0 object-cover object-center" />
                                            ) : (
                                               <div className={`relative z-[1] flex h-full w-full items-center justify-center text-sm font-bold ${avatar.avatarClass}`}>
                                                  {avatar.initial}
                                               </div>
                                            )}
                                         </div>
                                         <div className="min-w-0 flex-1 space-y-1.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                               <span className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">{action.memberCreator.fullName}</span>
                                               <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                                  {new Date(action.date).toLocaleString('pt-BR')}
                                                  {action.data.edited_at && (
                                                    <span className="ml-1.5 italic text-zinc-400">editada</span>
                                                  )}
                                               </span>
                                            </div>
                                            <div className={`${iosVehicleModalCommentBubble} p-3.5 text-[14px] leading-relaxed text-zinc-800 dark:text-zinc-200`}>
                                                <ReactMarkdown remarkPlugins={[remarkBreaks]} components={markdownComponentsApp}>
                                                   {action.data.text}
                                                </ReactMarkdown>
                                            </div>
                                         </div>
                                      </div>
                                   ); })
                                ) : loadingHistoryComments ? (
                                   <div className="flex justify-center py-8">
                                      <DynamicPill />
                                   </div>
                                ) : (
                                   <div className="py-8 text-center text-[14px] text-zinc-500 dark:text-zinc-400">
                                      Nenhum comentário registrado no histórico.
                                   </div>
                                )}
                             </div>
                          </div>
                        </div>

                        {!isModuleMode && selectedHistoryCard && diagnosticAuthSheetContext ? (
                          <div>
                            <p className={uiSectionTitleRow}>
                              <img src="/icons/autorizacao-diagnostico-ios.png" alt="" className="h-3.5 w-3.5 rounded-[0.25rem] object-cover" />
                              Autorização de diagnóstico
                            </p>
                            <button
                              type="button"
                              onClick={() => setDiagnosticAuthSheetOpen(true)}
                              className="group relative w-full overflow-hidden rounded-xl border border-zinc-200/85 bg-gradient-to-br from-white via-white to-zinc-50/95 text-left shadow-[0_4px_22px_-10px_rgba(0,122,255,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] transition-all hover:border-[#007AFF]/40 hover:shadow-[0_10px_32px_-12px_rgba(0,122,255,0.32)] active:scale-[0.99] dark:border-white/[0.1] dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-950 dark:shadow-[0_6px_28px_-14px_rgba(0,0,0,0.55)] dark:hover:border-[#007AFF]/35"
                            >
                              <span className="flex items-center gap-3.5 px-4 py-3.5">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[14px] font-bold leading-tight tracking-tight text-zinc-900 dark:text-white">
                                    Ver autorização de diagnóstico
                                  </span>
                                  <span className="mt-1 block text-[11px] font-medium leading-snug text-zinc-500 dark:text-zinc-400">
                                    Documento assinado pelo cliente
                                  </span>
                                </span>
                                <ChevronRight
                                  className="h-5 w-5 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007AFF] dark:text-zinc-500 dark:group-hover:text-[#7ab8ff]"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                              </span>
                            </button>
                          </div>
                        ) : null}

                        <div>
                          <p className={uiSectionTitleRow}>
                            <img src="/icons/novo-orcamento-ios.png" alt="" className="h-3.5 w-3.5 rounded-[0.25rem] object-cover" />
                            Orçamentos
                          </p>
                          <div className={`${iosModalInsetCard} p-4 sm:p-5`}>
                            {loadingHistoryDetails ? (
                              <div className="flex justify-center py-6">
                                <DynamicPill />
                              </div>
                            ) : historySavedBudgets.length > 0 ? (
                              <div className="space-y-2">
                                {[...historySavedBudgets]
                                  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                                  .map((b) => (
                                    <div key={b.id} className="rounded-xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                                      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                                        Orçamento {budgetChronologicalNumber(historySavedBudgets, b.id)}
                                      </p>
                                      <p className="mt-1 text-[13px] text-zinc-700 dark:text-zinc-200">
                                        {new Date(budgetLastActivityMs(b)).toLocaleString('pt-BR')}
                                      </p>
                                      <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                                        {b.services.length} serviço(s) · {b.parts.length} peça(s)
                                      </p>
                                      <div className="mt-2">
                                        <button
                                          type="button"
                                          onClick={() => setViewingBudget(b)}
                                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.1]"
                                        >
                                          <Eye className="h-3.5 w-3.5" />
                                          Abrir orçamento
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            ) : (
                              <p className="text-[14px] text-zinc-500 dark:text-zinc-400">
                                Nenhum orçamento encontrado.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-8">
                         <div>
                            <p className={uiSectionTitleRow}>
                              <img src="/icons/arquivos-ios.png" alt="" className="h-3.5 w-3.5 rounded-[0.25rem] object-cover" />
                              Arquivos
                            </p>
                            <div className="space-y-3 pb-5 sm:pb-6">
                               {historyCardDetails?.attachments && historyCardDetails.attachments.length > 0 ? (
                                  (() => {
                                    const histAll = historyCardDetails.attachments;
                                    return (
                                      <div className="space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                     {histAll.map(att => {
                                       const isPdf = isPdfAttachment(att.mimeType, att.url);
                                       const isImage =
                                         att.mimeType.startsWith('image/') ||
                                         /\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/i.test(att.url);
                                       const showImgThumb = !isPdf && isImage;
                                       const cardClass = `group block w-full overflow-hidden ${iosModalInsetCard} transition-all hover:border-[#007AFF]/35`;
                                       return isPdf ? (
                                         <button
                                           key={att.id}
                                           type="button"
                                           onClick={() =>
                                             setPreviewPdf({
                                               src: att.url,
                                               title: attachmentDisplayName(att.name),
                                             })
                                           }
                                           className={`${cardClass} text-left`}
                                         >
                                           <div className="relative flex h-24 items-center justify-center overflow-hidden bg-zinc-100/80 dark:bg-white/[0.04]">
                                              <div className="flex flex-col items-center justify-center gap-1">
                                                 <FileText className="h-8 w-8 text-red-500" />
                                                 <span className="text-[10px] font-bold text-red-600 dark:text-red-400">PDF</span>
                                              </div>
                                              <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                                                 <Eye className="h-5 w-5 text-white" />
                                              </div>
                                           </div>
                                           <div className="border-t border-zinc-200/60 p-2 dark:border-white/[0.06] text-left">
                                              <p className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">{attachmentDisplayName(att.name)}</p>
                                           </div>
                                         </button>
                                       ) : (
                                        <a
                                          key={att.id}
                                          href={att.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className={cardClass}
                                        >
                                           <div className="relative flex h-24 items-center justify-center overflow-hidden bg-zinc-100/80 dark:bg-white/[0.04]">
                                              {showImgThumb ? (
                                                 <StorageThumbImg
                                                   key={att.url}
                                                   src={att.url}
                                                   alt={att.name}
                                                   className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
                                                   sizes="96px"
                                                   thumbMaxWidth={128}
                                                   thumbMaxHeight={96}
                                                   thumbQuality={50}
                                                 />
                                              ) : (
                                                 <FileText className="h-8 w-8 text-zinc-400" />
                                              )}
                                              <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                                                 <ExternalLink className="h-5 w-5 text-white" />
                                              </div>
                                           </div>
                                           <div className="border-t border-zinc-200/60 p-2 dark:border-white/[0.06]">
                                              <p className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">{attachmentDisplayName(att.name)}</p>
                                           </div>
                                        </a>
                                     );})}
                                  </div>
                                      </div>
                                    );
                                  })()
                               ) : loadingHistoryDetails ? (
                                  <div className="flex justify-center p-4">
                                     <DynamicPill size="compact" />
                                  </div>
                               ) : (
                                  <div className={`${iosModalInsetCard} py-8 text-center`}>
                                     <p className="text-[14px] text-zinc-500 dark:text-zinc-400">Nenhum anexo encontrado.</p>
                                  </div>
                               )}
                            </div>
                         </div>

                         <div>
                           <p className={uiSectionTitleRow}>
                             <Link2 className="h-3.5 w-3.5" />
                             Links úteis
                           </p>
                           <div className={`${iosModalInsetCard} p-4 sm:p-5`}>
                             {(() => {
                               const links = parseReferenceLinksFromApi(historyServiceOrderDetail?.reference_links);
                               if (links.length === 0) {
                                 return (
                                   <p className="text-[14px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                                     Nenhum link anexado para este veículo.
                                   </p>
                                 );
                               }
                               return (
                                 <ul className="space-y-1.5">
                                   {links.map((link) => (
                                     <li
                                       key={link.id}
                                       className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-zinc-200/70 bg-zinc-50/50 px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.03]"
                                     >
                                       <span className="min-w-0 truncate text-[13px] font-medium text-zinc-900 dark:text-white" title={formatReferenceLinkDisplay(link)}>
                                         {formatReferenceLinkDisplay(link)}
                                       </span>
                                       {link.url?.trim() ? (
                                         <a
                                           href={
                                             link.url.trim().match(/^https?:\/\//i)
                                               ? link.url.trim()
                                               : `https://${link.url.trim().replace(/^\/+/, '')}`
                                           }
                                           target="_blank"
                                           rel="noopener noreferrer"
                                           className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#007AFF] hover:underline dark:text-[#64B5FF]"
                                         >
                                           Abrir <ExternalLink className="h-3.5 w-3.5" />
                                         </a>
                                       ) : null}
                                     </li>
                                   ))}
                                 </ul>
                               );
                             })()}
                           </div>
                         </div>
                      </div>

                  </div>
               </div>

            </div>
         </div>
         </ModalPortal>
      )}

      {/* MODAL DETALHE DO VEÍCULO */}
      {selectedCard && patioPortalsVisible && (() => {
        const modalStageStatus = resolveCardStageStatus(selectedCard);
        const modalListName = resolveCardStageLabel(selectedCard);
        const modalStatusConfig = getStatusConfig(modalListName, modalStageStatus);
        const modalListNameLower = modalListName.toLowerCase();
        const modalShowDeliver =
          isModuleMode &&
          can('canArchiveCard') &&
          (modalStageStatus === 'PRONTO_PRA_RETIRADA' ||
            modalListNameLower.includes('pronto pra entrega') ||
            modalListNameLower.includes('pronto pra retirada') ||
            modalListNameLower.includes('não aprovado'));
        const modalFromPatio = isModuleMode && isLabModuleFromPatio(selectedCard.desc);
        const modalHasLabUndelivered =
          !isModuleMode &&
          labServiceLinksDraft.some((l) => {
            const st =
              labOrdersLookup[l.laboratoryOrderId]?.status ??
              labLinkedStatusByOrderId[l.laboratoryOrderId];
            return st !== 'CANCELLED';
          });
        const modalLabReady =
          !isModuleMode &&
          labServiceLinksDraft.some((l) => {
            const st =
              labOrdersLookup[l.laboratoryOrderId]?.status ??
              labLinkedStatusByOrderId[l.laboratoryOrderId];
            return st === 'PRONTO_PRA_RETIRADA';
          });
        const modalLabModuleReady =
          modalFromPatio &&
          (modalStageStatus === 'PRONTO_PRA_RETIRADA' ||
            modalListName.toLowerCase().includes('pronto pra entrega') ||
            modalListName.toLowerCase().includes('pronto pra retirada'));
        // Pátio: não exibe ícone de laboratório por peças vinculadas (só origem pátio→lab no módulo).
        const modalShowOriginIcon = modalFromPatio && !modalHasLabUndelivered;
        const modalOriginReady = modalLabModuleReady;
        const modalOriginIcon = modalShowOriginIcon ? (
          <PatioBoardOriginIcon kind="patio" ready={modalOriginReady} size="modal" />
        ) : null;
        const modalRingClass = (() => {
          if (viewingArchivedOs) {
            return 'ring-2 ring-zinc-400/70 ring-offset-2 ring-offset-[#E8E8ED] dark:ring-zinc-500/50 dark:ring-offset-[#0a0a0a] border border-zinc-400/40 dark:border-white/[0.12]';
          }
          if (!patioVehicleVm.showStageRing) {
            return '';
          }
          if (selectedCard.garantiaTag) {
            return 'ring-2 ring-red-500 ring-offset-2 ring-offset-[#F2F2F7] dark:ring-offset-[#0a0a0a] border-2 border-red-500/30';
          }
          return `${modalStatusConfig.ringClass} border border-zinc-300/70 dark:border-white/[0.08]`;
        })();
        const archivedOsBanner = viewingArchivedOs ? (
          <div className="shrink-0 border-b border-zinc-300/70 bg-zinc-200/80 px-3 py-2.5 dark:border-white/[0.08] dark:bg-zinc-900/90 sm:px-5">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-400/50 bg-zinc-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 dark:border-white/15 dark:bg-zinc-700">
                <ArchiveRestore className="h-3 w-3" aria-hidden />
                Arquivado
              </span>
              <p className="min-w-0 flex-1 text-[12px] font-medium leading-snug text-zinc-600 dark:text-zinc-300">
                Visualização completa · alterações desativadas até desarquivar
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUnarchive(selectedCard)}
                  disabled={unarchivingId === selectedCard.id || purgeArchivedSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-transform hover:opacity-95 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 dark:bg-white/15"
                >
                  {unarchivingId === selectedCard.id ? (
                    <DynamicPill size="compact" decorative />
                  ) : (
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {unarchivingId === selectedCard.id ? 'Desarquivando…' : 'Desarquivar'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleUseRegistration(selectedCard)}
                  disabled={unarchivingId === selectedCard.id || purgeArchivedSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#007AFF] px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-transform hover:opacity-95 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  Usar cadastro
                </button>
                {canPurgeArchivedOs ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPurgeArchivedError(null);
                      setPurgeArchivedPassword('');
                      setPurgeArchivedPasswordReadonly(true);
                      setIsPurgeArchivedOsOpen(true);
                    }}
                    disabled={unarchivingId === selectedCard.id || purgeArchivedSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-[12.5px] font-semibold text-red-700 transition-transform hover:bg-red-500/15 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 dark:border-red-400/35 dark:text-red-300 dark:hover:bg-red-500/20"
                    title="Excluir esta OS arquivada permanentemente do sistema"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    Excluir permanentemente
                  </button>
                ) : null}
              </div>
            </div>
            {unarchiveError ? (
              <div
                role="alert"
                className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-100"
              >
                {unarchiveError}
              </div>
            ) : null}
          </div>
        ) : null;
        const vi = patioVehicleVm.insetCard;
        const vin = patioVehicleVm.input;
        const c = patioVehicleVm.compact;
        const showPcOsTab = (tab: PatioOsModalPcTab) => !isPatioPcModal || pcOsModalTab === tab;
        const renderLabServicesSection = (wrapClassName?: string) =>
          !isModuleMode && (can('canEditBudgets') || viewingArchivedOs) ? (
            <PatioOsModalLabServicesSection
              insetCardClass={vi}
              inputClass={vin}
              wrapClassName={wrapClassName}
              collapsible={!isPatioPcModal}
              pcLayout={isPatioPcModal}
              defaultExpanded={false}
              newLabServiceMode={newLabServiceMode}
              onLabServiceModeChange={viewingArchivedOs ? () => undefined : setNewLabServiceMode}
              newLabBudgetRef={newLabBudgetRef}
              onLabBudgetRefChange={viewingArchivedOs ? () => undefined : setNewLabBudgetRef}
              newLabManualLabel={newLabManualLabel}
              onLabManualLabelChange={viewingArchivedOs ? () => undefined : setNewLabManualLabel}
              newLabServiceDetails={newLabServiceDetails}
              onLabServiceDetailsChange={viewingArchivedOs ? () => undefined : setNewLabServiceDetails}
              productKindOptions={getModuleKindOptions()}
              newLabProductKind={newLabProductKind}
              onLabProductKindChange={
                viewingArchivedOs
                  ? () => undefined
                  : (value) => {
                      setNewLabProductKind((value || "") as ModuleKind | "");
                      if (value !== OTHER_MODULE_KIND_ID) setNewLabProductOther("");
                    }
              }
              newLabProductOther={newLabProductOther}
              onLabProductOtherChange={viewingArchivedOs ? () => undefined : setNewLabProductOther}
              otherProductKindId={OTHER_MODULE_KIND_ID}
              budgetServiceOptions={budgetServiceOptions}
              onCreateLabService={
                viewingArchivedOs ? () => undefined : () => void handleCreateLabServiceFromVehicle()
              }
              onQuickSendService={
                viewingArchivedOs ? () => undefined : (preset) => void handleQuickSendFromPatio(preset)
              }
              quickSendingServiceId={quickSendingServiceId}
              creatingLabService={creatingLabService}
              labServiceLinksSaving={labServiceLinksSaving}
              labServiceLinksDraft={labServiceLinksDraft}
              labOrdersLookup={labOrdersLookup}
              labOrderStatusById={labLinkedStatusByOrderId}
              getStageName={(status) => getStageConfig(status, 'module')?.name ?? status}
              getStageStyleClass={(status) => getStageStyle(status, 'module')}
              onOpenLaboratoryOrder={onOpenLaboratoryOrder}
              onPrintLabOsLabel={(laboratoryOrderId) => {
                void handlePrintLabServiceLinkLabel(laboratoryOrderId);
              }}
              onRemoveLabServiceLink={
                viewingArchivedOs ? () => undefined : (linkId) => void handleRemoveLabServiceLink(linkId)
              }
              onReceiveLabOrder={
                !viewingArchivedOs && can('canArchiveCard')
                  ? (laboratoryOrderId) => void handleReceiveLabOrder(laboratoryOrderId)
                  : undefined
              }
              receivingLabOrderId={archivingId}
              patioAttachments={patioOriginAttachments}
              selectedPatioAttachmentPaths={selectedPatioOriginAttachmentPaths}
              onSelectedPatioAttachmentPathsChange={
                viewingArchivedOs ? () => undefined : setSelectedPatioOriginAttachmentPaths
              }
              onCopyPatioAttachmentsToLab={
                viewingArchivedOs
                  ? async () => undefined
                  : (laboratoryOrderId, paths) =>
                      copyPatioAttachmentsToLabOrder(laboratoryOrderId, paths, selectedCard?.id)
              }
              copyingPatioAttachments={copyingPatioOriginAttachments}
              newLabServiceGarantia={newLabServiceGarantia}
              onLabServiceGarantiaChange={viewingArchivedOs ? () => undefined : setNewLabServiceGarantia}
            />
          ) : null;
        const renderExternalRepairSection = () => {
          if (!isModuleMode || !serviceOrderDetail) return null;
          const savedExternalRepair =
            (serviceOrderDetail as ServiceOrderDetail & { external_repair?: ExternalRepair | null })
              .external_repair ??
            selectedCard?.externalRepair ??
            null;
          const hasSavedExternal = hasExternalRepairData(savedExternalRepair);
          const canEditExternal = can('canEditFicha');
          return (
                          <div className={`${vi} min-w-0 overflow-hidden shadow-none`}>
                            <div className="relative flex items-center gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 py-2 pl-3 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 sm:gap-3 sm:px-3 sm:py-2.5 sm:pl-4">
                              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                                <div className={uiOsModalSectionIconWrap}>
                                  <Wrench className="h-4 w-4 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} aria-hidden />
                                </div>
                                <p className={uiOsModalCardSectionTitle}>
                                  Conserto externo
                                </p>
                              </div>
                            </div>

                            {!isExternalRepairStatus(serviceOrderDetail?.status) ? (
                              <p className="border-t border-zinc-200/60 bg-purple-50/50 px-3 py-2 text-[11px] leading-snug text-purple-900/90 dark:border-white/[0.06] dark:bg-purple-950/20 dark:text-purple-200/90 sm:px-4">
                                Para marcar como <strong>Em conserto</strong>, preencha os dados abaixo e use{' '}
                                <strong>Registrar envio</strong>. A peça sai do quadro e aparece em Conserto externo.
                              </p>
                            ) : null}

                            {!isExternalRepairEditing || !canEditExternal ? (
                              <div className="space-y-1 border-t border-zinc-200/60 bg-zinc-50/90 px-3 py-3 text-[14px] text-zinc-700 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-zinc-300 sm:px-4 sm:py-3.5">
                                {externalRepairDraft.vehicleRef.trim() ? (
                                  <p><span className="font-semibold">Veículo:</span> {externalRepairDraft.vehicleRef}</p>
                                ) : null}
                                {externalRepairDraft.productIdentification.trim() ? (
                                  <p><span className="font-semibold">Identificação:</span> {externalRepairDraft.productIdentification}</p>
                                ) : null}
                                {externalRepairDraft.productType.trim() ? (
                                  <p>
                                    <span className="font-semibold">Tipo:</span>{' '}
                                    {labProductDisplayLabel(externalRepairDraft.productType, externalRepairDraft.productTypeOther)}
                                  </p>
                                ) : null}
                                {externalRepairDraft.service.trim() ? (
                                  <p><span className="font-semibold">Serviço:</span> {externalRepairDraft.service}</p>
                                ) : null}
                                {externalRepairDraft.vendor.trim() ? (
                                  <p><span className="font-semibold">Fornecedor:</span> {externalRepairDraft.vendor}</p>
                                ) : null}
                                {externalRepairDraft.sentAt.trim() ? (
                                  <p><span className="font-semibold">Enviado:</span> {externalRepairDraft.sentAt}</p>
                                ) : null}
                                {!hasSavedExternal ? (
                                  <p className="text-zinc-500 dark:text-zinc-400">Nenhum conserto externo registrado.</p>
                                ) : null}
                                {canEditExternal ? (
                                  <div className="flex flex-wrap gap-2 border-t border-zinc-200/60 pt-3 dark:border-white/[0.06]">
                                    <button
                                      type="button"
                                      onClick={startExternalRepairEditing}
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#007AFF]/25 bg-[#007AFF]/[0.09] px-3.5 py-2 text-[13px] font-semibold text-[#007AFF] transition-colors hover:border-[#007AFF]/40 hover:bg-[#007AFF]/15 dark:border-[#007AFF]/35 dark:bg-[#007AFF]/15 dark:text-[#b8d9ff] dark:hover:bg-[#007AFF]/22"
                                    >
                                      {hasSavedExternal ? 'Editar' : 'Preencher'}
                                    </button>
                                    {hasSavedExternal ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteExternalRepair()}
                                        disabled={externalRepairSaving || loadingDetails}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-[13px] font-semibold text-red-700 transition hover:bg-red-500/15 disabled:opacity-55 dark:border-red-400/30 dark:text-red-300 dark:hover:bg-red-500/20"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden strokeWidth={2.5} />
                                        Excluir
                                      </button>
                                    ) : null}
                                    {selectedCard &&
                                    hasSavedExternal &&
                                    !isExternalRepairStatus(serviceOrderDetail?.status) ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleSendToExternalRepair(selectedCard.id)}
                                        disabled={loadingDetails}
                                        className="inline-flex items-center gap-2 rounded-xl bg-purple-700 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-purple-600 disabled:opacity-60"
                                      >
                                        <Truck className="h-4 w-4" strokeWidth={2.2} />
                                        Registrar Envio
                                      </button>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <div className="space-y-2.5 border-t border-zinc-200/60 bg-zinc-50/90 px-3 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-4 sm:py-3.5">
                                <div>
                                  <label className={`${iosLabel} !mb-1`}>Veículo / referência</label>
                                  <input
                                    value={externalRepairDraft.vehicleRef}
                                    onChange={(e) => setExternalRepairDraft((p) => ({ ...p, vehicleRef: e.target.value }))}
                                    placeholder="Referência do veículo"
                                    className={vin}
                                  />
                                </div>
                                <div>
                                  <label className={`${iosLabel} !mb-1`}>Identificação da peça</label>
                                  <input
                                    value={externalRepairDraft.productIdentification}
                                    onChange={(e) => setExternalRepairDraft((p) => ({ ...p, productIdentification: e.target.value }))}
                                    placeholder="Identificação do módulo"
                                    className={vin}
                                  />
                                </div>
                                <div>
                                  <label className={`${iosLabel} !mb-1`}>Tipo de peça</label>
                                  <select
                                    value={externalRepairDraft.productType}
                                    onChange={(e) => {
                                      const next = e.target.value;
                                      setExternalRepairDraft((p) => ({
                                        ...p,
                                        productType: next,
                                        productTypeOther: next === OTHER_MODULE_KIND_ID ? p.productTypeOther : '',
                                      }));
                                    }}
                                    className={vin}
                                  >
                                    <option value="">Selecione…</option>
                                    {getModuleKindOptions().map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                {externalRepairDraft.productType === OTHER_MODULE_KIND_ID && (
                                  <div>
                                    <label className={`${iosLabel} !mb-1`}>Qual peça?</label>
                                    <input
                                      value={externalRepairDraft.productTypeOther}
                                      onChange={(e) => setExternalRepairDraft((p) => ({ ...p, productTypeOther: e.target.value }))}
                                      placeholder="Peça / item"
                                      className={vin}
                                    />
                                  </div>
                                )}
                                <div>
                                  <label className={`${iosLabel} !mb-1`}>Serviço</label>
                                  <input
                                    value={externalRepairDraft.service}
                                    onChange={(e) => setExternalRepairDraft((p) => ({ ...p, service: e.target.value }))}
                                    placeholder="Descrição do reparo"
                                    className={vin}
                                  />
                                </div>
                                <div>
                                  <label className={`${iosLabel} !mb-1`}>Fornecedor</label>
                                  <input
                                    value={externalRepairDraft.vendor}
                                    onChange={(e) => setExternalRepairDraft((p) => ({ ...p, vendor: e.target.value }))}
                                    placeholder="Oficina / responsável"
                                    className={vin}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/60 pt-2.5 dark:border-white/[0.06]">
                                  {selectedCard && !isExternalRepairStatus(serviceOrderDetail?.status) ? (
                                    <button
                                      type="button"
                                      onClick={() => void handleSendToExternalRepair(selectedCard.id)}
                                      disabled={loadingDetails}
                                      className="inline-flex items-center gap-2 rounded-xl bg-purple-700 px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-purple-600 disabled:opacity-60"
                                      title="Salva os dados e marca a peça como em conserto externo"
                                    >
                                      <Truck className="h-4 w-4" strokeWidth={2.2} />
                                      Registrar Envio
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                  <div className="flex flex-wrap items-center gap-2">
                                    {hasSavedExternal ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteExternalRepair()}
                                        disabled={
                                          externalRepairSaving ||
                                          loadingDetails ||
                                          serviceOrderDetail?.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                                        }
                                        className="inline-flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-[13px] font-semibold text-red-700 transition hover:bg-red-500/15 disabled:opacity-55 dark:border-red-400/30 dark:text-red-300 dark:hover:bg-red-500/20"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                        Excluir
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setExternalRepairDraft(externalRepairRecordToDraft(savedExternalRepair));
                                        setIsExternalRepairEditing(false);
                                      }}
                                      disabled={externalRepairSaving}
                                      className="rounded-xl px-3 py-2.5 text-[13px] font-semibold text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleSaveExternalRepair()}
                                      disabled={
                                        externalRepairSaving ||
                                        loadingDetails ||
                                        serviceOrderDetail?.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                                      }
                                      className={`${iosPrimaryButton} inline-flex items-center gap-2 px-6 py-2.5`}
                                    >
                                      {externalRepairSaving ? (
                                        <DynamicPill size="compact" />
                                      ) : (
                                        <Save className="h-4 w-4" />
                                      )}
                                      Salvar
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
          );
        };

        const closeVehicleOrBudgetPeek = () => {
          if (isBudgetOpen && budgetOsPeekOpen) {
            setBudgetOsPeekOpen(false);
            return;
          }
          closePatioPrimaryOverlays();
        };

        return (
        <ModalPortal forceBody>
        <div
          className={withModalExitOverlayClass(patioVehicleModalOverlayClass, primaryModalExiting)}
          onClick={
            isBudgetOpen && budgetOsPeekOpen
              ? (e) => {
                  if (e.target === e.currentTarget) setBudgetOsPeekOpen(false);
                }
              : undefined
          }
        >
           <div
             ref={isBudgetOpen && budgetOsPeekOpen ? setBudgetOsPeekShellNode : undefined}
             className={`${patioVehicleModalShellClass} ${modalWpAppAnimClass(primaryModalExiting)} ${modalRingClass}${
               viewingArchivedOs ? ' bg-[#E8E8ED] dark:bg-[#0c0c0e]' : ''
             }`}
           >
              {archivedOsBanner}
{isPatioTabletLikeModal && !isModuleMode ? (
              <PatioOsModalTouchVehicleStickyHeader
                vehicleTitle={selectedCardTitleParts?.vehicle || 'Veículo'}
                brand={serviceOrderDetail?.vehicle_brand || selectedCard.vehicleBrand}
                year={serviceOrderDetail?.vehicle_year ?? selectedCard.vehicleYear}
                color={serviceOrderDetail?.vehicle_color || selectedCard.vehicleColor}
                plate={selectedCardTitleParts?.plateOrModule || '---'}
                blurPlates={blurPlates}
                garantiaTag={!!selectedCard.garantiaTag}
                canRemoveGarantia={can('canEditFicha')}
                removingGarantia={removingGarantiaId === selectedCard.id}
                onConfirmRemoveGarantia={() => handleRemoveGarantia(selectedCard)}
                agendaTag={!!selectedCard.agendaTag}
                onClose={closeVehicleOrBudgetPeek}
                onOpenFicha={handleJumpToCustomerNameEdit}
                chromeInTopbar={!desktopShell}
                toolsMenuOpen={isLabOsToolsOpen}
                onToggleToolsMenu={() => setIsLabOsToolsOpen((o) => !o)}
                toolsMenuRef={labOsToolsMenuRef}
                toolsMenu={null}
              />
              ) : !isPatioPcModal && desktopShell ? (
              <div className="z-20 shrink-0 border-b border-slate-200/70 bg-white px-3 pb-2.5 pt-[max(0.55rem,env(safe-area-inset-top))] dark:border-white/[0.08] dark:bg-zinc-950 sm:px-5">
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={closeVehicleOrBudgetPeek}
                    className={patioVehicleVm.closeBtn}
                    aria-label="Fechar"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                  </button>
                  <div className="min-w-0 px-1 text-center">
                    <h1
                      className={patioVehicleVm.title}
                      title={
                        isModuleMode
                          ? labProductDisplayLabel(
                              serviceOrderDetail?.module_kind ?? selectedCard.moduleKind,
                              serviceOrderDetail?.module_product_other ??
                                selectedCard.moduleProductOther
                            ) || 'Peça'
                          : selectedCardTitleParts?.vehicle || 'Veículo'
                      }
                    >
                      {isModuleMode
                        ? labProductDisplayLabel(
                            serviceOrderDetail?.module_kind ?? selectedCard.moduleKind,
                            serviceOrderDetail?.module_product_other ??
                              selectedCard.moduleProductOther
                          ) || 'Peça'
                        : selectedCardTitleParts?.vehicle || 'Veículo'}
                    </h1>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                {isModuleMode ? (
                  <div className="relative" ref={labOsToolsMenuRef}>
                    <button
                      type="button"
                      onClick={() => setIsLabOsToolsOpen((o) => !o)}
                      className={patioVehicleVm.closeBtn}
                      aria-expanded={isLabOsToolsOpen}
                      aria-haspopup="menu"
                      aria-label="Mais opções da OS"
                      title="Mais opções"
                    >
                      <MoreHorizontal className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                    </button>
                    {isLabOsToolsOpen ? (
                      <div
                        role="menu"
                        className="absolute right-0 top-full z-30 mt-1.5 w-[min(17.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-zinc-200/90 bg-white py-1.5 text-zinc-900 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.25)] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100 dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.55)]"
                      >
                        {serviceOrderDetail && !loadingDetails ? (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                              onClick={() => {
                                setIsLabOsToolsOpen(false);
                                handleOpenLabOsLabel();
                              }}
                            >
                              <Tag className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                              Etiqueta OS
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                              onClick={() => {
                                setIsLabOsToolsOpen(false);
                                handlePrintLabModuleFicha();
                              }}
                            >
                              <Printer className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={2.25} aria-hidden />
                              Imprimir ficha
                            </button>
                          </>
                        ) : null}
                        {can('canEditFicha') ? (
                          selectedCard.garantiaTag ? (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={removingGarantiaId === selectedCard.id}
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-500/10"
                              onClick={() => {
                                setIsLabOsToolsOpen(false);
                                void handleRemoveGarantia();
                              }}
                            >
                              {removingGarantiaId === selectedCard.id ? (
                                <DynamicPill size="compact" className="shrink-0" />
                              ) : (
                                <Tag className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                              )}
                              Remover garantia
                            </button>
                          ) : (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={removingGarantiaId === selectedCard.id}
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 disabled:opacity-50 dark:hover:bg-white/[0.08]"
                              onClick={() => {
                                setIsLabOsToolsOpen(false);
                                void handleAddGarantia();
                              }}
                            >
                              {removingGarantiaId === selectedCard.id ? (
                                <DynamicPill size="compact" className="shrink-0" />
                              ) : (
                                <Tag className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.25} aria-hidden />
                              )}
                              Marcar como garantia
                            </button>
                          )
                        ) : null}
                        {can('canDeleteCards') ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="flex w-full items-center gap-3 border-t border-zinc-100 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-white/[0.07] dark:text-red-300 dark:hover:bg-red-500/10"
                            onClick={() => {
                              setIsLabOsToolsOpen(false);
                              setDeleteVehicleError(null);
                              setDeleteVehiclePassword('');
                              setDeleteVehiclePasswordReadonly(true);
                              setIsDeleteVehicleOpen(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                            Excluir peça
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : can('canDeleteCards') ? (
                <button
                  type="button"
                  onClick={() => { setDeleteVehicleError(null); setDeleteVehiclePassword(''); setDeleteVehiclePasswordReadonly(true); setIsDeleteVehicleOpen(true); }}
                  className={`${patioVehicleVm.closeBtn} hover:bg-red-500/15 hover:text-red-600 dark:hover:bg-red-500/20`}
                  title="Excluir veículo do sistema"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                ) : (
                  <span className="inline-flex h-8 w-8 shrink-0" aria-hidden />
                )}
                  </div>
                </div>
              </div>
              ) : null}

              {/* Touch: menu ⋯ da OS no centro (acionado pela ModuleTopbar). */}
              {!desktopShell && isLabOsToolsOpen && selectedCard && typeof document !== 'undefined'
                ? createPortal(
                    <div
                      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[6px] animate-in fade-in duration-150"
                      role="presentation"
                      onClick={() => setIsLabOsToolsOpen(false)}
                    >
                      <div
                        role="menu"
                        aria-label="Mais opções da OS"
                        className="w-full max-w-[22rem] overflow-hidden rounded-[1.35rem] border border-zinc-200/90 bg-white py-1.5 text-zinc-900 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.45)] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isModuleMode ? (
                          <>
                            {serviceOrderDetail && !loadingDetails ? (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    handleOpenLabOsLabel();
                                  }}
                                >
                                  <Tag className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                  Etiqueta OS
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    handlePrintLabModuleFicha();
                                  }}
                                >
                                  <Printer className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={2.25} aria-hidden />
                                  Imprimir ficha
                                </button>
                              </>
                            ) : null}
                            {can('canEditFicha') ? (
                              selectedCard.garantiaTag ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={removingGarantiaId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-500/10"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleRemoveGarantia();
                                  }}
                                >
                                  {removingGarantiaId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <Tag className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Remover garantia
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={removingGarantiaId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 disabled:opacity-50 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleAddGarantia();
                                  }}
                                >
                                  {removingGarantiaId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <Tag className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Marcar como garantia
                                </button>
                              )
                            ) : null}
                            {can('canDeleteCards') ? (
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-3 border-t border-zinc-100 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-white/[0.07] dark:text-red-300 dark:hover:bg-red-500/10"
                                onClick={() => {
                                  setIsLabOsToolsOpen(false);
                                  setDeleteVehicleError(null);
                                  setDeleteVehiclePassword('');
                                  setDeleteVehiclePasswordReadonly(true);
                                  setIsDeleteVehicleOpen(true);
                                }}
                              >
                                <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                Excluir peça
                              </button>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {!loadingDetails ? (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    handleOpenPatioKeyLabel();
                                  }}
                                >
                                  <Tag className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                  Etiqueta de Chaves
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    handleOpenPatioPecasLabel();
                                  }}
                                >
                                  <Tag className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" strokeWidth={2.25} aria-hidden />
                                  Etiqueta de Peças
                                </button>
                              </>
                            ) : null}
                            {can('canEditFicha') ? (
                              selectedCard.temporarilyAbsent ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={temporarilyAbsentBusyId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 disabled:opacity-50 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleTemporarilyAbsentChange(false);
                                  }}
                                >
                                  {temporarilyAbsentBusyId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <LogIn className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Retorno
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={temporarilyAbsentBusyId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 disabled:opacity-50 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleTemporarilyAbsentChange(true);
                                  }}
                                >
                                  {temporarilyAbsentBusyId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <LogOut className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Saída Temporária
                                </button>
                              )
                            ) : null}

                            {can('canEditFicha') ? (
                              selectedCard.garantiaTag ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={removingGarantiaId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-500/10"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleRemoveGarantia();
                                  }}
                                >
                                  {removingGarantiaId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <Tag className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Remover garantia
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={removingGarantiaId === selectedCard.id}
                                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100/90 disabled:opacity-50 dark:hover:bg-white/[0.08]"
                                  onClick={() => {
                                    setIsLabOsToolsOpen(false);
                                    void handleAddGarantia();
                                  }}
                                >
                                  {removingGarantiaId === selectedCard.id ? (
                                    <DynamicPill size="compact" className="shrink-0" />
                                  ) : (
                                    <Tag className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.25} aria-hidden />
                                  )}
                                  Marcar como garantia
                                </button>
                              )
                            ) : null}
                            {can('canDeleteCards') ? (
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-3 border-t border-zinc-100 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-white/[0.07] dark:text-red-300 dark:hover:bg-red-500/10"
                                onClick={() => {
                                  setIsLabOsToolsOpen(false);
                                  setDeleteVehicleError(null);
                                  setDeleteVehiclePassword('');
                                  setDeleteVehiclePasswordReadonly(true);
                                  setIsDeleteVehicleOpen(true);
                                }}
                              >
                                <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                Excluir veículo
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>,
                    document.body
                  )
                : null}

              {can('canDeleteCards') && isDeleteVehicleOpen && (
                <div
                  className={patioOsSecModalPcClass(
                    isPatioPcModal,
                    `absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm patio-os-sec-inline-danger ${isPatioPcModal || patioVehicleVm.mode === 'mobile' || patioVehicleVm.mode === 'tabletPortrait' ? 'rounded-none' : 'rounded-[1.5rem] sm:rounded-[1.625rem]'}`
                  )}
                  data-patio-os-sec-role={isPatioPcModal ? 'danger' : undefined}
                >
                  <div className={`${vi} patio-os-sec-shell w-full max-w-sm p-6 shadow-xl`}>
                    <h3 className="patio-os-sec-title mb-2 flex items-center gap-2 text-[17px] font-semibold text-zinc-900 dark:text-white">
                      <Trash2 className="h-5 w-5 text-red-500" />
                      {isModuleMode ? 'Excluir peça do laboratório' : 'Excluir veículo do sistema'}
                    </h3>
                    <p className="patio-os-sec-subtitle mb-4 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isModuleMode
                        ? 'Esta peça será arquivada (OS cancelada). Use a mesma senha do login Gerência ou a senha em "Alterar senhas" (excluir veículos).'
                        : 'Utilize a senha da Gerência para excluir o veículo da página Pátio'}
                    </p>
                    <form
                      className="patio-os-sec-form"
                      autoComplete="off"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleConfirmDeleteVehicle();
                      }}
                    >
                      <input
                        ref={deleteVehiclePasswordInputRef}
                        type="password"
                        id="patio-os-delete-confirm"
                        name="patio-os-delete-confirm"
                        value={deleteVehiclePassword}
                        onChange={(e) => setDeleteVehiclePassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                          e.preventDefault();
                          void handleConfirmDeleteVehicle(e.currentTarget.value);
                        }}
                        placeholder="Senha do admin ou de exclusão"
                        className={`${vin} mb-3`}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        autoFocus
                        data-lpignore="true"
                        data-1p-ignore
                        readOnly={deleteVehiclePasswordReadonly}
                        onFocus={() => setDeleteVehiclePasswordReadonly(false)}
                        aria-label="Senha do admin ou de exclusão"
                      />
                      {deleteVehicleError && (
                        <p className="text-sm text-red-600 dark:text-red-400 mb-3">{deleteVehicleError}</p>
                      )}
                      <div className="patio-os-sec-footer flex gap-2 !justify-stretch !p-0">
                        <button
                          type="button"
                          onClick={closeDeleteVehicleModal}
                          className="flex-1 rounded-xl border border-zinc-200/90 py-3 text-[15px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.12] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={deleteVehicleSaving || !deleteVehiclePassword.trim()}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-[15px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
                        >
                          {deleteVehicleSaving ? <DynamicPill size="compact" /> : <Trash2 className="h-4 w-4" />}
                          Excluir
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {viewingArchivedOs && canPurgeArchivedOs && isPurgeArchivedOsOpen && (
                <div
                  className={patioOsSecModalPcClass(
                    isPatioPcModal,
                    `absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm patio-os-sec-inline-danger ${isPatioPcModal || patioVehicleVm.mode === 'mobile' || patioVehicleVm.mode === 'tabletPortrait' ? 'rounded-none' : 'rounded-[1.5rem] sm:rounded-[1.625rem]'}`
                  )}
                  data-patio-os-sec-role={isPatioPcModal ? 'danger' : undefined}
                >
                  <div className={`${vi} patio-os-sec-shell w-full max-w-sm p-6 shadow-xl`}>
                    <h3 className="patio-os-sec-title mb-2 flex items-center gap-2 text-[17px] font-semibold text-zinc-900 dark:text-white">
                      <Trash2 className="h-5 w-5 text-red-500" />
                      Excluir permanentemente
                    </h3>
                    <p className="patio-os-sec-subtitle mb-4 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                      Esta OS arquivada será removida de vez do sistema (orçamentos, fotos, comentários e
                      histórico vinculados). Não dá para desfazer. Informe a senha do login Gerência.
                    </p>
                    <form
                      className="patio-os-sec-form"
                      autoComplete="off"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleConfirmPurgeArchivedOs();
                      }}
                    >
                      <input
                        ref={purgeArchivedPasswordInputRef}
                        type="password"
                        id="patio-os-purge-archived-confirm"
                        name="patio-os-purge-archived-confirm"
                        value={purgeArchivedPassword}
                        onChange={(e) => setPurgeArchivedPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                          e.preventDefault();
                          void handleConfirmPurgeArchivedOs(e.currentTarget.value);
                        }}
                        placeholder="Senha da Gerência"
                        className={`${vin} mb-3`}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        autoFocus
                        data-lpignore="true"
                        data-1p-ignore
                        readOnly={purgeArchivedPasswordReadonly}
                        onFocus={() => setPurgeArchivedPasswordReadonly(false)}
                        disabled={purgeArchivedSaving}
                        aria-label="Senha da Gerência"
                      />
                      {purgeArchivedError ? (
                        <p className="mb-3 text-sm text-red-600 dark:text-red-400">{purgeArchivedError}</p>
                      ) : null}
                      <div className="patio-os-sec-footer flex gap-2 !justify-stretch !p-0">
                        <button
                          type="button"
                          onClick={closePurgeArchivedOsModal}
                          disabled={purgeArchivedSaving}
                          className="flex-1 rounded-xl border border-zinc-200/90 py-3 text-[15px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-white/[0.12] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={purgeArchivedSaving || !purgeArchivedPassword.trim()}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-[15px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
                        >
                          {purgeArchivedSaving ? (
                            <DynamicPill size="compact" decorative />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                          {purgeArchivedSaving ? 'Excluindo…' : 'Excluir de vez'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {isPatioTabletLikeModal && !isModuleMode ? (
                    <>
                      <div
                        ref={patioOsTouchDetailsRef}
                        className={`patio-os-touch-details shrink-0${
                          patioOsStageCompact ? ' patio-os-touch-details--collapsed' : ''
                        }`}
                      >
                      <PatioOsModalTouchVehicleScrollDetails
                        customerName={selectedCardTitleParts?.customer}
                        chassis={
                          serviceOrderDetail?.vehicle_chassis ??
                          selectedCard.vehicleChassis ??
                          null
                        }
                        mileageKm={
                          selectedCard.mileageKm || serviceOrderDetail?.mileage_km || null
                        }
                        diagnosticSigned={!!diagnosticAuthSheetContext}
                        diagnosticAvailable={
                          !!(diagnosticAuthSheetContext || canCollectDiagAuth)
                        }
                        technicianName={
                          selectedCard.members?.[0]?.fullName
                            ? capitalizeFirst(selectedCard.members[0].fullName)
                            : null
                        }
                        canAssignTechnician={can('canAssignTechnician')}
                        complaintText={selectedCard.desc}
                        onOpenFicha={handleJumpToCustomerNameEdit}
                        onOpenDiagnostic={() => {
                          if (diagnosticAuthSheetContext) {
                            setDiagnosticAuthSheetOpen(true);
                          } else {
                            setDiagnosticAuthSignOpen(true);
                          }
                        }}
                        onOpenTechnician={() => openAssignTechnicianModal(selectedCard)}
                      />
                      </div>
                      <div
                        ref={patioOsStageStickyRef}
                        className={`patio-os-touch-stage-sticky patio-os-touch-stage-bar relative z-20 shrink-0 border-b border-slate-200/60 bg-[#F2F2F7] dark:border-white/[0.08] dark:bg-zinc-950 sm:px-5 ${
                          patioOsStageCompact
                            ? 'patio-os-touch-stage-sticky--compact px-3.5 py-1.5'
                            : 'px-3.5 py-2.5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleOpenMoveModal(selectedCard, e);
                          }}
                          title="Alterar etapa"
                          aria-label={`Alterar etapa: ${modalListName}`}
                          className={`patio-os-touch-stage-btn flex w-full items-center justify-between gap-2 border-2 text-left shadow-sm hover:brightness-110 active:scale-[0.99] ${
                            patioOsStageCompact
                              ? 'patio-os-touch-stage-btn--compact rounded-xl px-2.5 py-[0.4rem]'
                              : 'rounded-2xl px-3.5 py-3'
                          } ${
                            isExternalRepairStatus(modalStageStatus)
                              ? '!text-white'
                              : '!text-black dark:!text-black'
                          } ${modalStatusConfig.style}`}
                        >
                          <span className="min-w-0 flex-1">
                            <span
                              className={`patio-os-touch-stage-eyebrow block text-[10px] font-semibold uppercase tracking-[0.12em] ${
                                isExternalRepairStatus(modalStageStatus)
                                  ? 'text-white'
                                  : 'text-black'
                              } ${patioOsStageCompact ? 'patio-os-touch-stage-eyebrow--hidden' : ''}`}
                            >
                              Etapa atual
                            </span>
                            <span
                              className={`block truncate font-bold leading-tight tracking-tight transition-[font-size,margin] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${
                                patioOsStageCompact
                                  ? 'text-[13px] sm:text-[14px]'
                                  : 'mt-0.5 text-[15px] sm:text-[16px]'
                              }`}
                            >
                              {modalListName}
                            </span>
                          </span>
                          {modalShowDeliver ? (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (archivingId === selectedCard.id) return;
                                const notApproved = modalListNameLower.includes('não aprovado');
                                const msg = notApproved
                                  ? 'Confirmar entrega deste veículo não aprovado? Ele será arquivado e irá para o histórico.'
                                  : 'Confirmar entrega deste veículo? Ele será arquivado e irá para o histórico.';
                                if (window.confirm(msg)) {
                                  void handleDeliverVehicle(selectedCard.id);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key !== 'Enter' && e.key !== ' ') return;
                                e.preventDefault();
                                e.stopPropagation();
                                if (archivingId === selectedCard.id) return;
                                const notApproved = modalListNameLower.includes('não aprovado');
                                const msg = notApproved
                                  ? 'Confirmar entrega deste veículo não aprovado? Ele será arquivado e irá para o histórico.'
                                  : 'Confirmar entrega deste veículo? Ele será arquivado e irá para o histórico.';
                                if (window.confirm(msg)) {
                                  void handleDeliverVehicle(selectedCard.id);
                                }
                              }}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-600/50 bg-white/90 font-semibold text-emerald-700 shadow-sm ${
                                patioOsStageCompact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
                              }`}
                              aria-label="Entregue — arquivar OS"
                            >
                              {archivingId === selectedCard.id ? (
                                <DynamicPill size="compact" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" aria-hidden />
                              )}
                              Entregue
                            </span>
                          ) : null}
                          <span
                            className={`inline-flex shrink-0 items-center gap-0.5 rounded-full font-bold ${
                              patioOsStageCompact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[11px]'
                            } ${
                              isExternalRepairStatus(modalStageStatus)
                                ? 'bg-white/15 text-white'
                                : 'bg-black/10 text-black'
                            }`}
                          >
                            Alterar etapa
                            <ChevronRight
                              className={patioOsStageCompact ? 'h-3 w-3' : 'h-3.5 w-3.5'}
                              strokeWidth={2.5}
                              aria-hidden
                            />
                          </span>
                        </button>
                      </div>
                    </>
                  ) : null}
              <div
                ref={
                  isPatioTabletLikeModal && !isModuleMode
                    ? patioOsTouchScrollRef
                    : undefined
                }
                className={patioVehicleVm.scroll}
              >
                  {/*
                    PC: coluna esquerda (chrome + miolo) isolada do aside.
                    Ref de scroll no left: cada coluna rola sozinha (grid externo
                    overflow:hidden). Aside não compartilha rows com o chrome.
                  */}
                  <div
                    ref={isPatioPcModal ? patioVmDesktopScrollRef : undefined}
                    className={isPatioPcModal ? 'patio-vm-desktop-left' : 'contents'}
                  >
                  <div
                    ref={isPatioPcModal ? patioVmDesktopChromeRef : undefined}
                    className={
                      isPatioPcModal
                        ? `patio-vm-desktop-chrome${patioPcChromeCompact ? ' patio-vm-chrome-compact' : ''}`
                        : 'contents'
                    }
                  >
                  <div
                    className={
                      isPatioTabletLikeModal && !isModuleMode
                        ? ''
                        : patioVehicleVm.header
                    }
                  >
                     <div
                       className={
                         isPatioTabletLikeModal && !isModuleMode
                           ? ''
                           : patioVehicleVm.headerInner
                       }
                     >
                        <div className={isPatioPcModal ? patioVehicleVm.headerTitlePad : undefined}>
                        {(() => {
                          const showPcAgenda =
                            isPatioPcModal && !isModuleMode && selectedCard.agendaTag;
                          // Tablet veículo: agenda vai no hero de referência.
                          const showTabletAgenda = false;
                          const showMobileBadges = !isPatioPcModal && !isPatioTabletLikeModal;
                          if (!showPcAgenda && !showTabletAgenda && !showMobileBadges) {
                            return null;
                          }
                          return (
                        <div
                          className="flex flex-wrap items-center gap-2"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                          {!isModuleMode &&
                          !patioVehicleVm.hideOsBadge &&
                          (serviceOrderDetail?.os_number ?? selectedCard.osNumber) != null ? (
                            <span className={`inline-flex items-center px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-zinc-200/80 dark:bg-zinc-700/80 text-zinc-600 dark:text-zinc-300 border border-zinc-300/60 dark:border-zinc-600/60 ${isPatioPcModal ? 'rounded-md' : 'rounded-lg'}`}>
                              OS #{(serviceOrderDetail?.os_number ?? selectedCard.osNumber)}
                            </span>
                          ) : null}
                          {!isPatioPcModal ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleOpenMoveModal(selectedCard, e);
                            }}
                            title="Alterar etapa"
                            className={`${patioVehicleVm.stagePill} ${isExternalRepairStatus(modalStageStatus) ? '!text-white' : '!text-black dark:!text-black'} ${modalStatusConfig.style}`}
                          >
                            {modalListName}
                            {modalShowDeliver ? (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (archivingId === selectedCard.id) return;
                                  const notApproved = modalListNameLower.includes('não aprovado');
                                  const msg = notApproved
                                    ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                                    : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                                  if (window.confirm(msg)) {
                                    void handleDeliverVehicle(selectedCard.id);
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key !== 'Enter' && e.key !== ' ') return;
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (archivingId === selectedCard.id) return;
                                  const notApproved = modalListNameLower.includes('não aprovado');
                                  const msg = notApproved
                                    ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                                    : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                                  if (window.confirm(msg)) {
                                    void handleDeliverVehicle(selectedCard.id);
                                  }
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/70 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50"
                                aria-label="Entregue — arquivar OS"
                              >
                                {archivingId === selectedCard.id ? (
                                  <DynamicPill size="compact" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3" aria-hidden />
                                )}
                                Entregue
                              </span>
                            ) : null}
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 opacity-90 ${isExternalRepairStatus(modalStageStatus) ? 'text-white' : 'text-black dark:text-black'}`}
                              aria-hidden
                            />
                          </button>
                          ) : null}
                          {!isModuleMode && selectedCard.agendaTag ? (
                            <span
                              className="inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-300"
                              title="Veículo originado da Agenda"
                            >
                              Agendado
                            </span>
                          ) : null}
                          </div>
                        </div>
                          );
                        })()}
                        {!(isPatioTabletLikeModal && !isModuleMode) ? (
                        <>
                        <div className={`${patioVehicleVm.titlePlateRow}`}>
                          {!isModuleMode && isPatioPcModal ? (
                            <VehicleBrandLogo
                              brand={serviceOrderDetail?.vehicle_brand || selectedCard.vehicleBrand}
                              size={patioVehicleVm.brandLogoSize}
                            />
                          ) : null}
                          {isModuleMode ? (
                            <LabOsModalPartHero
                              moduleKind={
                                serviceOrderDetail?.module_kind ?? selectedCard.moduleKind
                              }
                              moduleProductOther={
                                serviceOrderDetail?.module_product_other ??
                                selectedCard.moduleProductOther
                              }
                              vehicleModel={
                                serviceOrderDetail?.vehicle_model ??
                                selectedCardTitleParts?.vehicle
                              }
                              moduleIdentification={
                                serviceOrderDetail?.module_identification ??
                                selectedCard.moduleIdentification
                              }
                              titleClassName={
                                isPatioPcModal
                                  ? patioVehicleVm.title
                                  : 'font-vehicle min-w-0 flex-1 truncate text-[1.55rem] font-bold uppercase leading-none tracking-tight text-zinc-900 dark:text-white'
                              }
                              titleShadowClassName={
                                isPatioPcModal ? vehicleModalTitleShadow : ''
                              }
                              titleTrailing={
                                selectedCard.garantiaTag ? (
                                  <PatioGarantiaTagBadge
                                    size="modal"
                                    canRemove={can('canEditFicha')}
                                    removing={removingGarantiaId === selectedCard.id}
                                    onConfirmRemove={() => handleRemoveGarantia(selectedCard)}
                                  />
                                ) : null
                              }
                            />
                          ) : isPatioPcModal ? (
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                          <h1
                            className={`${patioVehicleVm.title} min-w-0 truncate ${vehicleModalTitleShadow}`}
                            title={selectedCardTitleParts?.vehicle}
                          >
                            {selectedCardTitleParts?.vehicle}
                          </h1>
                          {selectedCard.garantiaTag ? (
                            <PatioGarantiaTagBadge
                              size="modal"
                              canRemove={can('canEditFicha')}
                              removing={removingGarantiaId === selectedCard.id}
                              onConfirmRemove={() => handleRemoveGarantia(selectedCard)}
                            />
                          ) : null}
                          </div>
                          ) : (
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            {selectedCard.garantiaTag ? (
                              <PatioGarantiaTagBadge
                                size="modal"
                                canRemove={can('canEditFicha')}
                                removing={removingGarantiaId === selectedCard.id}
                                onConfirmRemove={() => handleRemoveGarantia(selectedCard)}
                              />
                            ) : null}
                          </div>
                          )}
                          {isModuleMode && modalOriginIcon ? (
                            <div className="inline-flex shrink-0 items-center justify-center pl-1">
                              {modalOriginIcon}
                            </div>
                          ) : null}
                          {!isModuleMode && isPatioPcModal ? (
                            <div className="inline-flex shrink-0 items-center justify-center gap-2.5">
                              {modalOriginIcon}
                              <MercosulPlateMockup
                                  plate={selectedCardTitleParts?.plateOrModule || '---'}
                                  blurPlates={blurPlates}
                                  size={patioVehicleVm.plateMockupSize}
                                  selectable
                                />
                            </div>
                          ) : null}
                          {!isModuleMode && !isPatioPcModal && !isPatioTabletLikeModal ? (
                            <div className="inline-flex shrink-0 origin-right items-center justify-center gap-2.5">
                              <VehicleBrandLogo
                                brand={serviceOrderDetail?.vehicle_brand || selectedCard.vehicleBrand}
                                size={patioVehicleVm.brandLogoSize}
                              />
                              <div className="inline-flex items-center gap-3.5">
                                {modalOriginIcon}
                                <MercosulPlateMockup
                                  plate={selectedCardTitleParts?.plateOrModule || '---'}
                                  blurPlates={blurPlates}
                                  size={patioVehicleVm.plateMockupSize}
                                  selectable
                                />
                              </div>
                            </div>
                          ) : null}
                        </div>
                        {!isModuleMode &&
                        (() => {
                          const brandText = (
                            serviceOrderDetail?.vehicle_brand ||
                            selectedCard.vehicleBrand ||
                            ''
                          ).trim();
                          const yearText = (
                            serviceOrderDetail?.vehicle_year ??
                            selectedCard.vehicleYear ??
                            ''
                          ).trim();
                          const colorText = (
                            serviceOrderDetail?.vehicle_color ||
                            selectedCard.vehicleColor ||
                            ''
                          ).trim();
                          // PC Fase 1: tracking alinhado às section titles (0.12em); cores intactas.
                          const metaLineClass = isPatioPcModal
                            ? 'text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500/90 dark:text-zinc-400'
                            : 'text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500/90 dark:text-zinc-400';

                          if (isPatioPcModal) {
                            if (!brandText && !colorText && !yearText) return null;
                            return (
                              <div className="patio-vm-header-submeta mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
                                {brandText ? <p className={metaLineClass}>{brandText}</p> : null}
                                {colorText ? <p className={metaLineClass}>Cor: {colorText}</p> : null}
                                {yearText ? <p className={metaLineClass}>Ano: {yearText}</p> : null}
                              </div>
                            );
                          }

                          if (!brandText && !yearText && !colorText) return null;
                          return (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                              {brandText ? <p className={metaLineClass}>{brandText}</p> : null}
                              {yearText ? <p className={metaLineClass}>Ano: {yearText}</p> : null}
                              {colorText ? <p className={metaLineClass}>Cor · {colorText}</p> : null}
                            </div>
                          );
                        })()}
                        </>
                        ) : null}
                        </div>
                        {/* PC / lab: Cliente | Km | Entrega | Técnico. Veículo touch: meta no hero. */}
                        {!(isPatioTabletLikeModal && !isModuleMode) ? (
                        <div className={`${patioVehicleVm.headerMeta} ${c.grid}`}>
                          <button
                            type="button"
                            onClick={handleJumpToCustomerNameEdit}
                            disabled={false}
                            title={
                              isPatioPcModal
                                ? can('canEditFicha')
                                  ? isDadosFichaExpanded
                                    ? 'Fechar dados da ficha'
                                    : 'Abrir dados da ficha'
                                  : 'Ver dados da ficha'
                                : 'Abrir dados da ficha'
                            }
                            aria-expanded={
                              isPatioPcModal ? isDadosFichaExpanded : undefined
                            }
                            className={`${vi} patio-vm-card group relative w-full overflow-hidden text-left shadow-[0_6px_24px_-10px_rgba(0,0,0,0.1)] transition-all duration-200 ${
                              isPatioVmMetaPcLike || !isPatioPcModal
                                ? 'patio-vm-meta-card cursor-pointer'
                                : 'active:scale-[0.99]'
                            } hover:border-[#007AFF]/28 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-zinc-300/70 dark:shadow-[0_10px_32px_-14px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.12] dark:disabled:hover:border-white/[0.07] ${
                              isPatioPcModal && isDadosFichaExpanded
                                ? 'border-[#007AFF]/70 bg-[rgba(0,122,255,0.14)] ring-2 ring-[#007AFF]/35 shadow-[0_8px_24px_-10px_rgba(0,122,255,0.45)] dark:border-[#7ab8ff]/60 dark:bg-[rgba(0,122,255,0.25)] dark:ring-[#7ab8ff]/30'
                                : ''
                            } ${
                              isPatioTabletLikeModal
                                ? 'order-1'
                                : !isPatioPcModal && !isModuleMode && can('canEditMileage')
                                  ? ''
                                  : !isPatioPcModal
                                    ? 'sm:col-span-2'
                                    : ''
                            }`}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                              aria-hidden
                            />
                            <div
                              className="pointer-events-none absolute -right-10 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#007AFF]/14 to-transparent opacity-80 blur-2xl dark:from-[#007AFF]/22"
                              aria-hidden
                            />
                            <div className={c.row}>
                              <div className="min-w-0 flex-1">
                                <p className={c.titleText}>
                                  {patioVehicleVm.customerMetaLabel}
                                </p>
                                <p className={c.bodyText}>{selectedCardTitleParts?.customer || '—'}</p>
                              </div>
                              <ChevronRight
                                  strokeWidth={2.25}
                                  className={`${c.chevron} text-[#007AFF]/55 transition-transform duration-200 group-hover:text-[#007AFF]/85 dark:text-[#7ab8ff]/70 dark:group-hover:text-[#7ab8ff] ${
                                    isPatioPcModal && isDadosFichaExpanded
                                      ? 'rotate-90'
                                      : ''
                                  }`}
                                  aria-hidden
                                />
                            </div>
                          </button>
                          {isModuleMode ? (
                            <div
                              className={`${vi} ${isPatioVmMetaPcLike ? 'patio-vm-meta-card' : ''} relative w-full overflow-hidden shadow-none${
                                isPatioTabletLikeModal ? ' order-3 col-span-2' : ''
                              }`}
                            >
                              <div
                                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(124,58,237,0.08),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.06),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(124,58,237,0.14),transparent_55%)]"
                                aria-hidden
                              />
                              <div className={c.row}>
                                <div className="min-w-0 flex-1">
                                  <p className={c.titleText}>Data de criação</p>
                                  <p className={`${c.bodyText} tabular-nums`}>
                                    {loadingDetails && !serviceOrderDetail?.created_at
                                      ? 'Carregando…'
                                      : formatServiceOrderCreatedAt(
                                          serviceOrderDetail?.created_at ?? selectedCard.createdAt
                                        )}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : null}
                          {!isModuleMode && can('canEditMileage') && (
                            <div
                              className={`${vi} ${isPatioVmMetaPcLike ? 'patio-vm-meta-card' : ''} relative overflow-hidden shadow-none${
                                isPatioTabletLikeModal ? ' order-3' : ''
                              }${
                                isPatioTabletLikeModal && !isModuleMode
                                  ? ' patio-os-touch-meta-card'
                                  : ''
                              }`}
                            >
                              <div
                                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                                aria-hidden
                              />
                              <div
                                className="pointer-events-none absolute -right-10 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gradient-to-br from-brand-yellow/18 to-transparent opacity-70 blur-2xl dark:from-brand-yellow/15"
                                aria-hidden
                              />
                              {isPatioPcModal ? (
                              <div className={c.row}>
                                <div className="min-w-0 flex-1">
                                  <p className={c.titleText}>KM</p>
                                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      value={mileageEditValue}
                                      onChange={(e) => setMileageEditValue(e.target.value)}
                                      placeholder="Km"
                                      className="patio-vm-meta-input patio-vm-meta-input--stack h-8 min-w-0 flex-1 rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1 text-[13px] tabular-nums text-zinc-950 focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleSaveMileage}
                                      disabled={savingMileage || mileageEditValue.trim() === lastSavedMileage}
                                      aria-label="Salvar quilometragem"
                                      title="Salvar quilometragem"
                                      className={`${c.saveBtn} ${
                                        mileageEditValue.trim() !== lastSavedMileage
                                          ? 'bg-[#007AFF] hover:bg-[#0066d6] active:scale-[0.98]'
                                          : 'bg-zinc-500 dark:bg-zinc-600'
                                      }`}
                                    >
                                      {savingMileage ? <DynamicPill size="compact" /> : <Save className={c.saveIcon} />}
                                    </button>
                                  </div>
                                </div>
                              </div>
                              ) : (
                              <div className={c.splitRow}>
                                <div className="flex min-w-0 shrink items-center gap-1.5">
                                  {isPatioTabletLikeModal && !isModuleMode ? (
                                    <span className="patio-os-touch-icon" aria-hidden>
                                      <Gauge className="h-3.5 w-3.5" strokeWidth={2.25} />
                                    </span>
                                  ) : null}
                                  <p className={c.titleText}>KM</p>
                                </div>
                                <div className={`${c.fieldRow} flex-nowrap`}>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={mileageEditValue}
                                    onChange={(e) => setMileageEditValue(e.target.value)}
                                    placeholder="Km"
                                    className={`${c.numericInput}${isPatioVmMetaPcLike ? '' : ' sm:max-w-none portrait:w-[51%] portrait:flex-none'}`}
                                  />
                                  <button
                                    type="button"
                                    onClick={handleSaveMileage}
                                    disabled={savingMileage || mileageEditValue.trim() === lastSavedMileage}
                                    aria-label="Salvar quilometragem"
                                    title="Salvar quilometragem"
                                    className={`${c.saveBtn} ${
                                      mileageEditValue.trim() !== lastSavedMileage
                                        ? 'bg-[#007AFF] shadow-blue-500/20 hover:opacity-95 active:scale-[0.98]'
                                        : 'bg-zinc-600 shadow-none dark:bg-zinc-700'
                                    }`}
                                  >
                                    {savingMileage ? <DynamicPill size="compact" /> : <Save className={c.saveIcon} />}
                                    {!isPatioVmMetaPcLike ? ' Salvar' : null}
                                  </button>
                                  {mileageSavedMessage && !isPatioVmMetaPcLike ? (
                                    <span className={`${c.salvo} animate-in fade-in`}>Salvo!</span>
                                  ) : null}
                                </div>
                              </div>
                              )}
                            </div>
                          )}
                          {can('canEditDeliveryDate') && (
                          <div
                            className={`${vi} ${isPatioVmMetaPcLike ? 'patio-vm-meta-card' : ''} relative min-w-0 w-full overflow-hidden shadow-none${
                              isPatioTabletLikeModal ? ' order-4' : ''
                            }${
                              isPatioTabletLikeModal && !isModuleMode
                                ? ' patio-os-touch-meta-card'
                                : ''
                            }`}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                              aria-hidden
                            />
                            <div
                              className="pointer-events-none absolute -right-10 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gradient-to-br from-brand-yellow/18 to-transparent opacity-70 blur-2xl dark:from-brand-yellow/15"
                              aria-hidden
                            />
                            {isPatioPcModal ? (
                            <div className={c.row}>
                              <div className="min-w-0 flex-1">
                                <p className={c.titleText}>
                                  {patioVehicleVm.deliveryDateMetaLabel}
                                </p>
                                <button
                                  type="button"
                                  className="group/presence relative mt-0.5 block w-full min-w-0 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/35"
                                  title={formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                  aria-label={formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                >
                                  <span className={`${c.bodyText} !mt-0 block w-full truncate tabular-nums`}>
                                    {loadingDetails && !serviceOrderDetail?.created_at
                                      ? 'Carregando…'
                                      : formatServiceOrderCreatedAt(
                                          serviceOrderDetail?.created_at ?? selectedCard.createdAt
                                        )}
                                  </span>
                                  <span className="pointer-events-none absolute left-0 top-full z-20 mt-1 hidden min-w-[12rem] rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-zinc-700 shadow-lg group-hover/presence:block group-focus/presence:block dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                                    {formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                  </span>
                                </button>
                              </div>
                            </div>
                            ) : (
                            <div className={c.splitRow}>
                              <div
                                className={`flex shrink-0 items-center gap-1.5${
                                  patioVehicleVm.mode === 'mobile'
                                    ? ''
                                    : isPatioTabletLikeModal
                                      ? ' min-w-0 shrink-0'
                                      : ' min-w-0'
                                }`}
                              >
                                {isPatioTabletLikeModal && !isModuleMode ? (
                                  <span className="patio-os-touch-icon" aria-hidden>
                                    <Calendar className="h-3.5 w-3.5" strokeWidth={2.25} />
                                  </span>
                                ) : null}
                                {patioVehicleVm.mode === 'mobile' &&
                                !(isPatioTabletLikeModal && !isModuleMode) ? (
                                  <span className="sr-only">{patioVehicleVm.deliveryDateMetaLabel}</span>
                                ) : (
                                  <p className={c.titleText}>
                                    {patioVehicleVm.deliveryDateMetaLabel}
                                  </p>
                                )}
                              </div>
                              <div className={`${c.fieldRow} flex-nowrap`}>
                                <button
                                  type="button"
                                  className="group/presence relative flex min-w-0 flex-1 items-center justify-center rounded-md px-1 py-0.5 text-center transition-colors hover:bg-[#007AFF]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/35 dark:hover:bg-[#007AFF]/18"
                                  title={formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                  aria-label={formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                >
                                  <span className={`${c.bodyText} !mt-0 block w-full text-center tabular-nums`}>
                                    {loadingDetails && !serviceOrderDetail?.created_at
                                      ? 'Carregando…'
                                      : formatServiceOrderCreatedAt(
                                          serviceOrderDetail?.created_at ?? selectedCard.createdAt
                                        )}
                                  </span>
                                  <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-1 hidden min-w-[12rem] -translate-x-1/2 rounded-md border border-zinc-200/90 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-zinc-700 shadow-lg group-hover/presence:block group-focus/presence:block dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200">
                                    {formatServiceOrderPresence(serviceOrderDetail?.created_at ?? selectedCard.createdAt)}
                                  </span>
                                </button>
                              </div>
                            </div>
                            )}
                          </div>
                          )}
                          {can('canAssignTechnician') && (
                          <button
                            type="button"
                            onClick={() => openAssignTechnicianModal(selectedCard)}
                            className={`${vi} patio-vm-card group relative w-full overflow-hidden text-left shadow-[0_6px_24px_-10px_rgba(0,0,0,0.1)] transition-all duration-200 ${isPatioVmMetaPcLike ? 'patio-vm-meta-card cursor-pointer' : 'active:scale-[0.99]'} hover:border-[#007AFF]/28 dark:shadow-[0_10px_32px_-14px_rgba(0,0,0,0.45)] dark:hover:border-white/[0.12]${
                              isPatioTabletLikeModal ? ' order-2' : ''
                            }${
                              isPatioTabletLikeModal && !isModuleMode
                                ? ' patio-os-touch-meta-card'
                                : ''
                            }`}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                              aria-hidden
                            />
                            <div
                              className="pointer-events-none absolute -right-10 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#007AFF]/14 to-transparent opacity-80 blur-2xl dark:from-[#007AFF]/22"
                              aria-hidden
                            />
                            <div className={c.row}>
                              {isPatioTabletLikeModal && !isModuleMode ? (
                                <span className="patio-os-touch-icon" aria-hidden>
                                  <User className="h-3.5 w-3.5" strokeWidth={2.25} />
                                </span>
                              ) : null}
                              {selectedCard.members && selectedCard.members.length > 0 ? (
                                <>
                                  <div className="min-w-0 flex-1">
                                    <p className={c.titleText}>{patioVehicleVm.technicianMetaLabel}</p>
                                    <p className={c.bodyText}>
                                      {capitalizeFirst(selectedCard.members[0].fullName)}
                                    </p>
                                  </div>
                                  <ChevronRight strokeWidth={2.25} className={`${c.chevron} text-[#007AFF]/55 transition-transform duration-200 group-hover:text-[#007AFF]/85 dark:text-[#7ab8ff]/70 dark:group-hover:text-[#7ab8ff]`} aria-hidden />
                                </>
                              ) : (
                                <>
                                  <div className="min-w-0 flex-1">
                                    <p className={c.titleText}>{patioVehicleVm.technicianMetaLabel}</p>
                                    <p className={c.assignHint}>{patioVehicleVm.assignHintLabel}</p>
                                  </div>
                                  <ChevronRight strokeWidth={2.25} className={`${c.chevron} text-zinc-400 transition-colors group-hover:text-[#007AFF]/70 dark:text-zinc-500 dark:group-hover:text-[#7ab8ff]`} aria-hidden />
                                </>
                              )}
                            </div>
                          </button>
                          )}
                          {/* Módulo: etapa permanece no grid; veículo touch: etapa acima da Queixa. */}
                          {isPatioTabletLikeModal && isModuleMode ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleOpenMoveModal(selectedCard, e);
                              }}
                              title="Alterar etapa"
                              aria-label={`Alterar etapa: ${modalListName}`}
                              className={`patio-vm-card patio-vm-meta-card group relative order-5 col-start-2 flex w-full min-h-[3rem] cursor-pointer items-center overflow-hidden rounded-[16px] border-2 text-left shadow-[0_6px_24px_-10px_rgba(0,0,0,0.14)] transition-all duration-200 hover:brightness-110 active:scale-[0.99] ${
                                isExternalRepairStatus(modalStageStatus) ? '!text-white' : '!text-black dark:!text-black'
                              } ${modalStatusConfig.style}`}
                            >
                              <div className={`${c.row} w-full gap-1`}>
                                <p
                                  className={`min-w-0 flex-1 uppercase leading-tight ${
                                    patioVehicleVm.mode === 'mobile'
                                      ? 'line-clamp-2 text-[10.5px] font-bold tracking-[0.04em]'
                                      : 'truncate text-[15px] font-bold tracking-wide'
                                  } ${
                                    isExternalRepairStatus(modalStageStatus)
                                      ? '!text-white'
                                      : '!text-black dark:!text-black'
                                  }`}
                                >
                                  {modalListName}
                                </p>
                                <ChevronDown
                                  className={`shrink-0 opacity-90 ${
                                    patioVehicleVm.mode === 'mobile' ? 'h-3.5 w-3.5' : 'h-4 w-4'
                                  } ${
                                    isExternalRepairStatus(modalStageStatus)
                                      ? 'text-white'
                                      : 'text-black dark:text-black'
                                  }`}
                                  aria-hidden
                                />
                              </div>
                            </button>
                          ) : null}
                        </div>
                        ) : null}

                        {/* Dados da ficha — PC: modal RDA Native; tablet/mobile: modal touch intacto */}
                        {serviceOrderDetail && (isPatioPcModal ? isDadosFichaExpanded : dadosFichaPresence.mounted) && (
                        <ModalPortal>
                        <div
                          className={
                            isPatioPcModal
                              ? 'rda-native-overlay'
                              : `fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[16px] sm:p-5 ${modalBackdropAnimClass(dadosFichaPresence.exiting)}`
                          }
                          onClick={
                            isPatioPcModal
                              ? discardDadosFichaChanges
                              : () => setIsDadosFichaExpanded(false)
                          }
                        >
                      <div
                        ref={customerDataSectionRef}
                        role="dialog"
                        aria-modal={true}
                        aria-labelledby={isPatioPcModal ? 'patio-dados-ficha-title' : undefined}
                        aria-label={isPatioPcModal ? undefined : 'Dados da ficha'}
                        className={
                          isPatioPcModal
                            ? 'rda-native-modal'
                            : `relative flex max-h-[min(88dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-[min(36rem,100%)] min-h-0 flex-col overflow-hidden ${iosVehicleModalShell} ${modalSheetAnimClass(dadosFichaPresence.exiting)}`
                        }
                        style={
                          isPatioPcModal
                            ? ({ ['--rda-modal-width' as string]: '780px' } as React.CSSProperties)
                            : undefined
                        }
                        onClick={(e) => e.stopPropagation()}
                      >
                      {isPatioPcModal ? (
                        <header className="rda-native-modal__header">
                          <h2 id="patio-dados-ficha-title" className="rda-native-modal__title">
                            Dados da ficha
                          </h2>
                          <button
                            type="button"
                            className="rda-native-modal__close"
                            onClick={discardDadosFichaChanges}
                            aria-label="Fechar"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
                          </button>
                        </header>
                      ) : (
                        <div className="relative shrink-0 overflow-hidden border-b border-zinc-200/70 bg-white/90 dark:border-white/[0.08] dark:bg-zinc-950/40">
                          <div
                            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.10),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.10),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.16),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.12),transparent_52%)]"
                            aria-hidden
                          />
                          <div className="relative flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <div className={`${uiOsModalSectionIconWrap} mt-0.5`}>
                                <FileText className="h-4 w-4 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} aria-hidden />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className={uiOsModalCardSectionTitle}>Dados da ficha</p>
                                <p className="mt-1 truncate text-[13px] font-medium leading-snug text-zinc-600 dark:text-zinc-300">
                                  {firstTwoNames(
                                    serviceOrderDetail.customers?.name?.trim() ||
                                      selectedCardTitleParts?.customer ||
                                      'Cliente'
                                  )}
                                </p>
                                {!isModuleMode &&
                                ((serviceOrderDetail.vehicle_model ?? selectedCardTitleParts?.vehicle ?? '').trim() ||
                                  (serviceOrderDetail.plate ?? selectedCardTitleParts?.plateOrModule ?? '').trim()) ? (
                                  <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-zinc-500">
                                    {[
                                      (serviceOrderDetail.vehicle_model ?? selectedCardTitleParts?.vehicle ?? '')
                                        .trim()
                                        .toUpperCase(),
                                      (serviceOrderDetail.plate ?? selectedCardTitleParts?.plateOrModule ?? '')
                                        .trim()
                                        .toUpperCase(),
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsDadosFichaExpanded(false)}
                              className={`${patioVehicleVm.closeBtn} -mr-0.5 -mt-0.5`}
                              aria-label="Fechar dados da ficha"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>
                          <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#007AFF]/35 to-transparent dark:via-[#7ab8ff]/30"
                            aria-hidden
                          />
                        </div>
                      )}
                      <div
                        ref={customerFichaScrollRef}
                        className={
                          isPatioPcModal
                            ? 'rda-native-modal__body rda-ficha-scope'
                            : 'patio-vm-scroll--minimal min-h-0 flex-1 overflow-y-auto overscroll-none'
                        }
                      >
                        <div
                          className={
                            isPatioPcModal
                              ? 'rda-native-ficha-grid'
                              : `flex flex-col bg-zinc-50/90 dark:bg-white/[0.02] ${
                                  isPatioTabletLikeModal
                                    ? 'patio-os-touch-ficha-fields gap-4 p-3.5 sm:p-4'
                                    : 'gap-6 p-5 sm:p-6'
                                }`
                          }
                        >
                          {isPatioPcModal &&
                          (loadingDetails ||
                            serviceOrderDetail.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID) ? (
                            <p className="order-0 -mb-2 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                              Carregando dados completos do cliente…
                            </p>
                          ) : null}
                          {can('canEditFicha') ? (
                            <>
                              <div className="order-1">
                              {serviceOrderDetail.customers && (
                                <div className="space-y-3">
                                  <p className={`${isPatioPcModal ? 'rda-native-label' : iosLabel} ml-0.5`}>Cliente</p>
                                  <div className={`${isPatioPcModal ? 'rda-native-section' : vi} space-y-4 ${isPatioPcModal ? 'p-3' : 'p-4 sm:p-5'}`}>
                                    <div>
                                      <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Nome</label>
                                      <input ref={customerNameInputRef} value={editFichaForm.name} onChange={(e) => setEditFichaForm(f => ({ ...f, name: e.target.value }))} className={vin} placeholder="Nome" />
                                    </div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Telefone</label>
                                        <input value={editFichaForm.phone} onChange={(e) => setEditFichaForm(f => ({ ...f, phone: e.target.value }))} className={vin} placeholder="Telefone" />
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>E-mail</label>
                                        <input type="email" value={editFichaForm.email} onChange={(e) => setEditFichaForm(f => ({ ...f, email: e.target.value }))} className={vin} placeholder="E-mail" />
                                      </div>
                                    </div>
                                    <div>
                                      <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>CPF</label>
                                      <input value={editFichaForm.cpf} onChange={(e) => setEditFichaForm(f => ({ ...f, cpf: e.target.value }))} className={vin} placeholder="CPF" />
                                    </div>
                                  </div>
                                  <p className={`${isPatioPcModal ? 'rda-native-label' : iosLabel} ml-0.5`}>Endereço</p>
                                  <div className={`${isPatioPcModal ? 'rda-native-section' : vi} space-y-4 ${isPatioPcModal ? 'p-3' : 'p-4 sm:p-5'}`}>
                                    <div>
                                      <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Logradouro</label>
                                      <input value={editFichaForm.address} onChange={(e) => setEditFichaForm(f => ({ ...f, address: e.target.value }))} className={vin} placeholder="Endereço" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Nº</label>
                                        <input value={editFichaForm.addressNumber} onChange={(e) => setEditFichaForm(f => ({ ...f, addressNumber: e.target.value }))} className={vin} placeholder="Nº" />
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>CEP</label>
                                        <input value={editFichaForm.cep} onChange={(e) => setEditFichaForm(f => ({ ...f, cep: e.target.value }))} className={vin} placeholder="CEP" />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                              </div>
                              <div className="order-2">
                              <div className="space-y-3">
                                <div className="ml-0.5 flex flex-wrap items-center justify-between gap-2">
                                  <p className={isPatioPcModal ? 'rda-native-label' : iosLabel}>{isModuleMode ? 'Módulo' : 'Veículo'}</p>
                                </div>
                                <div className={`${isPatioPcModal ? 'rda-native-section' : vi} space-y-4 ${isPatioPcModal ? 'p-3' : 'p-4 sm:p-5'}`}>
                                  {!isModuleMode && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Marca / montadora</label>
                                        <input value={editFichaForm.vehicleBrand} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleBrand: e.target.value }))} className={vin} placeholder="Marca" />
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Modelo (no card)</label>
                                        <input value={editFichaForm.vehicleModel} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleModel: e.target.value }))} className={vin} placeholder="Modelo" />
                                      </div>
                                    </div>
                                  )}
                                  {isModuleMode && (
                                    <>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Veículo / referência</label>
                                        <input value={editFichaForm.vehicleModel} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleModel: e.target.value }))} className={vin} placeholder="Modelo" />
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Identificação da peça</label>
                                        <input value={editFichaForm.moduleIdentification} onChange={(e) => setEditFichaForm(f => ({ ...f, moduleIdentification: e.target.value }))} className={vin} placeholder="Módulo" />
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Tipo de peça</label>
                                        <select
                                          value={editFichaForm.moduleKind}
                                          onChange={(e) => {
                                            const next = e.target.value as ModuleKind | '';
                                            setEditFichaForm((f) => ({
                                              ...f,
                                              moduleKind: next,
                                              moduleProductOther: next === 'outro' ? f.moduleProductOther : '',
                                            }));
                                          }}
                                          className={vin}
                                        >
                                          <option value="">Selecione…</option>
                                          {getModuleKindOptions().map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                              {opt.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      {editFichaForm.moduleKind === 'outro' && (
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Qual peça entrou?</label>
                                          <input
                                            value={editFichaForm.moduleProductOther}
                                            onChange={(e) => setEditFichaForm((f) => ({ ...f, moduleProductOther: e.target.value }))}
                                            className={vin}
                                            placeholder="Peça / item"
                                          />
                                        </div>
                                      )}
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Peça de</label>
                                        <div className="grid grid-cols-2 gap-2">
                                          {MODULE_VEHICLE_KIND_OPTIONS.map((opt) => {
                                            const selected = editFichaForm.moduleVehicleKind === opt.value;
                                            return (
                                              <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setEditFichaForm((f) => ({ ...f, moduleVehicleKind: opt.value }))}
                                                className={`rounded-2xl border px-3 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] ${
                                                  selected
                                                    ? 'border-violet-600/85 bg-violet-600 text-white shadow-md shadow-violet-500/25'
                                                    : 'border-zinc-200/90 bg-white/80 text-zinc-700 hover:border-violet-500/45 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-200'
                                                }`}
                                                aria-pressed={selected}
                                              >
                                                {opt.label}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                      {serviceOrderDetail && statusUsesBench(serviceOrderDetail.status) ? (
                                        <div className={`${vi} p-4 sm:p-5`}>
                                          <p className={`${iosLabel} mb-2`}>Local físico</p>
                                          <p className="mb-2 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                                            {formatLabLocationShort(
                                              resolveLabLocation({
                                                oficina_shelf: serviceOrderDetail.oficina_shelf,
                                                bench_slot: serviceOrderDetail.bench_slot,
                                                bench_queued_at: serviceOrderDetail.bench_queued_at,
                                              })
                                            )}
                                          </p>
                                          <LabBenchSlotEditor
                                            status={serviceOrderDetail.status}
                                            currentSlot={
                                              typeof serviceOrderDetail.bench_slot === 'number'
                                                ? serviceOrderDetail.bench_slot
                                                : null
                                            }
                                            occupiedSlots={occupiedBenchSlotsForEditor}
                                            currentOficinaShelf={
                                              typeof serviceOrderDetail.oficina_shelf === 'string'
                                                ? serviceOrderDetail.oficina_shelf
                                                : selectedCard?.oficinaShelf ?? null
                                            }
                                            occupiedOficinaShelves={occupiedOficinaShelvesForEditor}
                                            disabled={!can('canEditFicha')}
                                            saving={benchSlotSaving}
                                            onSave={handleBenchSlotFromDetail}
                                            onSaveOficinaShelf={handleOficinaShelfFromDetail}
                                          />
                                          {locationMoves.length > 0 ? (
                                            <div className="mt-3 space-y-1.5 border-t border-zinc-200/70 pt-3 dark:border-white/10">
                                              <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">
                                                Histórico de movimentação
                                              </p>
                                              <ul className="max-h-40 space-y-1 overflow-y-auto custom-scrollbar">
                                                {locationMoves.slice(0, 12).map((m) => {
                                                  const when = new Date(m.created_at);
                                                  const time = Number.isNaN(when.getTime())
                                                    ? '—'
                                                    : when.toLocaleString('pt-BR', {
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                      });
                                                  const dir =
                                                    m.direction === 'saida'
                                                      ? '→ Laboratório'
                                                      : '→ Oficina';
                                                  const from =
                                                    m.from_kind === 'oficina'
                                                      ? 'Oficina'
                                                      : m.from_kind === 'deposito' && m.from_value
                                                        ? `Lab ${m.from_value}`
                                                        : m.from_kind === 'fila'
                                                          ? 'Fila'
                                                          : '—';
                                                  const to =
                                                    m.to_kind === 'oficina'
                                                      ? 'Oficina'
                                                      : m.to_kind === 'deposito' && m.to_value
                                                        ? `Lab ${m.to_value}`
                                                        : m.to_kind === 'fila'
                                                          ? 'Fila'
                                                          : '—';
                                                  return (
                                                    <li
                                                      key={m.id}
                                                      className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[11px] text-zinc-700 dark:bg-white/[0.04] dark:text-zinc-300"
                                                    >
                                                      <span className="font-semibold">{dir}</span>
                                                      <span className="opacity-80">
                                                        {' '}
                                                        · {from} → {to}
                                                      </span>
                                                      <span className="mt-0.5 block text-[10px] text-zinc-500">
                                                        {m.actor_name || '—'} · {time}
                                                      </span>
                                                    </li>
                                                  );
                                                })}
                                              </ul>
                                            </div>
                                          ) : null}
                                        </div>
                                      ) : null}
                                    </>
                                  )}
                                  {!isModuleMode && (
                                    <>
                                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Placa</label>
                                          <div className="space-y-2">
                                            <input
                                              value={editFichaForm.plate}
                                              onChange={(e) => {
                                                const next = e.target.value.toUpperCase();
                                                setEditFichaForm((f) => ({ ...f, plate: next }));
                                                setEditFichaPlateLookupError(null);
                                                const n = next.replace(/[^A-Za-z0-9]/g, '');
                                                if (lastEditFichaPlateFetchedRef.current && lastEditFichaPlateFetchedRef.current !== n) {
                                                  lastEditFichaPlateFetchedRef.current = null;
                                                }
                                              }}
                                              onBlur={() => {
                                                if (editFichaForm.plate.trim().length >= 7) void handleEditFichaPlateLookup();
                                              }}
                                              maxLength={8}
                                              className={`${vin} font-mono uppercase`}
                                              placeholder="ABC1D23"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => void handleEditFichaPlateLookup(true)}
                                              disabled={editFichaPlateLookupLoading}
                                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#007AFF]/30 bg-[#007AFF]/10 px-3 py-1.5 text-[12px] font-semibold text-[#007AFF] transition-colors hover:bg-[#007AFF]/15 disabled:opacity-50 dark:border-[#007AFF]/35 dark:bg-[#007AFF]/15 dark:text-[#b8d9ff] dark:hover:bg-[#007AFF]/22"
                                            >
                                              {editFichaPlateLookupLoading ? <DynamicPill size="compact" /> : <Search className="h-3.5 w-3.5" />}
                                              Buscar placa e preencher veículo
                                            </button>
                                            {editFichaPlateLookupError && (
                                              <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{editFichaPlateLookupError}</p>
                                            )}
                                          </div>
                                        </div>
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Quilometragem</label>
                                          <input value={editFichaForm.mileageKm} onChange={(e) => setEditFichaForm(f => ({ ...f, mileageKm: e.target.value }))} className={vin} placeholder="Km" />
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Cor</label>
                                          <input value={editFichaForm.vehicleColor} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleColor: e.target.value }))} className={vin} placeholder="Cor" />
                                        </div>
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Ano</label>
                                          <input value={editFichaForm.vehicleYear} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleYear: e.target.value }))} className={vin} placeholder="Ano" />
                                        </div>
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Motor</label>
                                          <input value={editFichaForm.vehicleEngineInfo} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleEngineInfo: e.target.value }))} className={vin} placeholder="Motor" />
                                        </div>
                                      </div>
                                      <div>
                                        <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Chassi</label>
                                        <input value={editFichaForm.vehicleChassis} onChange={(e) => setEditFichaForm(f => ({ ...f, vehicleChassis: e.target.value }))} className={vin} placeholder="Chassi" />
                                      </div>
                                      {can('canEditQueixa') ? (
                                        <div>
                                          <label className={isPatioPcModal ? 'rda-native-label' : iosLabel}>Queixa do cliente</label>
                                          <textarea
                                            rows={4}
                                            value={editFichaForm.issueDescription}
                                            onChange={(e) =>
                                              setEditFichaForm((f) => ({
                                                ...f,
                                                issueDescription: e.target.value,
                                              }))
                                            }
                                            className={`${vin} min-h-[6rem] resize-y`}
                                            placeholder="Descreva a queixa do cliente…"
                                          />
                                        </div>
                                      ) : null}
                                    </>
                                  )}
                                </div>
                              </div>
                              </div>
                            </>
                          ) : (
                            <div className={isPatioPcModal ? 'contents' : 'flex flex-col gap-6'}>
                              <div className="order-1">
                              <div className="space-y-3">
                                <div className="ml-0.5 flex flex-wrap items-center justify-between gap-2">
                                  <p className={isPatioPcModal ? 'rda-native-label' : iosLabel}>{isModuleMode ? 'Módulo' : 'Veículo'}</p>
                                </div>
                                <div className={`${isPatioPcModal ? 'rda-native-section' : vi} divide-y divide-zinc-200/60 overflow-hidden p-0 dark:divide-white/[0.06]`}>
                                  {!isModuleMode && serviceOrderDetail.vehicle_brand?.trim() ? (
                                    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                      <Tag className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Marca</p>
                                        <p className="mt-0.5 text-[15px] portrait:text-[17.55px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_brand.trim()}</p>
                                      </div>
                                    </div>
                                  ) : null}
                                  <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                    <img
                                      src="/icons/patio-ios.png"
                                      alt=""
                                      className="h-[18px] w-[18px] shrink-0 rounded-md object-cover"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{isModuleMode ? 'Referência' : 'Modelo'}</p>
                                      <p className="font-vehicle mt-0.5 text-[15px] portrait:text-[17.55px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_model || '—'}</p>
                                    </div>
                                  </div>
                                  {isModuleMode && (
                                    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                      <img
                                        src="/icons/laboratorio-ios.png"
                                        alt=""
                                        className="h-[18px] w-[18px] shrink-0 rounded-md object-cover"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Identificação</p>
                                        <p className="mt-0.5 text-[15px] portrait:text-[17.55px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.module_identification || '—'}</p>
                                      </div>
                                    </div>
                                  )}
                                  {isModuleMode && serviceOrderDetail.module_kind ? (
                                    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                      <Tag className="h-[18px] w-[18px] shrink-0 text-violet-600/90 dark:text-violet-300" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Tipo de peça</p>
                                        <p className="mt-0.5 text-[15px] portrait:text-[17.55px] font-medium text-zinc-900 dark:text-white">
                                          {labProductDisplayLabel(
                                            serviceOrderDetail.module_kind,
                                            serviceOrderDetail.module_product_other
                                          )}
                                        </p>
                                      </div>
                                    </div>
                                  ) : null}
                                  {isModuleMode && serviceOrderDetail.module_vehicle_kind ? (
                                    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                      <Wrench className="h-[18px] w-[18px] shrink-0 text-violet-600/90 dark:text-violet-300" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Peça de</p>
                                        <p className="mt-0.5 text-[15px] portrait:text-[17.55px] font-medium text-zinc-900 dark:text-white">
                                          {moduleVehicleKindLabel(serviceOrderDetail.module_vehicle_kind)}
                                        </p>
                                      </div>
                                    </div>
                                  ) : null}
                                  {!isModuleMode && (
                                    <>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <FileText className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Placa</p>
                                          <p className="mt-0.5 font-mono text-[16px] font-bold uppercase tracking-wider text-zinc-900 dark:text-white">{(serviceOrderDetail.plate || '—').toUpperCase()}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <Hash className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Quilometragem</p>
                                          <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.mileage_km || '—'}</p>
                                        </div>
                                      </div>
                                      {(serviceOrderDetail.vehicle_color ||
                                        serviceOrderDetail.vehicle_year ||
                                        serviceOrderDetail.vehicle_engine_info ||
                                        serviceOrderDetail.vehicle_chassis) && (
                                        <>
                                          {serviceOrderDetail.vehicle_color ? (
                                            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                              <FileText className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                              <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Cor</p>
                                                <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_color}</p>
                                              </div>
                                            </div>
                                          ) : null}
                                          {serviceOrderDetail.vehicle_year ? (
                                            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                              <FileText className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                              <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Ano</p>
                                                <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_year}</p>
                                              </div>
                                            </div>
                                          ) : null}
                                          {serviceOrderDetail.vehicle_engine_info ? (
                                            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                              <FileText className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                              <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Motor</p>
                                                <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_engine_info}</p>
                                              </div>
                                            </div>
                                          ) : null}
                                          {serviceOrderDetail.vehicle_chassis ? (
                                            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                              <Hash className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                              <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Chassi</p>
                                                <p className="mt-0.5 font-mono text-[15px] font-medium tracking-wide text-zinc-900 dark:text-white">{serviceOrderDetail.vehicle_chassis}</p>
                                              </div>
                                            </div>
                                          ) : null}
                                        </>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                              </div>
                              <div className="order-2">
                              {serviceOrderDetail.customers && (
                                <>
                                  <div className="space-y-3">
                                    <p className={`${isPatioPcModal ? 'rda-native-label' : iosLabel} ml-0.5`}>Cliente</p>
                                    <div className={`${isPatioPcModal ? 'rda-native-section' : vi} divide-y divide-zinc-200/60 overflow-hidden p-0 dark:divide-white/[0.06]`}>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <User className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Nome</p>
                                          <p className="mt-0.5 text-[15px] font-medium leading-snug text-zinc-900 dark:text-white">{serviceOrderDetail.customers.name || '—'}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <Smartphone className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Telefone</p>
                                          <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.customers.phone || '—'}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <Mail className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">E-mail</p>
                                          <p className="mt-0.5 truncate text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.customers.email || '—'}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                        <FileText className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">CPF</p>
                                          <p className="mt-0.5 text-[15px] font-medium text-zinc-900 dark:text-white">{serviceOrderDetail.customers.cpf || '—'}</p>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="space-y-3">
                                    <p className={`${isPatioPcModal ? 'rda-native-label' : iosLabel} ml-0.5`}>Endereço</p>
                                    <div className={`${isPatioPcModal ? 'rda-native-section' : vi} ${isPatioPcModal ? 'px-3 py-3' : 'px-4 py-4 sm:px-5 sm:py-4'}`}>
                                      <div className="flex gap-3">
                                        <MapPin className="h-[18px] w-[18px] shrink-0 text-[#007AFF]/85 mt-0.5" />
                                        <p className="text-[15px] font-medium leading-relaxed text-zinc-900 dark:text-white">
                                          {[serviceOrderDetail.customers.address, serviceOrderDetail.customers.address_number, serviceOrderDetail.customers.cep].filter(Boolean).join(' · ') || '—'}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </>
                              )}
                              </div>
                            </div>
                          )}
                          {!isPatioPcModal && can('canEditFicha') && (
                            <div className="order-3 flex flex-wrap items-center gap-2 border-t border-zinc-200/50 pt-4 dark:border-white/[0.06]">
                              <button
                                type="button"
                                onClick={discardDadosFichaChanges}
                                className="flex-1 min-w-[108px] rounded-lg border border-zinc-200/90 px-3 py-1.5 text-[12px] font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.12] dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white sm:flex-none"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEditFicha}
                                disabled={
                                  editFichaSaving ||
                                  loadingDetails ||
                                  serviceOrderDetail?.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                                }
                                className="inline-flex flex-1 min-w-[120px] items-center justify-center gap-1 rounded-lg bg-[#007AFF] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm shadow-blue-500/20 transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-45 sm:flex-none"
                              >
                                {editFichaSaving ? <DynamicPill size="compact" /> : <Save className="h-3 w-3" />}
                                Salvar
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      {isPatioPcModal && can('canEditFicha') ? (
                        <footer className="rda-native-modal__footer">
                          <RdaNativeFormActions
                            onCancel={discardDadosFichaChanges}
                            onSave={() => void handleSaveEditFicha()}
                            saving={editFichaSaving}
                            saveDisabled={
                              editFichaSaving ||
                              loadingDetails ||
                              serviceOrderDetail.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                            }
                            saveContent={
                              editFichaSaving ? (
                                <>
                                  <DynamicPill size="compact" decorative />
                                  Salvar
                                </>
                              ) : (
                                'Salvar'
                              )
                            }
                          />
                        </footer>
                      ) : null}
                      </div>
                    </div>
                    </ModalPortal>
                  )}
                     </div>
                  </div>

                  {isPatioPcModal ? (
                    <PatioOsModalPcTabBar
                      active={pcOsModalTab}
                      onChange={(tab) => {
                        setPcOsModalTab(tab);
                        // Evita “vão” sob as abas ao trocar de uma aba alta (Dados) para uma curta.
                        const root = patioVmDesktopScrollRef.current;
                        if (root) root.scrollTop = 0;
                        setPatioPcChromeCompact(false);
                      }}
                      hiddenTabs={
                        [
                          ...(isModuleMode
                            ? (['laboratorio', 'conserto_externo', 'historico'] as const)
                            : (['conserto_externo'] as const)),
                          // Peek Ver OS: sem aba de orçamentos (já está criando um).
                          ...(budgetOsPeekOpen ? (['orcamentos'] as const) : []),
                        ]
                      }
                      tabBadges={{
                        laboratorio: labServiceLinksDraft.length,
                        orcamentos: savedBudgets.filter((b) => b.serviceOrderId === selectedCard.id).length,
                        historico:
                          (vehicleMaintenanceHistory?.summary.services ?? 0) +
                          (vehicleMaintenanceHistory?.summary.parts ?? 0),
                      }}
                    />
                  ) : null}
                  </div>

                  <div className={patioVehicleVm.body}>
                      <div className={patioVehicleVm.mainCol}>
                        {isPatioPcModal ? (
                          <div
                            ref={patioVmChromeSentinelRef}
                            className="pointer-events-none absolute left-0 right-0 top-0 h-px w-full overflow-hidden"
                            aria-hidden
                            data-patio-vm-chrome-sentinel=""
                          />
                        ) : null}
                        {showPcOsTab('dados') ? (
                        <div
                          className={
                            isPatioPcModal
                              ? 'patio-vm-dados-v3 flex min-w-0 flex-col gap-6'
                              : 'contents'
                          }
                          {...(isPatioPcModal ? { 'data-patio-vm-tab-panel': '' } : {})}
                        >
                        <>
                        {/* Queixa: no tablet veículo fica no cabeçalho rolável; edição só na ficha. */}
                        {!(isPatioTabletLikeModal && !isModuleMode) ? (
                        <div ref={descriptionSectionRef} className={isPatioPcModal ? 'patio-vm-dados-section' : undefined}>
                          <div className={`${vi} min-w-0 overflow-hidden shadow-none`}>
                            <div className="relative min-w-0">
                            <div
                              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                              aria-hidden
                            />
                            <div
                              className="pointer-events-none absolute -right-10 top-8 h-24 w-24 rounded-full bg-gradient-to-br from-[#007AFF]/14 to-transparent opacity-80 blur-2xl dark:from-[#007AFF]/22"
                              aria-hidden
                            />

                            <div
                              className={`patio-vm-dados-section-head relative flex items-center justify-between gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 pl-3 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 sm:gap-3 sm:px-3 sm:pl-4 ${
                                isPatioPcModal ? 'patio-vm-tab-section-head' : 'py-2 sm:py-2.5'
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                                <div className={uiOsModalSectionAppIcon}>
                                  <img src="/icons/queixa-ios.png" alt="" className="h-full w-full object-cover" />
                                </div>
                                <p className={uiOsModalCardSectionTitle}>
                                  Queixa do cliente
                                </p>
                              </div>
                              <div className="relative z-[1] flex shrink-0 items-center gap-1.5">
                                {/* PC: etiqueta da chave ficou no menu ⋯ do aside. */}
                                {!isPatioPcModal && !isModuleMode && selectedCard && !loadingDetails ? (
                                  <button
                                    type="button"
                                    onClick={handleOpenPatioKeyLabel}
                                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-600 bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                                  >
                                    <Tag className="h-3 w-3" aria-hidden strokeWidth={2.5} />
                                    Etiqueta de Chaves
                                  </button>
                                ) : null}
                                {can('canEditQueixa') && !isEditingDesc ? (
                                  <button
                                    type="button"
                                    onClick={() => setIsEditingDesc(true)}
                                    className={
                                      isPatioPcModal
                                        ? 'inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#007AFF] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#0066d6] dark:bg-[#0A84FF] dark:hover:bg-[#0070e0]'
                                        : 'inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#007AFF]/25 bg-[#007AFF]/[0.09] px-2.5 py-1 text-[11px] font-semibold text-[#007AFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-colors hover:border-[#007AFF]/40 hover:bg-[#007AFF]/15 dark:border-[#007AFF]/35 dark:bg-[#007AFF]/15 dark:text-[#b8d9ff] dark:hover:bg-[#007AFF]/22'
                                    }
                                  >
                                    Editar
                                  </button>
                                ) : null}
                              </div>
                            </div>

                            {isEditingDesc ? (
                              <OsQueixaEditor
                                key={`queixa-${selectedCard.id}`}
                                initialText={selectedCard.desc || ''}
                                saving={isSavingDesc}
                                inputClassName={vin}
                                onCancel={() => setIsEditingDesc(false)}
                                onSave={handleSaveDescription}
                              />
                            ) : (
                              <div className="border-t border-zinc-200/60 bg-zinc-50/90 px-3 py-3 pl-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-4 sm:py-4 sm:pl-4">
                                <div className={uiReadBody}>
                                  <ReactMarkdown remarkPlugins={[remarkBreaks]} components={markdownComponentsApp}>
                                    {selectedCard.desc || 'Nenhuma descrição disponível para este veículo.'}
                                  </ReactMarkdown>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                        </div>
                        ) : (
                          <div ref={descriptionSectionRef} className="sr-only" aria-hidden />
                        )}

                        {isPatioPcModal ? (
                          <PatioOsModalDadosRecentMedia
                            insetCardClass={vi}
                            photos={albumFallbackPhotos}
                            loading={loadingDetails}
                            onPreview={(photos, index) => {
                              setPreviewImages({
                                items: photos.map((p) => ({
                                  path: p.path,
                                  url: p.url,
                                  name: p.name,
                                })),
                                currentIndex: index,
                              });
                            }}
                            onOpenArquivos={() => setPcOsModalTab('arquivos')}
                          />
                        ) : null}

                        {isModuleMode && serviceOrderDetail ? (
                          <div className={isPatioPcModal ? 'patio-vm-dados-section' : undefined}>
                          <LabEvaluationSection
                            insetCardClass={vi}
                            inputClass={vin}
                            orderStatus={serviceOrderDetail.status}
                            moduleKind={serviceOrderDetail.module_kind}
                            evaluatedService={serviceOrderDetail.lab_evaluated_service}
                            evaluatedAt={serviceOrderDetail.lab_evaluated_at}
                            evaluatedByName={serviceOrderDetail.lab_evaluated_by_name}
                            evaluatedByDisplayName={commentAuthorName}
                            onSubmitEvaluation={handleLabEvaluationSubmit}
                            onDeleteEvaluation={can('canEditFicha') ? handleLabEvaluationDelete : undefined}
                            onMarkUnrepairable={can('canEditFicha') ? handleLabMarkUnrepairable : undefined}
                          />
                          </div>
                        ) : null}

                        {!isModuleMode ? (
                          <div className={isPatioPcModal ? 'patio-vm-dados-section' : undefined}>
                            <VehicleObservationsSection
                              insetCardClass={
                                isPatioTabletLikeModal
                                  ? `${vi} patio-os-touch-section`
                                  : vi
                              }
                              inputClass={vin}
                              rawValue={displayedVehicleObservations}
                              canEdit={can('canEditFicha')}
                              saving={savingVehicleObservations}
                              onSave={handleSaveVehicleObservationsList}
                            />
                          </div>
                        ) : null}

                        {isPatioPcModal &&
                        !isModuleMode &&
                        selectedCard &&
                        !selectedHistoryCard &&
                        (diagnosticAuthSheetContext || canCollectDiagAuth) ? (
                          <div className={`${vi} patio-vm-dados-section min-w-0 overflow-hidden shadow-none`}>
                            <div className="relative min-w-0">
                              <div
                                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                                aria-hidden
                              />
                              <div
                                className={`patio-vm-dados-section-head relative flex items-center justify-between gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 pl-3 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 sm:gap-3 sm:px-3 sm:pl-4 ${
                                  isPatioPcModal ? 'patio-vm-tab-section-head' : 'py-2 sm:py-2.5'
                                }`}
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                                  <div className={uiOsModalSectionAppIcon}>
                                    <img
                                      src="/icons/autorizacao-diagnostico-ios.png"
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                  <p className={uiOsModalCardSectionTitle}>
                                    Autorização de diagnóstico
                                  </p>
                                </div>
                              </div>
                              <div className="relative border-t border-zinc-200/60 bg-zinc-50/90 px-3 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-4 sm:py-4">
                                {diagnosticAuthSheetContext ? (
                                  <div className="flex flex-col gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setDiagnosticAuthSheetOpen(true)}
                                      className="group relative w-full overflow-hidden rounded-xl border border-zinc-200/85 bg-gradient-to-br from-white via-white to-zinc-50/95 text-left shadow-[0_4px_22px_-10px_rgba(0,122,255,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] transition-all hover:border-[#007AFF]/40 hover:shadow-[0_10px_32px_-12px_rgba(0,122,255,0.32)] active:scale-[0.99] dark:border-white/[0.1] dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-950 dark:shadow-[0_6px_28px_-14px_rgba(0,0,0,0.55)] dark:hover:border-[#007AFF]/35"
                                    >
                                      <span className="flex items-center gap-3.5 px-4 py-3.5">
                                        <span className="min-w-0 flex-1">
                                          <span className="block text-[14px] font-bold leading-tight tracking-tight text-zinc-900 dark:text-white">
                                            Ver autorização de diagnóstico
                                          </span>
                                          <span className="mt-1 block text-[11px] font-medium leading-snug text-emerald-600 dark:text-emerald-400">
                                            Concluído
                                          </span>
                                        </span>
                                        <ChevronRight
                                          className="h-5 w-5 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007AFF] dark:text-zinc-500 dark:group-hover:text-[#7ab8ff]"
                                          strokeWidth={2.25}
                                          aria-hidden
                                        />
                                      </span>
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDiagnosticAuthSignOpen(true)}
                                    className="group relative w-full overflow-hidden rounded-xl border border-amber-300/70 bg-gradient-to-br from-white via-white to-amber-50/80 text-left shadow-sm transition-all hover:border-amber-400/80 active:scale-[0.99] dark:border-amber-500/30 dark:from-zinc-900 dark:via-zinc-900 dark:to-amber-950/20"
                                  >
                                    <span className="flex items-center gap-3.5 px-4 py-3.5">
                                      <span className="min-w-0 flex-1">
                                        <span className="block text-[14px] font-bold leading-tight tracking-tight text-zinc-900 dark:text-white">
                                          Assinar termo de diagnóstico
                                        </span>
                                        <span className="mt-1 block text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-400">
                                          Pendente
                                        </span>
                                      </span>
                                      <ChevronRight
                                        className="h-5 w-5 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600 dark:text-zinc-500"
                                        strokeWidth={2.25}
                                        aria-hidden
                                      />
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : null}

                        </>
                        </div>
                        ) : null}

                        {(!budgetOsPeekOpen && (!isPatioPcModal || pcOsModalTab === 'orcamentos')) ? (
                        <>
                        {!isPatioPcModal ? (
                        <div className="h-px bg-zinc-200/80 dark:bg-white/[0.06]" />
                        ) : null}

                         {/* Orçamentos: cabeçalho iOS; lista com aro em gradiente nos itens.
                             Oculto no Ver OS (peek) para não redundar com Solicitar Orçamento. */}
                         {(can('canEditBudgets') || viewingArchivedOs) && (
                         <div
                           ref={budgetsSectionRef}
                           className={isPatioPcModal ? 'patio-vm-orc-v4' : undefined}
                           {...(isPatioPcModal ? { 'data-patio-vm-tab-panel': '' } : {})}
                         >
                          {(() => {
                            const cardBudgetCount = savedBudgets.filter(
                              (b) => b.serviceOrderId === selectedCard.id
                            ).length;
                            const touchEmptyBudgets =
                              isPatioTabletLikeModal && !isModuleMode && cardBudgetCount === 0;
                            return (
                          <div
                            className={`${vi} min-w-0 overflow-hidden shadow-none${
                              isPatioTabletLikeModal && !isModuleMode
                                ? ' patio-os-touch-section'
                                : ''
                            }`}
                          >
                            <div className="relative min-w-0">
                              <div
                                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.07),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.08),transparent_50%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_100%_-20%,rgba(0,122,255,0.11),transparent_55%),radial-gradient(ellipse_90%_70%_at_-10%_120%,rgba(245,208,11,0.1),transparent_52%)]"
                                aria-hidden
                              />
                              {!touchEmptyBudgets ? (
                              <div
                                className="pointer-events-none absolute -right-10 top-8 h-24 w-24 rounded-full bg-gradient-to-br from-[#007AFF]/14 to-transparent opacity-80 blur-2xl dark:from-[#007AFF]/22"
                                aria-hidden
                              />
                              ) : null}

                              <div
                                className={`patio-vm-orc-section-head relative flex items-center justify-between gap-2 border-b border-black/[0.06] bg-white/85 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 ${
                                  isPatioPcModal
                                    ? 'patio-vm-tab-section-head px-3 pl-3.5 sm:gap-3 sm:px-3.5 sm:pl-4'
                                    : touchEmptyBudgets
                                      ? 'px-2.5 py-1.5 pl-3 sm:gap-2 sm:px-3 sm:py-1.5 sm:pl-3.5'
                                      : 'px-2.5 py-2 pl-3 sm:gap-3 sm:px-3 sm:py-2.5 sm:pl-4'
                                }`}
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                                  <div className={uiOsModalSectionAppIcon}>
                                    <img src="/icons/novo-orcamento-ios.png" alt="" className="h-full w-full object-cover" />
                                  </div>
                                  <p className={uiOsModalCardSectionTitle}>
                                    Orçamentos
                                  </p>
                                </div>
                                {!viewingArchivedOs && can('canEditBudgets') ? (
                                <button
                                    type="button"
                                    onClick={() => openBudgetModal()}
                                    className="patio-vm-orc-cta inline-flex shrink-0 items-center rounded-md bg-[#007AFF] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-white shadow-sm shadow-blue-500/25 transition-[filter,transform] hover:bg-[#0066d6] active:scale-[0.98] dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100"
                                  >
                                    + Criar orçamento
                                  </button>
                                ) : null}
                              </div>

                              <div
                                className={`patio-vm-orc-body relative border-t border-zinc-200/60 bg-zinc-50/90 dark:border-white/[0.06] dark:bg-white/[0.02] ${
                                  touchEmptyBudgets
                                    ? 'space-y-0 px-2.5 py-1.5 sm:px-3 sm:py-2'
                                    : isPatioPcModal
                                      ? 'patio-vm-tab-section-body space-y-3 px-3 pb-3 sm:px-3.5 sm:pb-3.5'
                                      : 'space-y-3 px-3 py-3 sm:px-4 sm:py-4'
                                }`}
                              >


                                <div
                                  className={`patio-vm-orc-list overflow-x-hidden overflow-y-auto rounded-xl border border-zinc-200/75 bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/[0.08] dark:bg-zinc-950/50 ${
                                    touchEmptyBudgets
                                      ? 'max-h-none p-0'
                                      : isPatioPcModal
                                        ? 'grid max-h-[min(28rem,48vh)] grid-cols-2 gap-3 p-2 xl:grid-cols-3'
                                        : isPatioTabletLikeModal
                                          ? 'grid max-h-[380px] grid-cols-2 gap-2.5 p-3'
                                          : 'max-h-[380px] space-y-2.5 p-2.5'
                                  }`}
                                >
                              {savedBudgets
                                .filter((b) => b.serviceOrderId === selectedCard.id)
                                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                                .map((budget) => {
                                  const sameOs = savedBudgets.filter((x) => x.serviceOrderId === selectedCard.id);
                                  const preview =
                                    budget.diagnosis?.split('\n')[0]?.trim() ||
                                    budget.services[0]?.description?.trim() ||
                                    (budget.parts[0]
                                      ? `${budget.parts[0].quantity}x ${budget.parts[0].description ?? ''}`.trim()
                                      : '') ||
                                    'Orçamento';
                                  const dateStr = new Date(budgetLastActivityMs(budget)).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                                  const numero = budgetChronologicalNumber(sameOs, budget.id);
                                  const budgetVerified = isBudgetVerified(budget);
                                  const ringRadius =
                                    isPatioPcModal || isPatioTabletLikeModal ? 'rounded-[14px]' : 'rounded-[18px]';
                                  const innerRadius =
                                    isPatioPcModal || isPatioTabletLikeModal ? 'rounded-[12px]' : 'rounded-[16px]';
                                  return (
                                    <div
                                      key={budget.id}
                                      className={`patio-vm-orc-card min-w-0 overflow-hidden bg-gradient-to-r from-[#007AFF] via-brand-yellow to-[#007AFF] p-[2px] shadow-[0_6px_16px_-8px_rgba(0,122,255,0.33)] dark:shadow-[0_10px_24px_-12px_rgba(59,130,246,0.32)] ${ringRadius}`}
                                    >
                                    <button
                                      type="button"
                                      onClick={() => openBudgetForView(budget)}
                                      className={`patio-vm-orc-card-btn group relative w-full border border-white/85 bg-white/95 text-left shadow-[0_6px_16px_-8px_rgba(0,0,0,0.22)] ring-1 ring-transparent transition-[border-color,box-shadow,ring-color,transform] duration-200 hover:border-white hover:shadow-[0_10px_22px_-8px_rgba(0,122,255,0.33)] hover:ring-[#007AFF]/20 dark:border-white/[0.08] dark:bg-zinc-950/85 dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.6)] dark:hover:border-[#93c5fd]/35 dark:hover:shadow-[0_12px_26px_-10px_rgba(59,130,246,0.28)] dark:hover:ring-[#7ab8ff]/20 ${innerRadius} ${
                                        isPatioPcModal || isPatioTabletLikeModal ? 'p-2.5' : 'p-3.5'
                                      }`}
                                    >
                                      <div className={`mb-2 flex items-center justify-between gap-1.5${isPatioPcModal || isPatioTabletLikeModal ? ' mb-1.5' : ' mb-2.5'}`}>
                                        <span className={`font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-100 ${isPatioPcModal || isPatioTabletLikeModal ? 'text-[10px]' : 'text-xs'}`}>
                                          Orçamento {numero}
                                        </span>
                                        {budgetVerified ? (
                                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/12 font-bold uppercase tracking-[0.08em] text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-300 ${isPatioPcModal || isPatioTabletLikeModal ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-0.5 text-[10px]'}`}>
                                            Verificado
                                          </span>
                                        ) : (
                                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/12 font-bold uppercase tracking-[0.08em] text-amber-800 dark:bg-amber-500/18 dark:text-amber-200 ${isPatioPcModal || isPatioTabletLikeModal ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-0.5 text-[10px]'}`}>
                                            Aguardando
                                          </span>
                                        )}
                                      </div>
                                      <p className={`mb-2 truncate font-semibold leading-snug text-zinc-900 dark:text-zinc-100 ${isPatioPcModal || isPatioTabletLikeModal ? 'mb-1.5 text-[11px]' : 'text-[13px]'}`}>
                                        {preview}
                                      </p>
                                      <div className={`mb-2 flex items-center gap-2 text-zinc-600 dark:text-zinc-400 ${isPatioPcModal || isPatioTabletLikeModal ? 'mb-1.5 text-[10px]' : 'text-[11px]'}`}>
                                        <span>{budget.services.length} serviço{budget.services.length !== 1 ? 's' : ''}</span>
                                        <span>·</span>
                                        <span>{budget.parts.length} peça{budget.parts.length !== 1 ? 's' : ''}</span>
                                      </div>
                                      <div className={`flex items-center justify-between gap-1 border-t border-zinc-200/80 font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400 ${isPatioPcModal || isPatioTabletLikeModal ? 'pt-1.5 text-[8px]' : 'pt-2 text-[10px]'}`}>
                                        <span className="min-w-0 truncate">{dateStr}</span>
                                        <span className="shrink-0 text-[#007AFF] dark:text-[#93c5fd]">{patioVehicleVm.openHintLabel}</span>
                                      </div>
                                    </button>
                                    </div>
                                  );
                                })}
                              {cardBudgetCount === 0 && (
                                touchEmptyBudgets ? (
                                  <div className="flex min-h-[2.75rem] items-center justify-center rounded-lg border border-dashed border-zinc-300/90 bg-zinc-50/80 px-3 py-2 text-center dark:border-white/[0.12] dark:bg-white/[0.04]">
                                    <p className="text-[11px] font-medium leading-snug text-zinc-600 dark:text-zinc-400">
                                      Solicite um orçamento pelo botão acima
                                    </p>
                                  </div>
                                ) : (
                                <div
                                  className={`rounded-xl border border-dashed border-zinc-300/95 bg-zinc-50/90 text-center dark:border-white/[0.12] dark:bg-white/[0.04] ${
                                    isPatioPcModal
                                      ? 'col-span-2 p-3 xl:col-span-3'
                                      : isPatioTabletLikeModal
                                        ? 'col-span-2 p-5'
                                        : 'p-5'
                                  }`}
                                >
                                  <img src="/icons/novo-orcamento-ios.png" alt="" className="mx-auto mb-2 h-9 w-9 rounded-[0.65rem] object-cover" />
                                  <p className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Nenhum orçamento</p>
                                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">Crie um orçamento pelo botão acima</p>
                                </div>
                                )
                              )}
                              </div>

                              {(() => {
                                const cardBudgets = savedBudgets
                                  .filter((b) => b.serviceOrderId === selectedCard.id)
                                  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
                                if (cardBudgets.length === 0) return null;
                                const activeConferenceId =
                                  conferenceBudgetId && cardBudgets.some((b) => b.id === conferenceBudgetId)
                                    ? conferenceBudgetId
                                    : cardBudgets.find((b) => !isBudgetVerified(b))?.id ??
                                      cardBudgets[cardBudgets.length - 1].id;
                                const conferenceBudget = cardBudgets.find((b) => b.id === activeConferenceId);
                                if (!conferenceBudget) return null;
                                return (
                                  <div
                                    className={`space-y-1.5${
                                      isPatioPcModal ? ' patio-vm-orc-verify' : ''
                                    }`}
                                  >
                                    {(() => {
                                      const selectionButtons =
                                        cardBudgets.length > 1
                                          ? cardBudgets.map((b) => {
                                              const num = budgetChronologicalNumber(cardBudgets, b.id);
                                              const active = b.id === activeConferenceId;
                                              return (
                                                <button
                                                  key={b.id}
                                                  type="button"
                                                  onClick={() => setConferenceBudgetId(b.id)}
                                                  className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                                                    active
                                                      ? 'bg-[#007AFF] text-white'
                                                      : 'border border-zinc-200/80 bg-white text-zinc-600 hover:border-[#007AFF]/35 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300'
                                                  }`}
                                                >
                                                  {num}
                                                  {isBudgetVerified(b) ? ' ✓' : ''}
                                                </button>
                                              );
                                            })
                                          : null;
                                      const showSelectionAbove =
                                        !!selectionButtons &&
                                        !(isPatioPcModal && canVerifyBudgetsEffective && !isBudgetVerified(conferenceBudget));
                                      return (
                                        <>
                                          {showSelectionAbove ? (
                                            <div className="flex flex-wrap gap-1">{selectionButtons}</div>
                                          ) : null}
                                          <BudgetVerificationPanel
                                            isVerified={isBudgetVerified(conferenceBudget)}
                                            verifiedAt={conferenceBudget.verifiedAt}
                                            verifiedByName={conferenceBudget.verifiedByName}
                                            canVerify={canVerifyBudgetsEffective}
                                            verifying={verifyingBudgetId === conferenceBudget.id}
                                            onVerify={() => void handleVerifyBudget(conferenceBudget.id)}
                                            diagnosis={conferenceBudget.diagnosis}
                                            services={conferenceBudget.services}
                                            parts={conferenceBudget.parts}
                                            budgetNum={
                                              cardBudgets.length > 1
                                                ? budgetChronologicalNumber(cardBudgets, conferenceBudget.id)
                                                : undefined
                                            }
                                            pcLayout={isPatioPcModal}
                                            selectionSlot={
                                              isPatioPcModal &&
                                              canVerifyBudgetsEffective &&
                                              !isBudgetVerified(conferenceBudget) &&
                                              selectionButtons
                                                ? selectionButtons
                                                : undefined
                                            }
                                          />
                                        </>
                                      );
                                    })()}
                                  </div>
                                );
                              })()}

                              </div>
                            </div>
                          </div>
                          );
                          })()}
                         </div>
                         )}

                        {!isPatioPcModal ? (
                        <>
                        <div className="h-px bg-zinc-200/80 dark:bg-white/[0.06]" />
                        {renderExternalRepairSection()}
                        </>
                        ) : null}

                        </>
                        ) : null}

                        {showPcOsTab('arquivos') ? (
                        <>
                         {/* Arquivos (fotos) + Documentos */}
                         <div
                           className={`${vi} flex flex-col overflow-hidden shadow-none${
                             isPatioPcModal ? ' patio-vm-arq-v5' : ''
                           }`}
                           {...(isPatioPcModal ? { 'data-patio-vm-tab-panel': '' } : {})}
                         >
                            <div
                              className={`patio-vm-arq-section-head relative border-b border-zinc-200/70 bg-white/85 dark:border-white/[0.08] dark:bg-zinc-950/35 ${
                                isPatioPcModal
                                  ? 'patio-vm-tab-section-head px-3 sm:px-4'
                                  : 'px-3 py-3 sm:px-4 sm:py-3.5'
                              }`}
                            >
                            <div className="flex items-center justify-between gap-2 sm:gap-3">
                                <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                                    <div className={uiOsModalSectionAppIcon}>
                                      <img src="/icons/arquivos-ios.png" alt="" className="h-full w-full object-cover" />
                                    </div>
                                    <p className={uiOsModalCardSectionTitle}>
                                      Arquivos
                                    </p>
                                </div>
                                <div className="relative shrink-0" ref={anexosAddMenuRef}>
                                    <input
                                        type="file"
                                        ref={cameraInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        capture="environment"
                                        onChange={handleAttachmentInputChange(cameraInputRef)}
                                    />
                                    <input
                                        type="file"
                                        ref={galleryInputRef}
                                        className="hidden"
                                        accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.heif,.bmp"
                                        multiple
                                        onChange={handleAttachmentInputChange(galleryInputRef)}
                                    />
                                    <input
                                        type="file"
                                        ref={filesInputRef}
                                        className="hidden"
                                        multiple
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain"
                                        onChange={handleFilesInputChange}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsAnexosAddMenuOpen((open) => !open)}
                                        disabled={isUploading}
                                        aria-expanded={isAnexosAddMenuOpen}
                                        aria-haspopup="menu"
                                        className="patio-vm-arq-cta inline-flex shrink-0 items-center rounded-md bg-[#007AFF] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-white shadow-sm shadow-blue-500/25 transition-[filter,transform] hover:bg-[#0066d6] active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100"
                                    >
                                      + Adicionar
                                    </button>
                                    {isAnexosAddMenuOpen &&
                                    anexosAddMenuPos &&
                                    typeof document !== 'undefined'
                                      ? createPortal(
                                          <div
                                            ref={anexosAddMenuPanelRef}
                                            role="menu"
                                            style={{
                                              position: 'fixed',
                                              top: anexosAddMenuPos.top,
                                              right: anexosAddMenuPos.right,
                                              zIndex: 400,
                                            }}
                                            className="min-w-[11.5rem] overflow-hidden rounded-xl border border-zinc-200/90 bg-white py-1 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] animate-in fade-in zoom-in-95 duration-150 dark:border-white/[0.1] dark:bg-zinc-900 dark:shadow-[0_20px_56px_-14px_rgba(0,0,0,0.7)]"
                                          >
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={isUploading}
                                              onClick={() => {
                                                setIsAnexosAddMenuOpen(false);
                                                cameraInputRef.current?.click();
                                              }}
                                              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                            >
                                              <Camera className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} />
                                              Câmera
                                            </button>
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={isUploading}
                                              onClick={() => {
                                                setIsAnexosAddMenuOpen(false);
                                                galleryInputRef.current?.click();
                                              }}
                                              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                            >
                                              <ImageIcon className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} />
                                              Galeria
                                            </button>
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={isUploading}
                                              onClick={() => {
                                                setIsAnexosAddMenuOpen(false);
                                                filesInputRef.current?.click();
                                              }}
                                              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                            >
                                              <FolderOpen className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} />
                                              Arquivos
                                            </button>
                                            {isModuleMode && labSourcePatio ? (
                                              <button
                                                type="button"
                                                role="menuitem"
                                                disabled={copyingPatioOriginAttachments}
                                                onClick={() => {
                                                  setIsAnexosAddMenuOpen(false);
                                                  void (async () => {
                                                    try {
                                                      const origin = await getLabOrderSourcePatio(selectedCard.id);
                                                      if (!origin.found) {
                                                        alert('Esta OS do laboratório não está vinculada a uma OS do pátio.');
                                                        return;
                                                      }
                                                      setLabSourcePatio({
                                                        id: origin.id,
                                                        osNumber: origin.osNumber,
                                                        photos: origin.photos,
                                                      });
                                                      if (origin.photos.length === 0) {
                                                        alert('A OS do pátio ainda não tem fotos ou documentos para copiar.');
                                                        return;
                                                      }
                                                      setLabSourcePatioSelectedPaths([]);
                                                      setLabSourcePatioPickerOpen(true);
                                                    } catch (err: unknown) {
                                                      alert(
                                                        err instanceof Error
                                                          ? err.message
                                                          : 'Não foi possível carregar os anexos da OS do pátio.'
                                                      );
                                                    }
                                                  })();
                                                }}
                                                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                              >
                                                <Copy className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} />
                                                Da OS do pátio
                                                {labSourcePatio.osNumber != null ? ` #${labSourcePatio.osNumber}` : ''}
                                              </button>
                                            ) : null}
                                            {can('canEditFicha') ? (
                                              <button
                                                type="button"
                                                role="menuitem"
                                                disabled={pendingReferenceLink != null}
                                                onClick={() => {
                                                  setIsAnexosAddMenuOpen(false);
                                                  setPendingReferenceLink({ label: '', url: '' });
                                                }}
                                                className="flex w-full items-center gap-2.5 border-t border-zinc-100 px-3 py-2.5 text-left text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                                              >
                                                <Link2 className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#7ab8ff]" strokeWidth={2.25} />
                                                Links
                                              </button>
                                            ) : null}
                                          </div>,
                                          document.body
                                        )
                                      : null}
                                </div>
                            </div>
                            </div>

                            <div
                              className={`patio-vm-arq-body order-2 px-4 sm:px-5 ${
                                isPatioPcModal
                                  ? 'patio-vm-tab-section-body space-y-3 pb-8 sm:pb-10'
                                  : 'space-y-3 pb-8 pt-5 sm:pb-10 sm:pt-6'
                              }`}
                            >
                               {serviceOrderDetail && (referenceLinksDraft.length > 0 || pendingReferenceLink) ? (
                                 <div
                                   className={
                                     isPatioPcModal
                                       ? undefined
                                       : `${vi} overflow-hidden px-4 py-3.5 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.08)] dark:shadow-[0_12px_40px_-16px_rgba(0,0,0,0.45)] sm:px-5 sm:py-4`
                                   }
                                 >
                                   <div className="mb-2 flex min-w-0 items-center">
                                     <p className={uiOsModalCardSectionTitle}>Links</p>
                                   </div>
                                   {referenceLinksDraft.length > 0 ? (
                                     <ul className="space-y-1.5">
                                       {referenceLinksDraft.map((link) => {
                                         const href = link.url.trim().match(/^https?:\/\//i)
                                           ? link.url.trim()
                                           : `https://${link.url.trim().replace(/^\/+/, '')}`;
                                         const display = formatReferenceLinkDisplay(link);
                                         return (
                                           <li
                                             key={link.id}
                                             className="flex min-w-0 items-center gap-2 rounded-xl border border-zinc-200/70 bg-zinc-50/50 px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.03]"
                                           >
                                             <a
                                               href={href}
                                               target="_blank"
                                               rel="noopener noreferrer"
                                               title={display}
                                               className="min-w-0 flex-1 truncate text-[13px] font-medium text-zinc-900 hover:text-[#007AFF] dark:text-white dark:hover:text-[#64B5FF]"
                                             >
                                               {display}
                                             </a>
                                             <div className="flex shrink-0 items-center gap-1.5">
                                               <a
                                                 href={href}
                                                 target="_blank"
                                                 rel="noopener noreferrer"
                                                 className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#007AFF] transition-colors hover:bg-[#007AFF]/10 dark:text-[#64B5FF] dark:hover:bg-[#007AFF]/15"
                                                 aria-label="Abrir link"
                                               >
                                                 <ExternalLink className="h-3.5 w-3.5" />
                                               </a>
                                               {can('canEditFicha') ? (
                                                 <button
                                                   type="button"
                                                   onClick={() => void handleDeleteReferenceLink(link.id)}
                                                   disabled={
                                                     referenceLinksSaving ||
                                                     loadingDetails ||
                                                     serviceOrderDetail?.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                                                   }
                                                   className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                                   aria-label="Excluir link"
                                                 >
                                                   <Trash2 className="h-3.5 w-3.5" />
                                                 </button>
                                               ) : null}
                                             </div>
                                           </li>
                                         );
                                       })}
                                     </ul>
                                   ) : null}
                                   {can('canEditFicha') && pendingReferenceLink ? (
                                     <div
                                       className={`space-y-2 ${referenceLinksDraft.length > 0 ? 'mt-3 border-t border-zinc-200/60 pt-3 dark:border-white/[0.06]' : ''}`}
                                     >
                                       <div>
                                         <label className={`${iosLabel} !mb-1`}>Título</label>
                                         <input
                                           value={pendingReferenceLink.label}
                                           onChange={(e) =>
                                             setPendingReferenceLink((prev) =>
                                               prev ? { ...prev, label: e.target.value } : prev
                                             )
                                           }
                                           placeholder="Nome do documento"
                                           className={vin}
                                         />
                                       </div>
                                       <div>
                                         <label className={`${iosLabel} !mb-1`}>URL</label>
                                         <input
                                           value={pendingReferenceLink.url}
                                           onChange={(e) =>
                                             setPendingReferenceLink((prev) =>
                                               prev ? { ...prev, url: e.target.value } : prev
                                             )
                                           }
                                           placeholder="https://..."
                                           inputMode="url"
                                           autoComplete="off"
                                           className={vin}
                                         />
                                       </div>
                                       <div className="flex flex-wrap justify-end gap-2">
                                         <button
                                           type="button"
                                           onClick={() => setPendingReferenceLink(null)}
                                           className="inline-flex items-center rounded-xl border border-zinc-200/90 px-3 py-2 text-[13px] font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-white/[0.12] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                                         >
                                           Cancelar
                                         </button>
                                         {pendingReferenceLink.url.trim() ? (
                                           <button
                                             type="button"
                                             onClick={() => void handleSaveReferenceLinks()}
                                             disabled={
                                               referenceLinksSaving ||
                                               loadingDetails ||
                                               serviceOrderDetail?.customers?.id === SERVICE_ORDER_PLACEHOLDER_CUSTOMER_ID
                                             }
                                             className={`${iosPrimaryButton} inline-flex items-center gap-2 px-6 py-2.5`}
                                           >
                                             {referenceLinksSaving ? (
                                               <DynamicPill size="compact" />
                                             ) : (
                                               <Save className="h-4 w-4" />
                                             )}
                                             Salvar link
                                           </button>
                                         ) : null}
                                       </div>
                                     </div>
                                   ) : null}
                                 </div>
                               ) : null}

                               {isUploading && (
                                  <div
                                    className={`flex items-center justify-center gap-2 p-4 ${
                                      isPatioPcModal ? 'rounded-xl bg-zinc-50/80 dark:bg-white/[0.03]' : ''
                                    }`}
                                    role="status"
                                    aria-live="polite"
                                  >
                                     <DynamicPill size="compact" decorative />
                                     {isPatioPcModal ? (
                                       <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                                         Enviando anexo…
                                       </span>
                                     ) : null}
                                  </div>
                               )}
                               {selectedCard ? (
                                 <PatioPhotoAlbums
                                   key={selectedCard.id}
                                   serviceOrderId={selectedCard.id}
                                   canEdit={can('canEditFicha')}
                                   sectionTitleClassName={uiOsModalCardSectionTitle}
                                   refreshKey={photoAlbumsRefreshKey}
                                   onActiveFolderChange={setActivePhotoFolderTarget}
                                   fallbackPhotos={albumFallbackPhotos}
                                   dense={isPatioPcModal}
                                   enableDragToChat={isPatioPcModal}
                                   focusPhotoPath={arquivosFocusPhotoPath}
                                   onFocusPhotoHandled={() => setArquivosFocusPhotoPath(null)}
                                   onPhotosChanged={async () => {
                                     if (!selectedCard) return;
                                     const photos = await getServiceOrderPhotos(selectedCard.id);
                                     setCardDetails((prev) =>
                                       prev
                                         ? { ...prev, attachments: mapPhotosToAttachments(photos) }
                                         : {
                                             actions: [],
                                             attachments: mapPhotosToAttachments(photos),
                                           }
                                     );
                                   }}
                                   onPreviewPhoto={(photos, index) => {
                                     setPreviewImages({
                                       items: photos.map((p) => ({
                                         path: p.path,
                                         url: p.url,
                                         name: p.name,
                                       })),
                                       currentIndex: index,
                                     });
                                   }}
                                   onSharePhoto={(e, att) => void handleShareImage(e, att)}
                                 />
                               ) : null}
                               {(() => {
                                 const attachments = cardDetails?.attachments ?? [];
                                 const others = attachments.filter(
                                   (att) =>
                                     !(
                                       att.mimeType?.startsWith('image/') ||
                                       /\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/i.test(att.url || '')
                                     )
                                 );
                                 if (others.length === 0) {
                                   if (loadingDetails && isPatioPcModal) {
                                     return (
                                       <div
                                         className="flex items-center justify-center gap-2 py-2 text-[12px] font-medium text-zinc-500 dark:text-zinc-400"
                                         role="status"
                                       >
                                         <DynamicPill size="compact" decorative />
                                         Carregando documentos…
                                       </div>
                                     );
                                   }
                                   if (!loadingDetails && attachments.length === 0) {
                                     return (
                                       <div
                                         className={
                                           isPatioPcModal
                                             ? 'rounded-xl border border-dashed border-zinc-300/95 bg-zinc-50/90 px-4 py-5 text-center dark:border-white/[0.12] dark:bg-white/[0.04]'
                                             : 'pt-2 text-center'
                                         }
                                       >
                                         <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                                           Documentos PDF e outros arquivos aparecem aqui.
                                         </p>
                                       </div>
                                     );
                                   }
                                   return null;
                                 }
                                 return (
                                   <div className={`patio-vm-arq-docs ${isPatioPcModal ? 'pt-1' : 'pt-2'}`}>
                                     <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
                                       <p className={uiOsModalCardSectionTitle}>Documentos</p>
                                       {isPatioPcModal ? (
                                         <span className="text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                                           {others.length}{' '}
                                           {others.length === 1 ? 'arquivo' : 'arquivos'}
                                         </span>
                                       ) : null}
                                     </div>
                                     <div
                                       className={
                                         isPatioPcModal
                                           ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3'
                                           : 'flex flex-wrap gap-2'
                                       }
                                     >
                                       {others.map((att) => {
                                         const isDeletingThis = deletingAttachmentId === att.id;
                                         const isRenamingThis = renamingAttachmentId === att.id;
                                         const isEditingName = renameAttachmentId === att.id;
                                         const attachmentPath = String(att.id || '');
                                         const canRename =
                                           !!attachmentPath && !/^\d+$/.test(attachmentPath) && can('canEditFicha');
                                         const kindLabel = attachmentDocKindLabel(
                                           att.mimeType,
                                           att.url || '',
                                           att.name || ''
                                         );
                                         return (
                                           <div
                                             key={att.id}
                                             className={`patio-vm-arq-doc-row inline-flex max-w-full min-w-0 items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-[13px] font-medium text-zinc-800 shadow-sm dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-100${
                                               isPatioPcModal ? ' w-full' : ''
                                             }`}
                                           >
                                             {isEditingName ? (
                                               <>
                                                 <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                                                 <input
                                                   type="text"
                                                   value={renameAttachmentNewName}
                                                   onChange={(e) => setRenameAttachmentNewName(e.target.value)}
                                                   onKeyDown={(e) => {
                                                     if (e.key === 'Enter') {
                                                       e.preventDefault();
                                                       void handleRenameAttachment(att);
                                                     }
                                                     if (e.key === 'Escape') {
                                                       e.preventDefault();
                                                       setRenameAttachmentId(null);
                                                       setRenameAttachmentNewName('');
                                                     }
                                                   }}
                                                   className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-zinc-800 outline-none dark:text-zinc-100"
                                                   placeholder="Novo nome do arquivo"
                                                   autoFocus
                                                   disabled={isRenamingThis}
                                                 />
                                                 <button
                                                   type="button"
                                                   disabled={isRenamingThis || !renameAttachmentNewName.trim()}
                                                   onClick={() => void handleRenameAttachment(att)}
                                                   className="shrink-0 text-[#007AFF] disabled:opacity-50"
                                                   title="Confirmar"
                                                   aria-label="Confirmar novo nome"
                                                 >
                                                   {isRenamingThis ? (
                                                     <DynamicPill size="compact" />
                                                   ) : (
                                                     <Check className="h-3.5 w-3.5" />
                                                   )}
                                                 </button>
                                                 <button
                                                   type="button"
                                                   disabled={isRenamingThis}
                                                   onClick={() => {
                                                     setRenameAttachmentId(null);
                                                     setRenameAttachmentNewName('');
                                                   }}
                                                   className="shrink-0 text-zinc-400 hover:text-zinc-600"
                                                   title="Cancelar"
                                                   aria-label="Cancelar renomeação"
                                                 >
                                                   <X className="h-3.5 w-3.5" />
                                                 </button>
                                               </>
                                             ) : (
                                               <>
                                                 {isPatioPcModal ? (
                                                   <span
                                                     className={
                                                       kindLabel === 'PDF'
                                                         ? 'inline-flex shrink-0 items-center rounded-md bg-red-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-red-600 dark:bg-red-950/45 dark:text-red-400'
                                                         : 'inline-flex shrink-0 items-center rounded-md bg-zinc-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-zinc-500 dark:bg-white/[0.08] dark:text-zinc-400'
                                                     }
                                                     aria-hidden
                                                   >
                                                     {kindLabel}
                                                   </span>
                                                 ) : null}
                                                 <button
                                                   type="button"
                                                   onClick={() => {
                                                     if (isPdfAttachment(att.mimeType, att.url)) {
                                                       setPreviewPdf({
                                                         src: att.url,
                                                         title: attachmentDisplayName(att.name),
                                                       });
                                                       return;
                                                     }
                                                     window.open(att.url, '_blank', 'noopener,noreferrer');
                                                   }}
                                                   className={`min-w-0 truncate text-left hover:text-[#007AFF]${
                                                     isPatioPcModal ? ' flex-1' : ''
                                                   }`}
                                                   title={
                                                     isPdfAttachment(att.mimeType, att.url)
                                                       ? 'Abrir no visualizador'
                                                       : 'Abrir arquivo'
                                                   }
                                                 >
                                                   {attachmentDisplayName(att.name)}
                                                 </button>
                                                 {canRename ? (
                                                   <button
                                                     type="button"
                                                     onClick={() => {
                                                       setRenameAttachmentId(att.id);
                                                       setRenameAttachmentNewName(attachmentDisplayName(att.name));
                                                     }}
                                                     className="shrink-0 text-zinc-400 hover:text-[#007AFF]"
                                                     title="Renomear"
                                                     aria-label="Renomear anexo"
                                                   >
                                                     <Pencil className="h-3.5 w-3.5" />
                                                   </button>
                                                 ) : null}
                                                 {can('canEditFicha') ? (
                                                   <button
                                                     type="button"
                                                     disabled={isDeletingThis}
                                                     onClick={() => void handleDeleteAttachment(att)}
                                                     className="shrink-0 text-zinc-400 hover:text-red-500"
                                                     aria-label="Excluir anexo"
                                                   >
                                                     {isDeletingThis ? (
                                                       <DynamicPill size="compact" />
                                                     ) : (
                                                       <Trash2 className="h-3.5 w-3.5" />
                                                     )}
                                                   </button>
                                                 ) : null}
                                               </>
                                             )}
                                           </div>
                                         );
                                       })}
                                     </div>
                                   </div>
                                 );
                               })()}
                            </div>
                         </div>
                        </>
                        ) : null}

                        {/* PC: Histórico na aba. Tablet/mobile: seção colapsável no final (após Peças do estoque). */}
                        {isPatioPcModal && showPcOsTab('historico') && !isModuleMode ? (
                          <PatioOsModalHistoricoTab
                            history={vehicleMaintenanceHistory}
                            loading={vehicleMaintenanceLoading}
                            error={vehicleMaintenanceError}
                            onRetry={
                              selectedCard?.id
                                ? () => {
                                    const plateFromCard = selectedCard.name
                                      ? parsePatioCardTitle(selectedCard.name).plateOrModule
                                      : null;
                                    const plate =
                                      (serviceOrderDetail?.id === selectedCard.id
                                        ? serviceOrderDetail.plate
                                        : null) ||
                                      plateFromCard ||
                                      null;
                                    void loadVehicleMaintenanceHistory(selectedCard.id, {
                                      force: true,
                                      plate,
                                    });
                                  }
                                : undefined
                            }
                            insetCardClass={vi}
                            pcLayout
                          />
                        ) : null}

                        {!isPatioPcModal && renderLabServicesSection('mt-3')}

                        {isPatioPcModal && showPcOsTab('laboratorio') && renderLabServicesSection('')}

                        {isPatioPcModal && showPcOsTab('conserto_externo') && renderExternalRepairSection()}

                      </div>
                  </div>
                  </div>

                      <div className={patioVehicleVm.asideCol}>
                        {isPatioPcModal ? (
                         <div className="patio-vm-aside-ops">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleOpenMoveModal(selectedCard, e);
                                    }}
                                    className={`patio-vm-aside-stage-btn group flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-3.5 transition-all hover:brightness-110 hover:scale-[1.01] active:scale-[0.99] ${isExternalRepairStatus(modalStageStatus) ? '!text-white' : '!text-black dark:!text-black'} ${modalStatusConfig.style}`}
                                  >
                                    <span className={`min-w-0 flex-1 text-left text-[15px] font-bold uppercase leading-snug xl:text-[16px] ${isExternalRepairStatus(modalStageStatus) ? '!text-white' : '!text-black dark:!text-black'}`}>
                                      {modalListName}
                                    </span>
                                    {modalShowDeliver ? (
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          if (archivingId === selectedCard.id) return;
                                          const notApproved = modalListNameLower.includes('não aprovado');
                                          const msg = notApproved
                                            ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                                            : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                                          if (window.confirm(msg)) {
                                            void handleDeliverVehicle(selectedCard.id);
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key !== 'Enter' && e.key !== ' ') return;
                                          e.preventDefault();
                                          e.stopPropagation();
                                          if (archivingId === selectedCard.id) return;
                                          const notApproved = modalListNameLower.includes('não aprovado');
                                          const msg = notApproved
                                            ? 'Confirmar entrega desta peça não aprovada? Ele será arquivado e irá para o histórico.'
                                            : 'Confirmar entrega desta peça? Ele será arquivado e irá para o histórico.';
                                          if (window.confirm(msg)) {
                                            void handleDeliverVehicle(selectedCard.id);
                                          }
                                        }}
                                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/70 bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50"
                                        aria-label="Entregue — arquivar OS"
                                      >
                                        {archivingId === selectedCard.id ? (
                                          <DynamicPill size="compact" />
                                        ) : (
                                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                                        )}
                                        Entregue
                                      </span>
                                    ) : null}
                                    <ChevronDown
                                      className={`h-5 w-5 shrink-0 opacity-90 ${isExternalRepairStatus(modalStageStatus) ? 'text-white' : 'text-black dark:text-black'}`}
                                    />
                                </button>
                              </div>
                              <div className="patio-vm-aside-tools inline-flex shrink-0 items-start gap-2">
                                {isModuleMode ? (
                                  <div className="relative" ref={labOsToolsMenuRef}>
                                    <button
                                      type="button"
                                      onClick={() => setIsLabOsToolsOpen((o) => !o)}
                                      className={`${patioVehicleVm.closeBtn} patio-vm-aside-icon-btn`}
                                      aria-expanded={isLabOsToolsOpen}
                                      aria-haspopup="menu"
                                      aria-label="Mais opções da OS"
                                      title="Mais opções"
                                    >
                                      <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                                    </button>
                                    {isLabOsToolsOpen ? (
                                      <div
                                        role="menu"
                                        className="absolute right-0 top-full z-30 mt-1.5 w-[min(17.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-zinc-200/90 bg-white py-1.5 text-zinc-900 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.25)] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100 dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.55)]"
                                      >
                                        {serviceOrderDetail && !loadingDetails ? (
                                          <>
                                            <button
                                              type="button"
                                              role="menuitem"
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                handleOpenLabOsLabel();
                                              }}
                                            >
                                              <Tag className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                              Etiqueta OS
                                            </button>
                                            <button
                                              type="button"
                                              role="menuitem"
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                handlePrintLabModuleFicha();
                                              }}
                                            >
                                              <Printer className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={2.25} aria-hidden />
                                              Imprimir ficha
                                            </button>
                                          </>
                                        ) : null}
                                        {can('canEditFicha') ? (
                                          selectedCard.garantiaTag ? (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={removingGarantiaId === selectedCard.id}
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-500/10"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                void handleRemoveGarantia();
                                              }}
                                            >
                                              {removingGarantiaId === selectedCard.id ? (
                                                <DynamicPill size="compact" className="shrink-0" />
                                              ) : (
                                                <Tag className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                              )}
                                              Remover garantia
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={removingGarantiaId === selectedCard.id}
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                void handleAddGarantia();
                                              }}
                                            >
                                              {removingGarantiaId === selectedCard.id ? (
                                                <DynamicPill size="compact" className="shrink-0" />
                                              ) : (
                                                <Tag className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.25} aria-hidden />
                                              )}
                                              Marcar como garantia
                                            </button>
                                          )
                                        ) : null}
                                        {can('canDeleteCards') ? (
                                          <button
                                            type="button"
                                            role="menuitem"
                                            className="flex w-full items-center gap-3 border-t border-zinc-200 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-zinc-700 dark:text-red-300 dark:hover:bg-red-500/10"
                                            onClick={() => {
                                              setIsLabOsToolsOpen(false);
                                              setDeleteVehicleError(null);
                                              setDeleteVehiclePassword('');
                                              setDeleteVehiclePasswordReadonly(true);
                                              setIsDeleteVehicleOpen(true);
                                            }}
                                          >
                                            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                            Excluir peça
                                          </button>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </div>
                                ) : (
                                  <div className="relative" ref={labOsToolsMenuRef}>
                                    <button
                                      type="button"
                                      onClick={() => setIsLabOsToolsOpen((o) => !o)}
                                      className={`${patioVehicleVm.closeBtn} patio-vm-aside-icon-btn`}
                                      aria-expanded={isLabOsToolsOpen}
                                      aria-haspopup="menu"
                                      aria-label="Mais opções da OS"
                                      title="Mais opções"
                                    >
                                      <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                                    </button>
                                    {isLabOsToolsOpen ? (
                                      <div
                                        role="menu"
                                        className="absolute right-0 top-full z-30 mt-1.5 w-[min(17.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-zinc-200 bg-white py-1.5 text-zinc-900 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.25)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                                      >
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                          onClick={() => {
                                            setIsLabOsToolsOpen(false);
                                            handleOpenPatioKeyLabel();
                                          }}
                                        >
                                          <Tag className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                          Etiqueta de Chaves
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                          onClick={() => {
                                            setIsLabOsToolsOpen(false);
                                            handleOpenPatioPecasLabel();
                                          }}
                                        >
                                          <Tag className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" strokeWidth={2.25} aria-hidden />
                                          Etiqueta de Peças
                                        </button>
                                        {can('canEditFicha') ? (
                                          selectedCard.temporarilyAbsent ? (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={temporarilyAbsentBusyId === selectedCard.id}
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                void handleTemporarilyAbsentChange(false);
                                              }}
                                            >
                                              {temporarilyAbsentBusyId === selectedCard.id ? (
                                                <DynamicPill size="compact" className="shrink-0" />
                                              ) : (
                                                <LogIn className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} aria-hidden />
                                              )}
                                              Retorno
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              disabled={temporarilyAbsentBusyId === selectedCard.id}
                                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
                                              onClick={() => {
                                                setIsLabOsToolsOpen(false);
                                                void handleTemporarilyAbsentChange(true);
                                              }}
                                            >
                                              {temporarilyAbsentBusyId === selectedCard.id ? (
                                                <DynamicPill size="compact" className="shrink-0" />
                                              ) : (
                                                <LogOut className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={2.25} aria-hidden />
                                              )}
                                              Saída Temporária
                                            </button>
                                          )
                                        ) : null}

                                        {can('canDeleteCards') ? (
                                          <button
                                            type="button"
                                            role="menuitem"
                                            className="flex w-full items-center gap-3 border-t border-zinc-200 px-3 py-2.5 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-zinc-700 dark:text-red-300 dark:hover:bg-red-500/10"
                                            onClick={() => {
                                              setIsLabOsToolsOpen(false);
                                              setDeleteVehicleError(null);
                                              setDeleteVehiclePassword('');
                                              setDeleteVehiclePasswordReadonly(true);
                                              setIsDeleteVehicleOpen(true);
                                            }}
                                          >
                                            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
                                            Excluir OS
                                          </button>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={closeVehicleOrBudgetPeek}
                                  className={`${patioVehicleVm.closeBtn} patio-vm-aside-icon-btn`}
                                  aria-label="Fechar"
                                >
                                  <X className="h-5 w-5" />
                                </button>
                              </div>
                            </div>
                         </div>
                        ) : null}

                        <div className={isPatioPcModal ? 'patio-vm-aside-scroll' : 'contents'}>

                        <div
                          ref={commentsSectionRef}
                          className={`${vi} patio-vm-aside-section patio-vm-aside-comments overflow-hidden shadow-none`}
                        >
                          <div className="patio-vm-aside-section-head relative flex items-center justify-between gap-2 border-b border-black/[0.06] bg-white/85 px-2.5 py-2 pl-3 backdrop-blur-[2px] dark:border-white/[0.08] dark:bg-zinc-950/35 sm:gap-3 sm:px-3 sm:py-2.5 sm:pl-4">
                            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                              <div className={uiOsModalSectionAppIcon}>
                                <img src="/icons/comentarios-ios.png" alt="" className="h-full w-full object-cover" />
                              </div>
                              <p className={uiOsModalCardSectionTitle}>Comentários</p>
                              {selectedCard && selectedModalCommentsUnread > 0 ? (
                                <span className="inline-flex min-h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full bg-[#FF3B30] px-1.5 text-[10px] font-bold tabular-nums text-white">
                                  {selectedModalCommentsUnread > 99
                                    ? '99+'
                                    : selectedModalCommentsUnread}
                                </span>
                              ) : null}
                            </div>
                          </div>

                             <div
                               ref={commentsListRef}
                               data-os-comments-scroll=""
                               className={`${patioVehicleVm.commentsList} patio-vm-aside-comments-list os-comments-scroll border-t border-zinc-200/60 bg-zinc-50/90 dark:border-white/[0.06] dark:bg-white/[0.02] ${
                                 isPatioPcModal
                                   ? 'max-h-[min(62vh,34rem)] overflow-y-auto overscroll-contain custom-scrollbar xl:max-h-[min(68vh,38rem)]'
                                   : 'max-h-[min(40vh,18rem)] overflow-y-auto overscroll-contain custom-scrollbar sm:max-h-[min(42vh,19rem)]'
                               }`}
                             >
                                {openModalCommentActions.length > 0 ? (
                                   openModalCommentActions.map(action => {
                                      const mine = isAuthorOfComment(
                                        action.memberCreator.fullName,
                                        action.data.author_key
                                      );
                                      const avatar = getCommentAuthorAvatar(action.memberCreator.fullName, action.memberCreator.avatarUrl);
                                      return (
                                      <OsCommentBubble
                                        key={action.id}
                                        action={action}
                                        mine={mine}
                                        avatar={avatar}
                                        currentReaderKey={commentReaderKey}
                                        requiresExplicitRead={requiresExplicitCommentReadEffective}
                                        markdownComponents={markdownComponentsApp}
                                        busy={actionLoadingId === action.id}
                                        onEdit={() => handleStartEdit(action.id)}
                                        onDelete={() => void handleDeleteComment(action.id)}
                                        onMarkRead={() => handleMarkSingleCommentRead(action.id)}
                                        onToggleReaction={(emoji) =>
                                          handleToggleCommentReaction(action.id, emoji)
                                        }
                                        isEditing={editingActionId === action.id}
                                        onSaveEdit={(text) => void handleUpdateComment(action.id, text)}
                                        onCancelEdit={handleCancelEdit}
                                        onOpenChatPhoto={(url, allUrls) => {
                                          const items = allUrls.map((u, i) => ({
                                            path: `chat-${i}`,
                                            url: u,
                                            name: `foto-${i + 1}.jpg`,
                                          }));
                                          const currentIndex = Math.max(
                                            0,
                                            allUrls.findIndex((u) => u === url)
                                          );
                                          setPreviewImages({ items, currentIndex });
                                        }}
                                        onOpenArquivosPhoto={(path) => {
                                          setArquivosFocusPhotoPath(path);
                                          if (isPatioPcModal) setPcOsModalTab('arquivos');
                                        }}
                                      />
                                   ); })
                                ) : !openModalCommentsReady || loadingComments ? (
                                   <div className="flex justify-center py-8 lg:py-6">
                                      <DynamicPill />
                                   </div>
                                ) : (
                                   <div className="py-8 text-center text-[13px] italic text-zinc-500">
                                      Nenhuma mensagem ainda. Envie a primeira.
                                   </div>
                                )}
                             </div>

                             {can('canAddComments') && (
                             <div className={isPatioPcModal ? 'patio-vm-aside-composer' : undefined}>
                             <OsCommentComposer
                               sending={sendingComment}
                               inputClassName={
                                 isPatioPcModal
                                   ? 'patio-os-comment-input w-full min-w-0 flex-1 resize-none rounded-[var(--rda-radius-field)] border-0 bg-[var(--rda-input)] px-3 text-[13px] leading-[1.35] text-[color:var(--rda-text)] placeholder:text-[color:var(--rda-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[color:var(--rda-focus-ring)]'
                                   : vin
                               }
                               draftRef={newCommentRef}
                               onSend={handleSendComment}
                             />
                             </div>
                             )}
                        </div>

                        <div
                          className={
                            isPatioPcModal
                              ? 'patio-vm-aside-section patio-vm-aside-stock'
                              : 'mt-3'
                          }
                        >
                          <VehicleOsStockCheckoutSection
                            serviceOrderId={selectedCard.id}
                            osLabel={(() => {
                              const osNum = serviceOrderDetail?.os_number ?? selectedCard.osNumber;
                              const title = parsePatioCardTitle(selectedCard.name);
                              return [
                                osNum != null ? `OS #${osNum}` : null,
                                title.plateOrModule || null,
                                title.vehicle || null,
                              ]
                                .filter(Boolean)
                                .join(' · ');
                            })()}
                            osScope={isModuleMode ? 'lab' : 'patio'}
                            insetCardClass={vi}
                            recordedByName={(commentAuthorName && commentAuthorName.trim()) || (isModuleMode ? 'Laboratório' : 'Pátio')}
                            claimUsbScanner={
                              !!selectedCard &&
                              patioPortalsVisible &&
                              !isBudgetOpen &&
                              !checklistModalOpen
                            }
                            showCameraButton={!isPatioPcModal}
                          />
                        </div>

                        {/* Tablet/mobile: Histórico por último, abaixo de Peças do estoque, minimizado. */}
                        {!isPatioPcModal && !isModuleMode ? (
                          <PatioOsModalHistoricoTab
                            history={vehicleMaintenanceHistory}
                            loading={vehicleMaintenanceLoading}
                            error={vehicleMaintenanceError}
                            onRetry={
                              selectedCard?.id
                                ? () => {
                                    const plateFromCard = selectedCard.name
                                      ? parsePatioCardTitle(selectedCard.name).plateOrModule
                                      : null;
                                    const plate =
                                      (serviceOrderDetail?.id === selectedCard.id
                                        ? serviceOrderDetail.plate
                                        : null) ||
                                      plateFromCard ||
                                      null;
                                    void loadVehicleMaintenanceHistory(selectedCard.id, {
                                      force: true,
                                      plate,
                                    });
                                  }
                                : undefined
                            }
                            insetCardClass={vi}
                            collapsible
                            defaultExpanded={false}
                            wrapClassName="mt-3"
                          />
                        ) : null}

                        {!isModuleMode && selectedCard?.id ? (
                          <div className={isPatioPcModal ? 'patio-vm-aside-section' : 'mt-3'}>
                            <VehicleEntryInspectionSection
                              serviceOrderId={selectedCard.id}
                              insetCardClass={`${vi} min-w-0 overflow-hidden shadow-none`}
                              canEdit={can('canEditFicha') || can('canEditQueixa')}
                              refreshToken={entryInspectionRefreshToken}
                              onOpen={() => setEntryInspectionOpen(true)}
                            />
                          </div>
                        ) : null}

                        </div>

                      </div>
              </div>
           </div>
        </div>
        </ModalPortal>
      );
      })()}

      {labSourcePatioPickerOpen && isModuleMode && selectedCard && labSourcePatio ? (
        <ModalPortal manageBackLayer={false}>
          <div
            className="fixed inset-0 z-[350] flex items-center justify-center bg-black/45 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] sm:p-6"
            onClick={() => !copyingPatioOriginAttachments && setLabSourcePatioPickerOpen(false)}
            role="presentation"
          >
            <div
              className={`relative flex max-h-[min(88dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-lg min-h-0 flex-col overflow-hidden ${iosModalShell}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="lab-source-patio-attach-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLabSourcePatioPickerOpen(false)}
                className={iosModalClose}
                aria-label="Fechar anexos da OS do pátio"
                disabled={copyingPatioOriginAttachments}
              >
                <X className="h-5 w-5" />
              </button>
              <div className="shrink-0 border-b border-zinc-200/70 px-6 pb-5 pt-7 dark:border-white/[0.07] sm:px-8 sm:pt-8">
                <h2
                  id="lab-source-patio-attach-title"
                  className="pr-10 text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white"
                >
                  Anexar da OS do pátio
                  {labSourcePatio.osNumber != null ? ` #${labSourcePatio.osNumber}` : ''}
                </h2>
                <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                  Selecione fotos ou documentos da OS do veículo para copiar para esta peça.
                </p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F2F2F7] px-4 py-4 dark:bg-black/25 custom-scrollbar sm:px-6">
                <PatioOriginAttachmentsSection hint="Os arquivos continuam na OS do pátio; uma cópia é criada nesta OS do laboratório.">
                  <PatioOriginAttachmentsPicker
                    attachments={labSourcePatio.photos.map((p) => ({
                      path: p.path,
                      name: p.name,
                      url: p.url,
                    }))}
                    selectedPaths={labSourcePatioSelectedPaths}
                    onChange={setLabSourcePatioSelectedPaths}
                    disabled={copyingPatioOriginAttachments}
                  />
                </PatioOriginAttachmentsSection>
              </div>
              <div className="shrink-0 border-t border-zinc-200/70 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-zinc-900 sm:px-6">
                <button
                  type="button"
                  disabled={copyingPatioOriginAttachments || labSourcePatioSelectedPaths.length === 0}
                  onClick={async () => {
                    const ok = await copyPatioAttachmentsToLabOrder(
                      selectedCard.id,
                      labSourcePatioSelectedPaths,
                      labSourcePatio.id
                    );
                    if (!ok) return;
                    setLabSourcePatioPickerOpen(false);
                    setLabSourcePatioSelectedPaths([]);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#007AFF] px-3 py-2.5 text-[14px] font-semibold text-white disabled:opacity-55"
                >
                  {copyingPatioOriginAttachments ? <DynamicPill size="compact" /> : <Paperclip className="h-4 w-4" />}
                  Copiar {labSourcePatioSelectedPaths.length > 0 ? `${labSourcePatioSelectedPaths.length} ` : ''}anexo{labSourcePatioSelectedPaths.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      ) : null}

      {/* --- MODAL DE LEMBRETES (PÁTIO / LABORATÓRIO) — portal em body + z acima da TabBar (igual orçamento) --- */}
      {remindersPresence.mounted && (
        <ModalPortal manageBackLayer={false}>
        <div
          className={`reminders-modal-overlay${remindersPresence.exiting ? ' is-exiting' : ''}`}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reminders-modal-title"
            className={`reminders-modal-shell${remindersPresence.exiting ? ' is-exiting' : ''}`}
          >
            <header className="reminders-modal-header">
              <div className="reminders-modal-heading">
                <p className="reminders-modal-kicker">
                  {isModuleMode ? 'Laboratório' : 'Pátio'}
                </p>
                <h2 id="reminders-modal-title" className="reminders-modal-title">
                  Lembretes
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReminderSaveError(null);
                  setReminderEditError(null);
                  setEditingReminderId(null);
                  setEditingReminderText('');
                  setIsRemindersOpen(false);
                }}
                className="reminders-modal-close"
                aria-label="Fechar lembretes"
              >
                <X className="h-4 w-4" strokeWidth={2.2} aria-hidden />
              </button>
            </header>

            <div className="reminders-modal-composer">
              <p className="reminders-modal-label">Novo lembrete</p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const trimmed = newReminder.trim();
                  if (!trimmed || reminderSubmitting) return;
                  const createdBy = (commentAuthorName && commentAuthorName.trim()) || (isModuleMode ? 'Laboratório' : 'Pátio');
                  setReminderSubmitting(true);
                  setReminderSaveError(null);
                  try {
                    const created = await createWorkshopReminder({
                      scope: remindersScopeApi,
                      text: trimmed,
                      createdBy,
                    });
                    const next: Reminder = {
                      id: created.id,
                      text: created.text,
                      createdAt: created.createdAt,
                      done: created.done,
                      createdBy:
                        created.createdBy ||
                        commentAuthorName ||
                        (isModuleMode ? 'Laboratório' : 'Pátio'),
                    };
                    setReminders((prev) => [next, ...prev.filter((r) => r.id !== next.id)]);
                    setNewReminder('');
                    window.dispatchEvent(
                      new CustomEvent('workshop-reminders-updated', {
                        detail: { scope: isModuleMode ? 'laboratorio' : 'patio' },
                      })
                    );
                    await fetchReminders();
                  } catch (err) {
                    const msg =
                      err instanceof Error ? err.message : 'Não foi possível salvar o lembrete.';
                    setReminderSaveError(msg);
                  } finally {
                    setReminderSubmitting(false);
                  }
                }}
                className="reminders-modal-form"
              >
                {reminderSaveError && (
                  <p className="reminders-modal-error" role="alert">
                    {reminderSaveError}
                  </p>
                )}
                <div className="reminders-modal-form-row">
                  <div className="reminders-modal-field">
                    <input
                      type="text"
                      value={newReminder}
                      onChange={(e) => {
                        setNewReminder(e.target.value);
                        if (reminderSaveError) setReminderSaveError(null);
                      }}
                      placeholder={isModuleMode ? 'Algo importante para os módulos…' : 'Algo importante para o pátio…'}
                      className="reminders-modal-input"
                      disabled={reminderSubmitting}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!newReminder.trim() || reminderSubmitting}
                    className="reminders-modal-add"
                    aria-label="Adicionar lembrete"
                  >
                    {reminderSubmitting ? 'Salvando…' : 'Adicionar'}
                  </button>
                </div>
              </form>
            </div>

            <div className="reminders-modal-list custom-scrollbar">
              {remindersLoading && reminders.length === 0 ? (
                <div className="reminders-modal-loading">
                  <p>Carregando lembretes…</p>
                </div>
              ) : reminders.length === 0 ? (
                <div className="reminders-modal-empty">
                  <p className="reminders-modal-empty-title">Nada por aqui ainda</p>
                  <p className="reminders-modal-empty-copy">
                    Adicione lembretes para o time não esquecer o que importa.
                  </p>
                </div>
              ) : (
                <ul className="reminders-modal-items">
                  {reminders.map((r) => {
                    const isEditing = editingReminderId === r.id;
                    return (
                    <li
                      key={r.id}
                      className={`reminders-modal-item${r.done && !isEditing ? ' is-done' : ''}${isEditing ? ' is-editing' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={isEditing || reminderEditSaving}
                        onClick={async () => {
                          try {
                            await updateWorkshopReminderRemote(r.id, {
                              scope: remindersScopeApi,
                              done: !r.done,
                            });
                            window.dispatchEvent(
                              new CustomEvent('workshop-reminders-updated', {
                                detail: { scope: isModuleMode ? 'laboratorio' : 'patio' },
                              })
                            );
                            await fetchReminders();
                          } catch {
                            // ignore
                          }
                        }}
                        className={`reminders-modal-check${r.done ? ' is-done' : ''}`}
                        aria-label={r.done ? 'Marcar como pendente' : 'Marcar como feito'}
                        aria-pressed={r.done}
                      >
                        <span className="reminders-modal-check-box" aria-hidden>
                          {r.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                        </span>
                      </button>
                      <div className="reminders-modal-body">
                        {isEditing ? (
                          <div className="reminders-modal-edit">
                            {reminderEditError ? (
                              <p className="reminders-modal-error" role="alert">
                                {reminderEditError}
                              </p>
                            ) : null}
                            <textarea
                              value={editingReminderText}
                              onChange={(e) => {
                                setEditingReminderText(e.target.value);
                                if (reminderEditError) setReminderEditError(null);
                              }}
                              rows={3}
                              disabled={reminderEditSaving}
                              className="reminders-modal-textarea"
                              autoFocus
                            />
                            <div className="reminders-modal-edit-actions">
                              <button
                                type="button"
                                disabled={reminderEditSaving}
                                onClick={() => {
                                  setEditingReminderId(null);
                                  setEditingReminderText('');
                                  setReminderEditError(null);
                                }}
                                className="reminders-modal-edit-cancel"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={!editingReminderText.trim() || reminderEditSaving}
                                onClick={async () => {
                                  const trimmed = editingReminderText.trim();
                                  if (!trimmed || reminderEditSaving) return;
                                  setReminderEditSaving(true);
                                  setReminderEditError(null);
                                  try {
                                    await updateWorkshopReminderRemote(r.id, {
                                      scope: remindersScopeApi,
                                      text: trimmed,
                                    });
                                    window.dispatchEvent(
                                      new CustomEvent('workshop-reminders-updated', {
                                        detail: { scope: isModuleMode ? 'laboratorio' : 'patio' },
                                      })
                                    );
                                    setEditingReminderId(null);
                                    setEditingReminderText('');
                                    await fetchReminders();
                                  } catch (err) {
                                    setReminderEditError(
                                      err instanceof Error ? err.message : 'Não foi possível salvar a edição.'
                                    );
                                  } finally {
                                    setReminderEditSaving(false);
                                  }
                                }}
                                className="reminders-modal-edit-save"
                              >
                                {reminderEditSaving ? 'Salvando…' : 'Salvar'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className={`reminders-modal-text${r.done ? ' is-done' : ''}`}>
                              {r.text}
                            </p>
                            <p className="reminders-modal-meta">
                              <span className="reminders-modal-author">
                                {r.createdBy || (isModuleMode ? 'Laboratório' : 'Pátio')}
                              </span>
                              <span aria-hidden>·</span>
                              <span>
                                {new Date(r.createdAt).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </p>
                          </>
                        )}
                      </div>
                      {!isEditing ? (
                        <div className="reminders-modal-actions">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReminderId(r.id);
                              setEditingReminderText(r.text);
                              setReminderEditError(null);
                            }}
                            className="reminders-modal-action reminders-modal-action-edit"
                            aria-label="Editar lembrete"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden />
                          </button>
                          <button
                            type="button"
                            disabled={reminderEditSaving}
                            onClick={async () => {
                              try {
                                await deleteWorkshopReminderRemote(r.id, remindersScopeApi);
                                window.dispatchEvent(
                                  new CustomEvent('workshop-reminders-updated', {
                                    detail: { scope: isModuleMode ? 'laboratorio' : 'patio' },
                                  })
                                );
                                if (editingReminderId === r.id) {
                                  setEditingReminderId(null);
                                  setEditingReminderText('');
                                  setReminderEditError(null);
                                }
                                await fetchReminders();
                              } catch {
                                // ignore
                              }
                            }}
                            className="reminders-modal-action reminders-modal-action-delete"
                            aria-label="Excluir lembrete"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden />
                          </button>
                        </div>
                      ) : (
                        <div className="reminders-modal-actions">
                          <button
                            type="button"
                            disabled={reminderEditSaving}
                            onClick={async () => {
                              try {
                                await deleteWorkshopReminderRemote(r.id, remindersScopeApi);
                                window.dispatchEvent(
                                  new CustomEvent('workshop-reminders-updated', {
                                    detail: { scope: isModuleMode ? 'laboratorio' : 'patio' },
                                  })
                                );
                                setEditingReminderId(null);
                                setEditingReminderText('');
                                setReminderEditError(null);
                                await fetchReminders();
                              } catch {
                                // ignore
                              }
                            }}
                            className="reminders-modal-action reminders-modal-action-delete"
                            aria-label="Excluir lembrete"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden />
                          </button>
                        </div>
                      )}
                    </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Modal: buscar placa no Pátio (veículos ativos + consulta PlacaFipe) */}
      {isPatioPlateSearchModalOpen && !isModuleMode && patioPortalsVisible && (
        <ModalPortal>
          <div
            role="presentation"
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/45 backdrop-blur-[20px] p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 animate-in fade-in duration-200"
            onClick={() => closePatioPlateSearchModal()}
          >
            <div
              className={`relative flex max-h-[min(90vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-lg min-h-0 flex-col overflow-hidden ${iosModalShell} animate-in zoom-in-95 duration-200`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="patio-plate-search-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => closePatioPlateSearchModal()}
                className={iosModalClose}
                aria-label="Fechar busca por placa"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="shrink-0 border-b border-zinc-200/60 px-6 pb-5 pt-7 dark:border-white/[0.07] sm:px-8 sm:pt-8">
                <div className="flex items-start gap-3 pr-10">
                  <IosAccentIconSquircle variant="modal" strokeWidth={2.2}>
                    <img src="/icons/patio-ios.png" alt="" className="h-full w-full object-cover" />
                  </IosAccentIconSquircle>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                      Pátio
                    </p>
                    <h2
                      id="patio-plate-search-title"
                      className="text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white sm:text-[26px]"
                    >
                      Buscar por placa
                    </h2>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-yellow" strokeWidth={2} />
                      Confira se o veículo já está na oficina ou consulte os dados pela placa.
                    </p>
                  </div>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5 custom-scrollbar sm:px-8">
                <div>
                  <p className={iosLabel}>Placa</p>
                  <div className={`${iosModalInsetCard} p-4 sm:p-5`}>
                    <input
                      ref={patioPlateSearchInputRef}
                      type="text"
                      value={patioPlateSearchInput}
                      onChange={(e) => {
                        setPatioPlateSearchInput(e.target.value.toUpperCase());
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handlePatioPlateSearch();
                      }}
                      placeholder="Placa"
                      maxLength={8}
                      className={`${iosInput} font-mono text-[16px] font-bold uppercase tracking-wider`}
                      aria-label="Digite a placa"
                    />
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Mercosul ou formato antigo — mínimo 7 caracteres. A lista do pátio atualiza automaticamente a cada poucos segundos.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handlePatioPlateSearch()}
                  disabled={patioPlateSearchLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand-yellow/90 bg-brand-yellow py-3.5 text-[15px] font-bold text-zinc-950 shadow-md transition-[filter,transform] hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {patioPlateSearchLoading ? (
                    <DynamicPill />
                  ) : (
                    <Search className="h-5 w-5 shrink-0" aria-hidden />
                  )}
                  Buscar
                </button>

                {(patioPlateSearchMessage ||
                  patioPlateSearchInPatioCards.length > 0 ||
                  patioPlateSearchApiInfo) && (
                  <div
                    className={`rounded-2xl border px-4 py-3.5 text-[14px] leading-snug ${
                      patioPlateSearchInPatioCards.length > 0
                        ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-100'
                        : patioPlateSearchApiInfo
                          ? 'border-zinc-200/90 bg-zinc-50/90 text-zinc-800 dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-zinc-200'
                          : 'border-amber-400/40 bg-amber-500/10 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100'
                    }`}
                    role="status"
                  >
                    {patioPlateSearchMessage ? <p>{patioPlateSearchMessage}</p> : null}
                    {patioPlateSearchInPatioCards.length > 0 && (
                      <div className="mt-3 flex flex-col gap-2">
                        {patioPlateSearchInPatioCards.map((c) => {
                          const tp = parsePatioCardTitle(c.name);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCard(c);
                                closePatioPlateSearchModal();
                              }}
                              className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/95 px-4 py-3 text-left shadow-sm ring-1 ring-emerald-600/20 transition-colors hover:bg-white dark:bg-zinc-900/90 dark:ring-emerald-400/25"
                            >
                              <span className="min-w-0 font-vehicle text-[15px] font-semibold text-emerald-950 dark:text-emerald-50">
                                {tp.vehicle || 'Veículo'}
                              </span>
                              <span className="shrink-0 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Abrir ficha →
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {patioPlateSearchApiInfo && (
                      <div
                        className={
                          patioPlateSearchMessage || patioPlateSearchInPatioCards.length > 0 ? 'mt-3 border-t border-zinc-200/70 pt-3 dark:border-white/[0.08]' : ''
                        }
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Consulta de placa
                        </p>
                        <p className="mt-1 text-[14px] font-medium text-zinc-800 dark:text-zinc-100">
                          {[patioPlateSearchApiInfo.vehicleBrand, patioPlateSearchApiInfo.vehicleModel]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                          {patioPlateSearchApiInfo.vehicleColor ? ` · ${patioPlateSearchApiInfo.vehicleColor}` : ''}
                          {patioPlateSearchApiInfo.vehicleYear ? ` · ${patioPlateSearchApiInfo.vehicleYear}` : ''}
                          {patioPlateSearchApiInfo.vehicleEngineInfo
                            ? ` · ${patioPlateSearchApiInfo.vehicleEngineInfo}`
                            : ''}
                          {patioPlateSearchApiInfo.vehicleChassis
                            ? ` · Chassi ${patioPlateSearchApiInfo.vehicleChassis}`
                            : ''}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL EDITAR NOME DO VEÍCULO / PLACA — tipografia do nome nos inputs inalterada pelo usuário */}
      {vehicleEditPresence.mounted && selectedCard && (
        <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            isPatioPcModal,
            `${iosModalOverlay} patio-os-sec-overlay p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-6 ${modalBackdropAnimClass(vehicleEditPresence.exiting)}`
          )}
          data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
        >
          <div
            className={patioOsSecModalPcClass(
              isPatioPcModal,
              `relative flex max-h-[90vh] w-full max-w-md flex-col patio-os-sec-shell ${iosModalShell} ${modalSheetAnimClass(vehicleEditPresence.exiting)}`
            )}
            data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
            data-patio-os-sec-exiting={vehicleEditPresence.exiting ? 'true' : undefined}
          >
            <div className="patio-os-sec-header border-b border-zinc-200/60 px-5 py-5 dark:border-white/[0.07] sm:px-6">
              <h3 className="patio-os-sec-title flex items-center gap-2 text-[17px] font-semibold text-zinc-900 dark:text-white">
                Editar veículo
              </h3>
              <p className="patio-os-sec-subtitle mt-1 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">Corrija o nome do veículo ou a placa, se estiver errado.</p>
              {(selectedCard.vehicleBrand ?? '').trim() || (selectedCard.vehicleColor ?? '').trim() ? (
                <p className="mt-2 text-[12px] text-zinc-500/90 dark:text-zinc-400">
                  {(selectedCard.vehicleBrand ?? '').trim() ? (
                    <>
                      Marca:{' '}
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        {(selectedCard.vehicleBrand ?? '').trim()}
                      </span>
                      {(selectedCard.vehicleColor ?? '').trim() ? ' · ' : ''}
                    </>
                  ) : null}
                  {(selectedCard.vehicleColor ?? '').trim() ? (
                    <>
                      Cor:{' '}
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        {(selectedCard.vehicleColor ?? '').trim()}
                      </span>
                    </>
                  ) : null}{' '}
                  (edição completa em Dados da ficha)
                </p>
              ) : null}
            </div>
            <div className="patio-os-sec-body patio-os-sec-form p-6 space-y-4">
              <div>
                <label className="patio-os-sec-field block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Nome do veículo</label>
                <input
                  type="text"
                  value={vehicleEditModel}
                  onChange={(e) => setVehicleEditModel(e.target.value)}
                  placeholder="Modelo"
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-yellow/40"
                />
              </div>
              <div>
                <label className="patio-os-sec-field block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Placa</label>
                <input
                  type="text"
                  value={vehicleEditPlate}
                  onChange={(e) => setVehicleEditPlate(e.target.value.toUpperCase())}
                  placeholder="Placa"
                  maxLength={8}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-yellow/40 uppercase"
                />
              </div>
            </div>
            <div className="patio-os-sec-footer flex justify-end gap-3 px-5 pb-5 pt-2 sm:px-6">
              <button
                type="button"
                onClick={() => setIsVehicleEditOpen(false)}
                className="rounded-xl border border-zinc-200/90 px-5 py-2.5 text-[15px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.12] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveVehicleEdit}
                disabled={savingVehicleEdit || !vehicleEditModel.trim() || !vehicleEditPlate.trim()}
                className={`${iosPrimaryButton} flex items-center gap-2 px-5 py-2.5 disabled:opacity-50`}
              >
                {savingVehicleEdit ? <DynamicPill size="compact" /> : <Save className="h-4 w-4" />}
                Salvar
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* LIGHTBOX MODAL (IMAGE PREVIEW) WITH ZOOM E NAVEGAÇÃO */}
      {previewImages && patioPortalsVisible && (
        <Lightbox
          images={previewImages.items.map((item) => item.url)}
          initialIndex={previewImages.currentIndex}
          onClose={() => {
            setPreviewImages(null);
          }}
          onIndexChange={handlePreviewIndexChange}
          onRotate={can('canEditFicha') ? handleRotatePreviewPhoto : undefined}
          isRotating={rotatingPreviewPhoto}
          canRotate={can('canEditFicha') && !!selectedCard}
        />
      )}

      {/* PDF VIEWER MODAL — in-app, acima do modal do veículo */}
      {previewPdf && patioPortalsVisible && (
        <PdfViewerModal
          src={previewPdf.src}
          title={previewPdf.title}
          onClose={() => setPreviewPdf(null)}
        />
      )}

      {/* MODAL VISUALIZAR ORÇAMENTO — tema claro + selo de verificação */}
      {viewingBudget && (selectedCard || selectedHistoryCard) && patioPortalsVisible && (
        <ModalPortal>
        <div
          className={`${patioOsSecModalPcClass(
            isPatioPcModal,
            viewingBudgetExiting
              ? budgetReadModalBackdropClass.replace('animate-modal-backdrop', 'animate-modal-backdrop-out pointer-events-none')
              : budgetReadModalBackdropClass
          )}${isPatioPcModal ? ' rda-native-budget-view rda-native-budget-view--overlay' : ''}`}
          data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
        >
          <div
            className={`${patioOsSecModalPcClass(
              isPatioPcModal,
              `${viewingBudgetExiting
                ? budgetReadModalShellClass.replace('animate-modal-sheet', 'animate-modal-sheet-out pointer-events-none')
                : budgetReadModalShellClass} patio-os-sec-shell`
            )}${isPatioPcModal ? ' rda-native-budget-view rda-native-budget-view--shell' : ''}`}
            data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
            data-patio-os-sec-exiting={viewingBudgetExiting ? 'true' : undefined}
            style={{ colorScheme: 'light' }}
          >
            <div className={`${budgetReadModalHeaderClass} patio-os-sec-header${isPatioPcModal ? ' rda-native-budget-view__header' : ''}`}>
              <div className="min-w-0 flex-1 pr-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className={`patio-os-sec-title text-lg font-bold text-slate-900${isPatioPcModal ? ' rda-native-budget-view__title' : ''}`}>
                    {(() => {
                      const sourceBudgets = selectedCard
                        ? savedBudgets.filter((b) => b.serviceOrderId === selectedCard.id)
                        : historySavedBudgets;
                      const num = budgetChronologicalNumber(sourceBudgets, viewingBudget.id);
                      return `Orçamento ${num}`;
                    })()}
                  </h2>
                  {isBudgetVerified(viewingBudget) ? (
                    <BudgetVerifiedSeal
                      verifiedAt={viewingBudget.verifiedAt}
                      verifiedByName={viewingBudget.verifiedByName}
                    />
                  ) : null}
                </div>
                <p className={`mt-0.5 text-sm font-medium text-slate-600${isPatioPcModal ? ' rda-native-budget-view__meta' : ''}`}>
                  {new Date(budgetLastActivityMs(viewingBudget)).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
                {(selectedCard?.mileageKm || historyServiceOrderDetail?.mileage_km) && (
                  <p className={`mt-1 text-sm font-medium text-slate-600${isPatioPcModal ? ' rda-native-budget-view__meta' : ''}`}>
                    <span className="font-semibold text-slate-800">Km</span> {selectedCard?.mileageKm ?? historyServiceOrderDetail?.mileage_km}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => requestCloseViewingBudget()}
                className={
                  isPatioPcModal
                    ? 'rda-native-modal__close'
                    : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-sky-100 hover:text-slate-900'
                }
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className={`${budgetReadModalScrollClass}${isPatioPcModal ? ' rda-native-budget-view__body' : ''}`}>
              <BudgetReadModalBody
                diagnosis={viewingBudget.diagnosis}
                services={viewingBudget.services}
                parts={viewingBudget.parts}
                observations={viewingBudget.observations}
                serviceTechnicians={viewingBudgetTechnicians}
              />
            </div>
            <div className={`${budgetReadModalFooterClass}${isPatioPcModal ? ' rda-native-budget-view__footer' : ''}`}>
              {can('canEditBudgets') && !!selectedCard ? (
                <button
                  type="button"
                  onClick={handleDeleteBudget}
                  disabled={!!deletingBudgetId || !!verifyingBudgetId}
                  className={`${budgetReadFooterDangerClass}${isPatioPcModal ? ' rda-native-budget-view__btn rda-native-budget-view__btn--danger' : ''}`}
                >
                  {deletingBudgetId ? <DynamicPill size="compact" /> : <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
                  {deletingBudgetId ? 'Excluindo…' : 'Excluir'}
                </button>
              ) : (
                <span />
              )}
              <div className="flex min-w-0 flex-nowrap items-center justify-end gap-1 sm:gap-3">
                <button
                  type="button"
                  onClick={() =>
                    printBudget(
                      viewingBudget,
                      selectedCard?.mileageKm ?? historyServiceOrderDetail?.mileage_km ?? null
                    )
                  }
                  disabled={!!deletingBudgetId || !!verifyingBudgetId}
                  className={`${budgetReadFooterBtnClass}${isPatioPcModal ? ' rda-native-budget-view__btn' : ''}`}
                >
                  <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Imprimir
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printBudgetMechanicCopy(
                      viewingBudget,
                      selectedCard?.mileageKm ?? historyServiceOrderDetail?.mileage_km ?? null
                    )
                  }
                  disabled={!!deletingBudgetId || !!verifyingBudgetId}
                  className={`${budgetReadFooterBtnClass}${isPatioPcModal ? ' rda-native-budget-view__btn' : ''}`}
                >
                  <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Via mecânico
                </button>
                <button
                  type="button"
                  onClick={() => { setViewingBudget(null); openBudgetModal(viewingBudget); }}
                  disabled={!!deletingBudgetId || !!verifyingBudgetId || !can('canEditBudgets') || !selectedCard}
                  className={`${budgetReadFooterBtnClass}${isPatioPcModal ? ' rda-native-budget-view__btn rda-native-budget-view__btn--primary' : ''}`}
                >
                  Editar
                </button>
              </div>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {diagnosticAuthSheetOpen && diagnosticAuthSheetContext ? (
        <DiagnosticAuthorizationSheetModal
          open
          onClose={() => setDiagnosticAuthSheetOpen(false)}
          signatureImageSrc={diagnosticAuthSheetContext.src}
          signedAt={diagnosticAuthSheetContext.signedAt}
          customerName={
            selectedHistoryCard
              ? historyServiceOrderDetail?.customers?.name
              : (serviceOrderDetail?.customers?.name ??
                  (selectedCard?.name ? parsePatioCardTitle(selectedCard.name).customer : null))
          }
          vehicleBrand={
            selectedHistoryCard
              ? historyServiceOrderDetail?.vehicle_brand
              : (selectedCard?.vehicleBrand ?? serviceOrderDetail?.vehicle_brand)
          }
          vehicleModel={
            selectedHistoryCard
              ? historyServiceOrderDetail?.vehicle_model
              : (serviceOrderDetail?.vehicle_model ??
                  (selectedCard?.name ? parsePatioCardTitle(selectedCard.name).vehicle : null))
          }
          plate={
            selectedHistoryCard
              ? historyServiceOrderDetail?.plate
              : (serviceOrderDetail?.plate ??
                  (selectedCard?.name ? parsePatioCardTitle(selectedCard.name).plateOrModule : null))
          }
          mileageKm={
            selectedHistoryCard
              ? historyServiceOrderDetail?.mileage_km
              : (selectedCard?.mileageKm ?? serviceOrderDetail?.mileage_km)
          }
          onResign={
            canResignDiagAuth && !isPatioPcModal
              ? () => {
                  setDiagnosticAuthSheetOpen(false);
                  setDiagnosticAuthSignOpen(true);
                }
              : undefined
          }
          resignDisabled={diagnosticAuthSaving}
        />
      ) : null}

      <DiagnosticAuthorizationSignModal
        open={diagnosticAuthSignOpen}
        confirming={diagnosticAuthSaving}
        vehicleBrand={
          selectedHistoryCard
            ? historyServiceOrderDetail?.vehicle_brand
            : (selectedCard?.vehicleBrand ?? serviceOrderDetail?.vehicle_brand)
        }
        vehicleModel={
          selectedHistoryCard
            ? historyServiceOrderDetail?.vehicle_model
            : (serviceOrderDetail?.vehicle_model ??
                (selectedCard?.name ? parsePatioCardTitle(selectedCard.name).vehicle : null))
        }
        plate={
          selectedHistoryCard
            ? historyServiceOrderDetail?.plate
            : (serviceOrderDetail?.plate ??
                (selectedCard?.name ? parsePatioCardTitle(selectedCard.name).plateOrModule : null))
        }
        mileageKm={
          selectedHistoryCard
            ? historyServiceOrderDetail?.mileage_km
            : (selectedCard?.mileageKm ?? serviceOrderDetail?.mileage_km)
        }
        onClose={() => {
          if (diagnosticAuthSaving) return;
          setDiagnosticAuthSignOpen(false);
        }}
        onConfirm={(blob) => handleConfirmDiagAuthSignature(blob)}
      />

      {/* MODAL CRIAR/EDITAR ORÇAMENTO — mesma composição do tablet; PC só alarga a coluna */}
      {isBudgetOpen && selectedCard && patioPortalsVisible && (
        <PatioBudgetRequestTouchForm
          key={budgetEditSessionId}
          exiting={budgetModalExiting}
          variant={isPatioPcModal ? 'pc' : 'touch'}
          blurPlates={blurPlates}
          isEditing={!!editingBudget}
          vehicleModel={
            selectedCardTitleParts?.vehicle ||
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_model
              : null) ||
            ''
          }
          vehicleBrand={
            selectedCard.vehicleBrand ||
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_brand
              : null) ||
            null
          }
          vehicleEngineInfo={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_engine_info
              : null) ||
            selectedCard.vehicleEngineInfo ||
            null
          }
          vehicleYear={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_year
              : null) ||
            selectedCard.vehicleYear ||
            null
          }
          plate={
            selectedCardTitleParts?.plateOrModule ||
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.plate
              : null) ||
            '—'
          }
          vehicleChassis={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_chassis
              : null) ||
            selectedCard.vehicleChassis ||
            null
          }
          customerName={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.customers?.name
              : null) ||
            selectedCardTitleParts?.customer ||
            'Cliente'
          }
          osNumber={
            serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.os_number ?? selectedCard.osNumber ?? null
              : selectedCard.osNumber ?? null
          }
          vehicleColor={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.vehicle_color
              : null) ||
            selectedCard.vehicleColor ||
            null
          }
          mileageKm={
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.mileage_km
              : null) ||
            selectedCard.mileageKm ||
            null
          }
          clientComplaint={stripLegacyVehicleCategoryFromComplaint(
            (serviceOrderDetail?.id === selectedCard.id
              ? serviceOrderDetail.issue_description
              : null) ??
              selectedCard.desc ??
              ''
          )}
          initialDiagnosis={budgetDiagnosis}
          initialServices={budgetServices}
          initialParts={budgetParts}
          initialObservations={budgetObservations}
          workshopServices={workshopServices}
          workshopParts={workshopParts}
          technicianName={
            actorOptions?.actorTechnicianName ||
            actorOptions?.actorDisplayName ||
            commentAuthorName ||
            null
          }
          sending={sendingBudget}
          onClose={requestCloseBudgetModal}
          onViewOs={() => setBudgetOsPeekOpen(true)}
          onSave={handleCreateBudget}
          backdropAnimClass={modalBackdropAnimClass(budgetModalExiting)}
        />
      )}

      {/* Fechamento: técnicos por serviço antes de FINALIZADO */}
      {serviceTechClosing && patioPortalsVisible ? (
        <ServiceTechnicianClosingModal
          open
          serviceOrderId={serviceTechClosing.id}
          vehicleLabel={serviceTechClosingTitleParts?.vehicle ?? serviceTechClosing.name}
          technicians={systemTechnicians}
          recordedByName={commentAuthorName}
          onClose={() => setServiceTechClosing(null)}
          onConfirmed={async () => {
            const card = serviceTechClosing;
            setServiceTechClosing(null);
            try {
              const budgets = await getServiceOrderBudgets(card.id);
              setSavedBudgets(budgets);
              setViewingBudget((prev) => {
                if (!prev) return null;
                return budgets.find((b) => b.id === prev.id) ?? null;
              });
            } catch (e) {
              console.error('reload budgets after service-tech closing', e);
            }
            window.dispatchEvent(new CustomEvent('rda-patio-budgets-changed'));
            await performStageChangeForCard(card, 'FINALIZADO', { skipServiceTechGate: true });
            const plate =
              parsePatioCardTitle(card.name).plateOrModule ||
              serviceOrderDetail?.plate ||
              undefined;
            void loadVehicleMaintenanceHistory(card.id, { force: true, plate });
          }}
        />
      ) : null}

      {budgetApprovalGate && patioPortalsVisible ? (
        <BudgetApprovalModal
          open
          budget={budgetApprovalGate.budget}
          serviceOrderId={budgetApprovalGate.card.id}
          requireAtLeastOneApproved
          gateHint="Para mover o veículo para Orçamento aprovado, ligue os itens que o cliente aprovou. É necessário aprovar pelo menos um serviço ou peça."
          onClose={() => setBudgetApprovalGate(null)}
          onSaved={async (updated) => {
            const card = budgetApprovalGate.card;
            setSavedBudgets((prev) =>
              prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b))
            );
            setViewingBudget((prev) =>
              prev?.id === updated.id ? { ...prev, ...updated } : prev
            );
            setBudgetApprovalGate(null);
            await performStageChangeForCard(card, 'ORCAMENTO_APROVADO', {
              skipBudgetApprovalGate: true,
            });
          }}
          actorOptions={actorOptions}
          orderType={orderType === 'module' ? 'module' : 'vehicle'}
          headerIcon={<img src="/icons/novo-orcamento-ios.png" alt="" className="h-full w-full object-cover" />}
        />
      ) : null}

      {budgetApprovalGateLoading && patioPortalsVisible ? (
        <ModalPortal>
          <div
            className={patioOsSecModalPcClass(
              isPatioPcModal,
              'fixed inset-0 z-[235] flex items-center justify-center bg-black/35 p-6 backdrop-blur-sm'
            )}
            data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
          >
            <div
              className={patioOsSecModalPcClass(
                isPatioPcModal,
                'flex items-center gap-3 rounded-2xl bg-white px-5 py-4 text-sm font-medium text-zinc-800 shadow-xl dark:bg-zinc-900 dark:text-zinc-100 patio-os-sec-shell'
              )}
              data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
            >
              <DynamicPill decorative />
              Carregando orçamento…
            </div>
          </div>
        </ModalPortal>
      ) : null}

      {/* MODAL DE SELEÇÃO DE ETAPA (MOVE) — portal em body para ficar acima da TabBar */}
      {moveCardDisplayed && (
        <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            isPatioPcModal,
            `${iosModalOverlay} patio-os-sec-overlay ${
            isSmartphone
              ? 'items-end p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] sm:items-center'
              : 'p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6'
          } ${modalBackdropAnimClass(moveModalExiting)}`
          )}
          data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
        >
          <div
            className={patioOsSecModalPcClass(
              isPatioPcModal,
              `relative flex w-full min-h-0 flex-col overflow-hidden patio-os-sec-shell ${iosVehicleModalShell} ${modalSheetAnimClass(moveModalExiting)} ${
              isSmartphone
                ? 'max-h-[min(68dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-5rem))] max-w-sm rounded-[1.5rem]'
                : 'max-h-[min(90vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem))] max-w-md'
            }`
            )}
            data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
            data-patio-os-sec-exiting={moveModalExiting ? 'true' : undefined}
          >
            <button
              type="button"
              onClick={() => setCardInTransition(null)}
              className={iosModalClose}
              aria-label="Fechar"
              disabled={isMoving}
            >
              <X className="h-5 w-5" />
            </button>

            <div className="patio-os-sec-header shrink-0 border-b border-zinc-200/60 px-6 pb-5 pt-7 dark:border-white/[0.07] sm:px-8 sm:pt-8">
              <div className="min-w-0 flex-1 pr-10">
                <h2
                  className={`patio-os-sec-title font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white ${
                    isSmartphone ? 'text-[18px]' : 'text-[22px] sm:text-[24px]'
                  }`}
                >
                  Alterar etapa
                </h2>
                <p className="patio-os-sec-subtitle mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                  <span
                    className={`font-vehicle min-w-0 truncate font-medium text-zinc-700 dark:text-zinc-200 ${vehicleModalSubtitleNameShadow}`}
                  >
                    {cardInTransitionTitleParts?.vehicle}
                  </span>
                  <span className="text-zinc-400 dark:text-zinc-500">—</span>
                  <span>Toque na etapa de destino.</span>
                </p>
              </div>
            </div>

            <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F2F2F7] dark:bg-black/25 custom-scrollbar ${isSmartphone ? 'px-4 py-3.5' : 'px-6 py-5 sm:px-8'}`}>
              <p className={iosLabel}>Etapas</p>
              {isMoving && (
                <p className="mb-3 flex items-center gap-2 text-[13px] font-medium text-[#007AFF] dark:text-[#64B5FF]">
                  <DynamicPill size="compact" decorative />
                  Atualizando etapa…
                </p>
              )}
              {isExternalRepairStatus(moveCardDisplayed.idList) ? (
                <div
                  ref={(el) => {
                    moveModalCurrentStageRef.current = el;
                  }}
                  className={`mb-3 flex items-center justify-between gap-3 rounded-[16px] border-0 px-4 py-3 shadow-none ${
                    isSmartphone ? 'min-h-[44px]' : 'min-h-[54px] sm:min-h-[56px] sm:px-5 sm:py-3.5'
                  } ${EXTERNAL_REPAIR_STAGE.style}`}
                >
                  <span
                    className={`font-semibold uppercase leading-snug tracking-wide !text-white ${
                      isSmartphone ? 'text-[13px]' : 'text-[16px] sm:text-[17px]'
                    }`}
                  >
                    {EXTERNAL_REPAIR_STAGE.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/90">
                    <Check className={`${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'} shrink-0`} strokeWidth={2.5} />
                    Atual
                  </span>
                </div>
              ) : null}
              <div className={isSmartphone ? 'space-y-2' : 'space-y-2.5'}>
                {moveModalLists.map((list) => {
                  const config = getStatusConfig(list.name, list.id);
                  const isCurrent = !isExternalRepairStatus(moveCardDisplayed.idList) && list.id === moveCardDisplayed.idList;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      ref={
                        isCurrent
                          ? (el) => {
                              moveModalCurrentStageRef.current = el;
                            }
                          : undefined
                      }
                      onClick={() => handleMoveCard(list.id)}
                      disabled={isCurrent || isMoving}
                      className={`
                        group flex w-full items-center justify-between gap-3 rounded-[16px] border-0 text-left shadow-none transition-all duration-200
                        ${isSmartphone ? 'min-h-[44px] px-3.5 py-2.5' : 'min-h-[54px] px-4 py-3.5 sm:min-h-[56px] sm:px-5'}
                        ${
                          isCurrent
                            ? `${iosModalInsetCard} cursor-not-allowed opacity-75`
                            : `${config.style} hover:brightness-110 active:scale-[0.99] disabled:opacity-55`
                        }
                      `}
                    >
                      <span
                        className={`font-semibold uppercase leading-snug tracking-wide !text-black dark:!text-black ${
                          isSmartphone ? 'text-[13px]' : 'text-[16px] sm:text-[17px]'
                        }`}
                      >
                        {list.name}
                      </span>
                      {isCurrent ? (
                        <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                          <Check className={`${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 text-[#007AFF] dark:text-[#64B5FF]`} strokeWidth={2.5} />
                          Atual
                        </span>
                      ) : (
                        <ChevronRight
                          className={`${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5 ${isMoving ? 'opacity-30' : ''}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {isModuleMode &&
              moveCardDisplayed &&
              !isExternalRepairStatus(moveCardDisplayed.idList) &&
              can('canEditFicha') ? (
                <div className="mt-4 border-t border-zinc-200/70 pt-4 dark:border-white/[0.08]">
                  <p className={iosLabel}>Conserto em terceiros</p>
                  <button
                    type="button"
                    onClick={() => void handleSendToExternalRepair(moveCardDisplayed.id)}
                    disabled={isMoving}
                    className={`group flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[16px] border-0 px-4 py-3.5 text-left transition-[filter,transform] duration-200 sm:min-h-[56px] sm:px-5 ${EXTERNAL_REPAIR_STAGE.style} shadow-none hover:brightness-110 active:scale-[0.99] disabled:opacity-55`}
                  >
                    <span className="text-[16px] font-semibold uppercase leading-snug tracking-wide !text-white sm:text-[17px]">
                      {EXTERNAL_REPAIR_STAGE.name}
                    </span>
                    <Truck className="h-5 w-5 shrink-0 text-white/90" strokeWidth={2.2} />
                  </button>
                  <p className="mt-2 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
                    Exige dados salvos em Conserto externo no cadastro da peça.
                  </p>
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-zinc-200/60 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-zinc-950/40 sm:px-6">
              <button
                type="button"
                onClick={() => setCardInTransition(null)}
                disabled={isMoving}
                className="w-full rounded-xl py-3.5 text-[15px] font-semibold text-zinc-500 transition-colors hover:bg-black/[0.04] hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL DE SELEÇÃO DE MECÂNICO — portal em body para ficar acima da TabBar */}
      {assignCardDisplayed && (
        <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            isPatioPcModal,
            `${iosModalOverlay} p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-6 patio-os-sec-overlay ${modalBackdropAnimClass(assignModalExiting)}`
          )}
          data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
        >
          <div
            className={patioOsSecModalPcClass(
              isPatioPcModal,
              `relative flex w-full min-h-0 flex-col overflow-hidden patio-os-sec-shell ${iosModalShell} ${modalSheetAnimClass(assignModalExiting)} ${
              isSmartphone
                ? 'max-h-[min(78vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-2.5rem))] max-w-[22rem] origin-center scale-[0.92]'
                : 'max-h-[min(90vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem))] max-w-md'
            }`
            )}
            data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
            data-patio-os-sec-exiting={assignModalExiting ? 'true' : undefined}
          >
            <button
              type="button"
              onClick={() => closeAssignTechnicianModal()}
              className={iosModalClose}
              aria-label="Fechar"
              disabled={isAssigning}
            >
              <X className="h-5 w-5" />
            </button>

            <div className={`patio-os-sec-header shrink-0 border-b border-zinc-200/60 dark:border-white/[0.07] ${isSmartphone ? 'px-5 pb-4 pt-6' : 'px-6 pb-5 pt-7 sm:px-8 sm:pt-8'}`}>
              <div className="flex items-start gap-3 pr-10">
                <IosAccentIconSquircle variant="modal" strokeWidth={2.2}>
                  <img src="/icons/usuarios-ios.png" alt="" className="h-full w-full object-cover" />
                </IosAccentIconSquircle>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                    Equipe
                  </p>
                  <h2
                    className={`patio-os-sec-title font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white ${
                      isSmartphone ? 'text-[18px]' : 'text-[22px] sm:text-[24px]'
                    }`}
                  >
                    Selecionar técnico
                  </h2>
                  <p className={`mt-1 flex flex-wrap items-center gap-1.5 text-zinc-500 dark:text-zinc-400 ${isSmartphone ? 'text-[12px]' : 'text-[13px]'}`}>
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-yellow" strokeWidth={2} />
                    {isModuleMode
                      ? 'Responsável pelo módulo — escolha quem acompanha esta OS.'
                      : 'Responsável pelo veículo — escolha quem acompanha esta OS.'}
                  </p>
                </div>
              </div>
            </div>

            <div className={`patio-os-sec-body min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar ${isSmartphone ? 'px-4 py-3.5' : 'px-6 py-5 sm:px-8'}`}>
              <p className={iosLabel}>Atribuição</p>
              <div className={isSmartphone ? 'space-y-2' : 'space-y-2.5'}>
                <button
                  type="button"
                  onClick={() => handleAssignTechnician(null)}
                  disabled={isAssigning}
                  className={`${iosModalInsetCard} group flex w-full items-center justify-between gap-3 border-2 border-dashed border-zinc-300/90 text-left transition-all hover:bg-black/[0.03] active:scale-[0.99] disabled:opacity-50 dark:border-white/[0.12] dark:hover:bg-white/[0.04] ${
                    isSmartphone ? 'p-3' : 'p-4'
                  }`}
                >
                  <span className={`font-semibold tracking-tight text-zinc-700 dark:text-zinc-200 ${isSmartphone ? 'text-[13px]' : 'text-[15px]'}`}>
                    Nenhum / Remover técnico
                  </span>
                  <ChevronRight className={`${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 dark:text-zinc-500`} />
                </button>
                {TECHNICIANS.map((tech) => (
                  <button
                    key={tech.id}
                    type="button"
                    onClick={() => handleAssignTechnician(tech)}
                    disabled={isAssigning}
                    className={`group flex w-full items-center gap-3 rounded-[16px] border-0 text-left shadow-none transition-[filter,transform] duration-200 hover:brightness-[1.06] active:scale-[0.99] disabled:opacity-50 ${tech.style} ${
                      isSmartphone ? 'p-3' : 'p-3.5'
                    }`}
                  >
                    <div className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/25 bg-black/15 shadow-inner ${isSmartphone ? 'h-9 w-9' : 'h-11 w-11'}`}>
                      {tech.photo_url ? (
                        <img
                          src={tech.photo_url}
                          alt=""
                          className="absolute inset-0 size-full min-h-0 min-w-0 object-cover object-center"
                        />
                      ) : (
                        <MechanicIcon className={`relative z-[1] opacity-95 ${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'}`} />
                      )}
                    </div>
                    <span className={`min-w-0 flex-1 font-semibold leading-snug tracking-tight ${isSmartphone ? 'text-[13px]' : 'text-[15px]'}`}>
                      {tech.name}
                    </span>
                    <ChevronRight className={`${isSmartphone ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5`} />
                  </button>
                ))}
              </div>
              {isAssigning && (
                <p className="mt-4 flex items-center justify-center gap-2 text-[13px] font-medium text-[#007AFF] dark:text-[#64B5FF]">
                  <DynamicPill size="compact" decorative />
                  Salvando atribuição…
                </p>
              )}
            </div>

            <div className={`shrink-0 border-t border-zinc-200/60 dark:border-white/[0.07] ${isSmartphone ? 'px-3 py-2.5' : 'px-4 py-3 sm:px-6'}`}>
              <button
                type="button"
                onClick={() => closeAssignTechnicianModal()}
                disabled={isAssigning}
                className={`w-full rounded-xl font-semibold text-zinc-500 transition-colors hover:bg-black/[0.04] hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white ${
                  isSmartphone ? 'py-3 text-[14px]' : 'py-3.5 text-[15px]'
                }`}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL DE CHECKLIST (templates criados pelo admin) — portal em body */}
      {activeChecklistCard && activeChecklistTemplate && patioPortalsVisible && (
         <ModalPortal>
         <div
           className={patioOsSecModalPcClass(
             isPatioPcModal,
             `${iosModalOverlay} p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-6 patio-os-sec-overlay ${modalBackdropAnimClass(checklistModalExiting)}`
           )}
           data-patio-os-sec-role={isPatioPcModal ? 'overlay' : undefined}
         >
           <div
             className={patioOsSecModalPcClass(
               isPatioPcModal,
               `relative flex max-h-[min(90vh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem))] w-full max-w-lg flex-col patio-os-sec-shell ${iosVehicleModalShell} ${modalSheetAnimClass(checklistModalExiting)}`
             )}
             data-patio-os-sec-role={isPatioPcModal ? 'shell' : undefined}
             data-patio-os-sec-exiting={checklistModalExiting ? 'true' : undefined}
           >
             
             {/* Header Checklist */}
             <div className="patio-os-sec-header relative shrink-0 border-b border-zinc-200/60 px-5 pb-4 pt-6 dark:border-white/[0.07] sm:px-7 sm:pt-7">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                     <IosAccentIconSquircle variant="modal" strokeWidth={2.2}>
                        <img src="/icons/checklist-patio-ios.png" alt="" className="h-full w-full object-cover" />
                     </IosAccentIconSquircle>
                     <div className="min-w-0">
                       <h2 className="patio-os-sec-title text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-[24px]">Checklist {activeChecklistTemplate.name}</h2>
                       <p className="patio-os-sec-subtitle mt-0.5 text-[13px] font-medium text-zinc-500 dark:text-zinc-400">{activeChecklistCardTitleParts?.vehicle}</p>
                     </div>
                  </div>
                  <button 
                    type="button"
                    onClick={requestCloseChecklistModal} 
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/5 text-zinc-600 transition-colors hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                
                {/* Progress Bar Header */}
                {(() => {
                   const items = activeChecklistTemplate.items;
                   const total = items.length;
                   const completed = total === 0 ? 0 : items.filter((i) => (checklistState[i.id] ?? 'incomplete') === 'complete').length;
                   const pct = total > 0 ? (completed / total) * 100 : 0;
                   return (
                     <div className="mt-4">
                        <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                          <span className={pct === 100 ? 'text-green-500' : 'text-zinc-400'}>
                             {pct === 100 ? 'Concluído' : 'Progresso'}
                          </span>
                          <span className="text-zinc-900 dark:text-white">{Math.round(pct)}%</span>
                        </div>
                        <div className="h-2 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                           <div 
                             className={`h-full transition-all duration-500 ease-out ${pct === 100 ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-brand-yellow'}`}
                             style={{ width: `${pct}%` }}
                           />
                        </div>
                     </div>
                   );
                })()}
             </div>

             {/* Itens do Checklist */}
             <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#F2F2F7] p-3 dark:bg-black/25 custom-scrollbar sm:p-4">
                {checklistStateLoading ? (
                  <div className="flex justify-center py-12">
                    <DynamicPill size="lg" />
                  </div>
                ) : activeChecklistTemplate.items.length === 0 ? (
                  <div className={`flex flex-col items-center justify-center gap-4 py-12 text-center ${iosVehicleModalInsetCard} p-6 text-sm text-zinc-600 dark:text-zinc-400`}>
                    <AlertCircle className="h-10 w-10 opacity-50" />
                    <p>Este checklist não tem itens. Edite-o na página inicial (Administração → Checklists do Pátio).</p>
                  </div>
                ) : (
                  activeChecklistTemplate.items.map((item) => {
                    const isComplete = (checklistState[item.id] ?? 'incomplete') === 'complete';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleToggleChecklistItem(item.id, isComplete ? 'complete' : 'incomplete')}
                        className={`
                           group flex w-full items-center justify-between gap-3 p-4 text-left transition-all duration-300 active:scale-[0.99]
                           ${isComplete 
                             ? 'rounded-[16px] border border-emerald-700/40 bg-gradient-to-br from-emerald-950/90 to-zinc-900 text-green-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_6px_20px_-10px_rgba(16,185,129,0.25)] dark:border-emerald-600/35 dark:from-emerald-950/80' 
                             : `${iosVehicleModalInsetCard} text-zinc-800 shadow-[0_4px_18px_-8px_rgba(0,0,0,0.1)] hover:border-[#007AFF]/35 dark:text-zinc-200 dark:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.4)] dark:hover:border-[#007AFF]/40`}
                        `}
                      >
                         <span className={`text-sm font-bold text-left ${isComplete ? 'line-through opacity-70' : ''}`}>
                            {item.text}
                         </span>
                         
                         <div className={`
                            w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300
                            ${isComplete ? 'bg-green-500 text-black scale-110' : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600 group-hover:bg-zinc-300 dark:group-hover:bg-zinc-700'}
                         `}>
                            {isComplete ? <Check className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-current opacity-50" />}
                         </div>
                      </button>
                    );
                  })
                )}
             </div>

             {/* Footer Modal */}
             <div className="shrink-0 border-t border-zinc-200/60 bg-white px-4 py-3 text-center dark:border-white/[0.07] dark:bg-zinc-950/40 sm:px-5">
               <button 
                 type="button"
                 onClick={requestCloseChecklistModal}
                 className="w-full rounded-xl border border-zinc-200/90 bg-zinc-900 py-3.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 dark:border-white/[0.12] dark:bg-white/12 dark:text-white dark:hover:bg-white/18"
               >
                 Fechar checklist
               </button>
             </div>

           </div>
         </div>
         </ModalPortal>
      )}

      {/* Inspeção de Entrada — checklist versionado (veículo) */}
      {!isModuleMode && selectedCard?.id && patioPortalsVisible ? (
        <VehicleEntryInspectionModal
          isOpen={entryInspectionOpen}
          serviceOrderId={selectedCard.id}
          canEdit={can('canEditFicha') || can('canEditQueixa')}
          vehicleLabel={
            parsePatioCardTitle(selectedCard.name).vehicle ||
            parsePatioCardTitle(selectedCard.name).plateOrModule ||
            undefined
          }
          onClose={() => {
            setEntryInspectionOpen(false);
            setEntryInspectionRefreshToken((n) => n + 1);
          }}
        />
      ) : null}

      {/* CAMERA MODAL — portal em body */}
      {isCameraOpen && patioPortalsVisible && (
        <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            isPatioPcModal,
            'fixed inset-0 z-[100] bg-black flex flex-col animate-modal-backdrop'
          )}
          data-patio-os-sec-role={isPatioPcModal ? 'media' : undefined}
        >
            <div className="relative flex-1 bg-black">
                <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                
                <button 
                    onClick={stopCamera}
                    className="absolute top-6 right-6 z-50 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-md"
                >
                    <X className="w-6 h-6" />
                </button>

                <div className="absolute bottom-10 left-0 right-0 flex justify-center items-center gap-8">
                    <button 
                        onClick={takePhoto}
                        className="w-20 h-20 rounded-full bg-white border-4 border-zinc-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                    >
                        <div className="w-16 h-16 rounded-full bg-brand-yellow border-2 border-black" />
                    </button>
                </div>
            </div>
        </div>
        </ModalPortal>
      )}

      {/* PHOTO PREVIEW MODAL — portal em body */}
      {photoPreview && patioPortalsVisible && (
        <ModalPortal>
        <div
          className={patioOsSecModalPcClass(
            isPatioPcModal,
            'fixed inset-0 z-[100] bg-black flex flex-col animate-modal-backdrop'
          )}
          data-patio-os-sec-role={isPatioPcModal ? 'media' : undefined}
        >
            <div className="relative flex-1 bg-black flex items-center justify-center">
                <img src={photoPreview} alt="Preview" className="max-w-full max-h-full object-contain" />
                
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/85 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-16 sm:px-6">
                    <label className="mx-auto mb-3 block max-w-md text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                      Nome da foto (opcional)
                      <input
                        type="text"
                        value={photoUploadLabel}
                        onChange={(e) => setPhotoUploadLabel(e.target.value)}
                        placeholder="Legenda"
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-zinc-900/90 px-3 py-2.5 text-[15px] font-normal normal-case text-white placeholder:text-zinc-500 focus:border-brand-yellow/50 focus:outline-none focus:ring-2 focus:ring-brand-yellow/30"
                      />
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                    <button 
                        type="button"
                        onClick={clearPhoto}
                        className="px-6 py-3 rounded-xl bg-zinc-800 text-white font-bold hover:bg-zinc-700 transition-colors"
                    >
                        Descartar
                    </button>
                    <button 
                        type="button"
                        onClick={uploadPhoto}
                        disabled={isUploading}
                        className="px-6 py-3 rounded-xl bg-brand-yellow text-black font-bold hover:bg-[#fcd61e] transition-colors flex items-center gap-2"
                    >
                        {isUploading ? <DynamicPill /> : <Check className="w-5 h-5" />}
                        Enviar foto
                    </button>
                    </div>
                </div>
            </div>
        </div>
        </ModalPortal>
      )}

      {isModuleMode && (
        <LabBenchQueueModal
          open={benchQueueModalOpen}
          onClose={() => setBenchQueueModalOpen(false)}
          cards={cards}
          onOpenCard={openVehicleCard}
          onOpenBenchPanel={handleOpenBenchPanelFromQueue}
        />
      )}

      {isModuleMode && (
        <LabExternalRepairModal
          open={externalRepairModalOpen}
          onClose={() => setExternalRepairModalOpen(false)}
          cards={externalRepairCards}
          onOpenCard={openVehicleCard}
          onRegisterReturn={handleRegisterExternalReturn}
        />
      )}

      <LabOsLabelPrintModal
        open={!!labOsLabel}
        label={labOsLabel}
        onClose={() => setLabOsLabel(null)}
      />

      <PatioKeyLabelPrintModal
        open={!!patioKeyLabel}
        label={patioKeyLabel}
        onClose={() => setPatioKeyLabel(null)}
      />
      <PatioPecasLabelPrintModal
        open={!!patioPecasLabel}
        label={patioPecasLabel}
        onClose={() => setPatioPecasLabel(null)}
      />

      {isModuleMode && benchFullscreenOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[300] flex flex-col bg-zinc-50 dark:bg-[#0a0a0a]">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-zinc-900/80 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A855F7]/15 text-[#A855F7] dark:text-violet-300">
                  <LayoutGrid className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold leading-tight text-zinc-900 dark:text-white sm:text-[18px]">
                    Bancada do laboratório
                  </p>
                  <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                    Visualização em tela cheia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBenchFullscreenOpen(false)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white px-4 py-2 text-[14px] font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                aria-label="Fechar tela cheia"
              >
                <X className="h-4 w-4" strokeWidth={2.4} aria-hidden />
                Fechar
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              <LabBenchPanel
                cards={cards}
                onOpenCard={openVehicleCard}
                onMoveCard={handleBenchMove}
              />
            </div>
          </div>
        </ModalPortal>
      )}

    </div>
    </PatioOsPcLayoutProvider>
  );
};