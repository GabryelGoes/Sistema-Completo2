import "dotenv/config";
import crypto from "crypto";
import path from "path";
import express from "express";
import multer from "multer";
import {
  supabaseAdmin,
  VEHICLE_PHOTOS_BUCKET,
  TV_PATIO_BUCKET,
  ERROR_BULLETINS_BUCKET,
  QUALITY_INCIDENTS_BUCKET,
} from "./supabaseClient.js";
import {
  FIRST_STAGE,
  ALL_STATUSES,
  SERVICE_ORDER_STAGES,
  CANCELLED_STATUS,
  normalizeStatusForFlow,
  LAB_MODULE_INTAKE_STATUSES,
} from "./constants/serviceOrderStages.js";
import {
  statusUsesBench,
  statusUsesOficinaShelf,
  firstFreeBenchSlot,
  firstFreeOficinaShelf,
  normalizeBenchSlot,
  normalizeOficinaShelf,
  type ExternalRepair,
} from "./constants/labBench.js";
import { normalizeTvChimeConfig } from "./utils/tvChimeSchedule.js";
import { normalizeTvVideoLayoutMode, normalizeTvVideoSettings } from "./utils/tvVideoSettings.js";
import { parseModuleKind, parseModuleVehicleKind } from "./utils/moduleMetadata.js";
import { SYSTEM_NOTIFICATION_IDS } from "./constants/systemNotificationTypes.js";
import { buildWorkshopPartsAnalytics } from "./utils/workshopPartsAnalytics.js";
import { resolveTvUploadMime } from "./utils/tvMediaFile.js";
import { buildTvPatioDisplayHtml } from "./utils/tvPatioDisplayHtml.js";
import {
  TV_LIVE_DISPLAY_ORIGIN,
  normalizeTvLivePreviewMode,
  rewriteTvLivePreviewHtml,
  tvLivePreviewFallbackHtml,
} from "./utils/tvLivePreviewPage.js";
import { TV_HEIC_MAX_INPUT_BYTES, convertHeicBufferToJpeg, isAllowedTvHeicSource, isHeicBuffer } from "./utils/tvHeicConvert.js";
import { tvBrowserSafeMediaPlaylist, tvBrowserSafeMediaUrl, tvPublicApiOrigin, tvStoredMediaUrl } from "./utils/tvDisplayMedia.js";
import {
  buildTvSlideBody,
  parseTvSlideBody,
} from "./utils/tvSlideLayout.js";
import {
  collectApprovedPartsFromBudgets,
  collectApprovedServicesFromBudgets,
  mergeFinalizeStockDraftLines,
  mergeServiceTechnicianDraftLines,
  normalizeServiceDescription,
  planClosingItemsBudgetSync,
  planServiceTechnicianDescriptionUpdates,
  validateServiceTechnicianLines,
} from "./utils/serviceOrderServiceTechnicians.js";
import { normalizeBudgetPartName } from "./utils/budgetPartStock.js";
import { collectPendingStockReservations } from "./utils/workshopPartReservations.js";
import { collectMaintenanceVisitParts } from "./utils/vehicleMaintenanceParts.js";
import { normalizeBarcodeInput } from "./utils/workshopPartBarcode.js";
import {
  deviceKindFromUserAgent,
  parseDeviceIdentityFromUserAgent,
  type DeviceClientInfoPayload,
} from "./utils/deviceIdentity.js";
import {
  applyDevMemoryOutbound,
  isWorkshopPartDevMemoryActive,
  listDevMemoryMovements,
  listDevMemoryParts,
  lookupDevMemoryPart,
} from "./utils/workshopPartDevMemory.js";
import type { WorkshopPartStockMovementType } from "./utils/workshopPartStockOutbound.js";
import { mergeEstoqueLedger } from "./utils/estoqueLedger.js";
import { normalizeSupplierDocument } from "./utils/workshopSuppliers.js";
import { registerAbsModuleRoutes } from "./utils/absModuleApiRoutes.js";
import type { WorkshopAbsModuleMovementListItem } from "./utils/workshopAbsModules.js";
import {
  brazilianPlateIdentityKey,
  normalizeBrazilianPlate,
} from "./utils/brazilianPlate.js";
import {
  PATIO_WAITING_EVAL_TECH_REQUIRED_MESSAGE,
  patioRequiresTechnicianToLeaveWaitingEval,
} from "./utils/patioWaitingEvalTechnicianGate.js";
import { registerRdaIntelligenceRoutes } from "./services/rdaIntelligence/index.js";
import { registerRdaEvaluationRoutes } from "./services/rdaIntelligence/evaluations/registerRdaEvaluationRoutes.js";
import { registerRdaWorkSessionRoutes } from "./services/rdaIntelligence/workSessions/registerRdaWorkSessionRoutes.js";
import { registerVehicleEntryInspectionRoutes } from "./services/vehicleEntryInspection/registerRoutes.js";
import {
  autoPauseWorkSessionsOnStageChange,
  listRunningWorkSessionIdsForKinds,
} from "./services/rdaIntelligence/workSessions/autoPauseOnStageChange.js";
import { timeKindsToAutoPauseOnStageChange } from "./services/rdaIntelligence/workSessions/stageRules.js";
import { recordServiceOrderStageEntry } from "./services/rdaIntelligence/patioIntelligence/recordStageEntry.js";
import { assertHomologationSafeOrThrow } from "./utils/homologationGuard.js";
import { classifyNewLoginPassword } from "./utils/loginPasswordPolicy.js";
import { AuthRateLimitUnavailable } from "./utils/authRateLimit.js";
import { resolveAuthRateLimitStore } from "./utils/postgresAuthRateLimit.js";
import { clientIp } from "./utils/clientIp.js";
import {
  ELEVATION_PASSWORD_WINDOW_MS,
  buildElevationPasswordFailure,
  elevationPasswordBucketKey,
} from "./utils/elevationPasswordAttempts.js";
import {
  expiredSessionPayload,
  inspectSessionToken,
  sessionFailureReason,
  sessionPayloadForGate,
  signSessionToken,
  type SessionTokenPayload,
} from "./utils/sessionToken.js";
import {
  changedPermissionKeys,
  createSecurityAudit,
  pageSecurityEvents,
  parseSecurityEventQuery,
  publicSecurityEvent,
  securitySettingKeys,
  summarizeSecurityEvents,
  SECURITY_AUDIT_FETCH_CAP,
  SECURITY_AUDIT_SUMMARY_CAP,
  type SecurityEventDraft,
  type SecurityEventRow,
} from "./utils/securityAudit.js";
import {
  SECURITY_ALERT_BUCKET_CAP,
  SECURITY_ALERT_EVAL_GAP_MS,
  SECURITY_ALERT_EVENT_CAP,
  SECURITY_ALERT_LIST_CAP,
  SECURITY_ALERT_LOOKBACK_MS,
  classifyRateLimitBuckets,
  nextSecurityAlertStatus,
  planSecurityAlerts,
  publicAlertEvidence,
  type StoredSecurityAlert,
} from "./utils/securityAlertRules.js";
import { resolveSessionKeyRing } from "./utils/sessionKeys.js";
import { effectiveFamilyMode, guardHttpAuthorization, permissionSourceFromSupabase } from "./utils/authorizeRequest.js";
import { notificationScope, type NotificationScope } from "./utils/notificationAudience.js";
import { assessServiceOrderPut } from "./utils/serviceOrderPutGuard.js";
import { resolveServiceOrderNotificationActor, type ServiceOrderNotificationActor } from "./utils/serviceOrderActor.js";
import { productionAuthorizationPolicy } from "./utils/authorizationPolicy.js";
import { assessBudgetApprovalPut } from "./utils/budgetApprovalGuard.js";
import {
  budgetItemsUnchangedInOrder,
  retainBudgetApprovalsAfterEdit,
} from "./utils/budgetEditApproval.js";
import { acceptedCommentAuthorName, isOwnServiceOrderComment } from "./utils/commentAuthorship.js";
import {
  acceptedServiceOrderPhotoContentType,
  isSafeServiceOrderPhotoPath,
} from "./utils/serviceOrderPhotoGuard.js";
import { projectBudgetAggregateItem } from "./utils/budgetAggregateView.js";
import {
  APPOINTMENT_LIST_PUBLIC_FIELDS,
  appointmentListSeesPrivateFields,
  permissionFlags,
  projectAppointmentListRow,
} from "./utils/appointmentListPrivacy.js";
import { ownProfilePatch, sessionProfileUserId } from "./utils/ownProfile.js";
import { normalizePermissionsForAdminSave } from "./utils/employeeAccess.js";
import {
  casTokenFromUpdatedAt,
  interpretOptimisticPermissionsWrite,
  interpretPermissionsLoad,
  planSystemUserPermissionsUpdate,
} from "./utils/systemUserPermissionsMerge.js";
import { normalizeAiImproveTextLevel } from "./utils/aiImproveTextLevel.js";
import {
  pickWorkshopSettingsWrite,
  plannedSecretWrites,
  withWorkshopSecretFlags,
} from "./utils/workshopSettingsSecrets.js";
import {
  authorizeAdminPhotoUpload,
  authorizeLabProductKindPhoto,
  authorizeWorkshopSettingsWrite,
  workshopSettingsAuthzErrorMessage,
  workshopSettingsAuthzLogFields,
  type WorkshopSettingsActor,
} from "./utils/workshopSettingsAuthz.js";
import {
  authorizeSystemNotificationsGet,
  authorizeSystemNotificationsPut,
  systemNotificationsAuthzErrorMessage,
  systemNotificationsAuthzLogFields,
} from "./utils/systemNotificationsAuthz.js";
import {
  insertIncidentRevision,
  registerQualityRadarPhase1Routes,
} from "./services/qualityRadar/registerQualityRadarPhase1Routes.js";
import { registerQualityRadarPhase2Routes } from "./services/qualityRadar/registerQualityRadarPhase2Routes.js";
import { registerQualityRadarPhase3Routes } from "./services/qualityRadar/registerQualityRadarPhase3Routes.js";
import { registerQualityRadarPhase4Routes } from "./services/qualityRadar/registerQualityRadarPhase4Routes.js";
import { isFaultAttribution } from "./services/qualityRadar/identity.js";
import { canAccessQualityRadar } from "./services/qualityRadar/access.js";

const PBKDF2_ITERATIONS = 100000;
const SALT_LEN = 16;
const KEY_LEN = 64;
const DIGEST = "sha256";

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_LEN).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, DIGEST).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const computed = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, DIGEST).toString("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(computed, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Formato de senha "salted hash" (salt:hash em hex) gerado por hashPassword(). */
function looksHashed(value: string): boolean {
  return /^[0-9a-f]{32}:[0-9a-f]{128}$/i.test(String(value || ""));
}

/** Comparação de strings resistente a timing attacks. */
function safeStringEqual(a: string, b: string): boolean {
  const ba = Buffer.from(String(a), "utf8");
  const bb = Buffer.from(String(b), "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/** Nome de autor/leitor de comentário — compara sem acento/caixa. */
function normalizeCommentPersonName(value: string): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// ----------------- TOKENS DE SESSÃO (HMAC, sem estado) -----------------
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h
const LOGIN_IP_MAX = 10;
const LOGIN_IP_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_ACCOUNT_MAX = 30;
const LOGIN_ACCOUNT_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_IP_MAX = 10;
const PASSWORD_ACCOUNT_MAX = 8;
const PASSWORD_WINDOW_MS = 15 * 60 * 1000;

type SessionPayload = SessionTokenPayload;
type SessionCheckReason = "blocked_devices_read" | "device_session_read" | "auth_store_missing";
type DeviceBlockResult = "clear" | "blocked" | SessionCheckReason;
type SessionGate = "ok" | "invalid" | "revoked" | "blocked" | SessionCheckReason;

const DEVICE_ONLINE_MS = 2 * 60 * 1000;
/**
 * Só guarda recusa. Uma sessão revogada não volta a valer, e este conjunto
 * impede que uma consulta já em andamento regrave autorização depois do logout.
 * Não há cache de sessão ativa nem de aparelho liberado.
 */
const revokedSessionIds = new Set<string>();

function rememberRevokedSession(sid: string): void {
  const id = sid.trim();
  if (id) revokedSessionIds.add(id);
}

function loginAccountKey(username: string): string {
  return username.trim().toLowerCase().slice(0, 120);
}

function deviceIdFromReq(req: { headers: Record<string, unknown>; body?: unknown }): string {
  const header = req.headers["x-device-id"];
  if (typeof header === "string" && header.trim()) return header.trim().slice(0, 128);
  if (Array.isArray(header) && typeof header[0] === "string" && header[0].trim()) {
    return header[0].trim().slice(0, 128);
  }
  const body = req.body as { deviceId?: unknown } | undefined;
  if (typeof body?.deviceId === "string" && body.deviceId.trim()) {
    return body.deviceId.trim().slice(0, 128);
  }
  return "";
}

function platformFromUserAgent(ua: string): string {
  return deviceKindFromUserAgent(ua);
}

function normalizeDeviceClientInfo(
  raw: unknown,
  fallbackUa = ""
): { platform: string; osName: string; deviceModel: string; userAgent: string } {
  const body = (raw && typeof raw === "object" ? raw : {}) as DeviceClientInfoPayload;
  const ua =
    (typeof body.userAgent === "string" && body.userAgent.trim()
      ? body.userAgent.trim()
      : fallbackUa
    ).slice(0, 512);
  const parsed = parseDeviceIdentityFromUserAgent(ua);
  const platformRaw = typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "";
  const platform =
    platformRaw === "smartphone" ||
    platformRaw === "tablet" ||
    platformRaw === "desktop" ||
    platformRaw === "outro"
      ? platformRaw
      : parsed.platform;
  const osName =
    typeof body.osName === "string" && body.osName.trim()
      ? body.osName.trim().slice(0, 80)
      : parsed.osName;
  const deviceModel =
    typeof body.deviceModel === "string" && body.deviceModel.trim()
      ? body.deviceModel.trim().slice(0, 120)
      : parsed.deviceModel;
  return { platform, osName, deviceModel, userAgent: ua };
}

function getBearerToken(req: { headers: Record<string, unknown> }): string | null {
  const raw = req.headers["authorization"];
  const header = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  if (!header) return null;
  const m = /^Bearer\s+(.+)$/i.exec(header);
  return m ? m[1].trim() : null;
}

/**
 * Origens dos painéis de TV (Patio-View, Laboratorio-View) — CORS.
 * PATIO_VIEW_ORIGINS / PATIO_VIEW_ORIGIN: lista extra (domínios adicionais).
 * patio-view.vercel.app e laboratorio-view.vercel.app são sempre incluídos.
 */
const PATIO_VIEW_TV_ORIGIN = "https://patio-view.vercel.app";
const LABORATORIO_VIEW_TV_ORIGIN = "https://laboratorio-view.vercel.app";

function parsePatioViewOrigins(): string[] {
  const raw = process.env.PATIO_VIEW_ORIGINS || process.env.PATIO_VIEW_ORIGIN || PATIO_VIEW_TV_ORIGIN;
  const list = raw
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const merged = [...list];
  if (!merged.includes(PATIO_VIEW_TV_ORIGIN)) merged.push(PATIO_VIEW_TV_ORIGIN);
  if (!merged.includes(LABORATORIO_VIEW_TV_ORIGIN)) merged.push(LABORATORIO_VIEW_TV_ORIGIN);
  return merged;
}

/** Origens extras (ex.: app em outro domínio, Capacitor, tablet com URL absoluta em VITE_API_BASE). */
function parseCorsAllowedOrigins(): string[] {
  const extra = (process.env.CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const patio = parsePatioViewOrigins();
  const devDefaults =
    process.env.NODE_ENV !== "production"
      ? ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173", "http://127.0.0.1:5173"]
      : [];
  return [...new Set([...patio, ...extra, ...devDefaults])];
}

/** Assinatura do conteúdo do orçamento sem flags `approved` (aprovação do cliente não invalida verificação). */
function budgetContentWithoutApprovals(row: {
  card_name?: unknown;
  diagnosis?: unknown;
  observations?: unknown;
  services?: unknown;
  parts?: unknown;
}): string {
  const asText = (v: unknown): string => (v == null ? "" : String(v));
  const asOptionalText = (v: unknown): string | null => {
    const t = asText(v).trim();
    return t ? t : null;
  };
  const asOptionalNumber = (v: unknown): number | null => {
    if (v == null || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const services = (Array.isArray(row.services) ? row.services : []).map((item) => {
    if (!item || typeof item !== "object") {
      return {
        description: "",
        labor_hours: null,
        outsourced: false,
        suggested_value: null,
        lab_preset_id: null,
        pre_approved: false,
        source: null,
        line_observations: null,
      };
    }
    const s = item as Record<string, unknown>;
    const lineId =
      asOptionalText(s.line_id) ||
      (typeof s.id === "string" && String(s.id).trim().length >= 8
        ? String(s.id).trim()
        : null);
    return {
      ...(lineId ? { line_id: lineId } : {}),
      description: asText(s.description).trim(),
      labor_hours: asOptionalNumber(s.labor_hours),
      outsourced: s.outsourced === true,
      suggested_value: asOptionalNumber(s.suggested_value),
      lab_preset_id: asOptionalText(s.lab_preset_id),
      pre_approved: s.pre_approved === true,
      source: asOptionalText(s.source),
      line_observations: asOptionalText(s.line_observations),
    };
  });

  const parts = (Array.isArray(row.parts) ? row.parts : []).map((item) => {
    if (!item || typeof item !== "object") {
      return {
        description: "",
        quantity: "",
        fromStock: false,
        workshopPartId: null,
      };
    }
    const p = item as Record<string, unknown>;
    return {
      description: asText(p.description).trim(),
      quantity: asText(p.quantity).trim(),
      fromStock: p.fromStock === true,
      workshopPartId: asOptionalText(p.workshopPartId),
    };
  });

  return JSON.stringify({
    card_name: asOptionalText(row.card_name),
    diagnosis: asText(row.diagnosis),
    observations: asText(row.observations),
    services,
    parts,
  });
}

/** Impressão estável das decisões de aprovação por item (true/false/pendente). */
function budgetApprovalFingerprint(services: unknown, parts: unknown): string {
  const mark = (item: unknown): string => {
    if (!item || typeof item !== "object") return "_";
    const a = (item as { approved?: unknown }).approved;
    if (a === true) return "1";
    if (a === false) return "0";
    return "_";
  };
  const s = (Array.isArray(services) ? services : []).map(mark).join("");
  const p = (Array.isArray(parts) ? parts : []).map(mark).join("");
  return `s:${s}|p:${p}`;
}

function countBudgetApprovalDecisions(services: unknown, parts: unknown): {
  approvedItemsCount: number;
  rejectedItemsCount: number;
  pendingItemsCount: number;
  hasExplicitApprovalDecisions: boolean;
} {
  let approvedItemsCount = 0;
  let rejectedItemsCount = 0;
  let pendingItemsCount = 0;
  let hasExplicitApprovalDecisions = false;
  for (const row of [...(Array.isArray(services) ? services : []), ...(Array.isArray(parts) ? parts : [])]) {
    const r = row as { approved?: boolean };
    if (r?.approved === true) {
      approvedItemsCount += 1;
      hasExplicitApprovalDecisions = true;
    } else if (r?.approved === false) {
      rejectedItemsCount += 1;
      hasExplicitApprovalDecisions = true;
    } else if (row != null && typeof row === "object") {
      pendingItemsCount += 1;
    }
  }
  return {
    approvedItemsCount,
    rejectedItemsCount,
    pendingItemsCount,
    hasExplicitApprovalDecisions,
  };
}

export function createApiApp() {
  // No-op fora do modo homologação; em preview/homolog aborta se apontar para produção/IA.
  assertHomologationSafeOrThrow();

  function isMissingRelationError(msg: string | undefined | null): boolean {
    if (!msg) return false;
    return /does not exist|relation|Could not find the table|schema cache/i.test(msg);
  }

  const app = express();
  const WORKSHOP_ID = process.env.WORKSHOP_ID;
  const corsAllowedOrigins = parseCorsAllowedOrigins();
  app.use(express.json());

  /** Cache: colunas de verificação de orçamento (migration 20260605140000). */
  let budgetVerifiedColumnsAvailable: boolean | null = null;

  const BUDGET_ROW_SELECT_BASE =
    "id, service_order_id, card_name, diagnosis, services, parts, observations, created_at, updated_at";
  const BUDGET_VERIFY_SELECT_SUFFIX = ", verified_at, verified_by_name";
  const BUDGET_AGGREGATE_SELECT_BASE =
    "id, service_order_id, created_at, updated_at, diagnosis, services, parts, observations, card_name";

  function isMissingBudgetVerifyColumnError(message: string | undefined): boolean {
    if (!message) return false;
    return /verified_(at|by_name)/i.test(message) && /does not exist|column/i.test(message);
  }

  async function hasBudgetVerifyColumns(): Promise<boolean> {
    if (budgetVerifiedColumnsAvailable !== null) return budgetVerifiedColumnsAvailable;
    if (!supabaseAdmin) {
      budgetVerifiedColumnsAvailable = false;
      return false;
    }
    const { error } = await supabaseAdmin.from("budgets").select("verified_at").limit(1);
    if (error && isMissingBudgetVerifyColumnError(error.message)) {
      budgetVerifiedColumnsAvailable = false;
      console.warn(
        "[API] Colunas budgets.verified_at ausentes — aplique supabase/migrations/20260605140000_budgets_verification.sql no Supabase."
      );
      return false;
    }
    budgetVerifiedColumnsAvailable = true;
    return true;
  }

  async function budgetRowSelect(): Promise<string> {
    return (await hasBudgetVerifyColumns())
      ? BUDGET_ROW_SELECT_BASE + BUDGET_VERIFY_SELECT_SUFFIX
      : BUDGET_ROW_SELECT_BASE;
  }

  async function budgetAggregateSelect(): Promise<string> {
    return (await hasBudgetVerifyColumns())
      ? BUDGET_AGGREGATE_SELECT_BASE + BUDGET_VERIFY_SELECT_SUFFIX
      : BUDGET_AGGREGATE_SELECT_BASE;
  }

  function withBudgetVerifyDefaults<T extends Record<string, unknown>>(row: T): T {
    if ("verified_at" in row && "verified_by_name" in row) return row;
    return { ...row, verified_at: null, verified_by_name: null };
  }

  /** Atualiza `updated_at` na OS para disparar Realtime/SSE (ex.: após mudança só no Storage). */
  async function touchServiceOrderUpdatedAt(serviceOrderId: string): Promise<void> {
    if (!supabaseAdmin) return;
    const { error } = await supabaseAdmin
      .from("service_orders")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", serviceOrderId);
    if (error) console.warn("[API] touchServiceOrderUpdatedAt:", error.message);
  }

  /** Compartimentos (1..24) ocupados por OS de módulo ativas, exceto a OS informada. */
  async function occupiedBenchSlots(excludeId?: string | null): Promise<Set<number>> {
    const occupied = new Set<number>();
    if (!supabaseAdmin || !WORKSHOP_ID) return occupied;
    const { data, error } = await supabaseAdmin
      .from("service_orders")
      .select("id, bench_slot, status")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("order_type", "module")
      .not("bench_slot", "is", null)
      .neq("status", CANCELLED_STATUS);
    if (error) {
      console.warn("[API] occupiedBenchSlots:", error.message);
      return occupied;
    }
    for (const row of data ?? []) {
      const r = row as { id: string; bench_slot: number | null };
      if (excludeId && r.id === excludeId) continue;
      if (typeof r.bench_slot === "number") occupied.add(r.bench_slot);
    }
    return occupied;
  }

  /**
   * Compartimento da bancada (vaga fixa): mantém o slot atual se já atribuído;
   * senão primeiro livre entre 1..24. Null se fora da bancada ou lotada.
   */
  async function pickBenchSlotForStatus(
    status: string,
    currentSlot: number | null,
    excludeId?: string | null
  ): Promise<number | null> {
    if (!statusUsesBench(status)) return null;
    const normalized = normalizeBenchSlot(currentSlot);
    if (normalized != null) return normalized;
    const occupied = await occupiedBenchSlots(excludeId);
    return firstFreeBenchSlot(occupied);
  }

  /** Letras A–X ocupadas por OS de módulo ativas, exceto a OS informada. */
  async function occupiedOficinaShelves(excludeId?: string | null): Promise<Set<string>> {
    const occupied = new Set<string>();
    if (!supabaseAdmin || !WORKSHOP_ID) return occupied;
    const { data, error } = await supabaseAdmin
      .from("service_orders")
      .select("id, oficina_shelf, status")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("order_type", "module")
      .not("oficina_shelf", "is", null)
      .neq("status", CANCELLED_STATUS);
    if (error) {
      // Coluna pode não existir ainda no projeto remoto
      if (!/oficina_shelf/i.test(error.message || "")) {
        console.warn("[API] occupiedOficinaShelves:", error.message);
      }
      return occupied;
    }
    for (const row of data ?? []) {
      const r = row as { id: string; oficina_shelf: string | null };
      if (excludeId && r.id === excludeId) continue;
      const letter = normalizeOficinaShelf(r.oficina_shelf);
      if (letter) occupied.add(letter);
    }
    return occupied;
  }

  /**
   * Flag de localização Oficina (*): mantém a atual se válida; senão atribui a flag.
   */
  async function pickOficinaShelfForStatus(
    status: string,
    currentLetter: string | null,
    _excludeId?: string | null
  ): Promise<string | null> {
    if (!statusUsesOficinaShelf(status)) return null;
    const normalized = normalizeOficinaShelf(currentLetter);
    if (normalized != null) return normalized;
    return firstFreeOficinaShelf();
  }

  /**
   * Atribui compartimentos a OS na fila (bench_queued_at), em ordem FIFO,
   * quando qualquer vaga 1..24 liberar.
   */
  async function processIntakeBenchQueue(): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    const occupied = await occupiedBenchSlots();
    const maxPasses = 32;
    for (let pass = 0; pass < maxPasses; pass++) {
      const freeSlot = firstFreeBenchSlot(occupied);
      if (freeSlot == null) break;

      const { data: next, error: fetchErr } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("order_type", "module")
        .neq("status", CANCELLED_STATUS)
        .is("bench_slot", null)
        .not("bench_queued_at", "is", null)
        .order("bench_queued_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (fetchErr) {
        console.warn("[API] processIntakeBenchQueue fetch:", fetchErr.message);
        break;
      }
      if (!next?.id) break;

      const now = new Date().toISOString();
      const { error: updErr } = await supabaseAdmin
        .from("service_orders")
        .update({
          bench_slot: freeSlot,
          bench_slot_at: now,
          bench_queued_at: null,
          updated_at: now,
        })
        .eq("id", next.id)
        .eq("workshop_id", WORKSHOP_ID);

      if (updErr) {
        console.warn("[API] processIntakeBenchQueue assign:", updErr.message);
        break;
      }
      occupied.add(freeSlot);
    }
  }

  /**
   * Ao criar OS de módulo: localização Oficina (flag) + compartimento 1–24
   * (mesma numeração da bancada do laboratório). Se a bancada estiver cheia,
   * entra sem vaga (sem fila — a peça já está na oficina).
   */
  async function benchFieldsForNewModule(status: string): Promise<{
    bench_slot: number | null;
    bench_slot_at: string | null;
    bench_queued_at: string | null;
    oficina_shelf: string | null;
  }> {
    if (!statusUsesBench(status) && !statusUsesOficinaShelf(status)) {
      return {
        bench_slot: null,
        bench_slot_at: null,
        bench_queued_at: null,
        oficina_shelf: null,
      };
    }
    const statusForPick = statusUsesOficinaShelf(status) ? status : "AGUARDANDO_AVALIACAO";
    const oficinaFlag = await pickOficinaShelfForStatus(statusForPick, null, null);
    const slot = await pickBenchSlotForStatus(statusForPick, null, null);
    const now = new Date().toISOString();
    return {
      bench_slot: slot,
      bench_slot_at: slot != null ? now : null,
      bench_queued_at: null,
      oficina_shelf: oficinaFlag,
    };
  }

  async function insertLocationMove(opts: {
    serviceOrderId: string;
    direction: "saida" | "retorno";
    fromKind: string;
    fromValue: string | null;
    toKind: string;
    toValue: string | null;
    actorName?: string | null;
    actorUserId?: string | null;
  }): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    const { error } = await supabaseAdmin.from("service_order_location_moves").insert({
      workshop_id: WORKSHOP_ID,
      service_order_id: opts.serviceOrderId,
      direction: opts.direction,
      from_kind: opts.fromKind,
      from_value: opts.fromValue,
      to_kind: opts.toKind,
      to_value: opts.toValue,
      actor_name: opts.actorName ?? null,
      actor_user_id: opts.actorUserId ?? null,
    });
    if (error && !/does not exist|schema cache/i.test(error.message || "")) {
      console.warn("[API] insertLocationMove:", error.message);
    }
  }

  function reqOrderId(req: express.Request): string {
    const raw = req.params.id;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0] ?? "";
    return "";
  }

  /**
   * Chave segura para Supabase Storage (object path). Acentos, parênteses e caracteres especiais
   * causam "Invalid key"; alinhar com PATCH .../photos/rename.
   */
  function sanitizeVehiclePhotoFileName(originalName: string): string {
    let s = String(originalName || "").trim() || "arquivo";
    s = s
      .normalize("NFD")
      .replace(/\p{M}/gu, "");
    s = s.replace(/[/\\]/g, "_").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
    // Storage rejeita espaços e vários símbolos — manter só chave segura.
    s = s.replace(/[^\w.-]/g, "_");
    s = s.replace(/_+/g, "_");
    s = s.replace(/^[\s._]+|[\s._]+$/g, "");
    return s || "arquivo";
  }

  function isDiagnosticAuthorizationSignatureFileName(name: string): boolean {
    return /AUTORIZACAO_DIAGNOSTICO/i.test(String(name || ""));
  }

  const SERVICE_ORDER_PHOTO_MAX_BYTES = 20 * 1024 * 1024;

  function resolveServiceOrderPhotoContentType(fileName: string, rawType?: unknown): string | null {
    return acceptedServiceOrderPhotoContentType(fileName, rawType);
  }

  async function assertServiceOrderInWorkshop(serviceOrderId: string): Promise<boolean> {
    if (!supabaseAdmin || !WORKSHOP_ID || !serviceOrderId) return false;
    const { data: serviceOrder, error } = await supabaseAdmin
      .from("service_orders")
      .select("id, workshop_id")
      .eq("id", serviceOrderId)
      .single();
    return !error && !!serviceOrder && serviceOrder.workshop_id === WORKSHOP_ID;
  }

  /** Corpo JSON já parseado pelo Express ou ainda como string/Buffer (Vercel com bodyParser desligado). */
  function parseRequestJsonBody(req: express.Request): Record<string, unknown> {
    const body = req.body;
    if (body && typeof body === "object" && !Buffer.isBuffer(body)) {
      return body as Record<string, unknown>;
    }
    if (typeof body === "string" && body.trim()) {
      try {
        return JSON.parse(body) as Record<string, unknown>;
      } catch {
        return {};
      }
    }
    if (Buffer.isBuffer(body)) {
      try {
        return JSON.parse(body.toString("utf8")) as Record<string, unknown>;
      } catch {
        return {};
      }
    }
    return {};
  }

  function serviceOrderPhotoFolderPath(serviceOrderId: string): string {
    return `${WORKSHOP_ID}/${serviceOrderId}`;
  }

  function assertServiceOrderPhotoPath(serviceOrderId: string, objectPath: string): boolean {
    return isSafeServiceOrderPhotoPath(WORKSHOP_ID || "", serviceOrderId, objectPath);
  }

  type ServiceOrderPhotoListItem = { url: string; name: string; path: string };

  function labServiceLinksIncludeOrder(links: unknown, laboratoryOrderId: string): boolean {
    if (!Array.isArray(links) || !laboratoryOrderId) return false;
    return links.some((row) => {
      if (!row || typeof row !== "object") return false;
      const id = (row as { laboratoryOrderId?: unknown }).laboratoryOrderId;
      return typeof id === "string" && id === laboratoryOrderId;
    });
  }

  async function listServiceOrderStoragePhotos(serviceOrderId: string): Promise<ServiceOrderPhotoListItem[]> {
    if (!supabaseAdmin || !WORKSHOP_ID || !serviceOrderId) return [];
    const folderPath = serviceOrderPhotoFolderPath(serviceOrderId);
    const bucket = VEHICLE_PHOTOS_BUCKET;
    const { data: files, error } = await supabaseAdmin.storage.from(bucket).list(folderPath, { limit: 100 });
    if (error) {
      console.error("[API] Erro ao listar fotos:", error);
      return [];
    }
    return (files || [])
      .filter((f) => f.name && !f.name.endsWith("/"))
      .filter((f) => !isDiagnosticAuthorizationSignatureFileName(f.name))
      .map((f) => {
        const pathInBucket = `${folderPath}/${f.name}`;
        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
        return { url: publicUrl, name: f.name, path: pathInBucket };
      });
  }

  const SO_PHOTO_FOLDER_ENTRADA_SLUG = "entrada";
  const SO_PHOTO_FOLDER_ENTRADA_NAME = "Entrada do veículo";
  const SO_PHOTO_FOLDER_OUTRAS_SLUG = "outras";
  /** Álbum principal (legado: "Outras fotos"). */
  const SO_PHOTO_FOLDER_OUTRAS_NAME = "Biblioteca";
  const SO_PHOTO_FOLDER_OUTRAS_LEGACY_NAMES = ["Outras fotos", "outras fotos"];
  const SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG = "sem-conserto";
  const SO_PHOTO_FOLDER_SEM_CONSERTO_NAME = "Sem conserto";

  function isServiceOrderImageFileName(name: string): boolean {
    return /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(String(name || ""));
  }

  function isEntradaIntakePhotoFileName(name: string): boolean {
    // Storage grava como `{timestamp}_entrada_{osId}_…jpg` (upload-init) ou `entrada_…` (legado).
    const base = String(name || "").trim().split("/").pop() || "";
    return /(^|_)entrada_/i.test(base);
  }

  function isSemConsertoPhotoFileName(name: string): boolean {
    const base = String(name || "").trim().split("/").pop() || "";
    return /(^|_)sem_conserto_/i.test(base) || /(^|_)sem-conserto_/i.test(base);
  }

  type ServiceOrderPhotoFolderRow = {
    id: string;
    workshop_id: string;
    service_order_id: string;
    name: string;
    slug: string | null;
    is_system: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
  };

  type ServiceOrderPhotoItemRow = {
    id: string;
    workshop_id: string;
    service_order_id: string;
    folder_id: string;
    storage_path: string;
    file_name: string;
    kind: string;
    created_at: string;
  };

  async function insertServiceOrderPhotoFolder(params: {
    serviceOrderId: string;
    name: string;
    slug?: string | null;
    isSystem?: boolean;
    sortOrder?: number;
  }): Promise<ServiceOrderPhotoFolderRow | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const name = String(params.name || "").trim().replace(/\s+/g, " ");
    if (!name) return null;
    const { data, error } = await supabaseAdmin
      .from("service_order_photo_folders")
      .insert({
        workshop_id: WORKSHOP_ID,
        service_order_id: params.serviceOrderId,
        name,
        slug: params.slug ?? null,
        is_system: !!params.isSystem,
        sort_order: params.sortOrder ?? 100,
      })
      .select("*")
      .single();
    if (error) {
      console.error("[API] insertServiceOrderPhotoFolder:", error.message);
      return null;
    }
    return data as ServiceOrderPhotoFolderRow;
  }

  async function getOrCreateNamedPhotoFolder(params: {
    serviceOrderId: string;
    name: string;
    slug: string;
    isSystem: boolean;
    sortOrder: number;
  }): Promise<ServiceOrderPhotoFolderRow | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const { data: bySlug } = await supabaseAdmin
      .from("service_order_photo_folders")
      .select("*")
      .eq("service_order_id", params.serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .eq("slug", params.slug)
      .maybeSingle();
    if (bySlug) {
      const row = bySlug as ServiceOrderPhotoFolderRow;
      if (row.name !== params.name) {
        await supabaseAdmin
          .from("service_order_photo_folders")
          .update({
            name: params.name,
            is_system: params.isSystem || row.is_system,
            sort_order: params.sortOrder,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
        return {
          ...row,
          name: params.name,
          is_system: params.isSystem || row.is_system,
          sort_order: params.sortOrder,
        };
      }
      return row;
    }

    const { data: byName } = await supabaseAdmin
      .from("service_order_photo_folders")
      .select("*")
      .eq("service_order_id", params.serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .ilike("name", params.name)
      .maybeSingle();
    if (byName) {
      if (!(byName as ServiceOrderPhotoFolderRow).slug) {
        await supabaseAdmin
          .from("service_order_photo_folders")
          .update({
            slug: params.slug,
            is_system: params.isSystem || (byName as ServiceOrderPhotoFolderRow).is_system,
            sort_order: params.sortOrder,
            updated_at: new Date().toISOString(),
          })
          .eq("id", (byName as ServiceOrderPhotoFolderRow).id);
      }
      return {
        ...(byName as ServiceOrderPhotoFolderRow),
        slug: params.slug,
        is_system: params.isSystem || (byName as ServiceOrderPhotoFolderRow).is_system,
        sort_order: params.sortOrder,
      };
    }

    // Migra nome legado "Outras fotos" → "Biblioteca" (mesmo slug).
    if (params.slug === SO_PHOTO_FOLDER_OUTRAS_SLUG) {
      for (const legacy of SO_PHOTO_FOLDER_OUTRAS_LEGACY_NAMES) {
        const { data: legacyRow } = await supabaseAdmin
          .from("service_order_photo_folders")
          .select("*")
          .eq("service_order_id", params.serviceOrderId)
          .eq("workshop_id", WORKSHOP_ID)
          .ilike("name", legacy)
          .maybeSingle();
        if (legacyRow) {
          const row = legacyRow as ServiceOrderPhotoFolderRow;
          await supabaseAdmin
            .from("service_order_photo_folders")
            .update({
              name: params.name,
              slug: params.slug,
              is_system: params.isSystem || row.is_system,
              sort_order: params.sortOrder,
              updated_at: new Date().toISOString(),
            })
            .eq("id", row.id);
          return {
            ...row,
            name: params.name,
            slug: params.slug,
            is_system: params.isSystem || row.is_system,
            sort_order: params.sortOrder,
          };
        }
      }
    }

    return insertServiceOrderPhotoFolder({
      serviceOrderId: params.serviceOrderId,
      name: params.name,
      slug: params.slug,
      isSystem: params.isSystem,
      sortOrder: params.sortOrder,
    });
  }

  /** Resolve pasta por slug conhecido, criando se ainda não existir (ex.: sem-conserto). */
  async function resolvePhotoFolderIdForSlug(
    serviceOrderId: string,
    slugRaw: string
  ): Promise<string> {
    const slug = String(slugRaw || "").trim();
    if (!slug || !serviceOrderId) return "";

    const synced = await ensureAndSyncServiceOrderPhotoFolders(serviceOrderId);
    const existing = synced.folders.find((f) => f.slug === slug);
    if (existing?.id) return existing.id;

    if (slug === SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG) {
      const folder = await getOrCreateNamedPhotoFolder({
        serviceOrderId,
        name: SO_PHOTO_FOLDER_SEM_CONSERTO_NAME,
        slug: SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG,
        isSystem: true,
        sortOrder: 40,
      });
      return folder?.id || "";
    }
    if (slug === SO_PHOTO_FOLDER_ENTRADA_SLUG) {
      const folder = await getOrCreateNamedPhotoFolder({
        serviceOrderId,
        name: SO_PHOTO_FOLDER_ENTRADA_NAME,
        slug: SO_PHOTO_FOLDER_ENTRADA_SLUG,
        isSystem: true,
        sortOrder: 0,
      });
      return folder?.id || "";
    }
    if (slug === SO_PHOTO_FOLDER_OUTRAS_SLUG) {
      const folder = await getOrCreateNamedPhotoFolder({
        serviceOrderId,
        name: SO_PHOTO_FOLDER_OUTRAS_NAME,
        slug: SO_PHOTO_FOLDER_OUTRAS_SLUG,
        isSystem: false,
        sortOrder: 50,
      });
      return folder?.id || "";
    }
    return "";
  }

  async function upsertServiceOrderPhotoItem(params: {
    serviceOrderId: string;
    folderId: string;
    storagePath: string;
    fileName: string;
    kind?: "photo" | "document";
  }): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    const { error } = await supabaseAdmin.from("service_order_photo_items").upsert(
      {
        workshop_id: WORKSHOP_ID,
        service_order_id: params.serviceOrderId,
        folder_id: params.folderId,
        storage_path: params.storagePath,
        file_name: params.fileName,
        kind: params.kind ?? "photo",
      },
      { onConflict: "service_order_id,storage_path" }
    );
    if (error) {
      console.error("[API] upsertServiceOrderPhotoItem:", error.message);
    }
  }

  async function removeServiceOrderPhotoItemByPath(
    serviceOrderId: string,
    storagePath: string
  ): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    await supabaseAdmin
      .from("service_order_photo_items")
      .delete()
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .eq("storage_path", storagePath);
  }

  async function updateServiceOrderPhotoItemPath(
    serviceOrderId: string,
    oldPath: string,
    newPath: string,
    newFileName: string
  ): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    await supabaseAdmin
      .from("service_order_photo_items")
      .update({ storage_path: newPath, file_name: newFileName })
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .eq("storage_path", oldPath);
  }

  /** Garante pasta de sistema + sincroniza fotos órfãs do Storage para pastas. */
  async function ensureAndSyncServiceOrderPhotoFolders(serviceOrderId: string): Promise<{
    folders: ServiceOrderPhotoFolderRow[];
    items: ServiceOrderPhotoItemRow[];
  }> {
    if (!supabaseAdmin || !WORKSHOP_ID || !serviceOrderId) {
      return { folders: [], items: [] };
    }

    const entrada = await getOrCreateNamedPhotoFolder({
      serviceOrderId,
      name: SO_PHOTO_FOLDER_ENTRADA_NAME,
      slug: SO_PHOTO_FOLDER_ENTRADA_SLUG,
      isSystem: true,
      sortOrder: 0,
    });

    const storagePhotos = await listServiceOrderStoragePhotos(serviceOrderId);
    const imageFiles = storagePhotos.filter((p) => isServiceOrderImageFileName(p.name));

    const { data: existingItems, error: itemsErr } = await supabaseAdmin
      .from("service_order_photo_items")
      .select("*")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID);
    if (itemsErr) {
      console.error("[API] list photo items:", itemsErr.message);
    }
    const itemsByPath = new Map(
      ((existingItems ?? []) as ServiceOrderPhotoItemRow[]).map((row) => [row.storage_path, row])
    );

    const orphanImages = imageFiles.filter((p) => !itemsByPath.has(p.path));
    const needsSemConserto = orphanImages.some((p) => isSemConsertoPhotoFileName(p.name));
    const needsOutras = orphanImages.some(
      (p) => !isEntradaIntakePhotoFileName(p.name) && !isSemConsertoPhotoFileName(p.name)
    );

    let semConserto: ServiceOrderPhotoFolderRow | null = null;
    if (needsSemConserto) {
      semConserto = await getOrCreateNamedPhotoFolder({
        serviceOrderId,
        name: SO_PHOTO_FOLDER_SEM_CONSERTO_NAME,
        slug: SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG,
        isSystem: true,
        sortOrder: 40,
      });
    }

    let outras: ServiceOrderPhotoFolderRow | null = null;
    if (needsOutras) {
      outras = await getOrCreateNamedPhotoFolder({
        serviceOrderId,
        name: SO_PHOTO_FOLDER_OUTRAS_NAME,
        slug: SO_PHOTO_FOLDER_OUTRAS_SLUG,
        isSystem: false,
        sortOrder: 50,
      });
    }

    for (const photo of orphanImages) {
      let targetFolderId: string | undefined;
      if (isEntradaIntakePhotoFileName(photo.name) && entrada) {
        targetFolderId = entrada.id;
      } else if (isSemConsertoPhotoFileName(photo.name) && semConserto) {
        targetFolderId = semConserto.id;
      } else {
        targetFolderId = outras?.id || entrada?.id;
      }
      if (!targetFolderId) continue;
      await upsertServiceOrderPhotoItem({
        serviceOrderId,
        folderId: targetFolderId,
        storagePath: photo.path,
        fileName: photo.name,
        kind: "photo",
      });
    }

    const storagePaths = new Set(storagePhotos.map((p) => p.path));

    // Corrige itens já cadastrados com o prefixo `{timestamp}_entrada_…` que
    // antes caíam em "Outras fotos" / pasta errada.
    if (entrada) {
      const entradaFolderId = entrada.id;
      for (const row of (existingItems ?? []) as ServiceOrderPhotoItemRow[]) {
        if (!storagePaths.has(row.storage_path)) continue;
        if (!isEntradaIntakePhotoFileName(row.file_name)) continue;
        if (row.folder_id === entradaFolderId) continue;
        await upsertServiceOrderPhotoItem({
          serviceOrderId,
          folderId: entradaFolderId,
          storagePath: row.storage_path,
          fileName: row.file_name,
          kind: "photo",
        });
      }
    }

    // Migra fotos de “Sem conserto” que caíram na Biblioteca (slug inexistente no upload).
    const hasSemConsertoCandidates = ((existingItems ?? []) as ServiceOrderPhotoItemRow[]).some(
      (row) =>
        storagePaths.has(row.storage_path) &&
        isSemConsertoPhotoFileName(row.file_name) &&
        (!semConserto || row.folder_id !== semConserto.id)
    );
    if (hasSemConsertoCandidates) {
      const semConsertoFolder =
        semConserto ||
        (await getOrCreateNamedPhotoFolder({
          serviceOrderId,
          name: SO_PHOTO_FOLDER_SEM_CONSERTO_NAME,
          slug: SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG,
          isSystem: true,
          sortOrder: 40,
        }));
      if (semConsertoFolder) {
        const semConsertoFolderId = semConsertoFolder.id;
        for (const row of (existingItems ?? []) as ServiceOrderPhotoItemRow[]) {
          if (!storagePaths.has(row.storage_path)) continue;
          if (!isSemConsertoPhotoFileName(row.file_name)) continue;
          if (row.folder_id === semConsertoFolderId) continue;
          await upsertServiceOrderPhotoItem({
            serviceOrderId,
            folderId: semConsertoFolderId,
            storagePath: row.storage_path,
            fileName: row.file_name,
            kind: "photo",
          });
        }
      }
    }

    // Remove metadados de paths que sumiram do Storage
    for (const row of (existingItems ?? []) as ServiceOrderPhotoItemRow[]) {
      if (!storagePaths.has(row.storage_path)) {
        await removeServiceOrderPhotoItemByPath(serviceOrderId, row.storage_path);
      }
    }

    const { data: folders } = await supabaseAdmin
      .from("service_order_photo_folders")
      .select("*")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    const { data: items } = await supabaseAdmin
      .from("service_order_photo_items")
      .select("*")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("created_at", { ascending: false });

    return {
      folders: (folders ?? []) as ServiceOrderPhotoFolderRow[],
      items: (items ?? []) as ServiceOrderPhotoItemRow[],
    };
  }

  function publicUrlForStoragePath(storagePath: string): string {
    if (!supabaseAdmin) return "";
    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from(VEHICLE_PHOTOS_BUCKET).getPublicUrl(storagePath);
    return publicUrl;
  }

  function serializePhotoFoldersPayload(
    folders: ServiceOrderPhotoFolderRow[],
    items: ServiceOrderPhotoItemRow[]
  ) {
    const photosOnly = items.filter((i) => i.kind === "photo" || isServiceOrderImageFileName(i.file_name));
    return folders.map((folder) => {
      const folderPhotos = photosOnly.filter((i) => i.folder_id === folder.id);
      const photos = folderPhotos.map((p) => ({
        id: p.id,
        url: publicUrlForStoragePath(p.storage_path),
        name: p.file_name,
        path: p.storage_path,
        createdAt: p.created_at,
      }));
      return {
        id: folder.id,
        name: folder.name,
        slug: folder.slug,
        isSystem: folder.is_system,
        sortOrder: folder.sort_order,
        photoCount: photos.length,
        coverUrls: photos.slice(0, 4).map((p) => p.url),
        photos,
        createdAt: folder.created_at,
      };
    });
  }

  async function findSourcePatioOrderForLabModule(labOrderId: string): Promise<{
    id: string;
    os_number: number | null;
    customer_id: string | null;
  } | null> {
    if (!supabaseAdmin || !WORKSHOP_ID || !labOrderId) return null;
    const { data: lab, error: labErr } = await supabaseAdmin
      .from("service_orders")
      .select("id, customer_id, order_type")
      .eq("id", labOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (labErr || !lab || String(lab.order_type ?? "") !== "module") return null;

    let query = supabaseAdmin
      .from("service_orders")
      .select("id, os_number, customer_id, lab_service_links")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("order_type", "vehicle");
    if (lab.customer_id) {
      query = query.eq("customer_id", lab.customer_id);
    }
    const { data: rows, error } = await query;
    if (error) {
      console.warn("[API] findSourcePatioOrderForLabModule:", error.message);
      return null;
    }
    const match = (rows ?? []).find((row) =>
      labServiceLinksIncludeOrder((row as { lab_service_links?: unknown }).lab_service_links, labOrderId)
    ) as { id: string; os_number: number | null; customer_id: string | null } | undefined;
    return match ?? null;
  }

  // CORS: TV (Patio-View), CORS_ALLOWED_ORIGINS e dev — necessário se o front chama API em outro host (VITE_API_BASE).
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (typeof origin === "string" && corsAllowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    } else if (corsAllowedOrigins.length === 1 && origin === undefined) {
      res.setHeader("Access-Control-Allow-Origin", corsAllowedOrigins[0]);
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With, Accept, Accept-Language, X-Admin-Password, X-Device-Id"
    );
    res.setHeader("Access-Control-Max-Age", "86400");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  /**
   * Rotas públicas (sem token de sessão):
   * - healthcheck e login (emite o token);
   * Todo o resto exige um token de sessão válido (staff logado).
   */
  function isPublicApiRoute(method: string, urlPath: string): boolean {
    if (urlPath === "/api/health") return true;
    if (urlPath === "/api/auth/login" && method === "POST") return true;
    // RDA Fase 0: health introspectivo (sem IA / sem dados).
    if (method === "GET" && urlPath === "/api/rda/health") return true;
    // RDA Fase 5: Vercel/pg cron — sem sessão; a rota exige CRON_SECRET ou RDA_PROACTIVE_SCAN_SECRET.
    if (
      (method === "GET" || method === "POST") &&
      urlPath === "/api/rda/proactive/scan/cron"
    ) {
      return true;
    }
    // RDA Fase 6: tick de prazos — sem sessão; a rota exige CRON_SECRET / secret / gestão.
    if (
      (method === "GET" || method === "POST") &&
      urlPath === "/api/rda/productivity/deadlines/tick"
    ) {
      return true;
    }
    // Painel TV HTML (cronômetro vermelho) — sem login; dados vêm de /api/service-orders.
    if (method === "GET" && urlPath === "/api/tv/display") return true;
    if (method === "GET" && urlPath === "/api/tv/live-preview") return true;
    if (method === "GET" && urlPath === "/api/tv/heic-preview") return true;
    if (
      method === "GET" &&
      (urlPath === "/api/tv/live-upstream/tv/playlist" || urlPath === "/api/tv/live-upstream/service-orders")
    ) {
      return true;
    }
    return false;
  }

  /**
   * Rotas de leitura usadas pelos painéis de TV (Patio-View / Laboratorio-View),
   * que rodam sem login. Apenas GET e somente o necessário para o quadro + playlist.
   */
  const TV_API_TOKEN = (process.env.TV_API_TOKEN || "").trim();
  function isTvReadRoute(method: string, urlPath: string): boolean {
    if (method !== "GET") return false;
    return (
      urlPath === "/api/tv/playlist" ||
      urlPath === "/api/tv/display" ||
      urlPath === "/api/tv/live-preview" ||
      urlPath === "/api/tv/heic-preview" ||
      urlPath === "/api/tv/live-upstream/tv/playlist" ||
      urlPath === "/api/tv/live-upstream/service-orders" ||
      urlPath === "/api/service-orders"
    );
  }

  async function isDeviceBlocked(deviceId: string): Promise<DeviceBlockResult> {
    if (!deviceId) return "clear";
    // Sem Supabase (dev / Cloud Agent): não há cadastro de bloqueios — não impede a Gerência.
    if (!supabaseAdmin || !WORKSHOP_ID) return "clear";
    try {
      const { data, error } = await supabaseAdmin
        .from("workshop_blocked_devices")
        .select("id")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("device_id", deviceId)
        .maybeSingle();
      if (error) return "blocked_devices_read";
      return data?.id ? "blocked" : "clear";
    } catch {
      return "blocked_devices_read";
    }
  }

  /**
   * Cada requisição protegida relê a sessão e o bloqueio do aparelho.
   * Token sem sid é recusado: quem ainda tiver um token antigo de até 12h faz login de novo.
   * Falha de consulta não libera a sessão e não grava revoked_at.
   * O mesmo aparelho não é consultado duas vezes nesta requisição.
   * Não há janela em que uma sessão revogada continue autorizada.
   */
  async function enforceDeviceSession(
    req: express.Request,
    auth: SessionPayload
  ): Promise<SessionGate> {
    const blockMemo = new Map<string, DeviceBlockResult>();
    const blockStatus = async (id: string): Promise<DeviceBlockResult> => {
      const known = blockMemo.get(id);
      if (known) return known;
      const status = await isDeviceBlocked(id);
      blockMemo.set(id, status);
      return status;
    };

    const headerDeviceId = deviceIdFromReq(req);
    const deviceId = (auth.did || headerDeviceId || "").trim();
    if (deviceId) {
      const block = await blockStatus(deviceId);
      if (block === "blocked") return "blocked";
      if (block !== "clear") return block;
    }

    const sid = typeof auth.sid === "string" ? auth.sid.trim() : "";
    if (!sid) return "invalid";
    if (revokedSessionIds.has(sid)) return "revoked";
    // Fallback Gerência sem Supabase: token assinado basta (sem tabela de sessões).
    if (!supabaseAdmin || !WORKSHOP_ID) return "ok";

    try {
      const { data, error } = await supabaseAdmin
        .from("workshop_device_sessions")
        .select("id, device_id, revoked_at")
        .eq("id", sid)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (error) return "device_session_read";
      if (!data || data.revoked_at) {
        rememberRevokedSession(sid);
        return "revoked";
      }
      if (revokedSessionIds.has(sid)) return "revoked";
      const sessionDevice = String(data.device_id || "").trim();
      if (sessionDevice) {
        const block = await blockStatus(sessionDevice);
        if (block !== "clear") return block === "blocked" ? "blocked" : block;
      }
      if (revokedSessionIds.has(sid)) return "revoked";
      return "ok";
    } catch {
      return "device_session_read";
    }
  }

  async function revokeOtherDeviceSessions(input: {
    role: "admin" | "user";
    userId?: string | null;
    keepSessionId?: string | null;
  }): Promise<boolean> {
    if (!supabaseAdmin || !WORKSHOP_ID) return false;
    if (input.role === "user" && !input.userId) return false;
    const nowIso = new Date().toISOString();
    let query = supabaseAdmin
      .from("workshop_device_sessions")
      .update({ revoked_at: nowIso })
      .eq("workshop_id", WORKSHOP_ID)
      .eq("role", input.role)
      .is("revoked_at", null);
    if (input.role === "user" && input.userId) query = query.eq("user_id", input.userId);
    if (input.keepSessionId) query = query.neq("id", input.keepSessionId);
    const { data, error } = await query.select("id");
    if (error) {
      console.error("[auth] Não foi possível revogar as outras sessões.");
      return false;
    }
    for (const row of data || []) {
      rememberRevokedSession(String((row as { id?: string }).id || ""));
    }
    return true;
  }

  async function touchDeviceSession(
    sid: string,
    deviceInfo?: { platform?: string; osName?: string; deviceModel?: string; userAgent?: string } | null
  ): Promise<void> {
    if (!sid || !supabaseAdmin || !WORKSHOP_ID) return;
    const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
    if (deviceInfo) {
      if (deviceInfo.platform) patch.platform = deviceInfo.platform;
      if (deviceInfo.osName) patch.os_name = deviceInfo.osName;
      if (deviceInfo.deviceModel) patch.device_model = deviceInfo.deviceModel;
      if (deviceInfo.userAgent) patch.user_agent = deviceInfo.userAgent.slice(0, 512);
    }
    try {
      const { error } = await supabaseAdmin
        .from("workshop_device_sessions")
        .update(patch)
        .eq("id", sid)
        .eq("workshop_id", WORKSHOP_ID)
        .is("revoked_at", null);
      if (error && (deviceInfo?.osName || deviceInfo?.deviceModel)) {
        // Colunas novas ainda ausentes: atualiza só last_seen (+ platform/ua).
        await supabaseAdmin
          .from("workshop_device_sessions")
          .update({
            last_seen_at: patch.last_seen_at,
            ...(deviceInfo.platform ? { platform: deviceInfo.platform } : {}),
            ...(deviceInfo.userAgent ? { user_agent: deviceInfo.userAgent.slice(0, 512) } : {}),
          })
          .eq("id", sid)
          .eq("workshop_id", WORKSHOP_ID)
          .is("revoked_at", null);
      }
    } catch {
      /* ignore */
    }
  }

  async function requestHasFullAccess(req: express.Request): Promise<boolean> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return false;
    if (auth.r === "admin") return true;
    if (auth.r !== "user" || !auth.u || !supabaseAdmin || !WORKSHOP_ID) return false;
    const { data: me } = await supabaseAdmin
      .from("workshop_system_users")
      .select("permissions")
      .eq("id", auth.u)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    return !!(me?.permissions as Record<string, boolean> | null)?.full_access;
  }

  /** Gerência, full_access ou access_radar_qualidade — dados confidenciais da equipe. */
  async function requestCanAccessQualityRadar(req: express.Request): Promise<boolean> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return false;
    if (auth.r === "admin") return canAccessQualityRadar({ role: "admin" });
    if (auth.r !== "user" || !auth.u || !supabaseAdmin || !WORKSHOP_ID) return false;
    const { data: me } = await supabaseAdmin
      .from("workshop_system_users")
      .select("permissions")
      .eq("id", auth.u)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    const perms = (me?.permissions as Record<string, boolean> | null) || {};
    return canAccessQualityRadar({
      role: "user",
      userId: auth.u,
      permissions: perms,
    });
  }

  async function createDeviceSessionRow(params: {
    sessionId: string;
    deviceId: string;
    role: "admin" | "user";
    userId?: string | null;
    username?: string | null;
    displayName?: string | null;
    userAgent?: string | null;
    ipAddress?: string | null;
    platform?: string | null;
    osName?: string | null;
    deviceModel?: string | null;
  }): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID || !params.deviceId) return;
    const ua = (params.userAgent || "").slice(0, 512);
    const parsed = parseDeviceIdentityFromUserAgent(ua);
    try {
      await supabaseAdmin.from("workshop_device_sessions").insert({
        id: params.sessionId,
        workshop_id: WORKSHOP_ID,
        device_id: params.deviceId,
        role: params.role,
        user_id: params.userId || null,
        username: params.username || null,
        display_name: params.displayName || null,
        user_agent: ua || null,
        platform: params.platform || parsed.platform,
        os_name: params.osName || parsed.osName,
        device_model: params.deviceModel || parsed.deviceModel,
        ip_address: params.ipAddress || null,
        created_at: new Date().toISOString(),
        last_seen_at: new Date().toISOString(),
        revoked_at: null,
      });
    } catch (err) {
      // Fallback se a migration de os_name/device_model ainda não rodou.
      try {
        await supabaseAdmin.from("workshop_device_sessions").insert({
          id: params.sessionId,
          workshop_id: WORKSHOP_ID,
          device_id: params.deviceId,
          role: params.role,
          user_id: params.userId || null,
          username: params.username || null,
          display_name: params.displayName || null,
          user_agent: ua || null,
          platform: params.platform || parsed.platform,
          ip_address: params.ipAddress || null,
          created_at: new Date().toISOString(),
          last_seen_at: new Date().toISOString(),
          revoked_at: null,
        });
      } catch (err2) {
        console.warn("[API] Não foi possível registrar sessão de dispositivo:", err2 || err);
      }
    }
  }

  app.use(async (req, res, next) => {
    const urlPath = (req.path || req.url || "").split("?")[0];
    // Só protegemos a API; assets/SPA passam direto.
    if (!urlPath.startsWith("/api/")) return next();
    if (isPublicApiRoute(req.method, urlPath)) return next();

    const bearer = getBearerToken(req);

    // 1) Sessão de staff (token HMAC do login) — acesso pleno.
    const inspected = inspectSessionToken(bearer);
    const auth = sessionPayloadForGate(inspected);
    if (auth) {
      const gate = await enforceDeviceSession(req, auth);
      const auditActor = auth.r === "user" ? auth.u || null : null;
      const auditSession = auth.sid || null;
      const auditDevice = auth.did || deviceIdFromReq(req) || null;
      if (gate === "invalid") {
        await auditFromReq(req, {
          eventType: "session_invalid",
          outcome: "denied",
          actorUserId: auditActor,
          sessionId: auditSession,
          deviceId: auditDevice,
          metadata: { area: "login", reason: "missing_sid" },
        });
        return res.status(401).json({
          error: "Sessão inválida ou expirada. Faça login novamente.",
          code: "session_invalid",
        });
      }
      if (gate === "revoked") {
        await auditFromReq(req, {
          eventType: "session_revoked",
          outcome: "denied",
          actorUserId: auditActor,
          sessionId: auditSession,
          deviceId: auditDevice,
          metadata: { area: "login" },
        });
        return res.status(401).json({
          error: "Sessão encerrada remotamente. Faça login novamente.",
          code: "session_revoked",
        });
      }
      if (gate === "blocked") {
        await auditFromReq(req, {
          eventType: "device_blocked",
          outcome: "denied",
          actorUserId: auditActor,
          sessionId: auditSession,
          deviceId: auditDevice,
          metadata: { area: "devices" },
        });
        return res.status(403).json({
          error: "Este dispositivo foi bloqueado e não pode acessar o sistema.",
        });
      }
      if (gate === "blocked_devices_read" || gate === "device_session_read" || gate === "auth_store_missing") {
        await auditFromReq(req, {
          eventType: "session_check_unavailable",
          outcome: "error",
          actorUserId: auditActor,
          sessionId: auditSession,
          deviceId: auditDevice,
          metadata: { area: "login", reason: gate },
        });
        return res.status(503).json({
          error: "Não foi possível confirmar a sessão. Tente novamente.",
          code: "session_check_unavailable",
        });
      }
      (req as unknown as { auth: SessionPayload }).auth = auth;
      // SEC-03.0: famílias nascem desligadas. 403 só na rota cuja família está em enforce.
      const verdict = await guardHttpAuthorization(req, {
        workshopId: WORKSHOP_ID,
        supabase: supabaseAdmin,
      });
      if (verdict.block) {
        return res.status(403).json({
          error: "Sem permissão para esta operação.",
          code: "permission_denied",
        });
      }
      return next();
    }

    // 2) Painéis de TV: apenas rotas de leitura do quadro/playlist.
    if (isTvReadRoute(req.method, urlPath)) {
      // Se TV_API_TOKEN estiver configurado, exige-o; senão, libera (fallback p/ não derrubar a TV).
      if (!TV_API_TOKEN) return next();
      if (bearer && safeStringEqual(bearer, TV_API_TOKEN)) return next();
      return res.status(401).json({ error: "Token de TV inválido." });
    }

    const failure = sessionFailureReason(inspected);
    if (bearer && failure && failure !== "missing_sid") {
      const trusted = expiredSessionPayload(inspected);
      await auditFromReq(req, {
        eventType: "session_invalid",
        outcome: "denied",
        actorUserId: trusted?.r === "user" ? trusted.u || null : null,
        sessionId: trusted?.sid || null,
        deviceId: trusted?.did || deviceIdFromReq(req) || null,
        metadata: { area: "login", reason: failure },
      });
    }
    return res.status(401).json({
      error: "Sessão inválida ou expirada. Faça login novamente.",
      code: "session_invalid",
    });
  });

  /** True se a requisição vem de uma sessão de Gerência (token admin). */
  function isAdminRequest(req: express.Request): boolean {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    return auth?.r === "admin";
  }

  /**
   * SEC-04.2: carrega permissões do system user na oficina atual.
   * Falha de consulta → load "failed" (deny). Ausente na oficina → "missing".
   */
  async function loadWorkshopSettingsActor(req: express.Request): Promise<WorkshopSettingsActor> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth?.r) {
      return { role: null, load: "unauthenticated" };
    }
    if (auth.r === "admin") {
      return { role: "admin", load: "ok" };
    }
    if (auth.r !== "user" || !auth.u) {
      return { role: null, load: "unauthenticated" };
    }
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return { role: "user", userId: auth.u, load: "failed" };
    }
    try {
      const { data: me, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("permissions")
        .eq("id", auth.u)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (error) {
        return { role: "user", userId: auth.u, load: "failed" };
      }
      if (!me) {
        return { role: "user", userId: auth.u, load: "missing" };
      }
      const permissions = (me.permissions as Record<string, boolean> | null) || {};
      return { role: "user", userId: auth.u, permissions, load: "ok" };
    } catch {
      return { role: "user", userId: auth.u, load: "failed" };
    }
  }

  /**
   * SEC-03.32.1: nome e destinatário do aviso saem da sessão, nunca do body.
   * Falha ou nome vazio impede o efeito privilegiado.
   */
  async function resolvePutNotificationActor(
    actor: WorkshopSettingsActor
  ): Promise<ServiceOrderNotificationActor> {
    if (actor.role === "admin") {
      const admin = await getAdminDisplayMeta();
      return resolveServiceOrderNotificationActor({
        role: "admin",
        adminDisplayName: admin.name,
      });
    }
    if (actor.role !== "user" || !actor.userId || !supabaseAdmin || !WORKSHOP_ID) {
      return { ok: false, reason: "unresolved" };
    }
    const { data, error } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id, display_name, username, is_technician, permissions")
      .eq("id", actor.userId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (error || !data) return { ok: false, reason: "unresolved" };
    const permissions = (data.permissions as Record<string, boolean> | null) || actor.permissions || {};
    return resolveServiceOrderNotificationActor({
      role: "user",
      userId: actor.userId,
      displayName: typeof data.display_name === "string" ? data.display_name : null,
      username: typeof data.username === "string" ? data.username : null,
      fullAccess: permissions.full_access === true,
      isTechnician: data.is_technician === true,
      permissions,
    });
  }

  /** Lê a senha da Gerência do header (preferido), body ou query (legado), sem expor na URL. */
  function adminPasswordFromReq(req: express.Request): string {
    const header = req.headers["x-admin-password"];
    if (typeof header === "string" && header) return header;
    const body = (req.body as { adminPassword?: unknown } | undefined)?.adminPassword;
    if (typeof body === "string" && body) return body;
    if (typeof req.query.adminPassword === "string") return req.query.adminPassword;
    return "";
  }

  /** Retorna os IDs (workshop_system_users.id) de todos os técnicos da oficina para notificá-los quando o admin age. */
  async function getTechnicianUserIds(): Promise<string[]> {
    if (!supabaseAdmin || !WORKSHOP_ID) return [];
    const { data, error } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("is_technician", true);
    if (error) return [];
    return (data || []).map((r: { id: string }) => r.id);
  }

  /** Payload enriquecido p/ banners de orçamento (placa, autor, foto, nº do orçamento na OS). */
  async function buildBudgetNotifyPayload(params: {
    serviceOrderId: string;
    budgetId?: string | null;
    vehiclePlate?: string | null;
    vehicleModel?: string | null;
    customerName?: string | null;
    authorDisplayName?: string | null;
    authorPhotoUrl?: string | null;
    authorUserId?: string | null;
    source?: string;
    orderType?: string | null;
  }): Promise<Record<string, unknown>> {
    let budgetNumber: number | null = null;
    let orderType: "vehicle" | "module" =
      params.orderType === "module" ? "module" : "vehicle";
    if (supabaseAdmin && WORKSHOP_ID) {
      const { data: rows, error } = await supabaseAdmin
        .from("budgets")
        .select("id, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("service_order_id", params.serviceOrderId)
        .order("created_at", { ascending: true });
      if (!error && Array.isArray(rows) && rows.length > 0) {
        const bid = (params.budgetId || "").trim();
        if (bid) {
          const idx = rows.findIndex((r: { id?: string }) => String(r.id) === bid);
          budgetNumber = idx >= 0 ? idx + 1 : rows.length;
        } else {
          budgetNumber = rows.length;
        }
      }
      if (params.orderType !== "module" && params.orderType !== "vehicle") {
        const { data: soRow } = await supabaseAdmin
          .from("service_orders")
          .select("order_type")
          .eq("id", params.serviceOrderId)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle();
        if (String((soRow as { order_type?: string } | null)?.order_type ?? "") === "module") {
          orderType = "module";
        }
      }
    }
    const author = (params.authorDisplayName || "").trim() || null;
    const photo =
      typeof params.authorPhotoUrl === "string" && params.authorPhotoUrl.trim()
        ? params.authorPhotoUrl.trim()
        : null;
    const authorUserId =
      typeof params.authorUserId === "string" && params.authorUserId.trim()
        ? params.authorUserId.trim()
        : null;
    return {
      service_order_id: params.serviceOrderId,
      budget_id: params.budgetId ?? null,
      vehicle_plate: params.vehiclePlate ?? null,
      vehicle_model: params.vehicleModel ?? null,
      customer_name: params.customerName ?? null,
      author_display_name: author,
      author_photo_url: photo,
      author_user_id: authorUserId,
      technician_name: author,
      budget_number: budgetNumber,
      order_type: orderType,
      ...(params.source ? { source: params.source } : {}),
    };
  }

  async function getWorkshopSettingValue(key: string): Promise<string | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const { data } = await supabaseAdmin
      .from("workshop_settings")
      .select("value")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("key", key)
      .maybeSingle();
    const v = typeof data?.value === "string" ? data.value.trim() : "";
    return v || null;
  }

  async function getAdminDisplayMeta(): Promise<{ name: string; photoUrl: string | null }> {
    const [name, photoUrl] = await Promise.all([
      getWorkshopSettingValue("admin_display_name"),
      getWorkshopSettingValue("admin_photo_url"),
    ]);
    return { name: name || "Administrador", photoUrl };
  }

  function requestSessionUserId(req: express.Request): string | null {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (auth?.r === "user" && typeof auth.u === "string" && auth.u.trim()) {
      return auth.u.trim();
    }
    return null;
  }

  /** Resolve nome + foto + userId de quem criou/editou/verificou um orçamento. */
  async function resolveBudgetActorMeta(params: {
    actor?: unknown;
    actorTechnicianSlug?: unknown;
    actorTechnicianName?: unknown;
    actorDisplayName?: unknown;
    /** ID confiável da sessão (auth.u) — preferido ao slug do body. */
    trustedUserId?: string | null;
  }): Promise<{ name: string; photoUrl: string | null; userId: string | null }> {
    const isTechnician =
      params.actor === "technician" &&
      (typeof params.actorTechnicianSlug === "string" ||
        typeof params.actorTechnicianName === "string" ||
        typeof params.actorDisplayName === "string" ||
        (typeof params.trustedUserId === "string" && !!params.trustedUserId.trim()));

    if (isTechnician) {
      const slug =
        (typeof params.trustedUserId === "string" && params.trustedUserId.trim()) ||
        (typeof params.actorTechnicianSlug === "string" ? params.actorTechnicianSlug.trim() : "");
      const displayHint =
        (typeof params.actorDisplayName === "string" && params.actorDisplayName.trim()) ||
        (typeof params.actorTechnicianName === "string" && params.actorTechnicianName.trim()) ||
        "";
      let name = displayHint || slug || "Técnico";
      let photoUrl: string | null = null;
      let userId: string | null = slug || null;
      if (supabaseAdmin && WORKSHOP_ID) {
        if (slug) {
          const { data } = await supabaseAdmin
            .from("workshop_system_users")
            .select("id, display_name, username, photo_url")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("id", slug)
            .maybeSingle();
          if (data) {
            userId = typeof data.id === "string" ? data.id : userId;
            name =
              (typeof data.display_name === "string" && data.display_name.trim()) ||
              (typeof data.username === "string" && data.username.trim()) ||
              name;
            photoUrl =
              typeof data.photo_url === "string" && data.photo_url.trim()
                ? data.photo_url.trim()
                : null;
          }
        }
        if (!photoUrl && name) {
          const authorTrim = name.trim().toLowerCase();
          const { data: systemUsers } = await supabaseAdmin
            .from("workshop_system_users")
            .select("id, photo_url, display_name, username")
            .eq("workshop_id", WORKSHOP_ID);
          const u = (systemUsers ?? []).find(
            (t) =>
              (t.display_name && String(t.display_name).trim().toLowerCase() === authorTrim) ||
              String(t.username).trim().toLowerCase() === authorTrim
          );
          photoUrl = u?.photo_url?.trim() || null;
          if (!userId && u?.id) userId = String(u.id);
        }
      }
      return { name, photoUrl, userId };
    }

    const admin = await getAdminDisplayMeta();
    const override =
      typeof params.actorDisplayName === "string" && params.actorDisplayName.trim()
        ? params.actorDisplayName.trim()
        : "";
    return { name: override || admin.name, photoUrl: admin.photoUrl, userId: null };
  }

  function excludeSelfFromRecipients(
    recipientIds: readonly string[],
    actorUserId: string | null | undefined
  ): string[] {
    const self = typeof actorUserId === "string" ? actorUserId.trim() : "";
    if (!self) return [...recipientIds];
    return recipientIds.filter((id) => id !== self);
  }

  async function resolvePhotoUrlForDisplayName(name: string | null | undefined): Promise<string | null> {
    const n = (name || "").trim();
    if (!n || !supabaseAdmin || !WORKSHOP_ID) return null;
    const admin = await getAdminDisplayMeta();
    if (admin.name.trim().toLowerCase() === n.toLowerCase() || /rei\s*do\s*abs/i.test(n)) {
      return admin.photoUrl;
    }
    const authorTrim = n.toLowerCase();
    const { data: systemUsers } = await supabaseAdmin
      .from("workshop_system_users")
      .select("photo_url, display_name, username")
      .eq("workshop_id", WORKSHOP_ID);
    const u = (systemUsers ?? []).find(
      (t) =>
        (t.display_name && String(t.display_name).trim().toLowerCase() === authorTrim) ||
        String(t.username).trim().toLowerCase() === authorTrim
    );
    return u?.photo_url?.trim() || null;
  }

  function isMissingRpcFunctionError(message: string): boolean {
    const m = (message || "").toLowerCase();
    return m.includes("does not exist") || m.includes("function") || m.includes("pgrst202");
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 20 * 1024 * 1024, // 20MB (evitar 413 Payload Too Large em fotos de celular)
    },
  });

  const tvMediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB — vídeos curtos para a TV
  });

  if (!WORKSHOP_ID) {
    console.warn(
      "[Config] WORKSHOP_ID não definido. Defina no .env para filtrar dados por oficina."
    );
  }

  // ----------------- HEALTHCHECK -----------------
  app.get("/api/health", async (_req, res) => {
    try {
      if (!supabaseAdmin) {
        return res.status(500).json({
          ok: false,
          error: "Supabase não configurado (verifique variáveis de ambiente).",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("workshops")
        .select("id, name")
        .limit(1);

      if (error) {
        console.error("[Supabase] Erro no healthcheck:", error);
        return res.status(500).json({ ok: false, error: error.message });
      }

      return res.json({
        ok: true,
        workshopSample: data?.[0] ?? null,
      });
    } catch (err: any) {
      console.error("[API] Erro no healthcheck:", err);
      return res.status(500).json({
        ok: false,
        error: err?.message ?? "Erro desconhecido",
      });
    }
  });

  // ----------------- AUTENTICAÇÃO -----------------
  const IS_PRODUCTION = process.env.NODE_ENV === "production";
  // Fallback inseguro APENAS em desenvolvimento. Em produção exige ADMIN_PASSWORD ou senha no banco.
  const DEFAULT_ADMIN_PASSWORD = IS_PRODUCTION ? "" : "admin";
  const ADMIN_USERNAME = "Gerência";

  /** Retorna a credencial admin armazenada (pode ser hash salgado, ou texto puro vindo de env/legado). */
  async function getStoredAdminCredential(): Promise<string> {
    if (supabaseAdmin && WORKSHOP_ID) {
      const { data: row } = await supabaseAdmin
        .from("workshop_settings")
        .select("value")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("key", "admin_password")
        .maybeSingle();
      const db = row?.value != null && String(row.value).trim() !== "" ? String(row.value).trim() : "";
      if (db) return db;
    }
    return (process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD).trim();
  }

  async function verifyAdmin(username: string, password: string): Promise<boolean> {
    const normalized = String(username).trim();
    if (normalized.toLowerCase() !== ADMIN_USERNAME.toLowerCase()) return false;
    return verifyAdminPasswordOnly(password);
  }

  async function verifyAdminPasswordOnly(password: string): Promise<boolean> {
    const stored = await getStoredAdminCredential();
    if (!stored) return false; // produção sem senha configurada: nega tudo
    const provided = String(password ?? "").trim();
    if (!provided) return false;
    if (looksHashed(stored)) return verifyPassword(provided, stored);
    return safeStringEqual(provided, stored); // env/legado em texto puro
  }

  /**
   * Senha de proteção do estoque: senha dedicada (se configurada) ou senha da Gerência.
   * Usada para editar produto já cadastrado e cancelar baixas de consumo.
   */
  async function verifyStockGuardPassword(password: string): Promise<boolean> {
    const provided = String(password ?? "").trim();
    if (!provided) return false;
    if (await verifyAdminPasswordOnly(provided)) return true;
    if (!supabaseAdmin || !WORKSHOP_ID) return false;
    const { data } = await supabaseAdmin
      .from("workshop_settings")
      .select("value")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("key", "stock_guard_password")
      .maybeSingle();
    const expected = String(data?.value ?? "").trim();
    if (!expected) return false;
    return safeStringEqual(provided, expected);
  }

  const DEFAULT_SYSTEM_NOTIFICATION_TYPES: string[] = [...SYSTEM_NOTIFICATION_IDS];

  type SystemNotificationSubscriberRow = {
    systemUserId: string;
    notificationTypes: string[];
  };

  function isValidSystemNotificationType(key: string): boolean {
    return (SYSTEM_NOTIFICATION_IDS as readonly string[]).includes(key);
  }

  function parseSystemNotificationSubscribers(raw: unknown): SystemNotificationSubscriberRow[] {
    if (!Array.isArray(raw)) return [];
    const normalized: SystemNotificationSubscriberRow[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const sid =
        "systemUserId" in (item as object) && typeof (item as { systemUserId?: unknown }).systemUserId === "string"
          ? (item as { systemUserId: string }).systemUserId.trim()
          : "";
      if (!sid) continue;
      const ntypes = Array.isArray((item as { notificationTypes?: unknown }).notificationTypes)
        ? (item as { notificationTypes: unknown[] }).notificationTypes
            .filter((x): x is string => typeof x === "string")
            .filter((x) => isValidSystemNotificationType(x))
        : [];
      if (ntypes.length === 0) continue;
      normalized.push({ systemUserId: sid, notificationTypes: ntypes });
    }
    return normalized;
  }

  async function getSystemNotificationConfig(): Promise<{
    adminNotificationTypes: string[];
    subscribers: SystemNotificationSubscriberRow[];
    commentPopupRecipientIds: string[];
    hasExplicitConfig: boolean;
  }> {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return {
        adminNotificationTypes: [...DEFAULT_SYSTEM_NOTIFICATION_TYPES],
        subscribers: [],
        commentPopupRecipientIds: [],
        hasExplicitConfig: false,
      };
    }
    const { data } = await supabaseAdmin
      .from("workshop_settings")
      .select("key, value")
      .eq("workshop_id", WORKSHOP_ID)
      .in("key", [
        "system_notifications_admin_types",
        "system_notifications_user_subscribers",
        "comment_popup_recipient_ids",
      ]);

    const map = (data || []).reduce((acc: Record<string, string>, row: { key: string; value: string | null }) => {
      acc[row.key] = row.value ?? "";
      return acc;
    }, {});
    const hasExplicitConfig = !!map.system_notifications_admin_types || !!map.system_notifications_user_subscribers;

    let adminNotificationTypes = [...DEFAULT_SYSTEM_NOTIFICATION_TYPES];
    if (map.system_notifications_admin_types) {
      try {
        const parsed = JSON.parse(map.system_notifications_admin_types);
        if (Array.isArray(parsed)) {
          adminNotificationTypes = parsed
            .filter((x: unknown): x is string => typeof x === "string")
            .filter((x) => isValidSystemNotificationType(x));
        }
    } catch {
        adminNotificationTypes = [...DEFAULT_SYSTEM_NOTIFICATION_TYPES];
      }
    }

    let subscribers: SystemNotificationSubscriberRow[] = [];
    if (map.system_notifications_user_subscribers) {
      try {
        subscribers = parseSystemNotificationSubscribers(JSON.parse(map.system_notifications_user_subscribers));
      } catch {
        subscribers = [];
      }
    }

    let commentPopupRecipientIds: string[] = [];
    if (map.comment_popup_recipient_ids) {
      try {
        const parsed = JSON.parse(map.comment_popup_recipient_ids);
        if (Array.isArray(parsed)) {
          commentPopupRecipientIds = parsed
            .filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim());
        }
      } catch {
        commentPopupRecipientIds = [];
      }
    }

    return { adminNotificationTypes, subscribers, commentPopupRecipientIds, hasExplicitConfig };
  }

  async function shouldNotifyAdminForSystemType(type: string): Promise<boolean> {
    const cfg = await getSystemNotificationConfig();
    if (cfg.adminNotificationTypes.includes(type)) return true;
    // Migração: Sem conserto (lab) herda preferência de “mudança de etapa”.
    if (type === "lab_sem_conserto" && cfg.adminNotificationTypes.includes("stage_change")) {
      return true;
    }
    // Migração: aprovação de itens herda preferência de “orçamento editado”.
    if (type === "budget_items_approved" && cfg.adminNotificationTypes.includes("budget_edited")) {
      return true;
    }
    // RDA proativo: se a gestão ainda não configurou tipos, entrega alertas por padrão.
    if (type === "rda_management_alert" && !cfg.hasExplicitConfig) {
      return true;
    }
    return false;
  }

  async function getTechnicianRecipientIdsForSystemType(type: string): Promise<string[]> {
    const cfg = await getSystemNotificationConfig();
    if (!cfg.hasExplicitConfig) return getTechnicianUserIds();
    const direct = cfg.subscribers
      .filter((s) => s.notificationTypes.includes(type))
      .map((s) => s.systemUserId);
    if (direct.length > 0) return direct;
    if (type === "lab_sem_conserto") {
      // Migração: quem recebia mudança de etapa passa a receber Sem conserto.
      return cfg.subscribers
        .filter((s) => s.notificationTypes.includes("stage_change"))
        .map((s) => s.systemUserId);
    }
    if (type === "budget_items_approved") {
      // Migração: quem recebia “editado” passa a receber aprovação de itens.
      return cfg.subscribers
        .filter((s) => s.notificationTypes.includes("budget_edited"))
        .map((s) => s.systemUserId);
    }
    return direct;
  }

  /**
   * Usuários com acesso total escolhidos para o modal imediato de comentários
   * (mesmo comportamento da Gerência / Rei do ABS).
   */
  async function getCommentPopupRecipientIds(excludeUserId?: string | null): Promise<string[]> {
    if (!supabaseAdmin || !WORKSHOP_ID) return [];
    const cfg = await getSystemNotificationConfig();
    const wanted = new Set(cfg.commentPopupRecipientIds);
    if (wanted.size === 0) return [];

    const { data: users } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id, permissions")
      .eq("workshop_id", WORKSHOP_ID)
      .in("id", [...wanted]);

    const exclude = typeof excludeUserId === "string" ? excludeUserId.trim() : "";
    return (users || [])
      .filter((u: { id: string; permissions?: Record<string, boolean> | null }) => {
        if (!u?.id || (exclude && u.id === exclude)) return false;
        const perms = (u.permissions as Record<string, boolean> | null) || {};
        return !!perms.full_access;
      })
      .map((u: { id: string }) => u.id);
  }

  // memory por padrão. postgres só com AUTH_RATE_LIMIT_STORE=postgres, depois da migration.
  const authLimits = resolveAuthRateLimitStore(process.env, supabaseAdmin);

  function elevationPasswordKeyFromReq(req: express.Request): string {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    return elevationPasswordBucketKey({
      sessionId: auth?.sid || null,
      deviceId: auth?.did || deviceIdFromReq(req) || null,
      ip: clientIp(req),
    });
  }

  async function resetElevationPasswordFailures(req: express.Request): Promise<void> {
    try {
      await authLimits.reset(elevationPasswordKeyFromReq(req));
    } catch (err) {
      if (err instanceof AuthRateLimitUnavailable) return;
      throw err;
    }
  }

  async function revokeCurrentSessionBestEffort(req: express.Request): Promise<void> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth?.sid) return;
    rememberRevokedSession(auth.sid);
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    try {
      await supabaseAdmin
        .from("workshop_device_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", auth.sid)
        .eq("workshop_id", WORKSHOP_ID)
        .is("revoked_at", null);
    } catch {
      /* best-effort */
    }
  }

  /**
   * Senha de elevação errada: 1–2 → invalid_credentials (mantém login);
   * 3 → session_invalid + revoga sessão (logout).
   */
  async function elevationPasswordDeniedPayload(
    req: express.Request,
    baseError: string
  ): Promise<{ status: 401; body: Record<string, unknown> }> {
    let attempts = 1;
    try {
      const hit = await authLimits.hit(
        elevationPasswordKeyFromReq(req),
        Date.now(),
        ELEVATION_PASSWORD_WINDOW_MS,
        3
      );
      attempts = hit.count;
    } catch (err) {
      if (!(err instanceof AuthRateLimitUnavailable)) throw err;
      // Sem contador: não derruba a sessão no primeiro erro.
      return {
        status: 401,
        body: { error: baseError, code: "invalid_credentials", attempts: 1 },
      };
    }
    const built = buildElevationPasswordFailure({ attempts, baseError });
    if (built.lockSession) {
      await revokeCurrentSessionBestEffort(req);
      await auditFromReq(req, {
        eventType: "session_invalid",
        outcome: "denied",
        metadata: { area: "gerencia" },
      });
      try {
        await authLimits.reset(elevationPasswordKeyFromReq(req));
      } catch {
        /* ignore */
      }
    } else {
      await auditFromReq(req, {
        eventType: "admin_access_denied",
        outcome: "denied",
        metadata: { area: "gerencia" },
      });
    }
    return { status: 401, body: built.body };
  }

  async function respondElevationPasswordDenied(
    req: express.Request,
    res: express.Response,
    baseError: string
  ) {
    const payload = await elevationPasswordDeniedPayload(req, baseError);
    return res.status(payload.status).json(payload.body);
  }
  const securityAudit = createSecurityAudit({
    workshopId: () => WORKSHOP_ID,
    secret: () => resolveSessionKeyRing()?.current || "",
    env: process.env,
    insert: async (row) => {
      if (!supabaseAdmin) return { ok: false };
      const { error } = await supabaseAdmin.from("workshop_security_events").insert(row);
      return { ok: !error };
    },
    logCritical: () => console.error("[audit] Não foi possível registrar o evento."),
  });

  async function auditFromReq(
    req: express.Request,
    draft: Omit<SecurityEventDraft, "ip" | "deviceId" | "actorUserId" | "sessionId"> & Partial<SecurityEventDraft>
  ) {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    await securityAudit.record({
      eventType: draft.eventType,
      outcome: draft.outcome,
      metadata: draft.metadata,
      ip: draft.ip === undefined ? clientIp(req) : draft.ip,
      deviceId: draft.deviceId === undefined ? auth?.did || deviceIdFromReq(req) || null : draft.deviceId,
      actorUserId: draft.actorUserId === undefined ? (auth?.r === "user" ? auth.u || null : null) : draft.actorUserId,
      sessionId: draft.sessionId === undefined ? auth?.sid || null : draft.sessionId,
    });
  }

  async function rateLimitUnavailable(req: express.Request, res: express.Response, kind: "login" | "password") {
    console.error("[auth] Contador de tentativas indisponível.");
    await auditFromReq(req, {
      eventType: "rate_limit_unavailable",
      outcome: "error",
      metadata: { area: kind === "login" ? "login" : "password" },
    });
    return res.status(503).json({
      error:
        kind === "login"
          ? "Não foi possível concluir o login. Tente novamente."
          : "Não foi possível alterar a senha. Tente novamente.",
      code: "rate_limit_unavailable",
    });
  }

  async function resetLoginBuckets(ip: string, username: string): Promise<void> {
    await authLimits.reset(`login:ip:${ip}`);
    await authLimits.reset(`login:account:${loginAccountKey(username)}`);
  }

  async function passwordChangeLimited(
    ip: string,
    account: string
  ): Promise<"ok" | "limited" | "unavailable"> {
    try {
      const now = Date.now();
      const byIp = await authLimits.hit(`password:ip:${ip}`, now, PASSWORD_WINDOW_MS, PASSWORD_IP_MAX);
      const byAccount = await authLimits.hit(
        `password:account:${account}`,
        now,
        PASSWORD_WINDOW_MS,
        PASSWORD_ACCOUNT_MAX
      );
      return byIp.limited || byAccount.limited ? "limited" : "ok";
    } catch (err) {
      if (err instanceof AuthRateLimitUnavailable) return "unavailable";
      throw err;
    }
  }

  app.post("/api/auth/login", async (req, res) => {
    try {
      const ip = clientIp(req);
      const now = Date.now();
      let ipHit: { limited: boolean };
      try {
        ipHit = await authLimits.hit(`login:ip:${ip}`, now, LOGIN_IP_WINDOW_MS, LOGIN_IP_MAX);
      } catch (err) {
        if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
        throw err;
      }
      if (ipHit.limited) {
        await auditFromReq(req, { eventType: "rate_limited", outcome: "denied", metadata: { area: "login" } });
        return res.status(429).json({
          error: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
          code: "rate_limited",
        });
      }
      const { username, password } = req.body || {};
      const u = typeof username === "string" ? username.trim() : "";
      const p = typeof password === "string" ? password : "";
      if (!u) {
        return res.status(400).json({ error: "Informe o usuário." });
      }
      const accountBucket = `login:account:${loginAccountKey(u)}`;
      let accountLimited = false;
      try {
        accountLimited = await authLimits.peek(accountBucket, now, LOGIN_ACCOUNT_MAX);
      } catch (err) {
        if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
        throw err;
      }
      if (accountLimited) {
        await auditFromReq(req, { eventType: "rate_limited", outcome: "denied", metadata: { area: "login" } });
        return res.status(429).json({
          error: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
          code: "rate_limited",
        });
      }

      const deviceId = deviceIdFromReq(req);
      if (deviceId) {
        const block = await isDeviceBlocked(deviceId);
        if (block === "blocked") {
          await auditFromReq(req, { eventType: "device_blocked", outcome: "denied", metadata: { area: "login" } });
          return res.status(403).json({
            error: "Este dispositivo foi bloqueado e não pode acessar o sistema.",
          });
        }
        if (block !== "clear") {
          await auditFromReq(req, {
            eventType: "session_check_unavailable",
            outcome: "error",
            metadata: { area: "login", reason: block },
          });
          return res.status(503).json({
            error: "Não foi possível confirmar a sessão. Tente novamente.",
            code: "session_check_unavailable",
          });
        }
      }
      const headerUa =
        typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : "";
      const deviceInfo = normalizeDeviceClientInfo(
        (req.body as { deviceInfo?: unknown } | undefined)?.deviceInfo ?? req.body,
        headerUa
      );
      const sessionId = crypto.randomUUID();
      const adminName = u.toLowerCase() === ADMIN_USERNAME.toLowerCase();
      const rejectKnownAccount = async (actorUserId?: string) => {
        try {
          const accountHit = await authLimits.hit(
            accountBucket,
            Date.now(),
            LOGIN_ACCOUNT_WINDOW_MS,
            LOGIN_ACCOUNT_MAX
          );
          if (accountHit.limited) {
            await auditFromReq(req, {
              eventType: "rate_limited",
              outcome: "denied",
              actorUserId: actorUserId || null,
              metadata: { area: "login" },
            });
            return res.status(429).json({
              error: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
              code: "rate_limited",
            });
          }
        } catch (err) {
          if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
          throw err;
        }
        await auditFromReq(req, {
          eventType: "login_denied",
          outcome: "denied",
          actorUserId: actorUserId || null,
          metadata: { area: "login" },
        });
        return res.status(401).json({ error: "Usuário ou senha incorretos." });
      };

      if (await verifyAdmin(u, p)) {
        try {
          await resetLoginBuckets(ip, u);
        } catch (err) {
          if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
          throw err;
        }
        const token = signSessionToken({
          r: "admin",
          n: ADMIN_USERNAME,
          sid: sessionId,
          did: deviceId || undefined,
        }, SESSION_TTL_MS);
        if (!token) {
          return res.status(503).json({
            error: "Servidor sem segredo de sessão.",
            code: "auth_unavailable",
          });
        }
        if (deviceId) {
          await createDeviceSessionRow({
            sessionId,
            deviceId,
            role: "admin",
            username: ADMIN_USERNAME,
            displayName: "Gerência",
            userAgent: deviceInfo.userAgent || headerUa,
            ipAddress: ip === "unknown" ? null : ip,
            platform: deviceInfo.platform,
            osName: deviceInfo.osName,
            deviceModel: deviceInfo.deviceModel,
          });
          await auditFromReq(req, {
            eventType: "login_succeeded",
            outcome: "success",
            sessionId,
            actorUserId: null,
            metadata: { area: "login" },
          });
        }
        return res.json({ role: "admin", token, sessionId, deviceId: deviceId || null });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        if (!adminName) {
          await auditFromReq(req, {
            eventType: "login_unavailable",
            outcome: "error",
            metadata: { area: "login", reason: "auth_store_missing" },
          });
          return res.status(503).json({
            error: "Não foi possível confirmar o cadastro. Tente novamente.",
            code: "login_unavailable",
          });
        }
        return rejectKnownAccount();
      }
      const { data: users, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, display_name, permissions, password_hash, photo_url, is_technician, accent_color")
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        await auditFromReq(req, {
          eventType: "login_unavailable",
          outcome: "error",
          metadata: { area: "login", reason: "employees_read" },
        });
        return res.status(503).json({
          error: "Não foi possível confirmar o cadastro. Tente novamente.",
          code: "login_unavailable",
        });
      }
      const uLower = u.toLowerCase();
      const user = (users || []).find((r) => String(r.username).trim().toLowerCase() === uLower);
      if (!user) {
        if (!adminName) {
          await auditFromReq(req, { eventType: "login_denied", outcome: "denied", actorUserId: null, metadata: { area: "login" } });
        }
        return adminName ? rejectKnownAccount() : res.status(401).json({ error: "Usuário ou senha incorretos." });
      }
      if (!verifyPassword(p, user.password_hash)) {
        return rejectKnownAccount(user.id);
      }
      try {
        await resetLoginBuckets(ip, u);
      } catch (err) {
        if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
        throw err;
      }
      const permissions = (user.permissions as Record<string, boolean>) || {};
      const token = signSessionToken({
        r: "user",
        u: user.id,
        n: user.username,
        sid: sessionId,
        did: deviceId || undefined,
      }, SESSION_TTL_MS);
      if (!token) {
        return res.status(503).json({
          error: "Servidor sem segredo de sessão.",
          code: "auth_unavailable",
        });
      }
      if (deviceId) {
        await createDeviceSessionRow({
          sessionId,
          deviceId,
          role: "user",
          userId: user.id,
          username: user.username,
          displayName: user.display_name || user.username,
          userAgent: deviceInfo.userAgent || headerUa,
          ipAddress: ip === "unknown" ? null : ip,
          platform: deviceInfo.platform,
          osName: deviceInfo.osName,
          deviceModel: deviceInfo.deviceModel,
        });
        await auditFromReq(req, {
          eventType: "login_succeeded",
          outcome: "success",
          actorUserId: user.id,
          sessionId,
          metadata: { area: "login" },
        });
      }
      return res.json({
        role: "user",
        userId: user.id,
        username: user.username,
        displayName: user.display_name || user.username,
        photoUrl: user.photo_url || null,
        token,
        sessionId,
        deviceId: deviceId || null,
        isTechnician: !!(user as { is_technician?: boolean }).is_technician,
        accentColor: (user as { accent_color?: string | null }).accent_color || null,
        permissions,
      });
    } catch (err: any) {
      if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "login");
      console.error("[API] Erro em POST /api/auth/login:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Heartbeat: marca aparelho como online (last_seen_at) e atualiza modelo/SO.
  app.post("/api/auth/device-heartbeat", async (req, res) => {
    try {
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      if (!auth?.sid) {
        return res.json({ ok: true, tracked: false });
      }
      const headerUa =
        typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : "";
      const deviceInfo = normalizeDeviceClientInfo(req.body, headerUa);
      await touchDeviceSession(auth.sid, deviceInfo);
      return res.json({ ok: true, tracked: true });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/auth/device-heartbeat:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Lista sessões ativas + aparelhos bloqueados.
  app.get("/api/auth/devices", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      if (!auth) {
        return res.status(401).json({ error: "Não autenticado." });
      }
      const canManage = await requestHasFullAccess(req);
      const currentSid = typeof auth.sid === "string" ? auth.sid : null;
      const currentDeviceId = deviceIdFromReq(req) || auth.did || null;

      let sessionsQuery: {
        data: Array<Record<string, unknown>> | null;
        error: { message?: string; code?: string } | null;
      } = await supabaseAdmin
        .from("workshop_device_sessions")
        .select(
          "id, device_id, role, user_id, username, display_name, user_agent, platform, os_name, device_model, ip_address, created_at, last_seen_at, revoked_at"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .is("revoked_at", null)
        .order("last_seen_at", { ascending: false })
        .limit(200);
      if (
        sessionsQuery.error &&
        /os_name|device_model/i.test(sessionsQuery.error.message || "")
      ) {
        sessionsQuery = await supabaseAdmin
          .from("workshop_device_sessions")
          .select(
            "id, device_id, role, user_id, username, display_name, user_agent, platform, ip_address, created_at, last_seen_at, revoked_at"
          )
          .eq("workshop_id", WORKSHOP_ID)
          .is("revoked_at", null)
          .order("last_seen_at", { ascending: false })
          .limit(200);
      }
      const { data: sessions, error: sessErr } = sessionsQuery;
      if (sessErr) {
        return res.status(500).json({
          error:
            sessErr.message?.includes("workshop_device_sessions") || sessErr.code === "42P01"
              ? "Tabela de sessões ainda não foi criada. Rode a migration workshop_device_sessions."
              : sessErr.message || "Falha ao listar dispositivos.",
        });
      }

      const now = Date.now();
      const mappedSessions = (sessions || []).map((row) => {
          const userAgent = typeof row.user_agent === "string" ? row.user_agent : null;
          const lastSeenAt = String(row.last_seen_at || "");
          const lastSeenMs = new Date(lastSeenAt).getTime();
          const online = Number.isFinite(lastSeenMs) && now - lastSeenMs <= DEVICE_ONLINE_MS;
          const parsed = parseDeviceIdentityFromUserAgent(userAgent || "");
          const role = String(row.role || "user");
          const username = typeof row.username === "string" ? row.username : null;
          const displayNameRaw = typeof row.display_name === "string" ? row.display_name : null;
          const osStored = typeof row.os_name === "string" ? row.os_name.trim() : "";
          const modelStored = typeof row.device_model === "string" ? row.device_model.trim() : "";
          return {
            id: String(row.id),
            deviceId: String(row.device_id),
            role,
            userId: typeof row.user_id === "string" ? row.user_id : null,
            username,
            displayName:
              displayNameRaw || username || (role === "admin" ? "Gerência" : "Usuário"),
            userAgent,
            platform: (typeof row.platform === "string" && row.platform) || parsed.platform,
            osName: osStored || parsed.osName,
            deviceModel: modelStored || parsed.deviceModel,
            ipAddress: typeof row.ip_address === "string" ? row.ip_address : null,
            createdAt: String(row.created_at || ""),
            lastSeenAt,
            online,
            isCurrent: !!currentSid && currentSid === String(row.id),
          };
        });

      let blocked: Array<{
        id: string;
        deviceId: string;
        label: string | null;
        userAgent: string | null;
        platform: string | null;
        osName: string | null;
        deviceModel: string | null;
        blockedAt: string;
        reason: string | null;
      }> = [];
      if (canManage) {
        let blockedQuery: {
          data: Array<Record<string, unknown>> | null;
          error: { message?: string } | null;
        } = await supabaseAdmin
          .from("workshop_blocked_devices")
          .select("id, device_id, label, user_agent, platform, os_name, device_model, blocked_at, reason")
          .eq("workshop_id", WORKSHOP_ID)
          .order("blocked_at", { ascending: false })
          .limit(100);
        if (
          blockedQuery.error &&
          /os_name|device_model/i.test(blockedQuery.error.message || "")
        ) {
          blockedQuery = await supabaseAdmin
            .from("workshop_blocked_devices")
            .select("id, device_id, label, user_agent, platform, blocked_at, reason")
            .eq("workshop_id", WORKSHOP_ID)
            .order("blocked_at", { ascending: false })
            .limit(100);
        }
        blocked = (blockedQuery.data || []).map((row) => {
          const userAgent = typeof row.user_agent === "string" ? row.user_agent : null;
          const parsed = parseDeviceIdentityFromUserAgent(userAgent || "");
          const osStored = typeof row.os_name === "string" ? row.os_name.trim() : "";
          const modelStored = typeof row.device_model === "string" ? row.device_model.trim() : "";
          return {
            id: String(row.id),
            deviceId: String(row.device_id),
            label: typeof row.label === "string" ? row.label : null,
            userAgent,
            platform: (typeof row.platform === "string" && row.platform) || parsed.platform,
            osName: osStored || parsed.osName,
            deviceModel: modelStored || parsed.deviceModel,
            blockedAt: String(row.blocked_at),
            reason: typeof row.reason === "string" ? row.reason : null,
          };
        });
      }

      return res.json({
        sessions: mappedSessions,
        blocked,
        canManage,
        currentSessionId: currentSid,
        currentDeviceId,
        onlineThresholdMs: DEVICE_ONLINE_MS,
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/auth/devices:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Força logout de uma sessão (acesso total / gerência).
  app.post("/api/auth/devices/:sessionId/revoke", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!(await requestHasFullAccess(req))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "devices" } });
        return res.status(403).json({ error: "Apenas usuários com acesso total podem deslogar dispositivos." });
      }
      const sessionId = typeof req.params.sessionId === "string" ? req.params.sessionId.trim() : "";
      if (!sessionId) {
        return res.status(400).json({ error: "Sessão inválida." });
      }
      const nowIso = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("workshop_device_sessions")
        .update({ revoked_at: nowIso })
        .eq("id", sessionId)
        .eq("workshop_id", WORKSHOP_ID)
        .is("revoked_at", null)
        .select("id, device_id")
        .maybeSingle();
      if (error) {
        return res.status(500).json({ error: error.message || "Falha ao deslogar." });
      }
      if (!data) {
        return res.status(404).json({ error: "Sessão não encontrada ou já encerrada." });
      }
      rememberRevokedSession(sessionId);
      await auditFromReq(req, {
        eventType: "session_revoked_admin",
        outcome: "success",
        sessionId,
        deviceId: typeof data.device_id === "string" ? data.device_id : null,
        metadata: { area: "devices" },
      });
      return res.json({ ok: true, sessionId });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/auth/devices/:sessionId/revoke:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Bloqueia um aparelho (impede login + revoga sessões ativas).
  app.post("/api/auth/devices/block", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!(await requestHasFullAccess(req))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "devices" } });
        return res.status(403).json({ error: "Apenas usuários com acesso total podem bloquear dispositivos." });
      }
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const body = (req.body || {}) as {
        deviceId?: unknown;
        sessionId?: unknown;
        reason?: unknown;
        label?: unknown;
      };
      let deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
      let userAgent: string | null = null;
      let platform: string | null = null;
      let osName: string | null = null;
      let deviceModel: string | null = null;
      const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
      if ((!deviceId || !userAgent) && sessionId) {
        let sessQuery: {
          data: Record<string, unknown> | null;
          error: { message?: string } | null;
        } = await supabaseAdmin
          .from("workshop_device_sessions")
          .select("device_id, user_agent, platform, os_name, device_model")
          .eq("id", sessionId)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle();
        if (sessQuery.error && /os_name|device_model/i.test(sessQuery.error.message || "")) {
          sessQuery = await supabaseAdmin
            .from("workshop_device_sessions")
            .select("device_id, user_agent, platform")
            .eq("id", sessionId)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
        }
        const sess = sessQuery.data;
        if (sess) {
          if (!deviceId) deviceId = String(sess.device_id || "").trim();
          userAgent = typeof sess.user_agent === "string" ? sess.user_agent : null;
          platform = typeof sess.platform === "string" ? sess.platform : null;
          osName = typeof sess.os_name === "string" ? sess.os_name : null;
          deviceModel = typeof sess.device_model === "string" ? sess.device_model : null;
        }
      }
      if (!deviceId) {
        return res.status(400).json({ error: "Informe o dispositivo a bloquear." });
      }
      if (auth?.did && auth.did === deviceId) {
        return res.status(400).json({
          error: "Não é possível bloquear o dispositivo em que você está usando agora.",
        });
      }
      const parsedIdentity = parseDeviceIdentityFromUserAgent(userAgent || "");
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 280) : null;
      const label = typeof body.label === "string" ? body.label.trim().slice(0, 120) : null;
      const blockRow = {
        workshop_id: WORKSHOP_ID,
        device_id: deviceId,
        label,
        user_agent: userAgent,
        platform: platform || parsedIdentity.platform,
        os_name: osName || parsedIdentity.osName,
        device_model: deviceModel || parsedIdentity.deviceModel,
        blocked_at: new Date().toISOString(),
        blocked_by_role: auth?.r || null,
        blocked_by_user_id: auth?.r === "user" ? auth.u || null : null,
        reason,
      };
      let { data: blocked, error: blockErr } = await supabaseAdmin
        .from("workshop_blocked_devices")
        .upsert(blockRow, { onConflict: "workshop_id,device_id" })
        .select("id, device_id, blocked_at")
        .maybeSingle();
      if (blockErr && /os_name|device_model/i.test(blockErr.message || "")) {
        const legacy = { ...blockRow } as Record<string, unknown>;
        delete legacy.os_name;
        delete legacy.device_model;
        const retry = await supabaseAdmin
          .from("workshop_blocked_devices")
          .upsert(legacy, { onConflict: "workshop_id,device_id" })
          .select("id, device_id, blocked_at")
          .maybeSingle();
        blocked = retry.data;
        blockErr = retry.error;
      }
      if (blockErr) {
        return res.status(500).json({ error: blockErr.message || "Falha ao bloquear." });
      }
      const nowIso = new Date().toISOString();
      const { data: revokedRows } = await supabaseAdmin
        .from("workshop_device_sessions")
        .update({ revoked_at: nowIso })
        .eq("workshop_id", WORKSHOP_ID)
        .eq("device_id", deviceId)
        .is("revoked_at", null)
        .select("id");
      for (const row of revokedRows || []) {
        rememberRevokedSession(String(row.id));
      }
      await auditFromReq(req, {
        eventType: "device_blocked_admin",
        outcome: "success",
        deviceId,
        metadata: { area: "devices", revokedCount: (revokedRows || []).length },
      });
      return res.json({
        ok: true,
        blocked: blocked || { deviceId },
        revokedCount: (revokedRows || []).length,
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/auth/devices/block:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Remove bloqueio de um aparelho.
  app.delete("/api/auth/devices/block/:deviceId", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!(await requestHasFullAccess(req))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "devices" } });
        return res.status(403).json({ error: "Apenas usuários com acesso total podem desbloquear dispositivos." });
      }
      const deviceId = typeof req.params.deviceId === "string" ? decodeURIComponent(req.params.deviceId).trim() : "";
      if (!deviceId) {
        return res.status(400).json({ error: "Dispositivo inválido." });
      }
      const { data: unblocked, error } = await supabaseAdmin
        .from("workshop_blocked_devices")
        .delete()
        .eq("workshop_id", WORKSHOP_ID)
        .eq("device_id", deviceId)
        .select("device_id");
      if (error) {
        return res.status(500).json({ error: error.message || "Falha ao desbloquear." });
      }
      if ((unblocked || []).length > 0) {
        await auditFromReq(req, {
          eventType: "device_unblocked",
          outcome: "success",
          deviceId,
          metadata: { area: "devices" },
        });
      }
      return res.json({ ok: true, deviceId });
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/auth/devices/block/:deviceId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Encerrar a própria sessão no logout local (best-effort).
  app.post("/api/auth/logout", async (req, res) => {
    try {
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      if (auth?.sid && supabaseAdmin && WORKSHOP_ID) {
        const nowIso = new Date().toISOString();
        const { error: logoutError } = await supabaseAdmin
          .from("workshop_device_sessions")
          .update({ revoked_at: nowIso })
          .eq("id", auth.sid)
          .eq("workshop_id", WORKSHOP_ID)
          .is("revoked_at", null);
        rememberRevokedSession(auth.sid);
        if (!logoutError) {
          await auditFromReq(req, { eventType: "logout", outcome: "success", metadata: { area: "login" } });
        }
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/auth/logout:", err);
      return res.json({ ok: true });
    }
  });

  // Retorna o usuário do sistema se username+password forem válidos (para endpoints "meu perfil").
  async function verifySystemUser(username: string, password: string): Promise<{ id: string; username: string; display_name: string | null; photo_url: string | null } | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const u = typeof username === "string" ? username.trim() : "";
    const p = typeof password === "string" ? password : "";
    if (!u || !p) return null;
    const { data: users, error } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id, username, display_name, photo_url, password_hash")
      .eq("workshop_id", WORKSHOP_ID);
    if (error) return null;
    const uLower = u.toLowerCase();
    const user = (users || []).find((r: { username: string; password_hash: string }) => String(r.username).trim().toLowerCase() === uLower);
    if (!user || !verifyPassword(p, user.password_hash)) return null;
    return {
      id: user.id,
      username: user.username,
      display_name: user.display_name ?? null,
      photo_url: user.photo_url ?? null,
    };
  }

  app.post("/api/auth/change-my-password", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      if (!auth || auth.r !== "user" || !auth.u) {
        return res.status(403).json({
          error: "A senha da Gerência é alterada nas configurações da oficina.",
          code: "not_system_user",
        });
      }
      const bodyUsername = typeof req.body?.username === "string" ? req.body.username.trim() : "";
      const sessionUsername = typeof auth.n === "string" ? auth.n.trim() : "";
      if (bodyUsername && sessionUsername && bodyUsername.toLowerCase() !== sessionUsername.toLowerCase()) {
        return res.status(403).json({
          error: "Não é possível alterar a senha de outra conta.",
          code: "password_target_mismatch",
        });
      }
      const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
      if (!currentPassword.trim()) {
        return res.status(400).json({ error: "Informe a senha atual.", code: "current_password_required" });
      }
      const nextPassword = classifyNewLoginPassword(req.body?.newPassword);
      if (nextPassword.status === "absent") {
        return res.status(400).json({ error: "Informe a nova senha.", code: "invalid_new_password" });
      }
      if (nextPassword.status === "invalid") {
        return res.status(400).json({ error: nextPassword.message, code: "invalid_new_password" });
      }
      const ownPasswordLimit = await passwordChangeLimited(clientIp(req), `user:${auth.u}`);
      if (ownPasswordLimit === "unavailable") return rateLimitUnavailable(req, res, "password");
      if (ownPasswordLimit === "limited") {
        await auditFromReq(req, { eventType: "rate_limited", outcome: "denied", metadata: { area: "password" } });
        return res.status(429).json({
          error: "Muitas tentativas de troca de senha. Aguarde alguns minutos e tente novamente.",
          code: "rate_limited",
        });
      }
      const { data: user, error: readErr } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, password_hash")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("id", auth.u)
        .maybeSingle();
      if (readErr) return res.status(500).json({ error: "Falha ao conferir a senha atual." });
      if (!user || !verifyPassword(currentPassword, String(user.password_hash || ""))) {
        return res.status(401).json({ error: "Senha atual incorreta.", code: "invalid_credentials" });
      }
      const revoked = await revokeOtherDeviceSessions({
        role: "user",
        userId: auth.u,
        keepSessionId: auth.sid || null,
      });
      if (!revoked) {
        return res.status(503).json({
          error: "Não foi possível encerrar as outras sessões. A senha não foi alterada.",
          code: "sessions_not_revoked",
        });
      }
      const { error } = await supabaseAdmin
        .from("workshop_system_users")
        .update({ password_hash: hashPassword(nextPassword.value), updated_at: new Date().toISOString() })
        .eq("id", user.id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) return res.status(500).json({ error: "Falha ao alterar senha." });
      await auditFromReq(req, { eventType: "password_changed", outcome: "success", metadata: { area: "password" } });
      return res.json({ ok: true, passwordUpdated: true });
    } catch (err: any) {
      if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "password");
      console.error("[API] Erro em POST /api/auth/change-my-password:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /**
   * SEC-03.3 — permissões atuais do funcionário da sessão (fonte: banco).
   * Id só da sessão validada; corpo/query não concedem privilégios.
   */
  app.get("/api/auth/my-access", async (req, res) => {
    try {
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const userId = sessionProfileUserId(auth?.r === "user" ? auth.u : undefined);
      if (!userId) {
        return res.status(403).json({
          error: "A Gerência não usa permissões de funcionário.",
          code: "not_system_user",
        });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data: row, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("permissions, is_technician, updated_at")
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (error) return res.status(500).json({ error: "Falha ao ler permissões." });
      if (!row) return res.status(404).json({ error: "Usuário não encontrado." });
      const permissions =
        row.permissions && typeof row.permissions === "object" && !Array.isArray(row.permissions)
          ? row.permissions
          : {};
      return res.json({
        permissions,
        isTechnician: !!(row as { is_technician?: boolean }).is_technician,
        updatedAt: (row as { updated_at?: string | null }).updated_at ?? null,
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/auth/my-access:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/auth/my-profile", async (req, res) => {
    try {
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const userId = sessionProfileUserId(auth?.r === "user" ? auth.u : undefined);
      if (!userId) {
        return res.status(403).json({
          error: "O perfil da Gerência usa outro cadastro.",
          code: "not_system_user",
        });
      }
      const { data: row, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("username, display_name, photo_url, accent_color")
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (error) return res.status(500).json({ error: "Falha ao ler o perfil." });
      if (!row) return res.status(404).json({ error: "Usuário não encontrado." });
      return res.json({
        username: row.username,
        displayName: row.display_name || row.username,
        photoUrl: row.photo_url ?? null,
        accentColor: row.accent_color ?? null,
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/auth/my-profile:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/auth/my-profile", async (req, res) => {
    try {
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const userId = sessionProfileUserId(auth?.r === "user" ? auth.u : undefined);
      if (!userId) {
        return res.status(403).json({
          error: "O perfil da Gerência usa outro cadastro.",
          code: "not_system_user",
        });
      }
      const patch = ownProfilePatch(req.body);
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString(), ...patch };
      const { error } = await supabaseAdmin
        .from("workshop_system_users")
        .update(updates)
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) return res.status(500).json({ error: error.message });
      const { data: row } = await supabaseAdmin
        .from("workshop_system_users")
        .select("username, display_name, photo_url, accent_color")
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!row) return res.status(404).json({ error: "Usuário não encontrado." });
      return res.json({
        username: row.username,
        displayName: row.display_name || row.username,
        photoUrl: row.photo_url ?? null,
        accentColor: row.accent_color ?? null,
      });
    } catch (err: any) {
      console.error("[API] Erro em PATCH /api/auth/my-profile:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post(
    "/api/auth/my-profile/photo",
    upload.single("file"),
    async (req, res) => {
      try {
        if (!supabaseAdmin || !WORKSHOP_ID) {
          return res.status(500).json({ error: "Servidor não configurado." });
        }
        const auth = (req as unknown as { auth?: SessionPayload }).auth;
        const userId = sessionProfileUserId(auth?.r === "user" ? auth.u : undefined);
        if (!userId) {
          return res.status(403).json({
            error: "O perfil da Gerência usa outro cadastro.",
            code: "not_system_user",
          });
        }
        const file = req.file;
        if (!file || !file.buffer?.length) {
          return res.status(400).json({ error: "Arquivo de imagem não enviado." });
        }
        const bucket = VEHICLE_PHOTOS_BUCKET;
        const mime = (file.mimetype || "").toLowerCase();
        const ext =
          mime === "image/png"
            ? "png"
            : mime === "image/webp"
              ? "webp"
              : "jpg";
        const contentType =
          mime === "image/png" || mime === "image/webp" || mime === "image/jpeg" || mime === "image/jpg"
            ? mime === "image/jpg"
              ? "image/jpeg"
              : mime
            : "image/jpeg";
        const pathInBucket = `${WORKSHOP_ID}/system-users/${userId}/photo.${ext}`;
        const { error: uploadError } = await supabaseAdmin.storage
          .from(bucket)
          .upload(pathInBucket, file.buffer, { contentType, upsert: true });
        if (uploadError) {
          console.error("[API] Erro ao enviar foto do usuário:", uploadError);
          return res.status(500).json({ error: uploadError.message });
        }
        const { data: { publicUrl } } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
        if (!publicUrl) {
          return res.status(500).json({ error: "Não foi possível obter a URL pública da foto." });
        }
        const photoUrlWithCacheBust = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;
        const { data: updatedRow, error: updateErr } = await supabaseAdmin
          .from("workshop_system_users")
          .update({ photo_url: photoUrlWithCacheBust, updated_at: new Date().toISOString() })
          .eq("id", userId)
          .eq("workshop_id", WORKSHOP_ID)
          .select("photo_url")
          .maybeSingle();
        if (updateErr) {
          console.error("[API] Erro ao atualizar photo_url do usuário:", updateErr);
          return res.status(500).json({ error: updateErr.message });
        }
        if (!updatedRow) {
          return res.status(404).json({ error: "Usuário não encontrado ao salvar a foto." });
        }
        return res.json({ photoUrl: updatedRow.photo_url || photoUrlWithCacheBust });
      } catch (err: any) {
        console.error("[API] Erro em POST /api/auth/my-profile/photo:", err);
        return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  );

  app.get("/api/system-users", async (req, res) => {
    try {
      const adminPassword = adminPasswordFromReq(req);
      if (!WORKSHOP_ID || !(isAdminRequest(req) || (await verifyAdmin(ADMIN_USERNAME, adminPassword)))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "users" } });
        return res.status(403).json({ error: "Acesso negado." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, display_name, permissions, is_technician, job_title, created_at, updated_at")
        .eq("workshop_id", WORKSHOP_ID)
        .order("username");
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json(data || []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/system-users:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/system-users", async (req, res) => {
    try {
      const { adminPassword, username, password, displayName, permissions, isTechnician, jobTitle } = req.body || {};
      if (!WORKSHOP_ID || !(await verifyAdmin(ADMIN_USERNAME, adminPassword))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "users" } });
        return res.status(403).json({ error: "Acesso negado." });
      }
      const u = typeof username === "string" ? username.trim() : "";
      const nextPassword = classifyNewLoginPassword(password);
      if (!u) return res.status(400).json({ error: "Nome de usuário é obrigatório." });
      if (nextPassword.status !== "ready") {
        return res.status(400).json({
          error: nextPassword.status === "invalid" ? nextPassword.message : "Senha deve ter no mínimo 6 caracteres.",
          code: "invalid_new_password",
        });
      }
      const perms = normalizePermissionsForAdminSave(
        typeof permissions === "object" && permissions !== null ? (permissions as Record<string, boolean>) : {}
      );
      const isTech = isTechnician === true || isTechnician === "true";
      const job = typeof jobTitle === "string" ? jobTitle.trim() || null : null;
      const { data, error } = await supabaseAdmin
        .from("workshop_system_users")
        .insert({
          workshop_id: WORKSHOP_ID,
          username: u,
          password_hash: hashPassword(nextPassword.value),
          display_name: typeof displayName === "string" ? displayName.trim() || null : null,
          permissions: perms,
          is_technician: isTech,
          job_title: job,
          updated_at: new Date().toISOString(),
        })
        .select("id, username, display_name, permissions, is_technician, job_title, created_at, updated_at")
        .single();
      if (error) {
        if (error.code === "23505") return res.status(400).json({ error: "Este nome de usuário já existe." });
        return res.status(500).json({ error: error.message });
      }
      await auditFromReq(req, {
        eventType: "employee_created",
        outcome: "success",
        actorUserId: null,
        metadata: { area: "users", targetUserId: data.id },
      });
      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/system-users:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/system-users/:id", async (req, res) => {
    try {
      const { adminPassword, password, displayName, permissions, permissionsMode, isTechnician, jobTitle } =
        req.body || {};
      if (!WORKSHOP_ID || !(await verifyAdmin(ADMIN_USERNAME, adminPassword))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "users" } });
        return res.status(403).json({ error: "Acesso negado." });
      }
      const id = req.params.id;
      let permissionBefore: Record<string, boolean> | null = null;
      let permissionAfter: Record<string, boolean> | null = null;
      const nextPassword = classifyNewLoginPassword(password);
      if (nextPassword.status === "invalid") {
        return res.status(400).json({ error: nextPassword.message, code: "invalid_new_password" });
      }
      const nextUpdatedAt = new Date().toISOString();
      const updates: Record<string, unknown> = { updated_at: nextUpdatedAt };
      let expectedUpdatedAt: string | undefined;
      let userWasFound = false;

      if (typeof permissions === "object" && permissions !== null) {
        const mode = permissionsMode === "merge" ? "merge" : "replace";
        const { data: existingRow, error: loadError } = await supabaseAdmin
          .from("workshop_system_users")
          .select("permissions, updated_at")
          .eq("id", id)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle();
        const load = interpretPermissionsLoad({
          data: existingRow
            ? {
                permissions: existingRow.permissions,
                updated_at: (existingRow as { updated_at?: string | null }).updated_at ?? null,
              }
            : null,
          error: loadError,
        });
        if (load.ok === false) {
          if (load.reason === "read_error") {
            return res.status(500).json({
              error: load.message,
              code: "permissions_read_failed",
            });
          }
          return res.status(404).json({ error: "Usuário não encontrado." });
        }
        userWasFound = true;
        const plan = planSystemUserPermissionsUpdate({
          mode,
          patch: permissions as Record<string, boolean>,
          load,
        });
        if (plan.ok === false) {
          if (plan.reason === "read_error") {
            return res.status(500).json({ error: plan.message, code: "permissions_read_failed" });
          }
          if (plan.reason === "cas_unavailable") {
            return res.status(409).json({
              error: plan.message,
              code: "permissions_cas_unavailable",
            });
          }
          return res.status(404).json({ error: "Usuário não encontrado." });
        }
        updates.permissions = plan.nextPermissions;
        expectedUpdatedAt = plan.expectedUpdatedAt;
        permissionBefore =
          existingRow?.permissions && typeof existingRow.permissions === "object" && !Array.isArray(existingRow.permissions)
            ? (existingRow.permissions as Record<string, boolean>)
            : {};
        permissionAfter = plan.nextPermissions as Record<string, boolean>;
      } else {
        // Sem patch de permissions: ainda assim carrega updated_at para CAS obrigatório.
        const { data: existingRow, error: loadError } = await supabaseAdmin
          .from("workshop_system_users")
          .select("updated_at")
          .eq("id", id)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle();
        if (loadError) {
          return res.status(500).json({
            error: loadError.message || "Falha ao ler o usuário.",
            code: "permissions_read_failed",
          });
        }
        if (!existingRow) {
          return res.status(404).json({ error: "Usuário não encontrado." });
        }
        userWasFound = true;
        const casToken = casTokenFromUpdatedAt(
          (existingRow as { updated_at?: string | null }).updated_at ?? null
        );
        if (!casToken) {
          return res.status(409).json({
            error:
              "Não é possível atualizar com segurança: registro sem updated_at para controle de concorrência.",
            code: "permissions_cas_unavailable",
          });
        }
        expectedUpdatedAt = casToken;
      }

      // Só grava campos explicitamente enviados (atalho de aprovação não mexe em nome/função).
      if (typeof displayName === "string") updates.display_name = displayName.trim() || null;
      if (nextPassword.status === "ready") updates.password_hash = hashPassword(nextPassword.value);
      if (isTechnician !== undefined) updates.is_technician = isTechnician === true || isTechnician === "true";
      if (jobTitle !== undefined) updates.job_title = typeof jobTitle === "string" ? jobTitle.trim() || null : null;

      if (typeof expectedUpdatedAt !== "string" || !expectedUpdatedAt.trim()) {
        return res.status(409).json({
          error:
            "Não é possível atualizar com segurança: registro sem updated_at para controle de concorrência.",
          code: "permissions_cas_unavailable",
        });
      }
      if (nextPassword.status === "ready") {
        const resetLimit = await passwordChangeLimited(clientIp(req), `reset:${id}`);
        if (resetLimit === "unavailable") return rateLimitUnavailable(req, res, "password");
        if (resetLimit === "limited") {
          await auditFromReq(req, { eventType: "rate_limited", outcome: "denied", metadata: { area: "password" } });
          return res.status(429).json({
            error: "Muitas tentativas de troca de senha. Aguarde alguns minutos e tente novamente.",
            code: "rate_limited",
          });
        }
      }
      // Sem transação entre as duas tabelas (isso exigiria função no banco).
      // A revogação vem antes: se ela falha, a senha não muda. Se a senha falha
      // depois, as sessões desse funcionário já estão encerradas e a senha antiga permanece.
      if (nextPassword.status === "ready") {
        const revoked = await revokeOtherDeviceSessions({ role: "user", userId: id, keepSessionId: null });
        if (!revoked) {
          return res.status(503).json({
            error: "Não foi possível encerrar as sessões antigas. A senha não foi alterada.",
            code: "sessions_not_revoked",
          });
        }
      }

      // Compare-and-swap otimista em updated_at (sem migration). Sempre obrigatório.
      let updateQuery = supabaseAdmin
        .from("workshop_system_users")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .eq("updated_at", expectedUpdatedAt);
      const { data, error } = await updateQuery
        .select("id, username, display_name, permissions, is_technician, job_title, created_at, updated_at")
        .maybeSingle();
      const write = interpretOptimisticPermissionsWrite({
        data: data as Record<string, unknown> | null,
        error,
        userWasFound,
      });
      if (write.ok === false) {
        if (write.reason === "write_error") {
          return res.status(500).json({ error: write.message });
        }
        if (write.reason === "not_found") {
          return res.status(404).json({ error: "Usuário não encontrado." });
        }
        return res.status(409).json({
          error: "O cadastro foi alterado por outra sessão. Recarregue e tente de novo.",
          code: "permissions_conflict",
        });
      }
      if (permissionAfter) {
        const permissionKeys = changedPermissionKeys(permissionBefore, permissionAfter);
        if (permissionKeys.length > 0) {
          await auditFromReq(req, {
            eventType: "permissions_changed",
            outcome: "success",
            actorUserId: null,
            metadata: { area: "users", permissionKeys, targetUserId: String(id) },
          });
        }
      }
      if (nextPassword.status === "ready") {
        await auditFromReq(req, {
          eventType: "password_changed",
          outcome: "success",
          actorUserId: null,
          metadata: { area: "password", targetUserId: String(id) },
        });
      }
      return res.json({ ...write.row, passwordUpdated: nextPassword.status === "ready" });
    } catch (err: any) {
      if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "password");
      console.error("[API] Erro em PUT /api/system-users/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/system-users/:id", async (req, res) => {
    try {
      const adminPassword = adminPasswordFromReq(req);
      if (!WORKSHOP_ID || !(isAdminRequest(req) || (await verifyAdmin(ADMIN_USERNAME, adminPassword)))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "users" } });
        return res.status(403).json({ error: "Acesso negado." });
      }
      const { data: removed, error } = await supabaseAdmin
        .from("workshop_system_users")
        .delete()
        .eq("id", req.params.id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id");
      if (error) return res.status(500).json({ error: error.message });
      if ((removed || []).length > 0) {
        await auditFromReq(req, {
          eventType: "employee_removed",
          outcome: "success",
          actorUserId: null,
          metadata: { area: "users", targetUserId: String(req.params.id) },
        });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/system-users/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Lista resumida de todos os usuários (sem senha) — Radar de Qualidade, selects, etc. */
  app.get("/api/system-users/directory", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, display_name, job_title")
        .eq("workshop_id", WORKSHOP_ID)
        .order("username", { ascending: true });
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/system-users/directory:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Lista de técnicos para atribuição nos cards: usuários do sistema com is_technician = true
  app.get("/api/system-users/technicians", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, display_name, job_title, accent_color, photo_url")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("is_technician", true)
        .order("display_name")
        .order("username");
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/system-users/technicians:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- CONFIGURAÇÕES DA OFICINA (login pátio) -----------------
  const DEFAULT_LAB_PRODUCT_KINDS = [
    { id: "completo", label: "Módulo completo" },
    { id: "eletronico", label: "Módulo eletrônico" },
    { id: "hidraulico", label: "Módulo hidráulico" },
    { id: "pinca_freio", label: "Pinça de freio" },
    { id: "outro", label: "Outro produto" },
  ];

  function slugifyKindId(raw: unknown): string {
    return String(raw ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48);
  }

  function normalizeLabProductKinds(list: any): { id: string; label: string; photoUrl?: string }[] {
    if (!Array.isArray(list) || list.length === 0) return [...DEFAULT_LAB_PRODUCT_KINDS];
    const seen = new Set<string>();
    const cleaned: { id: string; label: string; photoUrl?: string }[] = [];
    for (const item of list) {
      const label = String(item?.label ?? "").trim();
      let id = slugifyKindId(String(item?.id ?? "") || label);
      if (!id || !label) continue;
      if (seen.has(id)) {
        let n = 2;
        while (seen.has(`${id}_${n}`)) n += 1;
        id = `${id}_${n}`;
      }
      seen.add(id);
      const photoRaw = item?.photoUrl ?? item?.photo_url;
      const photoUrl =
        typeof photoRaw === "string" && photoRaw.trim() ? photoRaw.trim() : null;
      cleaned.push(photoUrl ? { id, label, photoUrl } : { id, label });
    }
    if (!cleaned.some((k) => k.id === "outro")) {
      cleaned.push({ id: "outro", label: "Outro produto" });
    }
    return cleaned.length ? cleaned : [...DEFAULT_LAB_PRODUCT_KINDS];
  }

  function parseLabProductKindsValue(
    raw: string | null | undefined
  ): { id: string; label: string; photoUrl?: string }[] {
    const s = (raw ?? "").trim();
    if (!s) return [...DEFAULT_LAB_PRODUCT_KINDS];
    try {
      return normalizeLabProductKinds(JSON.parse(s));
    } catch {
      return [...DEFAULT_LAB_PRODUCT_KINDS];
    }
  }

  const DEFAULT_LAB_QUICK_SERVICES = [
    { id: "limpeza_valvulas", label: "Limpeza de Válvulas", color: "violet", sortOrder: 0, absOnly: true, allowPreApproval: true },
    { id: "reparo_modulo_eletronico", label: "Reparo Módulo Eletrônico", color: "sky", sortOrder: 1, absOnly: true },
    { id: "substituicao_modulo_hidraulico", label: "Substituição Módulo Hidráulico", color: "amber", sortOrder: 2, absOnly: true },
    { id: "substituicao_modulo_eletronico", label: "Substituição Módulo Eletrônico", color: "indigo", sortOrder: 3, absOnly: true },
    { id: "reparo_valvulas_hidraulicas", label: "Reparo das Válvulas Hidráulicas", color: "teal", sortOrder: 4, absOnly: true },
    { id: "revisao_completa", label: "Revisão Completa", color: "rose", sortOrder: 5, absOnly: true },
    { id: "teste_bancada", label: "Teste em Bancada", color: "emerald", sortOrder: 6, absOnly: true },
  ];

  const LAB_QUICK_SERVICE_COLORS = new Set(["violet", "sky", "amber", "indigo", "teal", "rose", "emerald"]);

  function normalizeLabQuickServices(list: any): {
    id: string;
    label: string;
    color: string;
    sortOrder: number;
    absOnly: boolean;
    allowPreApproval?: boolean;
  }[] {
    if (!Array.isArray(list) || list.length === 0) return [...DEFAULT_LAB_QUICK_SERVICES];
    const seen = new Set<string>();
    const cleaned: {
      id: string;
      label: string;
      color: string;
      sortOrder: number;
      absOnly: boolean;
      allowPreApproval?: boolean;
    }[] = [];
    for (const item of list) {
      const label = String(item?.label ?? "").trim();
      let id = slugifyKindId(String(item?.id ?? "") || label);
      if (!id || !label) continue;
      if (seen.has(id)) {
        let n = 2;
        while (seen.has(`${id}_${n}`)) n += 1;
        id = `${id}_${n}`;
      }
      seen.add(id);
      const colorRaw = String(item?.color ?? "violet").trim();
      const color = LAB_QUICK_SERVICE_COLORS.has(colorRaw) ? colorRaw : "violet";
      cleaned.push({
        id,
        label,
        color,
        sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item.sortOrder) : cleaned.length,
        absOnly: item?.absOnly !== false,
        allowPreApproval: item?.allowPreApproval === true,
      });
    }
    cleaned.sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, "pt-BR"));
    return cleaned.length ? cleaned : [...DEFAULT_LAB_QUICK_SERVICES];
  }

  function parseLabQuickServicesValue(raw: string | null | undefined) {
    const s = (raw ?? "").trim();
    if (!s) return [...DEFAULT_LAB_QUICK_SERVICES];
    try {
      return normalizeLabQuickServices(JSON.parse(s));
    } catch {
      return [...DEFAULT_LAB_QUICK_SERVICES];
    }
  }

  function parseLabelTemplatesValue(raw: string | null | undefined): unknown | null {
    const s = (raw ?? "").trim();
    if (!s) return null;
    try {
      const parsed = JSON.parse(s);
      if (!parsed || typeof parsed !== "object") return null;
      if (
        !(parsed.lab_os || parsed.estoque || parsed.chave || parsed.pecas_os || parsed.abs_modulo)
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  app.get("/api/workshop-settings", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data } = await supabaseAdmin
        .from("workshop_settings")
        .select("key, value")
        .eq("workshop_id", WORKSHOP_ID);

      const map = (data || []).reduce((acc: Record<string, string>, r: { key: string; value: string | null }) => {
        acc[r.key] = r.value ?? "";
        return acc;
      }, {});
      let appAppearance: unknown = null;
      const rawAppearance = map.app_appearance?.trim();
      if (rawAppearance) {
        try {
          appAppearance = JSON.parse(rawAppearance);
        } catch {
          appAppearance = null;
        }
      }
      return res.json(
        withWorkshopSecretFlags(
          {
            patioLoginEnabled: map.patio_login_enabled !== "false",
            technicianAccessReception: map.technician_access_reception === "true",
            technicianAccessAgenda: map.technician_access_agenda === "true",
            technicianAccessPatio: map.technician_access_patio !== "false",
            adminDisplayName: map.admin_display_name || "Rei do ABS",
            adminPhotoUrl: map.admin_photo_url || null,
            appAppearance,
            labProductKinds: parseLabProductKindsValue(map.lab_product_kinds),
            labQuickServices: parseLabQuickServicesValue(map.lab_quick_services),
            labelTemplates: parseLabelTemplatesValue(map.label_templates),
            aiImproveTextLevel: normalizeAiImproveTextLevel(map.ai_improve_text_level),
          },
          map
        )
      );
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-settings:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Notificações do sistema (central): tipos para gerência e usuários selecionados */
  app.get("/api/workshop/system-notifications", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      // SEC-04.3: GET exige Gerência | full_access | access_notificacoes_sistema (sem elevação por senha).
      const notifActor = await loadWorkshopSettingsActor(req);
      const notifAuthz = authorizeSystemNotificationsGet(notifActor);
      if (!notifAuthz.ok) {
        console.warn(
          "[API] system-notifications GET authz deny",
          JSON.stringify(
            systemNotificationsAuthzLogFields(notifAuthz, {
              route: "GET /api/workshop/system-notifications",
              role: notifActor.role,
            })
          )
        );
        return res.status(notifAuthz.httpStatus).json({
          error: systemNotificationsAuthzErrorMessage(notifAuthz),
          code: notifAuthz.httpStatus === 401 ? "session_invalid" : "permission_denied",
        });
      }
      const cfg = await getSystemNotificationConfig();
      const { data: users } = await supabaseAdmin
        .from("workshop_system_users")
        .select("id, username, display_name, permissions")
        .eq("workshop_id", WORKSHOP_ID)
        .order("display_name", { ascending: true })
        .order("username");

      const availableUsers = (users || []).map(
        (u: {
          id: string;
          username: string;
          display_name: string | null;
          permissions?: Record<string, boolean> | null;
        }) => ({
          id: u.id,
          username: u.username,
          displayName: u.display_name || u.username,
          fullAccess: !!(u.permissions as Record<string, boolean> | null)?.full_access,
        })
      );

      const userMap = new Map(availableUsers.map((u) => [u.id, u]));
      const subscribers = cfg.hasExplicitConfig
        ? cfg.subscribers
            .map((s) => {
              const u = userMap.get(s.systemUserId);
              if (!u) return null;
              return {
                systemUserId: s.systemUserId,
                notificationTypes: s.notificationTypes,
                displayName: u.displayName,
              };
            })
            .filter(Boolean)
        : availableUsers.map((u) => ({
            systemUserId: u.id,
            notificationTypes: [...DEFAULT_SYSTEM_NOTIFICATION_TYPES],
            displayName: u.displayName,
          }));

      const fullAccessUsers = availableUsers.filter((u) => u.fullAccess);
      const commentPopupRecipientIds = cfg.commentPopupRecipientIds.filter((id) =>
        fullAccessUsers.some((u) => u.id === id)
      );

      return res.json({
        adminNotificationTypes: cfg.hasExplicitConfig
          ? cfg.adminNotificationTypes
          : [...DEFAULT_SYSTEM_NOTIFICATION_TYPES],
        subscribers,
        availableUsers,
        fullAccessUsers,
        commentPopupRecipientIds,
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop/system-notifications:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop/system-notifications", async (req, res) => {
    try {
      const { adminPassword, adminNotificationTypes, subscribers, commentPopupRecipientIds } =
        req.body || {};
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }

      // SEC-04.3: privilegio (admin | full_access | access_notificacoes_sistema)
      // ou elevação legada por senha Gerência (exige sessão autenticada).
      // Authz completa antes de normalizar / upsert.
      const notifActor = await loadWorkshopSettingsActor(req);
      const passwordProvided =
        typeof adminPassword === "string" && adminPassword.trim().length > 0;
      let passwordValid: boolean | null = null;
      if (passwordProvided) {
        passwordValid = await verifyAdmin(ADMIN_USERNAME, adminPassword);
      }
      const notifAuthz = authorizeSystemNotificationsPut(notifActor, {
        passwordProvided,
        passwordValid,
      });
      if (!notifAuthz.ok) {
        console.warn(
          "[API] system-notifications PUT authz deny",
          JSON.stringify(
            systemNotificationsAuthzLogFields(notifAuthz, {
              route: "PUT /api/workshop/system-notifications",
              role: notifActor.role,
              passwordProvided,
            })
          )
        );
        return res.status(notifAuthz.httpStatus).json({
          error: systemNotificationsAuthzErrorMessage(notifAuthz),
          code: notifAuthz.httpStatus === 401 ? "session_invalid" : "permission_denied",
        });
      }

      const normalizedAdmin = Array.isArray(adminNotificationTypes)
        ? adminNotificationTypes
            .filter((x: unknown): x is string => typeof x === "string")
            .filter((x) => isValidSystemNotificationType(x))
        : [];
      const normalizedSubscribers = parseSystemNotificationSubscribers(subscribers);

      const requestedPopupIds = Array.isArray(commentPopupRecipientIds)
        ? commentPopupRecipientIds
            .filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim())
        : [];
      let normalizedPopupIds: string[] = [];
      if (requestedPopupIds.length > 0) {
        const { data: fullUsers } = await supabaseAdmin
          .from("workshop_system_users")
          .select("id, permissions")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", requestedPopupIds);
        normalizedPopupIds = (fullUsers || [])
          .filter((u: { id: string; permissions?: Record<string, boolean> | null }) => {
            const perms = (u.permissions as Record<string, boolean> | null) || {};
            return !!perms.full_access;
          })
          .map((u: { id: string }) => u.id);
      }

      const nowIso = new Date().toISOString();
      const rows = [
        {
          workshop_id: WORKSHOP_ID,
          key: "system_notifications_admin_types",
          value: JSON.stringify(normalizedAdmin),
          updated_at: nowIso,
        },
        {
          workshop_id: WORKSHOP_ID,
          key: "system_notifications_user_subscribers",
          value: JSON.stringify(normalizedSubscribers),
          updated_at: nowIso,
        },
        {
          workshop_id: WORKSHOP_ID,
          key: "comment_popup_recipient_ids",
          value: JSON.stringify(normalizedPopupIds),
          updated_at: nowIso,
        },
      ];
      const { error } = await supabaseAdmin.from("workshop_settings").upsert(rows, { onConflict: "workshop_id,key" });
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop/system-notifications:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-settings", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const writeBody = pickWorkshopSettingsWrite(req.body || {});
      const {
        patioLoginEnabled,
        adminDisplayName,
        adminPhotoUrl,
        technicianAccessReception,
        technicianAccessAgenda,
        technicianAccessPatio,
        appAppearance,
        labProductKinds,
        labQuickServices,
        labelTemplates,
        aiImproveTextLevel,
      } = writeBody;

      // SEC-04.2: autorização atômica por grupo (G0–G3) antes de qualquer upsert.
      // Secrets vazios não contam; campos desconhecidos já foram filtrados.
      // full_access ≠ Gerência para G0/G1. Falha de lookup → 403.
      const settingsActor = await loadWorkshopSettingsActor(req);
      const authz = authorizeWorkshopSettingsWrite(settingsActor, writeBody);
      if (!authz.ok) {
        const deniedKeys = securitySettingKeys([
          typeof writeBody.patioLoginEnabled === "boolean" ? "patio_login_enabled" : "",
          ...plannedSecretWrites(writeBody).map((secret) => secret.key),
        ]);
        if (deniedKeys.length > 0) {
          await auditFromReq(req, {
            eventType: "admin_access_denied",
            outcome: "denied",
            metadata: { area: "settings", changedKeys: deniedKeys },
          });
        }
        console.warn(
          "[API] workshop-settings authz deny",
          JSON.stringify(
            workshopSettingsAuthzLogFields(authz, {
              route: "PUT /api/workshop-settings",
              role: settingsActor.role,
            })
          )
        );
        return res.status(403).json({
          error: workshopSettingsAuthzErrorMessage(authz),
          code: "permission_denied",
        });
      }
      const nextAdminPassword = classifyNewLoginPassword(writeBody.adminPassword);
      if (nextAdminPassword.status === "invalid") {
        return res.status(400).json({ error: nextAdminPassword.message, code: "invalid_new_password" });
      }

      const updates: { key: string; value: string; updated_at: string }[] = [];
      const nowIso = new Date().toISOString();
      if (typeof patioLoginEnabled === "boolean") {
        updates.push({ key: "patio_login_enabled", value: String(patioLoginEnabled), updated_at: nowIso });
      }
      for (const secret of plannedSecretWrites(writeBody)) {
        updates.push({
          key: secret.key,
          value: secret.key === "admin_password" ? hashPassword(secret.value) : secret.value,
          updated_at: nowIso,
        });
      }
      if (typeof adminDisplayName === "string") {
        updates.push({ key: "admin_display_name", value: adminDisplayName.trim() || "Rei do ABS", updated_at: new Date().toISOString() });
      }
      if (typeof adminPhotoUrl === "string") {
        updates.push({ key: "admin_photo_url", value: adminPhotoUrl.trim(), updated_at: new Date().toISOString() });
      }
      if (typeof technicianAccessReception === "boolean") {
        updates.push({ key: "technician_access_reception", value: String(technicianAccessReception), updated_at: new Date().toISOString() });
      }
      if (typeof technicianAccessAgenda === "boolean") {
        updates.push({ key: "technician_access_agenda", value: String(technicianAccessAgenda), updated_at: new Date().toISOString() });
      }
      if (typeof technicianAccessPatio === "boolean") {
        updates.push({ key: "technician_access_patio", value: String(technicianAccessPatio), updated_at: new Date().toISOString() });
      }
      if (appAppearance !== undefined && appAppearance !== null && typeof appAppearance === "object") {
        updates.push({
          key: "app_appearance",
          value: JSON.stringify(appAppearance),
          updated_at: new Date().toISOString(),
        });
      }
      if (Array.isArray(labProductKinds)) {
        updates.push({
          key: "lab_product_kinds",
          value: JSON.stringify(normalizeLabProductKinds(labProductKinds)),
          updated_at: new Date().toISOString(),
        });
      }
      if (Array.isArray(labQuickServices)) {
        updates.push({
          key: "lab_quick_services",
          value: JSON.stringify(normalizeLabQuickServices(labQuickServices)),
          updated_at: new Date().toISOString(),
        });
      }
      if (labelTemplates !== undefined && labelTemplates !== null && typeof labelTemplates === "object") {
        updates.push({
          key: "label_templates",
          value: JSON.stringify(labelTemplates),
          updated_at: new Date().toISOString(),
        });
      }
      if (aiImproveTextLevel !== undefined && aiImproveTextLevel !== null) {
        updates.push({
          key: "ai_improve_text_level",
          value: normalizeAiImproveTextLevel(aiImproveTextLevel),
          updated_at: new Date().toISOString(),
        });
      }
      if (updates.length === 0) {
        return res.status(400).json({ error: "Nada para atualizar." });
      }
      if (updates.some((item) => item.key === "admin_password")) {
        const auth = (req as unknown as { auth?: SessionPayload }).auth;
        const adminPasswordLimit = await passwordChangeLimited(clientIp(req), "gerência");
        if (adminPasswordLimit === "unavailable") return rateLimitUnavailable(req, res, "password");
        if (adminPasswordLimit === "limited") {
          await auditFromReq(req, { eventType: "rate_limited", outcome: "denied", metadata: { area: "password" } });
          return res.status(429).json({
            error: "Muitas tentativas de troca de senha. Aguarde alguns minutos e tente novamente.",
            code: "rate_limited",
          });
        }
        const revoked = await revokeOtherDeviceSessions({
          role: "admin",
          keepSessionId: auth?.sid || null,
        });
        if (!revoked) {
          return res.status(503).json({
            error: "Não foi possível encerrar as outras sessões. A senha não foi alterada.",
            code: "sessions_not_revoked",
          });
        }
      }
      for (const u of updates) {
        const { error: upsertErr } = await supabaseAdmin.from("workshop_settings").upsert(
          { workshop_id: WORKSHOP_ID, key: u.key, value: u.value, updated_at: u.updated_at },
          { onConflict: "workshop_id,key" }
        );
        if (upsertErr) {
          console.error("[API] Erro ao salvar workshop_settings:", u.key, upsertErr);
          return res.status(500).json({ error: "Falha ao salvar configuração. Tente novamente." });
        }
      }
      const { data } = await supabaseAdmin
        .from("workshop_settings")
        .select("key, value")
        .eq("workshop_id", WORKSHOP_ID)
        .in("key", [
          "patio_login_enabled",
          "patio_pin",
          "technician_access_reception",
          "technician_access_agenda",
          "technician_access_patio",
          "admin_display_name",
          "admin_photo_url",
          "vehicle_delete_password",
          "stock_guard_password",
          "app_appearance",
          "lab_product_kinds",
          "lab_quick_services",
          "label_templates",
          "ai_improve_text_level",
        ]);
      const map = (data || []).reduce((acc: Record<string, string>, r: { key: string; value: string | null }) => {
        acc[r.key] = r.value ?? "";
        return acc;
      }, {});
      let appAppearanceOut: unknown = null;
      const rawApp = map.app_appearance?.trim();
      if (rawApp) {
        try {
          appAppearanceOut = JSON.parse(rawApp);
        } catch {
          appAppearanceOut = null;
        }
      }
      const changedKeys = securitySettingKeys(updates.map((item) => item.key));
      if (changedKeys.length > 0) {
        await auditFromReq(req, {
          eventType: "security_settings_changed",
          outcome: "success",
          actorUserId: null,
          metadata: { area: "settings", changedKeys },
        });
        if (changedKeys.includes("admin_password")) {
          await auditFromReq(req, {
            eventType: "password_changed",
            outcome: "success",
            actorUserId: null,
            metadata: { area: "gerencia" },
          });
        }
      }
      return res.json(
        withWorkshopSecretFlags(
          {
            patioLoginEnabled: map.patio_login_enabled !== "false",
            technicianAccessReception: map.technician_access_reception === "true",
            technicianAccessAgenda: map.technician_access_agenda === "true",
            technicianAccessPatio: map.technician_access_patio !== "false",
            adminDisplayName: map.admin_display_name || "Rei do ABS",
            adminPhotoUrl: map.admin_photo_url || null,
            appAppearance: appAppearanceOut,
            labProductKinds: parseLabProductKindsValue(map.lab_product_kinds),
            labQuickServices: parseLabQuickServicesValue(map.lab_quick_services),
            labelTemplates: parseLabelTemplatesValue(map.label_templates),
            aiImproveTextLevel: normalizeAiImproveTextLevel(map.ai_improve_text_level),
            adminPasswordUpdated: nextAdminPassword.status === "ready",
          },
          map
        )
      );
    } catch (err: any) {
      if (err instanceof AuthRateLimitUnavailable) return rateLimitUnavailable(req, res, "password");
      console.error("[API] Erro em PUT /api/workshop-settings:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  function securityEventSearch(req: express.Request): URLSearchParams {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === "string") params.set(key, value);
    }
    return params;
  }

  async function loadSecurityEvents(query: {
    from?: string | null;
    to?: string | null;
    eventType?: string | null;
    outcome?: string | null;
    actorUserId?: string | null;
    cursor?: { occurredAt: string; id: string } | null;
  }, cap: number): Promise<SecurityEventRow[] | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    let request = supabaseAdmin
      .from("workshop_security_events")
      .select("id, workshop_id, occurred_at, event_type, outcome, actor_user_id, session_id, device_id, origin, client_ref, metadata")
      .eq("workshop_id", WORKSHOP_ID);
    if (query.from) request = request.gte("occurred_at", new Date(query.from).toISOString());
    if (query.to) request = request.lte("occurred_at", new Date(query.to).toISOString());
    if (query.eventType) request = request.eq("event_type", query.eventType);
    if (query.outcome) request = request.eq("outcome", query.outcome);
    if (query.actorUserId) request = request.eq("actor_user_id", query.actorUserId);
    if (query.cursor) request = request.lte("occurred_at", query.cursor.occurredAt);
    const { data, error } = await request
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(cap);
    if (error) return null;
    return (data || []) as SecurityEventRow[];
  }

  app.get("/api/security-events/summary", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!(await requestHasFullAccess(req))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "audit" } });
        return res.status(403).json({ error: "Acesso negado.", code: "permission_denied" });
      }
      const parsed = parseSecurityEventQuery(WORKSHOP_ID, securityEventSearch(req));
      if (parsed.ok === false) return res.status(400).json({ error: parsed.error });
      const rows = await loadSecurityEvents(parsed.query, SECURITY_AUDIT_SUMMARY_CAP + 1);
      if (!rows) return res.status(500).json({ error: "Falha ao ler o histórico." });
      const summary = summarizeSecurityEvents(
        rows.slice(0, SECURITY_AUDIT_SUMMARY_CAP),
        WORKSHOP_ID,
        parsed.query.from,
        parsed.query.to
      );
      return res.json({ ...summary, truncated: rows.length > SECURITY_AUDIT_SUMMARY_CAP });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/security-events/summary:", err);
      return res.status(500).json({ error: "Falha ao ler o histórico." });
    }
  });

  app.get("/api/security-events", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!(await requestHasFullAccess(req))) {
        await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "audit" } });
        return res.status(403).json({ error: "Acesso negado.", code: "permission_denied" });
      }
      const parsed = parseSecurityEventQuery(WORKSHOP_ID, securityEventSearch(req));
      if (parsed.ok === false) return res.status(400).json({ error: parsed.error });
      const rows = await loadSecurityEvents(parsed.query, SECURITY_AUDIT_FETCH_CAP);
      if (!rows) return res.status(500).json({ error: "Falha ao ler o histórico." });
      const page = pageSecurityEvents(rows, parsed.query);
      return res.json({
        events: page.events.map(publicSecurityEvent),
        nextCursor: page.nextCursor,
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/security-events:", err);
      return res.status(500).json({ error: "Falha ao ler o histórico." });
    }
  });

  const securityAlertEvalAt = new Map<string, number>();
  const SECURITY_ALERT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const SECURITY_ALERT_EVENT_TYPES = [
    "rate_limited",
    "session_check_unavailable",
    "rate_limit_unavailable",
    "password_changed",
    "permissions_changed",
    "employee_created",
    "employee_removed",
    "security_settings_changed",
    "device_blocked_admin",
    "device_unblocked",
    "session_revoked_admin",
    "device_blocked",
  ];

  function securityAlertVolumeSource(): "postgres" | "unavailable" {
    const mode = String(process.env.AUTH_RATE_LIMIT_STORE ?? "memory").trim().toLowerCase();
    return mode === "postgres" ? "postgres" : "unavailable";
  }

  function mapStoredAlert(row: Record<string, unknown>): StoredSecurityAlert | null {
    const status = row.status;
    const severity = row.severity;
    if (status !== "new" && status !== "seen" && status !== "resolved") return null;
    if (severity !== "info" && severity !== "warning" && severity !== "important") return null;
    return {
      id: String(row.id),
      dedupeKey: String(row.dedupe_key || ""),
      status,
      severity,
      occurrenceCount: typeof row.occurrence_count === "number" ? row.occurrence_count : 1,
      evidence: row.evidence && typeof row.evidence === "object" ? (row.evidence as Record<string, unknown>) : {},
    };
  }

  function publicSecurityAlert(row: Record<string, unknown>, updates: Array<Record<string, unknown>>) {
    return {
      id: String(row.id),
      ruleId: String(row.rule_id || ""),
      severity: row.severity,
      status: row.status,
      title: String(row.title || ""),
      explanation: String(row.explanation || ""),
      occurrenceCount: row.occurrence_count,
      conditionActive: row.condition_active !== false,
      firstSeenAt: row.first_seen_at,
      lastSeenAt: row.last_seen_at,
      resolvedAt: row.resolved_at ?? null,
      evidence: publicAlertEvidence(row.evidence),
      updates: updates.map((update) => ({
        occurredAt: update.occurred_at,
        fromStatus: update.from_status ?? null,
        toStatus: update.to_status,
        actorUserId: update.actor_user_id ?? null,
        actorRole: update.actor_role,
      })),
    };
  }

  async function listSecurityAlerts(): Promise<{ alerts: ReturnType<typeof publicSecurityAlert>[]; pending: number; truncated: boolean } | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const { data, error } = await supabaseAdmin
      .from("workshop_security_alerts")
      .select("id, rule_id, severity, status, title, explanation, occurrence_count, condition_active, first_seen_at, last_seen_at, resolved_at, evidence")
      .eq("workshop_id", WORKSHOP_ID)
      .order("last_seen_at", { ascending: false })
      .limit(SECURITY_ALERT_LIST_CAP + 1);
    if (error) return null;
    const rows = (data || []) as Array<Record<string, unknown>>;
    const truncated = rows.length > SECURITY_ALERT_LIST_CAP;
    const page = rows.slice(0, SECURITY_ALERT_LIST_CAP);
    const ids = page.map((row) => String(row.id));
    let history: Array<Record<string, unknown>> = [];
    if (ids.length) {
      const updates = await supabaseAdmin
        .from("workshop_security_alert_updates")
        .select("alert_id, occurred_at, from_status, to_status, actor_user_id, actor_role")
        .eq("workshop_id", WORKSHOP_ID)
        .in("alert_id", ids)
        .order("occurred_at", { ascending: false })
        .limit(200);
      if (updates.error) return null;
      history = (updates.data || []) as Array<Record<string, unknown>>;
    }
    const alerts = page.map((row) =>
      publicSecurityAlert(
        row,
        history.filter((update) => update.alert_id === row.id).slice(0, 20)
      )
    );
    const pending = alerts.filter((alert) => alert.status === "new").length;
    return { alerts, pending, truncated };
  }

  async function loadStoredSecurityAlerts(): Promise<StoredSecurityAlert[] | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const { data, error } = await supabaseAdmin
      .from("workshop_security_alerts")
      .select("id, dedupe_key, status, severity, occurrence_count, evidence")
      .eq("workshop_id", WORKSHOP_ID)
      .order("last_seen_at", { ascending: false })
      .limit(200);
    if (error) return null;
    return ((data || []) as Array<Record<string, unknown>>).map(mapStoredAlert).filter((row): row is StoredSecurityAlert => !!row);
  }

  function securityAlertRpcText(data: unknown): string {
    if (typeof data === "string") return data;
    if (Array.isArray(data) && typeof data[0] === "string") return data[0];
    return "";
  }

  async function denySecurityAlert(req: express.Request, res: express.Response): Promise<boolean> {
    if (await requestHasFullAccess(req)) return false;
    await auditFromReq(req, { eventType: "admin_access_denied", outcome: "denied", metadata: { area: "audit" } });
    res.status(403).json({ error: "Acesso negado.", code: "permission_denied" });
    return true;
  }

  app.get("/api/security-alerts", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) return res.status(500).json({ error: "Servidor não configurado." });
      if (await denySecurityAlert(req, res)) return;
      const listed = await listSecurityAlerts();
      if (!listed) return res.status(500).json({ error: "Falha ao ler os alertas." });
      return res.json({ ...listed, evaluated: false, limitations: [] });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/security-alerts:", err);
      return res.status(500).json({ error: "Falha ao ler os alertas." });
    }
  });

  app.post("/api/security-alerts/evaluate", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) return res.status(500).json({ error: "Servidor não configurado." });
      if (await denySecurityAlert(req, res)) return;
      const now = Date.now();
      const previous = securityAlertEvalAt.get(WORKSHOP_ID) || 0;
      if (now - previous < SECURITY_ALERT_EVAL_GAP_MS) {
        const listed = await listSecurityAlerts();
        if (!listed) return res.status(500).json({ error: "Falha ao ler os alertas." });
        return res.json({ ...listed, evaluated: false, limitations: [] });
      }
      securityAlertEvalAt.set(WORKSHOP_ID, now);
      const stored = await loadStoredSecurityAlerts();
      if (!stored) {
        securityAlertEvalAt.delete(WORKSHOP_ID);
        return res.status(500).json({ error: "Falha ao ler os alertas." });
      }
      const since = new Date(now - SECURITY_ALERT_LOOKBACK_MS).toISOString();
      const eventsQuery = await supabaseAdmin
        .from("workshop_security_events")
        .select("id, event_type, occurred_at")
        .eq("workshop_id", WORKSHOP_ID)
        .gte("occurred_at", since)
        .in("event_type", SECURITY_ALERT_EVENT_TYPES)
        .order("occurred_at", { ascending: false })
        .limit(SECURITY_ALERT_EVENT_CAP + 1);
      if (eventsQuery.error) {
        securityAlertEvalAt.delete(WORKSHOP_ID);
        return res.status(500).json({ error: "Falha ao ler os alertas." });
      }
      const eventRows = eventsQuery.data || [];
      const volumeSource = securityAlertVolumeSource();
      let buckets: ReturnType<typeof classifyRateLimitBuckets>["buckets"] = [];
      let bucketsTruncated = false;
      if (volumeSource === "postgres") {
        const bucketQuery = await supabaseAdmin
          .from("workshop_auth_rate_limits")
          .select("bucket_key, hit_count, reset_at")
          .gte("reset_at", new Date(now).toISOString())
          .limit(SECURITY_ALERT_BUCKET_CAP + 1);
        if (bucketQuery.error) {
          securityAlertEvalAt.delete(WORKSHOP_ID);
          return res.status(500).json({ error: "Falha ao ler os contadores." });
        }
        const classified = classifyRateLimitBuckets(bucketQuery.data || [], now);
        buckets = classified.buckets;
        bucketsTruncated = classified.truncated;
      }
      const { plans, limitations } = planSecurityAlerts({
        volumeSource,
        buckets,
        bucketsTruncated,
        events: eventRows.map((row) => ({
          id: String(row.id),
          eventType: String(row.event_type),
          occurredAt: String(row.occurred_at),
        })),
        eventsTruncated: eventRows.length > SECURITY_ALERT_EVENT_CAP,
        stored,
      });
      const failEvaluation = () => {
        securityAlertEvalAt.delete(WORKSHOP_ID);
        return res.status(500).json({ error: "Falha ao registrar o alerta." });
      };
      for (const plan of plans) {
        const applied = await supabaseAdmin.rpc("apply_security_alert", {
          p_workshop_id: WORKSHOP_ID,
          p_alert_id: plan.action === "update" ? plan.id : null,
          p_dedupe_key: plan.dedupeKey,
          p_rule_id: plan.ruleId,
          p_severity: plan.severity,
          p_title: plan.title.slice(0, 160),
          p_explanation: plan.explanation.slice(0, 800),
          p_occurrence_count: plan.occurrenceCount,
          p_condition_active: plan.conditionActive,
          p_evidence: plan.evidence,
        });
        if (applied.error || !applied.data) return failEvaluation();
      }
      const listed = await listSecurityAlerts();
      if (!listed) return failEvaluation();
      return res.json({ ...listed, evaluated: true, limitations });
    } catch (err: any) {
      securityAlertEvalAt.delete(WORKSHOP_ID);
      console.error("[API] Erro em POST /api/security-alerts/evaluate:", err);
      return res.status(500).json({ error: "Falha ao ler os alertas." });
    }
  });

  app.post("/api/security-alerts/:id/state", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) return res.status(500).json({ error: "Servidor não configurado." });
      if (await denySecurityAlert(req, res)) return;
      const id = String(req.params.id || "");
      if (!SECURITY_ALERT_UUID.test(id)) return res.status(400).json({ error: "Alerta inválido." });
      const requested = typeof req.body?.status === "string" ? req.body.status : "";
      const { data, error } = await supabaseAdmin
        .from("workshop_security_alerts")
        .select("id, status")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (error) return res.status(500).json({ error: "Falha ao ler os alertas." });
      if (!data) return res.status(404).json({ error: "Alerta não encontrado." });
      const next = nextSecurityAlertStatus(String(data.status), requested);
      if (!next) return res.status(409).json({ error: "Esta mudança de estado não é permitida." });
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const actorUserId = auth?.r === "user" && auth.u ? auth.u : null;
      const actorRole = auth?.r === "admin" ? "admin" : "user";
      const transition = await supabaseAdmin.rpc("transition_security_alert", {
        p_workshop_id: WORKSHOP_ID,
        p_alert_id: id,
        p_expected_status: String(data.status),
        p_next_status: next,
        p_actor_user_id: actorUserId,
        p_actor_role: actorRole,
      });
      if (transition.error) return res.status(500).json({ error: "Falha ao atualizar o alerta." });
      const outcome = securityAlertRpcText(transition.data);
      if (outcome === "missing") return res.status(404).json({ error: "Alerta não encontrado." });
      if (outcome !== "changed") return res.status(409).json({ error: "Esta mudança de estado não é permitida." });
      const listed = await listSecurityAlerts();
      const alert = listed?.alerts.find((item) => item.id === id) || null;
      return res.json({ alert });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/security-alerts/:id/state:", err);
      return res.status(500).json({ error: "Falha ao atualizar o alerta." });
    }
  });

  // ----------------- CLIENTES -----------------
  app.get("/api/customers", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("customers")
        .select(
          "id, name, cpf, phone, email, cep, address, address_number, created_at"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[API] Erro ao listar clientes:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em GET /api/customers:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/customers", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { name, cpf, phone, email, cep, address, city, addressNumber } = req.body;

      if (!name || !phone) {
        return res
          .status(400)
          .json({ error: "Campos obrigatórios: name, phone." });
      }

      const { data, error } = await supabaseAdmin
        .from("customers")
        .insert({
          workshop_id: WORKSHOP_ID,
          name,
          cpf: cpf ?? null,
          phone,
          email: email ?? null,
          cep: cep ?? null,
          address: address ?? null,
          city: city ?? null,
          address_number: addressNumber ?? null,
        })
        .select("*")
        .single();

      if (error) {
        console.error("[API] Erro ao criar cliente:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em POST /api/customers:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/customers/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;
      const { name, cpf, phone, email, cep, address, city, addressNumber } = req.body;
      const updates: Record<string, unknown> = {};
      if (name !== undefined) updates.name = String(name).trim();
      if (cpf !== undefined) updates.cpf = cpf == null || String(cpf).trim() === "" ? null : String(cpf).trim();
      if (phone !== undefined) updates.phone = String(phone).trim();
      if (email !== undefined) updates.email = email == null || String(email).trim() === "" ? null : String(email).trim();
      if (cep !== undefined) updates.cep = cep == null || String(cep).trim() === "" ? null : String(cep).trim();
      if (address !== undefined) updates.address = address == null || String(address).trim() === "" ? null : String(address).trim();
      if (city !== undefined) updates.city = city == null || String(city).trim() === "" ? null : String(city).trim();
      if (addressNumber !== undefined) updates.address_number = addressNumber == null || String(addressNumber).trim() === "" ? null : String(addressNumber).trim();
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "Nada para atualizar." });
      }
      const { data, error } = await supabaseAdmin
        .from("customers")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        console.error("[API] Erro ao atualizar cliente:", error);
        return res.status(500).json({ error: error.message });
      }
      if (!data) return res.status(404).json({ error: "Cliente não encontrado." });
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em PATCH /api/customers/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- AGENDA (workshop_appointments) -----------------
  /**
   * SEC-03.26: a Home e os lembretes precisam da lista para qualquer sessão.
   * A ficha completa fica com Gerência, acesso total, Agenda ou Recepção.
   * Consulta de permissão que falha, ou usuário fora da oficina, recebe só
   * os campos da Home. O filtro de workshop_id permanece nos dois casos.
   */
  async function appointmentListSeesPrivate(req: express.Request): Promise<boolean> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return false;
    if (auth.r === "admin") return true;
    const userId = typeof auth.u === "string" ? auth.u.trim() : "";
    if (!userId || !supabaseAdmin || !WORKSHOP_ID) return false;
    const loaded = await permissionSourceFromSupabase(supabaseAdmin).loadUser(WORKSHOP_ID, userId);
    if (!loaded.ok || !loaded.row) return false;
    return appointmentListSeesPrivateFields("user", permissionFlags(loaded.row.permissions));
  }

  app.get("/api/appointments", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const seesPrivate = await appointmentListSeesPrivate(req);
      const columns = seesPrivate ? "*" : APPOINTMENT_LIST_PUBLIC_FIELDS.join(",");
      const { data, error } = await supabaseAdmin
        .from("workshop_appointments")
        .select(columns)
        .eq("workshop_id", WORKSHOP_ID)
        .order("scheduled_date", { ascending: true })
        .order("scheduled_time", { ascending: true });

      if (error) {
        console.error("[API] Erro ao listar agendamentos:", error);
        return res.status(500).json({ error: error.message });
      }
      const rows = ((data ?? []) as unknown as Record<string, unknown>[]).map((row) =>
        projectAppointmentListRow(row, seesPrivate)
      );
      return res.json(rows);
    } catch (err: any) {
      console.error("[API] Erro inesperado em GET /api/appointments:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/appointments", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const {
        title,
        customerName,
        phone,
        email,
        customerCpf,
        vehicleBrand,
        vehicleModel,
        plate,
        notes,
        date,
        time,
        status,
        trelloCardId,
      } = req.body;

      const scheduledDate = typeof date === "string" ? date.slice(0, 10) : null;
      if (!scheduledDate) {
        return res.status(400).json({ error: "Campo obrigatório: date (YYYY-MM-DD)." });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_appointments")
        .insert({
          workshop_id: WORKSHOP_ID,
          title: title ?? "",
          customer_name: customerName ?? "",
          phone: phone ?? null,
          email: email ?? null,
          customer_cpf: customerCpf ?? null,
          vehicle_brand: vehicleBrand ?? null,
          vehicle_model: vehicleModel ?? "",
          plate: (plate ?? "").toString().toUpperCase(),
          notes: notes ?? null,
          scheduled_date: scheduledDate,
          scheduled_time: (time ?? "09:00").toString(),
          status: status ?? "scheduled",
          trello_card_id: trelloCardId ?? null,
          updated_at: new Date().toISOString(),
        })
        .select("*")
        .single();

      if (error) {
        console.error("[API] Erro ao criar agendamento:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em POST /api/appointments:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/appointments/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;
      const {
        title,
        customerName,
        phone,
        email,
        customerCpf,
        vehicleBrand,
        vehicleModel,
        plate,
        notes,
        date,
        time,
        status,
        trelloCardId,
      } = req.body;

      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (title !== undefined) updates.title = title;
      if (customerName !== undefined) updates.customer_name = customerName;
      if (phone !== undefined) updates.phone = phone;
      if (email !== undefined) updates.email = email;
      if (customerCpf !== undefined) updates.customer_cpf = customerCpf;
      if (vehicleBrand !== undefined) updates.vehicle_brand = vehicleBrand;
      if (vehicleModel !== undefined) updates.vehicle_model = vehicleModel;
      if (plate !== undefined) updates.plate = String(plate).toUpperCase();
      if (notes !== undefined) updates.notes = notes;
      if (date !== undefined) updates.scheduled_date = String(date).slice(0, 10);
      if (time !== undefined) updates.scheduled_time = String(time);
      if (status !== undefined) updates.status = status;
      if (trelloCardId !== undefined) updates.trello_card_id = trelloCardId;

      const { data, error } = await supabaseAdmin
        .from("workshop_appointments")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();

      if (error) {
        console.error("[API] Erro ao atualizar agendamento:", error);
        return res.status(500).json({ error: error.message });
      }
      if (!data) {
        return res.status(404).json({ error: "Agendamento não encontrado." });
      }
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em PATCH /api/appointments/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/appointments/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;
      const { error } = await supabaseAdmin
        .from("workshop_appointments")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] Erro ao excluir agendamento:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro inesperado em DELETE /api/appointments/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- TVs (pátio + laboratório): playlist pública + gestão admin -----------------
  type TvScope = "patio" | "laboratorio";

  function parseTvScope(raw: unknown): TvScope {
    const s = String(raw ?? "patio").toLowerCase().trim();
    if (s === "laboratorio" || s === "laboratory" || s === "lab") return "laboratorio";
    return "patio";
  }

  function tvScopeFromRequest(req: express.Request): TvScope {
    const q = req.query?.scope;
    const body = req.body as { tvScope?: unknown; scope?: unknown } | undefined;
    const fromBody = body?.tvScope ?? body?.scope;
    return parseTvScope(q ?? fromBody);
  }

  function tvRequestApiOrigin(req: express.Request): string {
    return tvPublicApiOrigin(req.headers, {
      secure: req.secure,
      onVercel: Boolean(process.env.VERCEL),
      vercelHost: process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL,
    });
  }

  function withBrowserSafeSlideMedia<T extends { mediaUrl?: string | null; mediaPlaylist?: string[] }>(
    slide: T,
    apiOrigin: string
  ): T {
    const mediaUrl = tvBrowserSafeMediaUrl(slide.mediaUrl, apiOrigin, isAllowedTvHeicSource);
    const mediaPlaylist = tvBrowserSafeMediaPlaylist(slide.mediaPlaylist, apiOrigin, isAllowedTvHeicSource);
    return {
      ...slide,
      mediaUrl: mediaUrl ?? slide.mediaUrl ?? null,
      mediaPlaylist: mediaPlaylist.length > 0 ? mediaPlaylist : slide.mediaPlaylist,
    };
  }

  function normalizeTvMediaObjectFit(v: unknown): "cover" | "contain" | "fill" {
    const s = String(v ?? "").toLowerCase();
    if (s === "contain" || s === "fill" || s === "cover") return s;
    return "cover";
  }

  function parseMediaPlaylist(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    return raw.map((u) => tvStoredMediaUrl(String(u))).filter(Boolean);
  }

  function resolveSlideMediaFields(s: Record<string, unknown>): {
    mediaUrl: string | null;
    mediaPlaylist: string[];
  } {
    const playlist =
      s.mediaPlaylist !== undefined ? parseMediaPlaylist(s.mediaPlaylist) : null;
    const mediaUrlRaw = s.mediaUrl != null ? tvStoredMediaUrl(String(s.mediaUrl)) || null : null;
    if (playlist && playlist.length > 0) {
      return { mediaUrl: playlist[0], mediaPlaylist: playlist };
    }
    return {
      mediaUrl: mediaUrlRaw,
      mediaPlaylist: mediaUrlRaw ? [mediaUrlRaw] : [],
    };
  }

  function mapTvSlideFromRow(row: Record<string, unknown>) {
    const parsed = parseTvSlideBody(row.body);
    const rowPlaylist = parseMediaPlaylist(row.media_playlist);
    const mediaUrl =
      row.media_url != null ? tvStoredMediaUrl(String(row.media_url)) || null : null;
    const mediaPlaylist = rowPlaylist.length > 0 ? rowPlaylist : mediaUrl ? [mediaUrl] : [];
    return {
      id: row.id,
      slideType: row.slide_type,
      title: row.title ?? "",
      body: parsed.body,
      mediaUrl: mediaPlaylist[0] ?? mediaUrl,
      mediaPlaylist,
      durationSeconds: row.duration_seconds ?? 10,
      sortOrder: row.sort_order ?? 0,
      goalCurrent: row.goal_current != null ? Number(row.goal_current) : null,
      goalTarget: row.goal_target != null ? Number(row.goal_target) : null,
      goalLabel: row.goal_label ?? null,
      playSound: (row as { play_sound?: boolean }).play_sound === true,
      goalShowValues: (row as { goal_show_values?: boolean }).goal_show_values === true,
      pinImmediate: (row as { pin_immediate?: boolean }).pin_immediate === true,
      mediaFullscreen: parsed.mediaFullscreen,
      mediaObjectFit: normalizeTvMediaObjectFit((row as { media_object_fit?: unknown }).media_object_fit),
      textAlign: parsed.textAlign,
      titleFontSize: parsed.titleFontSize,
      bodyFontSize: parsed.bodyFontSize,
    };
  }

  async function fetchTvVideoSettingsNormalized(scope: TvScope) {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return normalizeTvVideoSettings(null);
    }
    const { data, error } = await supabaseAdmin
      .from("workshop_tv_video_settings")
      .select("layout_mode")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("tv_scope", scope)
      .maybeSingle();
    if (error && (error as { code?: string }).code !== "PGRST116") {
      console.error("[API] TV video settings:", error.message);
    }
    return normalizeTvVideoSettings(
      data ? { layoutMode: (data as { layout_mode?: string }).layout_mode } : null
    );
  }

  async function countVideoSlides(scope: TvScope): Promise<number> {
    if (!supabaseAdmin || !WORKSHOP_ID) return 0;
    const { count, error } = await supabaseAdmin
      .from("workshop_tv_slides")
      .select("id", { count: "exact", head: true })
      .eq("workshop_id", WORKSHOP_ID)
      .eq("tv_scope", scope)
      .eq("slide_type", "video");
    if (error) {
      console.error("[API] TV count video slides:", error.message);
      return 0;
    }
    return count ?? 0;
  }

  const TV_SLIDE_COLUMNS_BASE =
    "id, slide_type, title, body, media_url, duration_seconds, sort_order, is_active, goal_current, goal_target, goal_label, play_sound, goal_show_values, pin_immediate, media_object_fit";

  function isSchemaColumnMissing(error: unknown, column: string): boolean {
    const m = String((error as { message?: string })?.message ?? "").toLowerCase();
    const c = column.toLowerCase();
    return m.includes(c) && (m.includes("does not exist") || m.includes("schema cache"));
  }

  async function selectTvSlideRows(
    scope: TvScope,
    opts: { activeOnly?: boolean } = {}
  ): Promise<{ data: Record<string, unknown>[] | null; error: { message: string } | null }> {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return { data: [], error: null };
    }
    const run = (columns: string) => {
      let q = supabaseAdmin
        .from("workshop_tv_slides")
        .select(columns)
        .eq("workshop_id", WORKSHOP_ID)
        .eq("tv_scope", scope)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (opts.activeOnly) q = q.eq("is_active", true);
      return q;
    };
    let { data, error } = await run(`${TV_SLIDE_COLUMNS_BASE}, media_playlist`);
    if (error && isSchemaColumnMissing(error, "media_playlist")) {
      console.warn("[API] TV slides: coluna media_playlist ausente — usando media_url.");
      ({ data, error } = await run(TV_SLIDE_COLUMNS_BASE));
    }
    return {
      data: (data ?? null) as unknown as Record<string, unknown>[] | null,
      error: error ? { message: error.message } : null,
    };
  }

  async function fetchTvChimeScheduleNormalized(scope: TvScope) {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return normalizeTvChimeConfig(null);
    }
    const { data, error } = await supabaseAdmin
      .from("workshop_tv_chime_schedule")
      .select("config")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("tv_scope", scope)
      .maybeSingle();
    if (error && (error as { code?: string }).code !== "PGRST116") {
      console.error("[API] TV chime schedule:", error.message);
    }
    return normalizeTvChimeConfig((data as { config?: unknown } | null)?.config ?? null);
  }

  async function fetchTvPlaylistForWorkshop(scope: TvScope): Promise<{
    slides: Array<Record<string, unknown>>;
    weeklyGoal: {
      label: string;
      currentAmount: number;
      targetAmount: number;
      showWeeklyBar: boolean;
    } | null;
    chimeSchedule: ReturnType<typeof normalizeTvChimeConfig>;
  }> {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      return { slides: [], weeklyGoal: null, chimeSchedule: normalizeTvChimeConfig(null) };
    }
    const { data: slideRows, error: slideErr } = await selectTvSlideRows(scope, { activeOnly: true });

    if (slideErr) {
      console.error("[API] TV slides:", slideErr);
    }

    const slides = (slideRows ?? []).map((row: Record<string, unknown>) => mapTvSlideFromRow(row));

    const { data: goalRow } = await supabaseAdmin
      .from("workshop_tv_weekly_goal")
      .select("label, current_amount, target_amount, show_weekly_bar")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("tv_scope", scope)
      .maybeSingle();

    const weeklyGoal = goalRow
      ? {
          label: String((goalRow as { label?: string }).label ?? "Meta semanal"),
          currentAmount: Number((goalRow as { current_amount?: number }).current_amount ?? 0),
          targetAmount: Number((goalRow as { target_amount?: number }).target_amount ?? 0),
          showWeeklyBar: (goalRow as { show_weekly_bar?: boolean }).show_weekly_bar !== false,
        }
      : null;

    const chimeSchedule = await fetchTvChimeScheduleNormalized(scope);
    return { slides, weeklyGoal, chimeSchedule };
  }

  /** Playlist para painel da TV (?scope=patio | laboratorio). */
  app.get("/api/tv/playlist", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      const { slides, weeklyGoal, chimeSchedule } = await fetchTvPlaylistForWorkshop(scope);
      const origin = tvRequestApiOrigin(req);
      return res.json({
        slides: slides.map((slide) => withBrowserSafeSlideMedia(slide, origin)),
        weeklyGoal,
        chimeSchedule,
        tvScope: scope,
      });
    } catch (err: any) {
      console.error("[API] GET /api/tv/playlist:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao carregar playlist da TV." });
    }
  });

  /**
   * Painel TV do pátio (HTML) com cronômetro vermelho vivo na coluna Mecânico.
   * Mesmo deploy do app — abre em https://…/api/tv/display (sem repo Patio-View).
   */
  app.get("/api/tv/display", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(buildTvPatioDisplayHtml());
  });

  /**
   * Preview da administração: a mesma tela da TV física
   * (https://patio-view.vercel.app), só enquanto o módulo estiver aberto.
   */
  app.get("/api/tv/live-preview", async (req, res) => {
    const mode = normalizeTvLivePreviewMode(req.query.mode ?? req.query.scope);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    try {
      const upstream = await fetch(`${TV_LIVE_DISPLAY_ORIGIN}/?mode=${mode}`, {
        headers: { Accept: "text/html" },
      });
      if (!upstream.ok) {
        return res.status(200).send(tvLivePreviewFallbackHtml(mode));
      }
      const html = await upstream.text();
      return res.status(200).send(rewriteTvLivePreviewHtml(html));
    } catch (err) {
      console.error("[API] GET /api/tv/live-preview:", err);
      return res.status(200).send(tvLivePreviewFallbackHtml(mode));
    }
  });

  /** Encaminha leitura pública da TV quando este deploy ainda não tem API própria. */
  const proxyTvLiveUpstream = async (
    req: { url: string; query: Record<string, unknown> },
    res: {
      status: (code: number) => { json: (body: unknown) => unknown; send: (body: string) => unknown };
      setHeader: (name: string, value: string) => void;
      send: (body: string) => unknown;
    },
    apiPath: "tv/playlist" | "service-orders"
  ) => {
    const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    const target = `https://sistema-rda.com/api/${apiPath}${qs}`;
    try {
      const upstream = await fetch(target, { headers: { Accept: "application/json" } });
      const body = await upstream.text();
      res.status(upstream.status);
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.send(body);
    } catch (err) {
      console.error("[API] GET /api/tv/live-upstream:", err);
      return res.status(502).json({ error: "Não foi possível ler a TV." });
    }
  };
  app.get("/api/tv/live-upstream/tv/playlist", (req, res) => {
    void proxyTvLiveUpstream(req, res, "tv/playlist");
  });
  app.get("/api/tv/live-upstream/service-orders", (req, res) => {
    void proxyTvLiveUpstream(req, res, "service-orders");
  });

  /** Lista completa (inclui inativos) para gestão no app (?scope=patio | laboratorio). */
  app.get("/api/tv/manage", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { data: slideRows, error } = await selectTvSlideRows(scope);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      // A gestão recebe a URL gravada; o navegador troca por JPEG só na exibição.
      const slides = (slideRows ?? []).map((row: Record<string, unknown>) => ({
        ...mapTvSlideFromRow(row),
        isActive: row.is_active === true,
      }));

      const { data: goalRow } = await supabaseAdmin
        .from("workshop_tv_weekly_goal")
        .select("*")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("tv_scope", scope)
        .maybeSingle();

      const weeklyGoal = goalRow
        ? {
            label: String((goalRow as { label?: string }).label ?? "Meta semanal"),
            currentAmount: Number((goalRow as { current_amount?: number }).current_amount ?? 0),
            targetAmount: Number((goalRow as { target_amount?: number }).target_amount ?? 0),
            showWeeklyBar: (goalRow as { show_weekly_bar?: boolean }).show_weekly_bar !== false,
          }
        : null;

      const chimeSchedule = await fetchTvChimeScheduleNormalized(scope);
      const videoSettings = await fetchTvVideoSettingsNormalized(scope);
      res.setHeader("Cache-Control", "no-store");
      return res.json({ slides, weeklyGoal, chimeSchedule, videoSettings, tvScope: scope });
    } catch (err: any) {
      console.error("[API] GET /api/tv/manage:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.put("/api/tv/weekly-goal", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      const { label, currentAmount, targetAmount, showWeeklyBar } = req.body || {};
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const row = {
        workshop_id: WORKSHOP_ID,
        tv_scope: scope,
        label: typeof label === "string" && label.trim() ? label.trim() : "Meta semanal",
        current_amount: Number(currentAmount) || 0,
        target_amount: Number(targetAmount) || 0,
        show_weekly_bar: showWeeklyBar !== false,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabaseAdmin.from("workshop_tv_weekly_goal").upsert(row, {
        onConflict: "workshop_id,tv_scope",
      });
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] PUT /api/tv/weekly-goal:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/tv/weekly-goal", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { error } = await supabaseAdmin
        .from("workshop_tv_weekly_goal")
        .delete()
        .eq("workshop_id", WORKSHOP_ID)
        .eq("tv_scope", scope);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] DELETE /api/tv/weekly-goal:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.put("/api/tv/video-settings", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const layoutMode = normalizeTvVideoLayoutMode(body.layoutMode ?? body.layout_mode);
      const { error } = await supabaseAdmin.from("workshop_tv_video_settings").upsert(
        {
          workshop_id: WORKSHOP_ID,
          tv_scope: scope,
          layout_mode: layoutMode,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workshop_id,tv_scope" }
      );
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true, videoSettings: normalizeTvVideoSettings({ layoutMode }) });
    } catch (err: any) {
      console.error("[API] PUT /api/tv/video-settings:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.put("/api/tv/chime-schedule", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      let raw: unknown = body.config;
      if (raw === undefined || raw === null) {
        const looksLikeConfig =
          typeof body.masterEnabled === "boolean" ||
          typeof body.master_enabled === "boolean" ||
          Array.isArray(body.alerts);
        if (looksLikeConfig) raw = body;
      }
      if (raw === undefined || raw === null) {
        return res.status(400).json({
          error: "Corpo inválido: envie { config: { ... } } com a rotina da TV.",
        });
      }
      const config = normalizeTvChimeConfig(raw);
      const { error } = await supabaseAdmin.from("workshop_tv_chime_schedule").upsert(
        {
          workshop_id: WORKSHOP_ID,
          tv_scope: scope,
          config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workshop_id,tv_scope" }
      );
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      res.setHeader("Cache-Control", "no-store");
      return res.json({ ok: true, chimeSchedule: config });
    } catch (err: any) {
      console.error("[API] PUT /api/tv/chime-schedule:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/tv/slides", async (req, res) => {
    try {
      const { slide } = req.body || {};
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin || !slide || typeof slide !== "object") {
        return res.status(400).json({ error: "Dados inválidos." });
      }
      const s = slide as Record<string, unknown>;
      const scope = parseTvScope(s.tvScope ?? (req.body as { tvScope?: unknown })?.tvScope ?? req.query?.scope);
      const slideType = String(s.slideType ?? "notice");
      if (!["notice", "image", "video", "goal", "alert"].includes(slideType)) {
        return res.status(400).json({ error: "slideType inválido." });
      }
      if (slideType === "video") {
        const videoSettings = await fetchTvVideoSettingsNormalized(scope);
        if (videoSettings.layoutMode === "single_rotate") {
          const videoCount = await countVideoSlides(scope);
          if (videoCount >= 1) {
            return res.status(400).json({
              error:
                "Modo «um slide de vídeo»: já existe um slide de vídeo. Adicione mais arquivos na playlist desse slide ou mude a configuração para «vários slides».",
            });
          }
        }
      }
      const mediaFullscreen = s.mediaFullscreen === true;
      const mediaObjectFit = normalizeTvMediaObjectFit(s.mediaObjectFit);
      const { mediaUrl, mediaPlaylist } = resolveSlideMediaFields(s);
      const insert = {
        workshop_id: WORKSHOP_ID,
        tv_scope: scope,
        slide_type: slideType,
        title: s.title != null ? String(s.title) : null,
        body: buildTvSlideBody(s.body, {
          mediaFullscreen,
          textAlign: s.textAlign,
          titleFontSize: s.titleFontSize,
          bodyFontSize: s.bodyFontSize,
        }),
        media_url: mediaUrl,
        media_playlist: mediaPlaylist,
        duration_seconds: Math.min(300, Math.max(3, Number(s.durationSeconds) || 10)),
        sort_order: Number.isFinite(Number(s.sortOrder)) ? Number(s.sortOrder) : 0,
        is_active: s.isActive !== false,
        goal_current: s.goalCurrent != null ? Number(s.goalCurrent) : null,
        goal_target: s.goalTarget != null ? Number(s.goalTarget) : null,
        goal_label: s.goalLabel != null ? String(s.goalLabel) : null,
        play_sound: s.playSound === true,
        goal_show_values: s.goalShowValues === true,
        pin_immediate: false,
        media_object_fit: slideType === "image" || slideType === "video" ? mediaObjectFit : "cover",
      };
      let insertResult = await supabaseAdmin.from("workshop_tv_slides").insert(insert).select("id").single();
      if (insertResult.error && isSchemaColumnMissing(insertResult.error, "media_playlist")) {
        const { media_playlist: _drop, ...legacyInsert } = insert;
        insertResult = await supabaseAdmin.from("workshop_tv_slides").insert(legacyInsert).select("id").single();
      }
      if (insertResult.error) {
        return res.status(500).json({ error: insertResult.error.message });
      }
      return res.status(201).json({ id: insertResult.data?.id });
    } catch (err: any) {
      console.error("[API] POST /api/tv/slides:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.patch("/api/tv/slides/:id", async (req, res) => {
    try {
      const { slide } = req.body || {};
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin || !slide || typeof slide !== "object") {
        return res.status(400).json({ error: "Dados inválidos." });
      }
      const { id } = req.params;
      const s = slide as Record<string, unknown>;
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (s.slideType != null) updates.slide_type = String(s.slideType);
      if (s.title !== undefined) updates.title = s.title != null ? String(s.title) : null;
      if (
        s.body !== undefined ||
        Object.prototype.hasOwnProperty.call(s, "mediaFullscreen") ||
        Object.prototype.hasOwnProperty.call(s, "textAlign") ||
        Object.prototype.hasOwnProperty.call(s, "titleFontSize") ||
        Object.prototype.hasOwnProperty.call(s, "bodyFontSize")
      ) {
        let rawBody: unknown = s.body !== undefined ? s.body : "";
        let currentFullscreen = false;
        if (
          s.body === undefined ||
          s.mediaFullscreen === undefined ||
          s.textAlign === undefined ||
          s.titleFontSize === undefined ||
          s.bodyFontSize === undefined
        ) {
          const { data: currentBodyRow } = await supabaseAdmin
            .from("workshop_tv_slides")
            .select("body")
            .eq("id", id)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          const currentParsed = parseTvSlideBody((currentBodyRow as { body?: unknown } | null)?.body);
          if (s.body === undefined) rawBody = currentParsed.body;
          currentFullscreen = currentParsed.mediaFullscreen;
          if (s.textAlign === undefined) s.textAlign = currentParsed.textAlign;
          if (s.titleFontSize === undefined) s.titleFontSize = currentParsed.titleFontSize;
          if (s.bodyFontSize === undefined) s.bodyFontSize = currentParsed.bodyFontSize;
        }
        const mediaFullscreen =
          s.mediaFullscreen === undefined ? currentFullscreen : s.mediaFullscreen === true;
        updates.body = buildTvSlideBody(rawBody, {
          mediaFullscreen,
          textAlign: s.textAlign,
          titleFontSize: s.titleFontSize,
          bodyFontSize: s.bodyFontSize,
        });
      }
      if (s.mediaUrl !== undefined || s.mediaPlaylist !== undefined) {
        let mediaInput: Record<string, unknown> = { ...s };
        if (s.mediaUrl === undefined || s.mediaPlaylist === undefined) {
          let currentRow: { media_url?: string | null; media_playlist?: unknown } | null = null;
          let curResult = await supabaseAdmin
            .from("workshop_tv_slides")
            .select("media_url, media_playlist")
            .eq("id", id)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          if (curResult.error && isSchemaColumnMissing(curResult.error, "media_playlist")) {
            curResult = await supabaseAdmin
              .from("workshop_tv_slides")
              .select("media_url")
              .eq("id", id)
              .eq("workshop_id", WORKSHOP_ID)
              .maybeSingle();
          }
          currentRow = (curResult.data as typeof currentRow) ?? null;
          if (currentRow) {
            const curPlaylist = parseMediaPlaylist(currentRow.media_playlist);
            const curUrl = currentRow.media_url != null ? tvStoredMediaUrl(String(currentRow.media_url)) || null : null;
            const nextUrl = s.mediaUrl != null ? tvStoredMediaUrl(String(s.mediaUrl)) || null : null;
            /** Trocar a imagem de um slide de mídia única também troca a lista gravada. */
            const replacesSingleMedia =
              s.mediaPlaylist === undefined &&
              s.slideType !== "video" &&
              curPlaylist.length <= 1 &&
              nextUrl !== (curPlaylist[0] ?? curUrl);
            mediaInput = {
              mediaUrl: s.mediaUrl !== undefined ? s.mediaUrl : curUrl,
              mediaPlaylist:
                s.mediaPlaylist !== undefined
                  ? s.mediaPlaylist
                  : replacesSingleMedia
                    ? []
                    : curPlaylist.length > 0
                    ? curPlaylist
                    : curUrl
                      ? [curUrl]
                      : [],
            };
          }
        }
        const { mediaUrl, mediaPlaylist } = resolveSlideMediaFields(mediaInput);
        updates.media_url = mediaUrl;
        updates.media_playlist = mediaPlaylist;
      }
      if (s.durationSeconds != null) updates.duration_seconds = Math.min(300, Math.max(3, Number(s.durationSeconds) || 10));
      if (s.sortOrder != null) updates.sort_order = Number(s.sortOrder);
      if (s.goalCurrent !== undefined) updates.goal_current = s.goalCurrent != null ? Number(s.goalCurrent) : null;
      if (s.goalTarget !== undefined) updates.goal_target = s.goalTarget != null ? Number(s.goalTarget) : null;
      if (s.goalLabel !== undefined) updates.goal_label = s.goalLabel != null ? String(s.goalLabel) : null;
      if (s.playSound !== undefined) updates.play_sound = Boolean(s.playSound);
      if (s.goalShowValues !== undefined) updates.goal_show_values = Boolean(s.goalShowValues);
      if (Object.prototype.hasOwnProperty.call(s, "mediaObjectFit")) {
        updates.media_object_fit = normalizeTvMediaObjectFit(s.mediaObjectFit);
      }
      if (s.isActive !== undefined) {
        updates.is_active = Boolean(s.isActive);
        if (updates.is_active === false) updates.pin_immediate = false;
      }
      /** Exibir imediatamente: aceita boolean ou string (evita falha se o cliente serializar diferente). */
      if (Object.prototype.hasOwnProperty.call(s, "pinImmediate")) {
        const raw = s.pinImmediate;
        const pinOn = raw === true || raw === "true" || raw === 1 || raw === "1";
        if (pinOn) {
          const { data: scopeRow } = await supabaseAdmin
            .from("workshop_tv_slides")
            .select("tv_scope")
            .eq("id", id)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          const pinScope = parseTvScope(
            (scopeRow as { tv_scope?: string } | null)?.tv_scope ?? req.query?.scope
          );
          const { error: clearErr } = await supabaseAdmin
            .from("workshop_tv_slides")
            .update({ pin_immediate: false, updated_at: new Date().toISOString() })
            .eq("workshop_id", WORKSHOP_ID)
            .eq("tv_scope", pinScope);
          if (clearErr) {
            console.error("[API] PATCH tv/slides clear pin_immediate:", clearErr);
            return res.status(500).json({ error: clearErr.message });
          }
          updates.pin_immediate = true;
          updates.is_active = true;
        } else {
          updates.pin_immediate = false;
        }
      }

      let updateResult = await supabaseAdmin
        .from("workshop_tv_slides")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (
        updateResult.error &&
        isSchemaColumnMissing(updateResult.error, "media_playlist") &&
        "media_playlist" in updates
      ) {
        const { media_playlist: _drop, ...legacyUpdates } = updates;
        updateResult = await supabaseAdmin
          .from("workshop_tv_slides")
          .update(legacyUpdates)
          .eq("id", id)
          .eq("workshop_id", WORKSHOP_ID);
      }
      if (updateResult.error) {
        return res.status(500).json({ error: updateResult.error.message });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] PATCH /api/tv/slides/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/tv/slides/:id", async (req, res) => {
    try {
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { id } = req.params;
      const { error } = await supabaseAdmin
        .from("workshop_tv_slides")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE /api/tv/slides/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  /** Upload de imagem ou vídeo para a TV (Storage público). */
  const TV_SHORT_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
  const TV_IMAGE_MAX_BYTES = 100 * 1024 * 1024;

  function tvMediaExtensionFromMime(mime: string, originalName: string): string {
    let ext = path.extname(originalName).replace(/^\./, "").toLowerCase();
    if (ext && /^[a-z0-9]{2,8}$/.test(ext)) return ext;
    const map: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "video/mp4": "mp4",
      "video/webm": "webm",
      "video/quicktime": "mov",
      "video/3gpp": "3gp",
      "video/x-msvideo": "avi",
    };
    return map[mime] || "bin";
  }

  async function replaceStoredHeicWithJpeg(storagePath: string): Promise<{
    storagePath: string;
    publicUrl: string;
    sizeBytes: number;
  } | null> {
    if (!supabaseAdmin || !/\.hei[cf]$/i.test(storagePath)) return null;
    const downloaded = await supabaseAdmin.storage.from(TV_PATIO_BUCKET).download(storagePath);
    if (downloaded.error || !downloaded.data) {
      console.error("[API] TV HEIC download:", downloaded.error?.message);
      return null;
    }
    const input = Buffer.from(await downloaded.data.arrayBuffer());
    const jpeg = await convertHeicBufferToJpeg(input);
    const nextPath = storagePath.replace(/\.hei[cf]$/i, ".jpg");
    const uploaded = await supabaseAdmin.storage.from(TV_PATIO_BUCKET).upload(nextPath, jpeg, {
      contentType: "image/jpeg",
      upsert: true,
    });
    if (uploaded.error) {
      console.error("[API] TV HEIC jpeg upload:", uploaded.error.message);
      return null;
    }
    if (nextPath !== storagePath) {
      const removed = await supabaseAdmin.storage.from(TV_PATIO_BUCKET).remove([storagePath]);
      if (removed.error) console.warn("[API] TV HEIC cleanup:", removed.error.message);
    }
    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from(TV_PATIO_BUCKET).getPublicUrl(nextPath);
    return { storagePath: nextPath, publicUrl, sizeBytes: jpeg.length };
  }

  async function insertTvMediaLibraryRow(params: {
    scope: ReturnType<typeof parseTvScope>;
    mediaType: "video" | "image";
    fileName: string;
    storagePath: string;
    publicUrl: string;
    sizeBytes: number;
  }): Promise<string | undefined> {
    if (!WORKSHOP_ID || !supabaseAdmin) return undefined;
    const titleBase = params.fileName.replace(/\.[^.]+$/, "").trim();
    const { data: mediaRow, error: mediaInsertErr } = await supabaseAdmin
      .from("workshop_tv_media")
      .insert({
        workshop_id: WORKSHOP_ID,
        tv_scope: params.scope,
        media_type: params.mediaType,
        title: titleBase || null,
        file_name: params.fileName,
        media_url: params.publicUrl,
        storage_path: params.storagePath,
        size_bytes: params.sizeBytes,
      })
      .select("id")
      .single();
    if (mediaInsertErr) {
      if (!isMissingRelationError(mediaInsertErr.message)) {
        console.error("[API] TV media library insert:", mediaInsertErr);
      }
      return undefined;
    }
    return mediaRow?.id ? String(mediaRow.id) : undefined;
  }

  function mapTvMediaRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      tvScope: parseTvScope(row.tv_scope),
      mediaType: row.media_type === "image" ? ("image" as const) : ("video" as const),
      title: row.title != null ? String(row.title) : null,
      fileName: String(row.file_name ?? ""),
      mediaUrl: String(row.media_url ?? ""),
      sizeBytes: Number(row.size_bytes ?? 0),
      createdAt: String(row.created_at ?? ""),
    };
  }

  app.get("/api/tv/media", async (req, res) => {
    try {
      const scope = tvScopeFromRequest(req);
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_tv_media")
        .select("id, tv_scope, media_type, title, file_name, media_url, size_bytes, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("tv_scope", scope)
        .order("created_at", { ascending: false });
      if (error) {
        if (isMissingRelationError(error.message)) {
          return res.json({ items: [] });
        }
        return res.status(500).json({ error: error.message });
      }
      return res.json({ items: (data ?? []).map((row) => mapTvMediaRow(row as Record<string, unknown>)) });
    } catch (err: any) {
      console.error("[API] GET /api/tv/media:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/tv/media/:id", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = String(req.params.id ?? "").trim();
      if (!id) return res.status(400).json({ error: "ID inválido." });
      const { data: row, error: fetchErr } = await supabaseAdmin
        .from("workshop_tv_media")
        .select("id, storage_path")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (fetchErr) {
        if (isMissingRelationError(fetchErr.message)) {
          return res.status(404).json({ error: "Mídia não encontrada." });
        }
        return res.status(500).json({ error: fetchErr.message });
      }
      if (!row) return res.status(404).json({ error: "Mídia não encontrada." });
      const storagePath = String((row as { storage_path?: string }).storage_path ?? "").trim();
      if (storagePath) {
        const { error: storageErr } = await supabaseAdmin.storage.from(TV_PATIO_BUCKET).remove([storagePath]);
        if (storageErr) {
          console.warn("[API] DELETE tv/media storage:", storageErr.message);
        }
      }
      const { error: delErr } = await supabaseAdmin
        .from("workshop_tv_media")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (delErr) return res.status(500).json({ error: delErr.message });
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE /api/tv/media/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  const heicPreviewCache = new Map<string, { buf: Buffer; at: number }>();
  const heicPreviewInFlight = new Map<string, Promise<Buffer | null>>();

  function loadHeicPreview(source: string): Promise<Buffer | null> {
    const cached = heicPreviewCache.get(source);
    if (cached && Date.now() - cached.at < 60 * 60 * 1000) return Promise.resolve(cached.buf);
    const running = heicPreviewInFlight.get(source);
    if (running) return running;
    const job = (async () => {
      const upstream = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(20000) });
      if (!upstream.ok) return null;
      if (Number(upstream.headers.get("content-length") || 0) > TV_HEIC_MAX_INPUT_BYTES) {
        throw new Error("Imagem HEIC grande demais para converter.");
      }
      const jpeg = await convertHeicBufferToJpeg(Buffer.from(await upstream.arrayBuffer()));
      heicPreviewCache.delete(source);
      heicPreviewCache.set(source, { buf: jpeg, at: Date.now() });
      if (heicPreviewCache.size > 16) {
        const oldest = heicPreviewCache.keys().next().value;
        if (oldest) heicPreviewCache.delete(oldest);
      }
      return jpeg;
    })().finally(() => heicPreviewInFlight.delete(source));
    heicPreviewInFlight.set(source, job);
    return job;
  }

  /** JPEG público para a TV, o preview e as miniaturas: navegadores de TV não mostram HEIC. */
  app.get("/api/tv/heic-preview", async (req, res) => {
    const source = String(req.query.url ?? "").trim();
    if (!isAllowedTvHeicSource(source)) {
      return res.status(400).json({ error: "URL de imagem inválida." });
    }
    try {
      const jpeg = await loadHeicPreview(source);
      if (!jpeg) {
        return res.status(502).json({ error: "Não foi possível ler a imagem." });
      }
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800");
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.status(200).send(jpeg);
    } catch (err: any) {
      console.error("[API] GET /api/tv/heic-preview:", err);
      return res.status(500).json({ error: err?.message ?? "Falha ao converter a imagem." });
    }
  });

  /** Converte HEIC escolhido no modal para JPEG, para o preview aparecer na hora. */
  app.post(
    "/api/tv/media/browser-image",
    (req, res, next) => {
      tvMediaUpload.single("file")(req, res, (err: unknown) => {
        if (err) {
          const msg = err instanceof Error ? err.message : "Falha ao receber o arquivo.";
          return res.status(400).json({ error: msg });
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const file = req.file;
        if (!file?.buffer) {
          return res.status(400).json({ error: "Envie uma imagem." });
        }
        const resolved = resolveTvUploadMime(String(file.mimetype || ""), String(file.originalname || ""));
        if (resolved.kind !== "image") {
          return res.status(400).json({ error: "Envie uma imagem." });
        }
        const name = String(file.originalname || "").toLowerCase();
        const mime = String(file.mimetype || "").toLowerCase();
        const heic =
          mime.includes("heic") || mime.includes("heif") || name.endsWith(".heic") || name.endsWith(".heif") || isHeicBuffer(file.buffer);
        if (!heic) {
          res.setHeader("Content-Type", resolved.mime || "application/octet-stream");
          return res.status(200).send(file.buffer);
        }
        const jpeg = await convertHeicBufferToJpeg(file.buffer);
        res.setHeader("Content-Type", "image/jpeg");
        return res.status(200).send(jpeg);
      } catch (err: any) {
        console.error("[API] POST /api/tv/media/browser-image:", err);
        return res.status(500).json({ error: err?.message ?? "Falha ao preparar a imagem." });
      }
    }
  );

  /** Passo 1: URL assinada para upload direto ao Storage (contorna limite de body na Vercel). */
  app.post("/api/tv/media/upload-init", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const body = (req.body ?? {}) as {
        fileName?: unknown;
        fileSize?: unknown;
        contentType?: unknown;
      };
      const fileName = String(body.fileName ?? "").trim() || "arquivo.mp4";
      const fileSize = Number(body.fileSize ?? 0);
      if (!Number.isFinite(fileSize) || fileSize <= 0) {
        return res.status(400).json({ error: "Tamanho do arquivo inválido." });
      }
      const resolved = resolveTvUploadMime(String(body.contentType ?? ""), fileName);
      if (!resolved.kind) {
        return res.status(400).json({
          error: "Apenas arquivos de imagem ou vídeo são permitidos (MP4, MOV, WebM, JPG, PNG, etc.).",
        });
      }
      if (resolved.kind === "video" && fileSize > TV_SHORT_VIDEO_MAX_BYTES) {
        return res.status(400).json({
          error: `Vídeo muito grande. Envie vídeos curtos de até ${Math.round(TV_SHORT_VIDEO_MAX_BYTES / (1024 * 1024))} MB.`,
        });
      }
      if (resolved.kind === "image" && fileSize > TV_IMAGE_MAX_BYTES) {
        return res.status(400).json({ error: "Imagem muito grande. Máximo 100 MB." });
      }
      const ext =
        resolved.kind === "image" && /hei[cf]/.test(resolved.mime) && !/\.hei[cf]$/i.test(fileName)
          ? "heic"
          : tvMediaExtensionFromMime(resolved.mime, fileName);
      const objectPath = `${WORKSHOP_ID}/tv/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await supabaseAdmin.storage
        .from(TV_PATIO_BUCKET)
        .createSignedUploadUrl(objectPath);
      if (error || !data) {
        console.error("[API] TV signed upload URL:", error);
        return res.status(500).json({
          error:
            error?.message ??
            "Não foi possível preparar o upload. Verifique se o bucket tv-patio existe no Supabase.",
        });
      }
      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(TV_PATIO_BUCKET).getPublicUrl(objectPath);
      return res.json({
        path: data.path,
        token: data.token,
        signedUrl: data.signedUrl,
        publicUrl,
        mime: resolved.mime,
        mediaType: resolved.kind,
      });
    } catch (err: any) {
      console.error("[API] POST /api/tv/media/upload-init:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao preparar upload." });
    }
  });

  /** Passo 3: registra mídia na biblioteca após upload direto ao Storage. */
  app.post("/api/tv/media/upload-complete", async (req, res) => {
    try {
      if (!WORKSHOP_ID || !supabaseAdmin) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = tvScopeFromRequest(req);
      const body = (req.body ?? {}) as {
        storagePath?: unknown;
        fileName?: unknown;
        fileSize?: unknown;
        mime?: unknown;
        mediaType?: unknown;
      };
      const storagePath = String(body.storagePath ?? "").trim();
      const expectedPrefix = `${WORKSHOP_ID}/tv/`;
      if (!storagePath.startsWith(expectedPrefix)) {
        return res.status(400).json({ error: "Caminho de armazenamento inválido." });
      }
      const fileName = String(body.fileName ?? "").trim() || path.basename(storagePath);
      const fileSize = Number(body.fileSize ?? 0);
      const mime = String(body.mime ?? "");
      const resolved = resolveTvUploadMime(mime, fileName);
      const mediaType =
        body.mediaType === "image" || body.mediaType === "video"
          ? body.mediaType
          : resolved.kind;
      if (mediaType !== "image" && mediaType !== "video") {
        return res.status(400).json({ error: "Tipo de mídia inválido." });
      }
      let storedPath = storagePath;
      let storedSize = Number.isFinite(fileSize) && fileSize > 0 ? fileSize : 0;
      let storedName = fileName;
      const {
        data: { publicUrl: originalUrl },
      } = supabaseAdmin.storage.from(TV_PATIO_BUCKET).getPublicUrl(storagePath);
      let publicUrl = originalUrl;
      if (mediaType === "image") {
        try {
          const converted = await replaceStoredHeicWithJpeg(storagePath);
          if (converted) {
            storedPath = converted.storagePath;
            publicUrl = converted.publicUrl;
            storedSize = converted.sizeBytes;
            storedName = fileName.replace(/\.hei[cf]$/i, ".jpg");
          }
        } catch (convErr) {
          console.error("[API] TV HEIC convert on upload-complete:", convErr);
        }
      }
      const mediaId = await insertTvMediaLibraryRow({
        scope,
        mediaType,
        fileName: storedName,
        storagePath: storedPath,
        publicUrl,
        sizeBytes: storedSize,
      });
      return res.json({ url: publicUrl, mediaId });
    } catch (err: any) {
      console.error("[API] POST /api/tv/media/upload-complete:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao finalizar upload." });
    }
  });

  /** Legado: multipart pelo servidor (imagens pequenas / dev local). Vídeos grandes devem usar upload-init. */
  app.post(
    "/api/tv/media/upload",
    (req, res, next) => {
      tvMediaUpload.single("file")(req, res, (err: unknown) => {
        if (err) {
          const code = (err as { code?: string }).code;
          if (code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
              error: "Arquivo muito grande. Vídeos curtos até 50 MB; imagens até 100 MB.",
            });
          }
          const msg = err instanceof Error ? err.message : "Falha ao receber o arquivo.";
          return res.status(400).json({ error: msg });
        }
        next();
      });
    },
    async (req, res) => {
    try {
      if (!WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const file = req.file;
      if (!file?.buffer) {
        return res.status(400).json({ error: "Envie um arquivo (imagem ou vídeo)." });
      }
      const originalName = String(file.originalname || "").trim();
      const resolved = resolveTvUploadMime(String(file.mimetype || ""), originalName);
      if (!resolved.kind) {
        return res.status(400).json({
          error: "Apenas arquivos de imagem ou vídeo são permitidos (MP4, MOV, WebM, JPG, PNG, etc.).",
        });
      }
      const mime = resolved.mime;
      if (resolved.kind === "video" && file.buffer.length > TV_SHORT_VIDEO_MAX_BYTES) {
        return res.status(400).json({
          error: `Vídeo muito grande. Envie vídeos curtos de até ${Math.round(TV_SHORT_VIDEO_MAX_BYTES / (1024 * 1024))} MB.`,
        });
      }
      const scope = tvScopeFromRequest(req);
      let uploadBuffer = file.buffer;
      let uploadMime = mime;
      let ext = path.extname(originalName).replace(/^\./, "").toLowerCase();
      const heicUpload =
        resolved.kind === "image" &&
        (mime.includes("heic") || mime.includes("heif") || ext === "heic" || ext === "heif" || isHeicBuffer(file.buffer));
      if (heicUpload) {
        uploadBuffer = await convertHeicBufferToJpeg(file.buffer);
        uploadMime = "image/jpeg";
        ext = "jpg";
      }
      if (!ext || !/^[a-z0-9]{2,8}$/.test(ext)) {
        const map: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
          "video/mp4": "mp4",
          "video/webm": "webm",
          "video/quicktime": "mov",
          "video/3gpp": "3gp",
          "video/x-msvideo": "avi",
        };
        ext = map[mime] || "bin";
      }
      const objectPath = `${WORKSHOP_ID}/tv/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from(TV_PATIO_BUCKET)
        .upload(objectPath, uploadBuffer, { contentType: uploadMime, upsert: false });
      if (uploadError) {
        console.error("[API] TV media upload:", uploadError);
        return res.status(500).json({ error: uploadError.message });
      }
      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(TV_PATIO_BUCKET).getPublicUrl(objectPath);

      const mediaType = resolved.kind;
      const fileName = originalName || `arquivo.${ext}`;
      const titleBase = fileName.replace(/\.[^.]+$/, "").trim();

      let mediaId: string | undefined;
      const { data: mediaRow, error: mediaInsertErr } = await supabaseAdmin
        .from("workshop_tv_media")
        .insert({
          workshop_id: WORKSHOP_ID,
          tv_scope: scope,
          media_type: mediaType,
          title: titleBase || null,
          file_name: fileName,
          media_url: publicUrl,
          storage_path: objectPath,
          size_bytes: uploadBuffer.length,
        })
        .select("id")
        .single();
      if (mediaInsertErr) {
        if (!isMissingRelationError(mediaInsertErr.message)) {
          console.error("[API] TV media library insert:", mediaInsertErr);
        }
      } else if (mediaRow?.id) {
        mediaId = String(mediaRow.id);
      }

      return res.json({ url: publicUrl, mediaId });
    } catch (err: any) {
      console.error("[API] POST /api/tv/media/upload:", err);
      return res.status(500).json({ error: err?.message ?? "Erro no upload." });
    }
  }
  );

  function normalizePlacaInput(raw: unknown): string {
    return normalizeBrazilianPlate(raw);
  }

  /**
   * Melhora texto curto com OpenAI (ex.: diagnóstico de orçamento).
   * Body: { text: string, kind?: "budget_diagnosis" | "general", level?: "light"|"balanced"|"strong" }
   * Sem level no body, usa workshop_settings.ai_improve_text_level.
   */
  app.post("/api/ai/improve-text", async (req, res) => {
    try {
      const { improveTextWithOpenAi, isAiImproveTextConfigured } = await import(
        "./services/aiTextImprove.js"
      );
      if (!isAiImproveTextConfigured()) {
        return res.status(503).json({
          error:
            "Melhoria de texto não configurada. Defina OPENAI_API_KEY no ambiente do servidor.",
        });
      }
      const text = typeof req.body?.text === "string" ? req.body.text : "";
      const kindRaw = typeof req.body?.kind === "string" ? req.body.kind.trim() : "";
      const kind =
        kindRaw === "budget_diagnosis" || kindRaw === "general" ? kindRaw : "general";

      let levelFromSettings: string | undefined;
      if (supabaseAdmin && WORKSHOP_ID) {
        const { data: levelRow } = await supabaseAdmin
          .from("workshop_settings")
          .select("value")
          .eq("workshop_id", WORKSHOP_ID)
          .eq("key", "ai_improve_text_level")
          .maybeSingle();
        if (typeof levelRow?.value === "string") levelFromSettings = levelRow.value;
      }
      const level = normalizeAiImproveTextLevel(
        req.body?.level != null ? req.body.level : levelFromSettings
      );

      const result = await improveTextWithOpenAi({ text, kind, level });
      return res.json({ text: result.text, model: result.model, level: result.level });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao melhorar texto.";
      const status =
        /Informe um texto|muito longo/i.test(message)
          ? 400
          : /não configurada|OPENAI_API_KEY/i.test(message)
            ? 503
            : 502;
      console.error("[API] POST /api/ai/improve-text:", message);
      return res.status(status).json({ error: message });
    }
  });

  /** Consulta dados do veículo pela placa (token só no servidor: PLACAFIPE_TOKEN). */
  app.post("/api/consulta-placa", async (req, res) => {
    try {
      const token = process.env.PLACAFIPE_TOKEN;
      if (!token || !String(token).trim()) {
        return res.status(503).json({
          error:
            "Consulta por placa não configurada. Defina PLACAFIPE_TOKEN no ambiente do servidor (ex.: Vercel).",
        });
      }
      const placa = normalizePlacaInput(req.body?.placa ?? req.body?.plate);
      if (placa.length < 7) {
        return res.status(400).json({ error: "Informe uma placa válida (mínimo 7 caracteres)." });
      }

      const upstream = await fetch("https://api.placafipe.com.br/getplaca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placa, token: String(token).trim() }),
      });

      const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (!data || typeof data !== "object") {
        return res.status(502).json({ error: "Resposta inválida da consulta de placa." });
      }

      const codigo = data.codigo;
      const ok =
        codigo === 1 || codigo === "1" || Number(codigo) === 1;

      if (!ok) {
        const msg =
          typeof data.msg === "string" && data.msg.trim()
            ? data.msg.trim()
            : "Veículo não encontrado ou consulta indisponível.";
        return res.status(404).json({ error: msg, codigo });
      }

      const infoRaw = data.informacoes_veiculo;
      const info =
        infoRaw && typeof infoRaw === "object"
          ? (infoRaw as Record<string, unknown>)
          : {};

      const str = (v: unknown) =>
        v == null ? "" : String(v).replace(/\s+/g, " ").trim();

      const marca = str(info.marca);
      const modelo = str(info.modelo);
      const vehicleBrand = marca || null;
      const vehicleModel = modelo || null;

      const anoModelo = str(info.ano_modelo);
      const ano = str(info.ano);
      const vehicleYear =
        anoModelo && ano && anoModelo !== ano
          ? `${anoModelo} / ${ano}`
          : anoModelo || ano || null;

      const cor = str(info.cor);
      const cil = str(info.cilindradas);
      const comb = str(info.combustivel);
      const engineParts: string[] = [];
      if (cil) engineParts.push(`${cil} cc`);
      if (comb) engineParts.push(comb);
      const vehicleEngineInfo = engineParts.length > 0 ? engineParts.join(" · ") : null;
      const vehicleChassis = str(info.chassi) || str(info.chassis) || null;

      const municipio = str(info.municipio);
      const uf = str(info.uf);
      const citySuggestion =
        municipio && uf ? `${municipio} — ${uf}` : municipio || uf || null;

      // Preferir a placa consultada pelo usuário. A PlacaFipe costuma devolver em
      // informacoes_veiculo.placa o formato antigo (ex.: ABC1D23 → ABC1234), o que
      // sobrescrevia placas Mercosul digitadas no cadastro.
      const plateFromTop = normalizePlacaInput(data.placa);
      const plateFromInfo = normalizePlacaInput(info.placa);
      const plateApi =
        placa ||
        plateFromTop ||
        plateFromInfo ||
        "";

      return res.json({
        plate: plateApi,
        vehicleBrand,
        vehicleModel,
        vehicleColor: cor || null,
        vehicleYear,
        vehicleEngineInfo,
        vehicleChassis,
        citySuggestion,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro desconhecido";
      console.error("[API] POST /api/consulta-placa:", err);
      return res.status(500).json({ error: msg });
    }
  });

  // ----------------- ORDENS DE SERVIÇO -----------------
  const SERVICE_ORDERS_LIST_SELECT =
    "id, os_number, customer_id, vehicle_model, vehicle_brand, module_identification, module_kind, module_vehicle_kind, module_product_other, plate, mileage_km, delivery_date, vehicle_observations, issue_description, ai_analysis, status, assigned_technician, garantia_tag, agenda_tag, temporarily_absent, order_type, vehicle_category, vehicle_color, vehicle_year, vehicle_engine_info, vehicle_chassis, reference_links, lab_service_links, lab_evaluated_service, lab_evaluated_at, lab_evaluated_by_name, bench_slot, bench_slot_at, bench_queued_at, oficina_shelf, external_repair, diagnostic_authorization_signed_at, diagnostic_authorization_signature_path, created_at, updated_at";
  /** Fallback quando migrações recentes ainda não foram aplicadas no projeto Supabase. */
  const SERVICE_ORDERS_LIST_SELECT_MINIMAL =
    "id, os_number, customer_id, vehicle_model, vehicle_brand, module_identification, plate, mileage_km, delivery_date, issue_description, ai_analysis, status, assigned_technician, garantia_tag, agenda_tag, order_type, vehicle_category, vehicle_color, vehicle_year, vehicle_engine_info, vehicle_chassis, reference_links, diagnostic_authorization_signed_at, diagnostic_authorization_signature_path, created_at, updated_at";
  /** Último fallback — só colunas essenciais quando migrações parciais quebram o select reduzido. */
  const SERVICE_ORDERS_LIST_SELECT_CORE =
    "id, os_number, customer_id, vehicle_model, vehicle_brand, plate, mileage_km, delivery_date, issue_description, status, assigned_technician, order_type, vehicle_category, created_at, updated_at";
  /** Histórico arquivado — sem textos/JSON pesados (ai_analysis, anexos, etc.). */
  const SERVICE_ORDERS_ARCHIVE_LIST_SELECT =
    "id, os_number, customer_id, vehicle_model, vehicle_brand, module_identification, module_kind, module_vehicle_kind, module_product_other, plate, status, assigned_technician, garantia_tag, agenda_tag, order_type, vehicle_category, created_at, updated_at";
  const SERVICE_ORDERS_ARCHIVE_LIST_SELECT_MINIMAL =
    "id, os_number, customer_id, vehicle_model, vehicle_brand, module_identification, plate, status, assigned_technician, garantia_tag, agenda_tag, order_type, vehicle_category, created_at, updated_at";
  const SERVICE_ORDERS_PAGE_SIZE = 1000;
  /** Evita URL gigante no PostgREST ao enriquecer nomes (histórico com centenas de OS). */
  const IN_FILTER_CHUNK_SIZE = 75;

  async function mapCustomerNamesByIds(ids: string[]): Promise<Record<string, string>> {
    const customerNameMap: Record<string, string> = {};
    if (!supabaseAdmin || ids.length === 0) return customerNameMap;
    const unique = [...new Set(ids.filter(Boolean))];
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += IN_FILTER_CHUNK_SIZE) {
      chunks.push(unique.slice(i, i + IN_FILTER_CHUNK_SIZE));
    }
    await Promise.all(
      chunks.map(async (chunk) => {
        const { data, error } = await supabaseAdmin!
          .from("customers")
          .select("id, name")
          .in("id", chunk);
        if (error) {
          console.warn("[API] Falha ao enriquecer clientes (chunk):", error.message);
          return;
        }
        (data ?? []).forEach((c: { id: string; name?: string | null }) => {
          const n = (c.name ?? "").trim();
          if (c.id && n) customerNameMap[c.id] = n;
        });
      })
    );
    return customerNameMap;
  }

  async function mapTechnicianUsersByIds(ids: string[]): Promise<Record<string, string>> {
    const technicianNameMap: Record<string, string> = {};
    if (!supabaseAdmin || !WORKSHOP_ID || ids.length === 0) return technicianNameMap;
    const unique = [...new Set(ids.filter(Boolean))];
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += IN_FILTER_CHUNK_SIZE) {
      chunks.push(unique.slice(i, i + IN_FILTER_CHUNK_SIZE));
    }
    await Promise.all(
      chunks.map(async (chunk) => {
        const { data, error } = await supabaseAdmin!
          .from("workshop_system_users")
          .select("id, display_name, username")
          .eq("workshop_id", WORKSHOP_ID!)
          .in("id", chunk);
        if (error) {
          console.warn("[API] Falha ao enriquecer técnicos (chunk):", error.message);
          return;
        }
        (data ?? []).forEach((u: { id: string; display_name?: string | null; username?: string | null }) => {
          technicianNameMap[u.id] = (u.display_name || u.username || "").trim() || "Técnico";
        });
      })
    );
    return technicianNameMap;
  }

  /** PostgREST limita ~1000 linhas por request — pagina até trazer todas as OS da oficina. */
  async function fetchAllServiceOrderRowsWithSelect(
    select: string,
    filters: {
      status?: string;
      orderType?: string;
      /** Quando definido, traz só as N mais recentes (1 request). */
      limit?: number;
    }
  ): Promise<Record<string, unknown>[]> {
    if (!supabaseAdmin || !WORKSHOP_ID) return [];
    const orderBy =
      filters.status === CANCELLED_STATUS ? "updated_at" : "created_at";
    const cappedLimit =
      typeof filters.limit === "number" && Number.isFinite(filters.limit)
        ? Math.max(1, Math.min(500, Math.floor(filters.limit)))
        : null;

    if (cappedLimit != null) {
      let query = supabaseAdmin
        .from("service_orders")
        .select(select)
        .eq("workshop_id", WORKSHOP_ID)
        .order(orderBy, { ascending: false })
        .range(0, cappedLimit - 1);
      if (filters.status) query = query.eq("status", filters.status);
      if (filters.orderType === "vehicle" || filters.orderType === "module") {
        query = query.eq("order_type", filters.orderType);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as Record<string, unknown>[];
    }

    const all: Record<string, unknown>[] = [];
    let offset = 0;
    for (;;) {
      let query = supabaseAdmin
        .from("service_orders")
        .select(select)
        .eq("workshop_id", WORKSHOP_ID)
        .order(orderBy, { ascending: false })
        .range(offset, offset + SERVICE_ORDERS_PAGE_SIZE - 1);
      if (filters.status) query = query.eq("status", filters.status);
      if (filters.orderType === "vehicle" || filters.orderType === "module") {
        query = query.eq("order_type", filters.orderType);
      }
      const { data, error } = await query;
      if (error) throw error;
      const batch = (data ?? []) as unknown as Record<string, unknown>[];
      all.push(...batch);
      if (batch.length < SERVICE_ORDERS_PAGE_SIZE) break;
      offset += SERVICE_ORDERS_PAGE_SIZE;
    }
    return all;
  }

  function resolveServiceOrdersListSelect(status?: string): { primary: string; fallback: string } {
    if (status === CANCELLED_STATUS) {
      return {
        primary: SERVICE_ORDERS_ARCHIVE_LIST_SELECT,
        fallback: SERVICE_ORDERS_ARCHIVE_LIST_SELECT_MINIMAL,
      };
    }
    return {
      primary: SERVICE_ORDERS_LIST_SELECT,
      fallback: SERVICE_ORDERS_LIST_SELECT_MINIMAL,
    };
  }

  async function fetchAllServiceOrderRows(filters: {
    status?: string;
    orderType?: string;
    limit?: number;
  }): Promise<Record<string, unknown>[]> {
    const { primary, fallback } = resolveServiceOrdersListSelect(filters.status);
    const selects = [primary, fallback, SERVICE_ORDERS_LIST_SELECT_CORE];
    let lastErr: unknown = null;

    for (let i = 0; i < selects.length; i++) {
      const select = selects[i];
      try {
        return await fetchAllServiceOrderRowsWithSelect(select, filters);
      } catch (err: unknown) {
        lastErr = err;
        const hasFallback = i < selects.length - 1;
        if (!hasFallback) break;
        const msg = err instanceof Error ? err.message : String(err ?? "");
        console.warn(
          `[API] Select de service_orders falhou (${i + 1}/${selects.length}); tentando fallback:`,
          msg
        );
      }
    }

    throw lastErr ?? new Error("Falha ao listar ordens de serviço.");
  }

  // Comentários do modal do veículo (autor = "Rei do ABS" ou nome do técnico)
  app.get("/api/service-orders/comment-unread-counts", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const orderTypeRaw = String(req.query.orderType ?? "").trim();
      const orderType =
        orderTypeRaw === "module" || orderTypeRaw === "vehicle" ? orderTypeRaw : undefined;

      let ordersQuery = supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("workshop_id", WORKSHOP_ID)
        .neq("status", CANCELLED_STATUS);
      if (orderType) ordersQuery = ordersQuery.eq("order_type", orderType);

      const { data: orders, error: ordersErr } = await ordersQuery;
      if (ordersErr) {
        console.error("[API] comment-unread-counts orders:", ordersErr);
        return res.status(500).json({ error: ordersErr.message });
      }
      const orderIds = (orders ?? []).map((o: { id: string }) => o.id).filter(Boolean);
      if (orderIds.length === 0) {
        return res.json({
          counts: {},
          requiresExplicitRead: actor.requiresExplicitRead,
          readerKey: actor.readerKey,
        });
      }

      let adminDisplayName = "Rei do ABS";
      if (actor.kind === "admin") {
        const { data: setting } = await supabaseAdmin
          .from("workshop_settings")
          .select("value")
          .eq("workshop_id", WORKSHOP_ID)
          .eq("key", "admin_display_name")
          .maybeSingle();
        const v = typeof setting?.value === "string" ? setting.value.trim() : "";
        if (v) adminDisplayName = v;
      }

      const ownNames = new Set<string>();
      const pushOwn = (n: string) => {
        const t = normalizeCommentPersonName(n);
        if (t) ownNames.add(t);
      };
      if (actor.kind === "admin") {
        pushOwn(adminDisplayName);
        pushOwn("Rei do ABS");
        pushOwn("Gerência");
        pushOwn(actor.name);
      } else {
        pushOwn(actor.name);
        // Inclui username e display_name do system user para evitar falso "não lida" no próprio envio.
        if (actor.userId) {
          const { data: urow } = await supabaseAdmin
            .from("workshop_system_users")
            .select("username, display_name")
            .eq("id", actor.userId)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          if (urow) {
            pushOwn(String(urow.username || ""));
            pushOwn(String(urow.display_name || ""));
          }
        }
      }

      const isOwnAuthor = (author: string, authorKey?: string | null) => {
        if (authorKey && authorKey === actor.readerKey) return true;
        const a = normalizeCommentPersonName(author);
        if (!a) return false;
        if (ownNames.has(a)) return true;
        if (actor.kind === "admin" && /rei\s*do\s*abs/i.test(author)) return true;
        return false;
      };

      let comments: {
        id: string;
        service_order_id?: string;
        created_at?: string;
        author_display_name?: string;
        author_key?: string | null;
      }[] = [];
      {
        const { data, error: commentsErr } = await supabaseAdmin
          .from("service_order_comments")
          .select("id, service_order_id, created_at, author_display_name, author_key")
          .in("service_order_id", orderIds);

        if (commentsErr) {
          if (/author_key|schema cache|column/i.test(String(commentsErr.message || ""))) {
            const retry = await supabaseAdmin
              .from("service_order_comments")
              .select("id, service_order_id, created_at, author_display_name")
              .in("service_order_id", orderIds);
            if (retry.error) {
              console.error("[API] comment-unread-counts comments:", retry.error);
              return res.status(500).json({ error: retry.error.message });
            }
            comments = retry.data ?? [];
          } else {
            console.error("[API] comment-unread-counts comments:", commentsErr);
            return res.status(500).json({ error: commentsErr.message });
          }
        } else {
          comments = data ?? [];
        }
      }

      const commentIds = (comments ?? []).map((c: { id: string }) => c.id).filter(Boolean);
      const viewedCommentIds = new Set<string>();
      if (commentIds.length > 0) {
        const { data: views, error: viewsErr } = await supabaseAdmin
          .from("service_order_comment_views")
          .select("comment_id")
          .eq("workshop_id", WORKSHOP_ID)
          .eq("reader_key", actor.readerKey)
          .in("comment_id", commentIds);
        if (viewsErr) {
          if (
            !/does not exist|schema cache|Could not find the table/i.test(
              String(viewsErr.message || "")
            )
          ) {
            console.error("[API] comment-unread-counts views:", viewsErr);
          }
        } else {
          for (const row of views ?? []) {
            const cid = String((row as { comment_id?: string }).comment_id || "");
            if (cid) viewedCommentIds.add(cid);
          }
        }
      }

      // Fallback legado: watermark por OS (se ainda não há views por mensagem).
      const { data: reads, error: readsErr } = await supabaseAdmin
        .from("service_order_comment_reads")
        .select("service_order_id, last_read_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("reader_key", actor.readerKey)
        .in("service_order_id", orderIds);

      if (readsErr) {
        if (
          /does not exist|schema cache|Could not find the table/i.test(String(readsErr.message || ""))
        ) {
          /* ignore */
        } else {
          console.error("[API] comment-unread-counts reads:", readsErr);
          return res.status(500).json({ error: readsErr.message });
        }
      }

      const lastReadByOrder = new Map<string, number>();
      for (const row of reads ?? []) {
        const id = String((row as { service_order_id?: string }).service_order_id || "");
        const ts = Date.parse(String((row as { last_read_at?: string }).last_read_at || ""));
        if (id && Number.isFinite(ts)) lastReadByOrder.set(id, ts);
      }

      const counts: Record<string, number> = {};
      const readerHasAnyView = viewedCommentIds.size > 0;
      for (const row of comments ?? []) {
        const sid = String((row as { service_order_id?: string }).service_order_id || "");
        const cid = String((row as { id?: string }).id || "");
        if (!sid || !cid) continue;
        const author = String((row as { author_display_name?: string }).author_display_name || "");
        const authorKey = (row as { author_key?: string | null }).author_key ?? null;
        if (isOwnAuthor(author, authorKey)) continue;
        if (viewedCommentIds.has(cid)) continue;
        // Compat legado: sem nenhuma view deste leitor, o watermark por OS ainda vale.
        if (!readerHasAnyView) {
          const created = Date.parse(String((row as { created_at?: string }).created_at || ""));
          const lastRead = lastReadByOrder.get(sid) ?? 0;
          if (Number.isFinite(created) && created <= lastRead) continue;
        }
        counts[sid] = (counts[sid] ?? 0) + 1;
      }

      return res.json({
        counts,
        requiresExplicitRead: actor.requiresExplicitRead,
        readerKey: actor.readerKey,
      });
    } catch (err: any) {
      console.error("[API] GET /api/service-orders/comment-unread-counts:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/service-orders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const status = req.query.status as string | undefined;
      const orderType = req.query.orderType as string | undefined;
      const limitRaw = req.query.limit;
      const limitParsed =
        typeof limitRaw === "string" && limitRaw.trim()
          ? Number(limitRaw)
          : typeof limitRaw === "number"
            ? limitRaw
            : NaN;
      const limit =
        Number.isFinite(limitParsed) && limitParsed > 0
          ? Math.max(1, Math.min(500, Math.floor(limitParsed)))
          : undefined;

      const rows = await fetchAllServiceOrderRows({ status, orderType, limit });
      const customerIds = [...new Set((rows as { customer_id?: string }[]).map((r) => r.customer_id).filter(Boolean))] as string[];

      const techValues = [...new Set(rows.map((r: { assigned_technician?: string | null }) => r.assigned_technician).filter(Boolean))] as string[];
      const technicianNameMap: Record<string, string> = {};

      const looksLikeUuid = (s: string) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
      const uuids = techValues.filter(looksLikeUuid);
      const slugs = techValues.filter((v) => !looksLikeUuid(v));

      const [customerNameMap, techById, workshopTechs] = await Promise.all([
        mapCustomerNamesByIds(customerIds),
        uuids.length > 0 ? mapTechnicianUsersByIds(uuids) : Promise.resolve({} as Record<string, string>),
        slugs.length > 0
          ? supabaseAdmin
              .from("workshop_technicians")
              .select("slug, name")
              .eq("workshop_id", WORKSHOP_ID)
              .then(({ data }) => data ?? [])
          : Promise.resolve([] as { slug: string; name?: string | null }[]),
      ]);

      Object.assign(technicianNameMap, techById);
      (workshopTechs as { slug: string; name?: string | null }[]).forEach((t) => {
        const name = (t.name || "").trim();
        if (!name) return;
        const raw = (t.slug || "").trim();
        const lower = raw.toLowerCase();
        if (raw) technicianNameMap[raw] = name;
        if (lower && lower !== raw) technicianNameMap[lower] = name;
      });

      /**
       * Cronômetro p/ TV Pátio (Patio-View): sem mecânico em Aguardando Avaliação.
       * Usa letras matemáticas sans-serif (𝗁/𝗆/𝖽) para sobreviver ao CSS `uppercase`
       * do Patio-View e manter h/m/d visualmente em minúsculo.
       */
      const formatTvWaitElapsed = (sinceIso: unknown, nowMs: number): string | null => {
        if (typeof sinceIso !== "string" || !sinceIso.trim()) return null;
        const start = new Date(sinceIso).getTime();
        if (!Number.isFinite(start)) return null;
        const totalMin = Math.max(0, Math.floor((nowMs - start) / 60_000));
        const totalH = Math.floor(totalMin / 60);
        // U+1D5C1 𝗁, U+1D5C6 𝗆, U+1D5BD 𝖽
        const h = "\uD835\uDDC1";
        const m = "\uD835\uDDC6";
        const d = "\uD835\uDDBD";
        if (totalH < 24) {
          const mins = totalMin % 60;
          return `${totalH}${h} ${String(mins).padStart(2, "0")}${m}`;
        }
        const days = Math.floor(totalH / 24);
        const remH = totalH % 24;
        return remH > 0 ? `${days}${d} ${remH}${h}` : `${days}${d}`;
      };
      const nowMs = Date.now();

      const enriched = rows.map((r: Record<string, unknown> & { assigned_technician?: string | null; customer_id?: string }) => {
        const tech = r.assigned_technician;
        const techId = tech == null ? "" : String(tech).trim();
        let name: string | null =
          !techId
            ? null
            : technicianNameMap[techId] ?? technicianNameMap[techId.toLowerCase()] ?? null;
        const status = String(r.status ?? "").toUpperCase();
        const orderType = String(r.order_type ?? "vehicle").toLowerCase();
        // Fallback p/ Patio-View: injeta o tempo em assigned_technician_name (coluna Mecânico).
        if (
          !techId &&
          orderType !== "module" &&
          status === "AGUARDANDO_AVALIACAO"
        ) {
          name = formatTvWaitElapsed(r.created_at, nowMs);
        }
        const customerName = (r.customer_id && customerNameMap[r.customer_id]) ? customerNameMap[r.customer_id] : null;
        return { ...r, assigned_technician_name: name, customer_name: customerName };
      });

      return res.json(enriched);
    } catch (err: any) {
      console.error("[API] Erro inesperado em GET /api/service-orders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Orçamentos de OS ativas no Pátio e Laboratório (exclui arquivadas) — hub + badge. */
  app.get("/api/patio-vehicle-budgets-aggregate", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { data: orders, error: e1 } = await supabaseAdmin
        .from("service_orders")
        .select("id, status, plate, vehicle_model, vehicle_brand, os_number, customer_id, order_type, module_identification")
        .eq("workshop_id", WORKSHOP_ID)
        .in("order_type", ["vehicle", "module"])
        .neq("status", CANCELLED_STATUS);

      if (e1) {
        console.error("[API] patio-vehicle-budgets-aggregate (orders):", e1);
        return res.status(500).json({ error: e1.message });
      }

      const rows = orders ?? [];
      if (rows.length === 0) {
        return res.json({ items: [] });
      }

      const customerIds = [...new Set(rows.map((r: { customer_id?: string }) => r.customer_id).filter(Boolean))] as string[];
      const customerNameMap: Record<string, string> = {};
      if (customerIds.length > 0) {
        const { data: customersData } = await supabaseAdmin
          .from("customers")
          .select("id, name")
          .in("id", customerIds);
        (customersData ?? []).forEach((c: { id: string; name?: string | null }) => {
          const n = (c.name ?? "").trim();
          if (c.id && n) customerNameMap[c.id] = n;
        });
      }

      const orderIds = rows.map((r: { id: string }) => r.id);
      const orderMap = new Map(rows.map((r: Record<string, unknown>) => [r.id as string, r]));

      const { data: budgets, error: e2 } = await supabaseAdmin
        .from("budgets")
        .select(await budgetAggregateSelect())
        .eq("workshop_id", WORKSHOP_ID)
        .in("service_order_id", orderIds);

      if (e2) {
        console.error("[API] patio-vehicle-budgets-aggregate (budgets):", e2);
        return res.status(500).json({ error: e2.message });
      }

      const items = ((budgets ?? []) as unknown as Record<string, unknown>[]).map((b: Record<string, unknown>) => {
        const sid = String(b.service_order_id ?? "");
        const o = orderMap.get(sid) as
          | {
              plate?: string | null;
              vehicle_model?: string | null;
              vehicle_brand?: string | null;
              os_number?: number | null;
              status?: string;
              customer_id?: string | null;
              order_type?: string | null;
              module_identification?: string | null;
            }
          | undefined;
        const orderType = o?.order_type === "module" ? "module" : "vehicle";
        const contentSignature = crypto
          .createHash("sha256")
          .update(
            budgetContentWithoutApprovals({
              card_name: b.card_name ?? "",
              diagnosis: b.diagnosis ?? "",
              observations: b.observations ?? "",
              services: b.services ?? [],
              parts: b.parts ?? [],
            })
          )
          .digest("hex");
        const approvalFingerprint = budgetApprovalFingerprint(b.services, b.parts);
        const cid = o?.customer_id ?? null;
        const servicesArr = Array.isArray(b.services) ? b.services : [];
        const partsArr = Array.isArray(b.parts) ? b.parts : [];
        const {
          approvedItemsCount,
          rejectedItemsCount,
          pendingItemsCount,
          hasExplicitApprovalDecisions,
        } = countBudgetApprovalDecisions(servicesArr, partsArr);
        const hasApprovedItems = approvedItemsCount > 0;
        const diag = typeof b.diagnosis === "string" ? b.diagnosis : "";
        const createdAt = String(b.created_at ?? "");
        const updatedAtRaw = b.updated_at != null && String(b.updated_at).trim() !== "" ? String(b.updated_at) : "";
        const updatedAt = updatedAtRaw || createdAt;
        return {
          budgetId: String(b.id ?? ""),
          serviceOrderId: sid,
          createdAt,
          updatedAt,
          contentSignature,
          approvalFingerprint,
          cardName: b.card_name != null ? String(b.card_name) : null,
          diagnosisPreview: diag.slice(0, 140),
          servicesCount: servicesArr.length,
          partsCount: partsArr.length,
          plate: o?.plate != null ? String(o.plate) : null,
          vehicleModel: o?.vehicle_model != null ? String(o.vehicle_model) : null,
          vehicleBrand: o?.vehicle_brand != null ? String(o.vehicle_brand) : null,
          osNumber: o?.os_number != null && Number.isFinite(Number(o.os_number)) ? Number(o.os_number) : null,
          orderStatus: o?.status != null ? String(o.status) : "",
          orderType,
          moduleIdentification:
            orderType === "module" && o?.module_identification != null
              ? String(o.module_identification)
              : null,
          customerName: cid && customerNameMap[cid] ? customerNameMap[cid] : null,
          hasApprovedItems,
          hasExplicitApprovalDecisions,
          approvedItemsCount,
          rejectedItemsCount,
          pendingItemsCount,
          isVerified: b.verified_at != null && String(b.verified_at).trim() !== "",
          verifiedAt: b.verified_at != null ? String(b.verified_at) : null,
          verifiedByName: b.verified_by_name != null ? String(b.verified_by_name) : null,
          lastActorName: null as string | null,
          lastActorPhotoUrl: null as string | null,
          lastActorUserId: null as string | null,
          verifiedByPhotoUrl: null as string | null,
        };
      });

      // Enriquece autor/foto a partir das notificações recentes (criação/edição/aprovação).
      const actorByBudget = new Map<
        string,
        { name: string; photoUrl: string | null; userId: string | null }
      >();
      try {
        const { data: recentNotifs } = await supabaseAdmin
          .from("notifications")
          .select("payload, created_at")
          .eq("workshop_id", WORKSHOP_ID)
          .in("type", ["budget_created", "budget_edited", "budget_items_approved"])
          .order("created_at", { ascending: false })
          .limit(500);
        for (const row of recentNotifs ?? []) {
          const payload = (row as { payload?: Record<string, unknown> }).payload ?? {};
          const bid =
            typeof payload.budget_id === "string" ? payload.budget_id.trim() : "";
          if (!bid || actorByBudget.has(bid)) continue;
          const name =
            (typeof payload.author_display_name === "string" &&
              payload.author_display_name.trim()) ||
            (typeof payload.technician_name === "string" && payload.technician_name.trim()) ||
            "";
          if (!name) continue;
          const photoUrl =
            typeof payload.author_photo_url === "string" && payload.author_photo_url.trim()
              ? payload.author_photo_url.trim()
              : null;
          const userIdRaw = payload.author_user_id;
          const userId =
            typeof userIdRaw === "string" && userIdRaw.trim() ? userIdRaw.trim() : null;
          actorByBudget.set(bid, { name, photoUrl, userId });
        }
      } catch {
        /* opcional */
      }

      const verifiedNames = [
        ...new Set(
          items
            .map((it) => (it.verifiedByName || "").trim())
            .filter(Boolean)
        ),
      ];
      const photoByName = new Map<string, string | null>();
      for (const n of verifiedNames) {
        photoByName.set(n.toLowerCase(), await resolvePhotoUrlForDisplayName(n));
      }
      // Preenche fotos ausentes nos atores das notificações.
      for (const [, meta] of actorByBudget) {
        if (!meta.photoUrl) {
          const key = meta.name.toLowerCase();
          if (!photoByName.has(key)) {
            photoByName.set(key, await resolvePhotoUrlForDisplayName(meta.name));
          }
          meta.photoUrl = photoByName.get(key) ?? null;
        }
      }

      for (const it of items) {
        const fromNotif = actorByBudget.get(it.budgetId);
        if (fromNotif) {
          it.lastActorName = fromNotif.name;
          it.lastActorPhotoUrl = fromNotif.photoUrl;
          it.lastActorUserId = fromNotif.userId;
        }
        if (it.verifiedByName) {
          it.verifiedByPhotoUrl =
            photoByName.get(it.verifiedByName.trim().toLowerCase()) ?? null;
        }
      }

      items.sort(
        (a, b) =>
          Math.max(new Date(b.createdAt).getTime(), new Date(b.updatedAt).getTime()) -
          Math.max(new Date(a.createdAt).getTime(), new Date(a.updatedAt).getTime())
      );
      let detailed = true;
      if (budgetsFamilyEnforced()) {
        const caps = await budgetActorCaps(req);
        detailed = !caps.lookupFailed && (caps.read || caps.write || caps.approve);
      }
      return res.json({
        items: detailed
          ? items
          : items.map((item) => projectBudgetAggregateItem(item as unknown as Record<string, unknown>, false)),
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/patio-vehicle-budgets-aggregate:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** SSE: alterações em orçamentos/OS da oficina → clients atualizam o hub Orçamentos em tempo real. */
  app.get("/api/patio-budgets-hub/live", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const wid = WORKSHOP_ID;

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      const flush = (res as { flushHeaders?: () => void }).flushHeaders;
      if (typeof flush === "function") flush();

      const send = (reason: string) => {
        try {
          res.write(`data: ${JSON.stringify({ source: reason, t: Date.now() })}\n\n`);
        } catch {
          /* resposta já fechada */
        }
      };

      const channelName = `patio-budgets-hub-${wid}-${Date.now()}`;
      let heartbeat: ReturnType<typeof setInterval> | null = null;

      const channel = supabaseAdmin
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "budgets", filter: `workshop_id=eq.${wid}` },
          () => send("budgets")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "service_orders", filter: `workshop_id=eq.${wid}` },
          () => send("service_orders")
        )
        .subscribe((status, err) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("[SSE] Realtime falhou para patio-budgets-hub:", err);
            if (heartbeat) {
              clearInterval(heartbeat);
              heartbeat = null;
            }
            try {
              void supabaseAdmin.removeChannel(channel);
            } catch {
              /* ignore */
            }
            if (!res.writableEnded) res.end();
          }
        });

      heartbeat = setInterval(() => {
        try {
          res.write(`: ping\n\n`);
        } catch {
          if (heartbeat) clearInterval(heartbeat);
          heartbeat = null;
        }
      }, 25000);

      req.on("close", () => {
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        try {
          void supabaseAdmin.removeChannel(channel);
        } catch {
          /* ignore */
        }
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/patio-budgets-hub/live:", err);
      if (!res.headersSent) {
        res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  });

  app.post("/api/service-orders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const {
        customerId,
        vehicleModel,
        moduleIdentification,
        plate,
        mileageKm,
        issueDescription,
        aiAnalysis,
        orderType: bodyOrderType,
        vehicleCategory: bodyVehicleCategory,
        vehicleColor: bodyVehicleColor,
        vehicleYear: bodyVehicleYear,
        vehicleEngineInfo: bodyVehicleEngineInfo,
        vehicleChassis: bodyVehicleChassis,
        vehicleBrand: bodyVehicleBrand,
        moduleKind: bodyModuleKind,
        moduleVehicleKind: bodyModuleVehicleKind,
        moduleProductOther: bodyModuleProductOther,
        status: bodyStatus,
        agendaTag: bodyAgendaTag,
        garantiaTag: bodyGarantiaTag,
      } = req.body;

      const orderType = bodyOrderType === "module" ? "module" : "vehicle";
      const trimOrNull = (v: unknown) => {
        if (v == null) return null;
        const t = String(v).trim();
        return t === "" ? null : t;
      };

      if (!customerId) {
        return res.status(400).json({ error: "customerId é obrigatório." });
      }
      const { data: customerInWorkshop, error: customerLookupError } = await supabaseAdmin
        .from("customers")
        .select("id")
        .eq("id", customerId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (customerLookupError) {
        console.error("[API] Erro ao validar cliente da OS:", customerLookupError);
        return res.status(500).json({ error: customerLookupError.message });
      }
      if (!customerInWorkshop) {
        return res.status(400).json({ error: "Cliente não encontrado nesta oficina." });
      }
      if (orderType === "vehicle" && (!vehicleModel || !plate)) {
        return res.status(400).json({
          error: "Para veículos: vehicleModel e plate são obrigatórios.",
        });
      }
      if (orderType === "module" && !vehicleModel && !moduleIdentification) {
        return res.status(400).json({
          error: "Para o laboratório: preencha ao menos Veículo ou Identificação do produto.",
        });
      }
      const moduleKindParsed =
        orderType === "module" ? parseModuleKind(bodyModuleKind) : null;
      const moduleVehicleKindParsed =
        orderType === "module" ? parseModuleVehicleKind(bodyModuleVehicleKind) : null;
      const moduleProductOtherTrimmed =
        orderType === "module" ? trimOrNull(bodyModuleProductOther) : null;
      if (orderType === "module" && !moduleKindParsed) {
        return res.status(400).json({
          error: "Selecione o produto.",
        });
      }
      if (orderType === "module" && moduleKindParsed === "outro" && !moduleProductOtherTrimmed) {
        return res.status(400).json({
          error: 'Ao escolher "Outro produto", descreva qual peça entrou.',
        });
      }
      if (orderType === "module" && !moduleVehicleKindParsed) {
        return res.status(400).json({
          error: "Informe se o produto é de automóvel ou de motocicleta.",
        });
      }

      const { data: nextOsNumber, error: rpcError } = await supabaseAdmin.rpc(
        "get_next_os_number",
        { p_workshop_id: WORKSHOP_ID }
      );

      if (rpcError || nextOsNumber == null) {
        console.error("[API] Erro ao obter próximo os_number:", rpcError);
        return res.status(500).json({
          error:
            rpcError?.message ??
            "Não foi possível gerar o número da OS. Rode a migration workshop_os_counter_atomic.",
        });
      }

      const vehicleCategoryTrimmed =
        orderType === "vehicle" && typeof bodyVehicleCategory === "string"
          ? bodyVehicleCategory.trim() || null
          : null;

      const vehicleColorIns =
        orderType === "vehicle" ? trimOrNull(bodyVehicleColor) : null;
      const vehicleYearIns =
        orderType === "vehicle" ? trimOrNull(bodyVehicleYear) : null;
      const vehicleEngineInfoIns =
        orderType === "vehicle" ? trimOrNull(bodyVehicleEngineInfo) : null;
      const vehicleChassisIns =
        orderType === "vehicle" ? trimOrNull(bodyVehicleChassis) : null;
      const vehicleBrandIns =
        orderType === "vehicle" ? trimOrNull(bodyVehicleBrand) : null;

      let initialStatus: string = FIRST_STAGE;
      if (orderType === "module" && bodyStatus != null && String(bodyStatus).trim() !== "") {
        const normalized = normalizeStatusForFlow(String(bodyStatus), "module");
        if (
          normalized !== CANCELLED_STATUS &&
          LAB_MODULE_INTAKE_STATUSES.includes(normalized)
        ) {
          initialStatus = normalized;
        }
      }
      // Garantia no laboratório: entra direto na etapa Garantia (bancada 1–24).
      if (orderType === "module" && bodyGarantiaTag === true) {
        initialStatus = "GARANTIA";
      }

      const benchFields =
        orderType === "module"
          ? await benchFieldsForNewModule(initialStatus)
          : {
              bench_slot: null,
              bench_slot_at: null,
              bench_queued_at: null,
              oficina_shelf: null,
            };

      const insertRow: Record<string, unknown> = {
        workshop_id: WORKSHOP_ID,
        os_number: nextOsNumber,
        customer_id: customerId,
        vehicle_model: vehicleModel ?? null,
        vehicle_brand: vehicleBrandIns,
        module_identification: orderType === "module" ? (moduleIdentification ?? null) : null,
        module_kind: moduleKindParsed,
        module_vehicle_kind: moduleVehicleKindParsed,
        module_product_other:
          orderType === "module" && moduleKindParsed === "outro"
            ? moduleProductOtherTrimmed
            : null,
        plate: orderType === "vehicle" ? String(plate || "").toUpperCase() : null,
        mileage_km:
          orderType === "vehicle" && mileageKm != null && String(mileageKm).trim() !== ""
            ? String(mileageKm).trim()
            : null,
        issue_description: issueDescription ?? null,
        ai_analysis: aiAnalysis ?? null,
        status: initialStatus,
        order_type: orderType,
        vehicle_category: vehicleCategoryTrimmed,
        vehicle_color: vehicleColorIns,
        vehicle_year: vehicleYearIns,
        vehicle_engine_info: vehicleEngineInfoIns,
        vehicle_chassis: vehicleChassisIns,
        bench_slot: benchFields.bench_slot,
        bench_slot_at: benchFields.bench_slot_at,
        bench_queued_at: benchFields.bench_queued_at,
        agenda_tag: orderType === "vehicle" && bodyAgendaTag === true,
        garantia_tag: bodyGarantiaTag === true,
      };
      if (orderType === "module" && benchFields.oficina_shelf != null) {
        insertRow.oficina_shelf = benchFields.oficina_shelf;
      }

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .insert(insertRow)
        .select("*")
        .single();

      if (error) {
        console.error("[API] Erro ao criar service_order:", error);
        return res.status(500).json({ error: error.message });
      }

      if (orderType === "module") {
        await processIntakeBenchQueue();
        if (data?.id && benchFields.bench_queued_at) {
          const { data: refreshed } = await supabaseAdmin
            .from("service_orders")
            .select("*")
            .eq("id", data.id)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          if (refreshed) {
            return res.status(201).json(refreshed);
          }
        }
      }

      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em POST /api/service-orders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Upload de fotos vinculadas a uma OS (armazenadas no Storage do Supabase)
  /** Passo 1: URL assinada — upload direto ao Storage (contorna multipart quebrado na Vercel). */
  app.post("/api/service-orders/:id/photos/upload-init", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }

      const body = parseRequestJsonBody(req) as {
        fileName?: unknown;
        fileSize?: unknown;
        contentType?: unknown;
        replacePath?: unknown;
      };
      const fileName = String(body.fileName ?? "").trim() || "arquivo";
      const fileSize = Number(body.fileSize ?? 0);
      if (!Number.isFinite(fileSize) || fileSize <= 0) {
        return res.status(400).json({ error: "Tamanho do arquivo inválido." });
      }
      if (fileSize > SERVICE_ORDER_PHOTO_MAX_BYTES) {
        return res.status(400).json({
          error: `Arquivo muito grande. Limite ${Math.round(SERVICE_ORDER_PHOTO_MAX_BYTES / (1024 * 1024))} MB.`,
        });
      }

      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const safeName = sanitizeVehiclePhotoFileName(fileName);
      const replacePath =
        typeof body.replacePath === "string" ? body.replacePath.trim() : "";
      let pathInBucket: string;
      if (replacePath) {
        if (!assertServiceOrderPhotoPath(serviceOrderId, replacePath)) {
          return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
        }
        pathInBucket = replacePath;
      } else {
        pathInBucket = `${serviceOrderPhotoFolderPath(serviceOrderId)}/${Date.now()}_${safeName}`;
      }
      const contentType = resolveServiceOrderPhotoContentType(
        replacePath ? replacePath.split("/").pop() || safeName : safeName,
        body.contentType
      );
      if (!contentType) {
        return res.status(400).json({ error: "Tipo de arquivo não permitido." });
      }

      const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUploadUrl(pathInBucket, { upsert: !!replacePath });

      if (error || !data) {
        console.error("[API] OS photo signed upload URL:", error);
        return res.status(500).json({
          error:
            error?.message ??
            "Não foi possível preparar o upload. Verifique o bucket vehicle-photos no Supabase.",
        });
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);

      const storedName = pathInBucket.split("/").pop() || safeName;

      return res.json({
        path: data.path,
        token: data.token,
        signedUrl: data.signedUrl,
        publicUrl,
        contentType,
        name: storedName,
      });
    } catch (err: any) {
      console.error("[API] POST /api/service-orders/:id/photos/upload-init:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao preparar upload." });
    }
  });

  /** Passo 3: confirma upload direto e atualiza timestamp da OS. */
  app.post("/api/service-orders/:id/photos/upload-complete", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      const completeBody = parseRequestJsonBody(req);
      const objectPath =
        typeof completeBody.path === "string" ? completeBody.path.trim() : "";
      const folderIdRaw =
        typeof completeBody.folderId === "string" ? completeBody.folderId.trim() : "";
      const folderSlugRaw =
        typeof completeBody.folderSlug === "string" ? completeBody.folderSlug.trim() : "";

      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      if (!objectPath) {
        return res.status(400).json({ error: "Corpo inválido: envie path." });
      }

      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      if (!assertServiceOrderPhotoPath(serviceOrderId, objectPath)) {
        return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const storedName = objectPath.split("/").pop() || "arquivo";
      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(bucket).getPublicUrl(objectPath);

      if (isServiceOrderImageFileName(storedName) && !isDiagnosticAuthorizationSignatureFileName(storedName)) {
        let targetFolderId = folderIdRaw;
        if (!targetFolderId && folderSlugRaw) {
          targetFolderId = await resolvePhotoFolderIdForSlug(serviceOrderId, folderSlugRaw);
        }
        if (!targetFolderId) {
          const synced = await ensureAndSyncServiceOrderPhotoFolders(serviceOrderId);
          if (isEntradaIntakePhotoFileName(storedName)) {
            targetFolderId =
              synced.folders.find((f) => f.slug === SO_PHOTO_FOLDER_ENTRADA_SLUG)?.id || "";
          } else if (isSemConsertoPhotoFileName(storedName)) {
            targetFolderId = await resolvePhotoFolderIdForSlug(
              serviceOrderId,
              SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG
            );
          } else {
            const outras =
              synced.folders.find((f) => f.slug === SO_PHOTO_FOLDER_OUTRAS_SLUG) ||
              (await getOrCreateNamedPhotoFolder({
                serviceOrderId,
                name: SO_PHOTO_FOLDER_OUTRAS_NAME,
                slug: SO_PHOTO_FOLDER_OUTRAS_SLUG,
                isSystem: false,
                sortOrder: 50,
              }));
            targetFolderId = outras?.id || "";
          }
        }
        if (targetFolderId) {
          const { data: folderOk } = await supabaseAdmin
            .from("service_order_photo_folders")
            .select("id")
            .eq("id", targetFolderId)
            .eq("service_order_id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          if (folderOk) {
            await upsertServiceOrderPhotoItem({
              serviceOrderId,
              folderId: targetFolderId,
              storagePath: objectPath,
              fileName: storedName,
              kind: "photo",
            });
          }
        }
      }

      await touchServiceOrderUpdatedAt(serviceOrderId);

      return res.status(201).json({
        url: publicUrl,
        path: objectPath,
        name: storedName,
        folderId: folderIdRaw || null,
      });
    } catch (err: any) {
      console.error("[API] POST /api/service-orders/:id/photos/upload-complete:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao finalizar upload." });
    }
  });

  /** Legado / dev local: multipart pelo servidor. */
  app.post(
    "/api/service-orders/:id/photos",
    (req, res, next) => {
      upload.single("file")(req, res, (err: unknown) => {
        if (err) {
          const multerErr = err as { code?: string; message?: string };
          if (multerErr.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({ error: "Arquivo muito grande." });
          }
          return res
            .status(400)
            .json({ error: multerErr.message || "Falha ao processar o arquivo enviado." });
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!supabaseAdmin || !WORKSHOP_ID) {
          return res.status(500).json({
            error:
              "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
          });
        }

        const serviceOrderId = reqOrderId(req);
        const file = req.file;

        if (!file) {
          return res.status(400).json({
            error: process.env.VERCEL
              ? "O servidor não recebeu o arquivo (upload multipart indisponível na nuvem). Atualize o app — o envio deve ir direto ao Storage via /photos/upload-init."
              : "Arquivo não enviado.",
          });
        }

        if (!serviceOrderId) {
          return res.status(400).json({ error: "ID da OS inválido." });
        }

        // Garante que a OS pertence à oficina
        const { data: serviceOrder, error: soError } = await supabaseAdmin
          .from("service_orders")
          .select("id, workshop_id")
          .eq("id", serviceOrderId)
          .single();

        if (soError || !serviceOrder || serviceOrder.workshop_id !== WORKSHOP_ID) {
          return res.status(404).json({ error: "Ordem de serviço não encontrada." });
        }

        const bucket = VEHICLE_PHOTOS_BUCKET;
        const safeName = sanitizeVehiclePhotoFileName(file.originalname);
        const pathInBucket = `${WORKSHOP_ID}/${serviceOrderId}/${Date.now()}_${safeName}`;
        const contentType = resolveServiceOrderPhotoContentType(safeName, file.mimetype);
        if (!contentType) {
          return res.status(400).json({ error: "Tipo de arquivo não permitido." });
        }

        const { error: uploadError } = await supabaseAdmin.storage
          .from(bucket)
          .upload(pathInBucket, file.buffer, {
            contentType,
            upsert: false,
          });

        if (uploadError) {
          console.error("[API] Erro ao enviar foto para Storage:", uploadError);
          return res.status(500).json({ error: uploadError.message });
        }

        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);

        if (isServiceOrderImageFileName(safeName) && !isDiagnosticAuthorizationSignatureFileName(safeName)) {
          const folderIdForm =
            typeof (req.body as { folderId?: unknown })?.folderId === "string"
              ? String((req.body as { folderId?: string }).folderId).trim()
              : "";
          const folderSlugForm =
            typeof (req.body as { folderSlug?: unknown })?.folderSlug === "string"
              ? String((req.body as { folderSlug?: string }).folderSlug).trim()
              : "";
          let targetFolderId = folderIdForm;
          if (!targetFolderId && folderSlugForm) {
            targetFolderId = await resolvePhotoFolderIdForSlug(serviceOrderId, folderSlugForm);
          }
          if (!targetFolderId) {
            const synced = await ensureAndSyncServiceOrderPhotoFolders(serviceOrderId);
            if (isEntradaIntakePhotoFileName(safeName)) {
              targetFolderId =
                synced.folders.find((f) => f.slug === SO_PHOTO_FOLDER_ENTRADA_SLUG)?.id || "";
            } else if (isSemConsertoPhotoFileName(safeName)) {
              targetFolderId = await resolvePhotoFolderIdForSlug(
                serviceOrderId,
                SO_PHOTO_FOLDER_SEM_CONSERTO_SLUG
              );
            } else {
              const outras =
                synced.folders.find((f) => f.slug === SO_PHOTO_FOLDER_OUTRAS_SLUG) ||
                (await getOrCreateNamedPhotoFolder({
                  serviceOrderId,
                  name: SO_PHOTO_FOLDER_OUTRAS_NAME,
                  slug: SO_PHOTO_FOLDER_OUTRAS_SLUG,
                  isSystem: false,
                  sortOrder: 50,
                }));
              targetFolderId = outras?.id || "";
            }
          }
          if (targetFolderId) {
            await upsertServiceOrderPhotoItem({
              serviceOrderId,
              folderId: targetFolderId,
              storagePath: pathInBucket,
              fileName: safeName,
              kind: "photo",
            });
          }
        }

        await touchServiceOrderUpdatedAt(serviceOrderId);

        return res.status(201).json({
          url: publicUrl,
          path: pathInBucket,
          name: safeName,
        });
      } catch (err: any) {
        console.error(
          "[API] Erro inesperado em POST /api/service-orders/:id/photos:",
          err
        );
        return res
          .status(500)
          .json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  );

  // SSE + Supabase Realtime: notifica o front para recarregar o modal da OS quando algo mudar no banco
  app.get("/api/service-orders/:id/live", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }

      const { data: so, error: soErr } = await supabaseAdmin
        .from("service_orders")
        .select("id, customer_id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (soErr || !so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const customerId = so.customer_id;

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      const flush = (res as { flushHeaders?: () => void }).flushHeaders;
      if (typeof flush === "function") flush();

      const send = (reason: string) => {
        try {
          res.write(`data: ${JSON.stringify({ source: reason, t: Date.now() })}\n\n`);
        } catch {
          /* resposta já fechada */
        }
      };

      const channelName = `live-os-${serviceOrderId}-${Date.now()}`;
      let heartbeat: ReturnType<typeof setInterval> | null = null;

      const channel = supabaseAdmin
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "service_orders", filter: `id=eq.${serviceOrderId}` },
          () => send("service_orders")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "customers", filter: `id=eq.${customerId}` },
          () => send("customers")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "service_order_comments", filter: `service_order_id=eq.${serviceOrderId}` },
          () => send("service_order_comments")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "budgets", filter: `service_order_id=eq.${serviceOrderId}` },
          () => send("budgets")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "service_order_checklist_checks", filter: `service_order_id=eq.${serviceOrderId}` },
          () => send("service_order_checklist_checks")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "workshop_reminders", filter: `workshop_id=eq.${WORKSHOP_ID}` },
          () => send("workshop_reminders")
        )
        .subscribe((status, err) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("[SSE] Realtime falhou para OS", serviceOrderId, err);
            if (heartbeat) {
              clearInterval(heartbeat);
              heartbeat = null;
            }
            try {
              void supabaseAdmin.removeChannel(channel);
            } catch {
              /* ignore */
            }
            if (!res.writableEnded) res.end();
          }
        });

      heartbeat = setInterval(() => {
        try {
          res.write(`: ping\n\n`);
        } catch {
          if (heartbeat) clearInterval(heartbeat);
          heartbeat = null;
        }
      }, 25000);

      req.on("close", () => {
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        try {
          void supabaseAdmin.removeChannel(channel);
        } catch {
          /* ignore */
        }
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/live:", err);
      if (!res.headersSent) {
        res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  });

  // Detalhe de uma OS (com cliente completo para "Usar na Recepção")
  app.get("/api/service-orders/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .select("*, customers(*)")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /**
   * Histórico de manutenções do veículo — sempre pela placa (não pelo cliente).
   * Inclui todas as OS da mesma placa: outros proprietários, cadastros e arquivadas.
   * Query opcional: ?plate=ABC1D23 (prioridade sobre a placa da OS).
   */
  app.get("/api/service-orders/:id/maintenance-history", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const { data: current, error: curErr } = await supabaseAdmin
        .from("service_orders")
        .select(
          "id, os_number, status, plate, vehicle_model, vehicle_brand, mileage_km, order_type, created_at, updated_at, customer_id, customers(name)"
        )
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (curErr || !current) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (String((current as { order_type?: string }).order_type ?? "") === "module") {
        return res.status(400).json({ error: "Histórico de manutenções é exclusivo de veículos." });
      }

      const plateFromQuery = normalizePlacaInput(req.query?.plate);
      const plateFromOrder = normalizePlacaInput((current as { plate?: string | null }).plate);
      const plateNorm = plateFromQuery.length >= 5 ? plateFromQuery : plateFromOrder;
      const plateDisplay =
        plateFromQuery.length >= 5
          ? String(req.query.plate ?? "").trim().toUpperCase() || plateNorm
          : ((current as { plate?: string | null }).plate ?? plateNorm);

      if (plateNorm.length < 5) {
        return res.json({
          plate: (current as { plate?: string | null }).plate ?? null,
          plateKey: null,
          lookupBy: "plate",
          vehicleModel: (current as { vehicle_model?: string | null }).vehicle_model ?? null,
          vehicleBrand: (current as { vehicle_brand?: string | null }).vehicle_brand ?? null,
          visits: [],
          services: [],
          parts: [],
          summary: { visits: 0, services: 0, parts: 0, owners: 0 },
        });
      }

      // Busca ampla por oficina + tipo veículo; une Mercosul e formato antigo
      // (ABC1C34 ≡ ABC1234). Inclui arquivadas (CANCELLED). Independente de customer_id.
      const plateIdentity = brazilianPlateIdentityKey(plateNorm);
      const { data: orderRows, error: ordErr } = await supabaseAdmin
        .from("service_orders")
        .select(
          "id, os_number, status, plate, vehicle_model, vehicle_brand, mileage_km, created_at, updated_at, customer_id, customers(name)"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .eq("order_type", "vehicle")
        .order("created_at", { ascending: false })
        .limit(2500);
      if (ordErr) {
        console.error("[API] maintenance-history orders:", ordErr);
        return res.status(500).json({ error: ordErr.message });
      }

      const visitsBase = (orderRows ?? []).filter(
        (row) =>
          brazilianPlateIdentityKey((row as { plate?: string | null }).plate) ===
          plateIdentity
      );
      const orderIds = visitsBase.map((r) => String((r as { id: string }).id));

      type BudgetRow = {
        id: string;
        service_order_id: string;
        services?: {
          description?: string;
          approved?: boolean;
          labor_hours?: number | null;
        }[] | null;
        parts?: {
          description?: string;
          quantity?: string;
          approved?: boolean;
          fromStock?: boolean;
          workshopPartId?: string;
        }[] | null;
        created_at?: string;
      };

      let budgets: BudgetRow[] = [];
      if (orderIds.length > 0) {
        const { data: budgetRows, error: budErr } = await supabaseAdmin
          .from("budgets")
          .select("id, service_order_id, services, parts, created_at")
          .eq("workshop_id", WORKSHOP_ID)
          .in("service_order_id", orderIds);
        if (budErr) {
          console.error("[API] maintenance-history budgets:", budErr);
          return res.status(500).json({ error: budErr.message });
        }
        budgets = (budgetRows ?? []) as BudgetRow[];
      }

      type TechRow = {
        service_order_id: string;
        description: string;
        technician_id: string | null;
        budget_id?: string | null;
      };
      let techRows: TechRow[] = [];
      if (orderIds.length > 0) {
        try {
          const { data: tRows, error: tErr } = await supabaseAdmin
            .from("service_order_service_technicians")
            .select("service_order_id, description, technician_id, budget_id")
            .eq("workshop_id", WORKSHOP_ID)
            .in("service_order_id", orderIds);
          if (tErr) throw tErr;
          techRows = (tRows ?? []) as TechRow[];
        } catch (techErr: unknown) {
          const msg = techErr instanceof Error ? techErr.message : String(techErr);
          if (!/does not exist|relation|schema cache/i.test(msg)) {
            console.error("[API] maintenance-history technicians:", techErr);
          }
        }
      }

      const techIds = [
        ...new Set(
          techRows
            .map((t) => (t.technician_id || "").trim())
            .filter(Boolean)
        ),
      ];
      const techNames = techIds.length > 0 ? await mapTechnicianUsersByIds(techIds) : {};

      const budgetsByOrder = new Map<string, BudgetRow[]>();
      for (const b of budgets) {
        const sid = String(b.service_order_id);
        const list = budgetsByOrder.get(sid) ?? [];
        list.push(b);
        budgetsByOrder.set(sid, list);
      }

      const techByOrder = new Map<string, TechRow[]>();
      for (const t of techRows) {
        const sid = String(t.service_order_id);
        const list = techByOrder.get(sid) ?? [];
        list.push(t);
        techByOrder.set(sid, list);
      }

      /** Baixas confirmadas em “Peças do estoque” por OS (só estas validam peça de estoque no histórico). */
      type StockDeliveryRow = {
        serviceOrderId: string;
        partId: string;
        quantity: number;
        partName: string | null;
      };
      let stockDeliveries: StockDeliveryRow[] = [];
      if (orderIds.length > 0 && movementsHaveServiceOrderId !== false) {
        let { data: movRows, error: movError } = await supabaseAdmin
          .from("workshop_part_stock_movements")
          .select("part_id, quantity, service_order_id, movement_type")
          .eq("workshop_id", WORKSHOP_ID)
          .in("service_order_id", orderIds)
          .in("movement_type", ["consumable", "sale"])
          .limit(8000);
        if (movError && markMovementsServiceOrderMissingFromError(movError.message)) {
          movRows = [];
          movError = null;
        }
        if (movError) {
          console.warn(
            "[API] maintenance-history: baixas de estoque indisponíveis:",
            movError.message
          );
        } else {
          if (movementsHaveServiceOrderId == null) movementsHaveServiceOrderId = true;
          const rawMovs = (movRows ?? []) as Array<{
            part_id?: string;
            quantity?: number;
            service_order_id?: string | null;
            part_name?: string | null;
          }>;
          const partIds = [
            ...new Set(
              rawMovs
                .map((r) => String(r.part_id ?? "").trim())
                .filter(Boolean)
            ),
          ];
          const nameByPartId = new Map<string, string>();
          if (partIds.length > 0) {
            const { data: partNameRows } = await supabaseAdmin
              .from("workshop_parts")
              .select("id, name")
              .eq("workshop_id", WORKSHOP_ID)
              .in("id", partIds);
            for (const row of partNameRows ?? []) {
              const pid = String((row as { id?: string }).id ?? "").trim();
              const pname = String((row as { name?: string }).name ?? "").trim();
              if (pid && pname) nameByPartId.set(pid, pname);
            }
          }
          stockDeliveries = rawMovs
            .map((r) => {
              const partId = String(r.part_id ?? "").trim();
              const serviceOrderId = String(r.service_order_id ?? "").trim();
              const quantity = Number(r.quantity ?? 0);
              const partName =
                (typeof r.part_name === "string" && r.part_name.trim()) ||
                nameByPartId.get(partId) ||
                null;
              return { serviceOrderId, partId, quantity, partName };
            })
            .filter((d) => d.serviceOrderId && d.partId && d.quantity > 0);
        }
      }
      const deliveriesByOrder = new Map<string, StockDeliveryRow[]>();
      for (const d of stockDeliveries) {
        const list = deliveriesByOrder.get(d.serviceOrderId) ?? [];
        list.push(d);
        deliveriesByOrder.set(d.serviceOrderId, list);
      }

      const stageLabel = (status: string) => {
        if (status === CANCELLED_STATUS) return "Arquivado";
        return SERVICE_ORDER_STAGES.find((s) => s.id === status)?.name ?? status;
      };

      type VisitService = {
        description: string;
        laborHours: number | null;
        technicianName: string | null;
        budgetId: string | null;
      };
      type VisitPart = {
        description: string;
        quantity: string;
        fromStock: boolean;
        workshopPartId: string | null;
        budgetId: string | null;
      };

      const customerNameOf = (row: Record<string, unknown>): string | null => {
        const nested = row.customers as { name?: string | null } | null | undefined;
        const fromJoin = typeof nested?.name === "string" ? nested.name.trim() : "";
        if (fromJoin) return fromJoin;
        return null;
      };

      const visits = visitsBase.map((row) => {
        const sid = String((row as { id: string }).id);
        const status = String((row as { status?: string }).status ?? "");
        const finalized = status === "FINALIZADO";
        const archived = status === CANCELLED_STATUS;
        const orderBudgets = budgetsByOrder.get(sid) ?? [];
        const orderTechs = techByOrder.get(sid) ?? [];
        const techByDesc = new Map<string, string>();
        /** Nome do técnico por orçamento (fechamento) — cobre rename da descrição no budget. */
        const techByBudgetId = new Map<string, string>();
        const budgetIdsWithApprovedServices = new Set<string>();
        for (const t of orderTechs) {
          const key = normalizeServiceDescription(String(t.description ?? ""));
          const tid = (t.technician_id || "").trim();
          const techLabel = tid ? techNames[tid] || "Técnico" : "";
          if (key && techLabel && !techByDesc.has(key)) {
            techByDesc.set(key, techLabel);
          }
          const bid =
            typeof t.budget_id === "string" && t.budget_id.trim() ? t.budget_id.trim() : "";
          if (bid && techLabel && !techByBudgetId.has(bid)) {
            techByBudgetId.set(bid, techLabel);
          }
        }

        const services: VisitService[] = [];
        const seenSvc = new Set<string>();
        for (const budget of orderBudgets) {
          const budgetId = budget.id ? String(budget.id) : "";
          for (const svc of Array.isArray(budget.services) ? budget.services : []) {
            if (svc?.approved !== true) continue;
            const description = String(svc.description ?? "").trim();
            if (!description) continue;
            const key = normalizeServiceDescription(description);
            if (seenSvc.has(key)) continue;
            seenSvc.add(key);
            if (budgetId) budgetIdsWithApprovedServices.add(budgetId);
            const hours =
              typeof svc.labor_hours === "number" && Number.isFinite(svc.labor_hours)
                ? svc.labor_hours
                : null;
            services.push({
              description,
              laborHours: hours,
              technicianName:
                techByDesc.get(key) ??
                (budgetId ? techByBudgetId.get(budgetId) ?? null : null),
              budgetId: budgetId || null,
            });
          }
        }

        // Serviços do fechamento (técnicos por serviço), inclusive os digitados
        // quando não havia orçamento aprovado — entram no histórico de manutenções
        // mesmo se ainda não estiverem espelhados em um orçamento.
        // Se a linha já tem budget_id de um orçamento com serviços aprovados,
        // o nome canônico vem do orçamento (evita duplicar nome antigo após edição).
        for (const t of orderTechs) {
          const closingBudgetId =
            typeof t.budget_id === "string" && t.budget_id.trim() ? t.budget_id.trim() : null;
          if (closingBudgetId && budgetIdsWithApprovedServices.has(closingBudgetId)) {
            continue;
          }
          const description = String(t.description ?? "").trim();
          if (!description) continue;
          const key = normalizeServiceDescription(description);
          if (!key || seenSvc.has(key)) continue;
          seenSvc.add(key);
          const tid = (t.technician_id || "").trim();
          services.push({
            description,
            laborHours: null,
            technicianName: tid
              ? techNames[tid] || techByDesc.get(key) || "Técnico"
              : techByDesc.get(key) ?? null,
            budgetId: closingBudgetId,
          });
        }

        const budgetPartsFlat: import("./utils/vehicleMaintenanceParts.js").MaintenanceBudgetPart[] =
          [];
        for (const budget of orderBudgets) {
          for (const part of Array.isArray(budget.parts) ? budget.parts : []) {
            budgetPartsFlat.push({
              description: part?.description,
              quantity: part?.quantity,
              approved: part?.approved,
              fromStock: part?.fromStock,
              workshopPartId: part?.workshopPartId,
              budgetId: budget.id ?? null,
            });
          }
        }
        const orderDeliveries = (deliveriesByOrder.get(sid) ?? []).map((d) => ({
          partId: d.partId,
          quantity: d.quantity,
          partName: d.partName,
        }));
        const parts: VisitPart[] = collectMaintenanceVisitParts({
          budgetParts: budgetPartsFlat,
          deliveries: orderDeliveries,
        });

        return {
          serviceOrderId: sid,
          osNumber:
            typeof (row as { os_number?: number | null }).os_number === "number"
              ? (row as { os_number: number }).os_number
              : null,
          status,
          statusLabel: stageLabel(status),
          finalized,
          archived,
          isCurrent: sid === id,
          plate: (row as { plate?: string | null }).plate ?? null,
          vehicleModel: (row as { vehicle_model?: string | null }).vehicle_model ?? null,
          customerName: customerNameOf(row as Record<string, unknown>),
          customerId: (row as { customer_id?: string | null }).customer_id ?? null,
          mileageKm: (row as { mileage_km?: string | null }).mileage_km ?? null,
          createdAt: (row as { created_at?: string }).created_at ?? null,
          updatedAt: (row as { updated_at?: string }).updated_at ?? null,
          services,
          parts,
        };
      });

      /**
       * Mantém passagens com manutenção (serviços/peças aprovados ou do fechamento),
       * finalizadas/arquivadas com histórico, e a OS atual — sempre unidas pela placa.
       */
      const meaningfulVisits = visits.filter(
        (v) =>
          v.isCurrent ||
          v.services.length > 0 ||
          v.parts.length > 0 ||
          v.finalized ||
          v.archived
      );

      const ownerKeys = new Set(
        meaningfulVisits
          .map((v) => (v.customerId || v.customerName || "").trim().toLowerCase())
          .filter(Boolean)
      );

      const flatServices = meaningfulVisits.flatMap((v) =>
        v.services.map((s) => ({
          ...s,
          serviceOrderId: v.serviceOrderId,
          osNumber: v.osNumber,
          customerName: v.customerName,
          at: v.updatedAt || v.createdAt,
          finalized: v.finalized,
          statusLabel: v.statusLabel,
        }))
      );
      const flatParts = meaningfulVisits.flatMap((v) =>
        v.parts.map((p) => ({
          ...p,
          serviceOrderId: v.serviceOrderId,
          osNumber: v.osNumber,
          customerName: v.customerName,
          at: v.updatedAt || v.createdAt,
          finalized: v.finalized,
          statusLabel: v.statusLabel,
        }))
      );

      return res.json({
        plate: plateDisplay,
        /** Chave de identidade (Mercosul e antigo colapsam no formato antigo). */
        plateKey: plateIdentity,
        lookupBy: "plate",
        vehicleModel: (current as { vehicle_model?: string | null }).vehicle_model ?? null,
        vehicleBrand: (current as { vehicle_brand?: string | null }).vehicle_brand ?? null,
        visits: meaningfulVisits,
        services: flatServices,
        parts: flatParts,
        summary: {
          visits: meaningfulVisits.length,
          services: flatServices.length,
          parts: flatParts.length,
          owners: ownerKeys.size,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/maintenance-history:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Listar fotos de uma OS (Storage)
  app.get("/api/service-orders/:id/photos", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId } = req.params;

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      return res.json(await listServiceOrderStoragePhotos(serviceOrderId));
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/photos:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Lista pastas de fotos (álbuns) da OS, sincronizando órfãos do Storage. */
  app.get("/api/service-orders/:id/photo-folders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      const { folders, items } = await ensureAndSyncServiceOrderPhotoFolders(serviceOrderId);
      return res.json({ folders: serializePhotoFoldersPayload(folders, items) });
    } catch (err: any) {
      const msg = String(err?.message ?? err ?? "");
      if (/service_order_photo_folders|does not exist|schema cache/i.test(msg)) {
        return res.status(503).json({
          error:
            "Pastas de fotos ainda não estão no banco. Rode a migration service_order_photo_folders no Supabase.",
        });
      }
      console.error("[API] GET /api/service-orders/:id/photo-folders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Detalhe de uma pasta com fotos. */
  app.get("/api/service-orders/:id/photo-folders/:folderId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      const folderId = typeof req.params.folderId === "string" ? req.params.folderId : "";
      if (!serviceOrderId || !folderId) {
        return res.status(400).json({ error: "Parâmetros inválidos." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      // Sem sync pesado aqui: a listagem já sincroniza. Detalhe deve abrir rápido.
      const { data: folder, error: folderErr } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("*")
        .eq("id", folderId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (folderErr || !folder) {
        return res.status(404).json({ error: "Pasta não encontrada." });
      }

      const { data: itemRows } = await supabaseAdmin
        .from("service_order_photo_items")
        .select("*")
        .eq("folder_id", folderId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false });

      const photos = ((itemRows ?? []) as ServiceOrderPhotoItemRow[])
        .filter((i) => i.kind === "photo" || isServiceOrderImageFileName(i.file_name))
        .map((i) => ({
          id: i.id,
          url: publicUrlForStoragePath(i.storage_path),
          name: i.file_name,
          path: i.storage_path,
          createdAt: i.created_at,
        }));

      const f = folder as ServiceOrderPhotoFolderRow;
      return res.json({
        folder: {
          id: f.id,
          name: f.name,
          slug: f.slug,
          isSystem: f.is_system,
          sortOrder: f.sort_order,
          photoCount: photos.length,
          coverUrls: photos.slice(0, 4).map((p) => p.url),
          createdAt: f.created_at,
        },
        photos,
      });
    } catch (err: any) {
      console.error("[API] GET /api/service-orders/:id/photo-folders/:folderId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Cria pasta de fotos (álbum). */
  app.post("/api/service-orders/:id/photo-folders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      const body = parseRequestJsonBody(req);
      const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      if (!name || name.length > 80) {
        return res.status(400).json({ error: "Informe um nome de pasta válido (até 80 caracteres)." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      await ensureAndSyncServiceOrderPhotoFolders(serviceOrderId);

      const { data: existing } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("id")
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .ilike("name", name)
        .maybeSingle();
      if (existing) {
        return res.status(409).json({ error: "Já existe uma pasta com este nome." });
      }

      const { data: maxSort } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("sort_order")
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextSort = Math.max(100, Number((maxSort as { sort_order?: number } | null)?.sort_order ?? 100) + 10);

      const created = await insertServiceOrderPhotoFolder({
        serviceOrderId,
        name,
        slug: null,
        isSystem: false,
        sortOrder: nextSort,
      });
      if (!created) {
        return res.status(500).json({ error: "Não foi possível criar a pasta." });
      }

      await touchServiceOrderUpdatedAt(serviceOrderId);

      return res.status(201).json({
        id: created.id,
        name: created.name,
        slug: created.slug,
        isSystem: created.is_system,
        sortOrder: created.sort_order,
        photoCount: 0,
        coverUrls: [],
        createdAt: created.created_at,
      });
    } catch (err: any) {
      console.error("[API] POST /api/service-orders/:id/photo-folders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Renomeia pasta (não sistema). */
  app.patch("/api/service-orders/:id/photo-folders/:folderId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      const folderId = typeof req.params.folderId === "string" ? req.params.folderId : "";
      const body = parseRequestJsonBody(req);
      const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
      if (!serviceOrderId || !folderId) {
        return res.status(400).json({ error: "Parâmetros inválidos." });
      }
      if (!name || name.length > 80) {
        return res.status(400).json({ error: "Informe um nome de pasta válido." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const { data: folder } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("*")
        .eq("id", folderId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!folder) {
        return res.status(404).json({ error: "Pasta não encontrada." });
      }
      if ((folder as ServiceOrderPhotoFolderRow).is_system) {
        return res.status(403).json({ error: "Pastas do sistema não podem ser renomeadas." });
      }

      const { data: clash } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("id")
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .ilike("name", name)
        .neq("id", folderId)
        .maybeSingle();
      if (clash) {
        return res.status(409).json({ error: "Já existe uma pasta com este nome." });
      }

      const { data: updated, error } = await supabaseAdmin
        .from("service_order_photo_folders")
        .update({ name, updated_at: new Date().toISOString() })
        .eq("id", folderId)
        .select("*")
        .single();
      if (error || !updated) {
        return res.status(500).json({ error: error?.message ?? "Falha ao renomear pasta." });
      }

      await touchServiceOrderUpdatedAt(serviceOrderId);
      const f = updated as ServiceOrderPhotoFolderRow;
      return res.json({
        id: f.id,
        name: f.name,
        slug: f.slug,
        isSystem: f.is_system,
        sortOrder: f.sort_order,
        createdAt: f.created_at,
      });
    } catch (err: any) {
      console.error("[API] PATCH /api/service-orders/:id/photo-folders/:folderId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Exclui pasta (não sistema). Fotos vão para a Biblioteca. */
  app.delete("/api/service-orders/:id/photo-folders/:folderId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      const folderId = typeof req.params.folderId === "string" ? req.params.folderId : "";
      if (!serviceOrderId || !folderId) {
        return res.status(400).json({ error: "Parâmetros inválidos." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const { data: folder } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("*")
        .eq("id", folderId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!folder) {
        return res.status(404).json({ error: "Pasta não encontrada." });
      }
      if ((folder as ServiceOrderPhotoFolderRow).is_system) {
        return res.status(403).json({ error: "Pastas do sistema não podem ser excluídas." });
      }

      const { count } = await supabaseAdmin
        .from("service_order_photo_items")
        .select("id", { count: "exact", head: true })
        .eq("folder_id", folderId)
        .eq("service_order_id", serviceOrderId);

      if ((count ?? 0) > 0) {
        const outras = await getOrCreateNamedPhotoFolder({
          serviceOrderId,
          name: SO_PHOTO_FOLDER_OUTRAS_NAME,
          slug: SO_PHOTO_FOLDER_OUTRAS_SLUG,
          isSystem: false,
          sortOrder: 50,
        });
        if (!outras || outras.id === folderId) {
          return res.status(400).json({
            error: "Esvazie a pasta antes de excluí-la, ou mova as fotos para outra pasta.",
          });
        }
        await supabaseAdmin
          .from("service_order_photo_items")
          .update({ folder_id: outras.id })
          .eq("folder_id", folderId)
          .eq("service_order_id", serviceOrderId);
      }

      const { error: delErr } = await supabaseAdmin
        .from("service_order_photo_folders")
        .delete()
        .eq("id", folderId)
        .eq("service_order_id", serviceOrderId);
      if (delErr) {
        return res.status(500).json({ error: delErr.message });
      }

      await touchServiceOrderUpdatedAt(serviceOrderId);
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE /api/service-orders/:id/photo-folders/:folderId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Move foto entre pastas. */
  app.patch("/api/service-orders/:id/photo-items/move", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const serviceOrderId = reqOrderId(req);
      const body = parseRequestJsonBody(req);
      const storagePath = typeof body.path === "string" ? body.path.trim() : "";
      const folderId = typeof body.folderId === "string" ? body.folderId.trim() : "";
      if (!serviceOrderId || !storagePath || !folderId) {
        return res.status(400).json({ error: "Envie path e folderId." });
      }
      if (!(await assertServiceOrderInWorkshop(serviceOrderId))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (!assertServiceOrderPhotoPath(serviceOrderId, storagePath)) {
        return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
      }

      const { data: folder } = await supabaseAdmin
        .from("service_order_photo_folders")
        .select("id")
        .eq("id", folderId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!folder) {
        return res.status(404).json({ error: "Pasta de destino não encontrada." });
      }

      const fileName = storagePath.split("/").pop() || "foto.jpg";
      await upsertServiceOrderPhotoItem({
        serviceOrderId,
        folderId,
        storagePath,
        fileName,
        kind: "photo",
      });
      await touchServiceOrderUpdatedAt(serviceOrderId);
      return res.json({ ok: true, path: storagePath, folderId });
    } catch (err: any) {
      console.error("[API] PATCH /api/service-orders/:id/photo-items/move:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** OS do pátio que originou este produto do laboratório + anexos dela. */
  app.get("/api/service-orders/:id/source-patio", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const labOrderId = reqOrderId(req);
      if (!labOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      const patio = await findSourcePatioOrderForLabModule(labOrderId);
      if (!patio) {
        return res.json({ found: false });
      }
      const photos = await listServiceOrderStoragePhotos(patio.id);
      return res.json({
        found: true,
        id: patio.id,
        osNumber: patio.os_number,
        photos,
      });
    } catch (err: any) {
      console.error("[API] GET /api/service-orders/:id/source-patio:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Copia fotos/documentos da OS do pátio para a OS do laboratório (mesmo bucket, sem reupload). */
  app.post("/api/service-orders/:id/photos/copy-from", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const destOrderId = reqOrderId(req);
      const body = parseRequestJsonBody(req);
      const sourceOrderId = typeof body.sourceOrderId === "string" ? body.sourceOrderId.trim() : "";
      const rawPaths = Array.isArray(body.paths) ? body.paths : [];
      const paths = [
        ...new Set(
          rawPaths
            .map((p) => (typeof p === "string" ? p.trim() : ""))
            .filter((p) => p.length > 0)
        ),
      ];

      if (!destOrderId) {
        return res.status(400).json({ error: "ID da OS de destino inválido." });
      }
      if (!sourceOrderId) {
        return res.status(400).json({ error: "Informe sourceOrderId." });
      }
      if (sourceOrderId === destOrderId) {
        return res.status(400).json({ error: "Origem e destino não podem ser a mesma OS." });
      }
      if (paths.length === 0) {
        return res.status(400).json({ error: "Selecione ao menos um arquivo para copiar." });
      }
      if (paths.length > 40) {
        return res.status(400).json({ error: "Selecione no máximo 40 arquivos por vez." });
      }

      const { data: destOrder, error: destErr } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, customer_id")
        .eq("id", destOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (destErr || !destOrder) {
        return res.status(404).json({ error: "Ordem de serviço de destino não encontrada." });
      }
      if (String(destOrder.order_type ?? "") !== "module") {
        return res.status(400).json({ error: "O destino precisa ser uma OS do laboratório." });
      }

      const { data: sourceOrder, error: sourceErr } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, customer_id, lab_service_links")
        .eq("id", sourceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (sourceErr || !sourceOrder) {
        return res.status(404).json({ error: "Ordem de serviço de origem não encontrada." });
      }
      if (String(sourceOrder.order_type ?? "vehicle") !== "vehicle") {
        return res.status(400).json({ error: "A origem precisa ser uma OS do pátio." });
      }

      const linked = labServiceLinksIncludeOrder(sourceOrder.lab_service_links, destOrderId);
      if (!linked) {
        return res.status(403).json({
          error: "Esta OS do laboratório não está vinculada à OS do pátio informada.",
        });
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const copied: ServiceOrderPhotoListItem[] = [];
      const failed: { path: string; error: string }[] = [];
      const stamp = Date.now();

      for (let i = 0; i < paths.length; i += 1) {
        const sourcePath = paths[i];
        if (!assertServiceOrderPhotoPath(sourceOrderId, sourcePath)) {
          failed.push({ path: sourcePath, error: "Arquivo não pertence à OS de origem." });
          continue;
        }
        const originalName = sourcePath.split("/").pop() || "arquivo";
        if (isDiagnosticAuthorizationSignatureFileName(originalName)) {
          failed.push({ path: sourcePath, error: "Este arquivo não pode ser copiado." });
          continue;
        }
        const rawName = originalName.replace(/^\d+_/, "") || originalName;
        const safeName = sanitizeVehiclePhotoFileName(rawName);
        const destPath = `${serviceOrderPhotoFolderPath(destOrderId)}/${stamp}_${i}_${safeName}`;
        const { error: copyErr } = await supabaseAdmin.storage.from(bucket).copy(sourcePath, destPath);
        if (copyErr) {
          failed.push({ path: sourcePath, error: copyErr.message || "Falha ao copiar arquivo." });
          continue;
        }
        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(bucket).getPublicUrl(destPath);
        copied.push({
          url: publicUrl,
          name: destPath.split("/").pop() || safeName,
          path: destPath,
        });
      }

      if (copied.length > 0) {
        await touchServiceOrderUpdatedAt(destOrderId);
        try {
          await ensureAndSyncServiceOrderPhotoFolders(destOrderId);
        } catch (syncErr) {
          console.warn("[API] sync photo folders after copy-from:", syncErr);
        }
      }

      if (copied.length === 0) {
        return res.status(400).json({
          error: failed[0]?.error || "Não foi possível copiar os arquivos selecionados.",
          failed,
        });
      }

      return res.status(201).json({ copied, failed });
    } catch (err: any) {
      console.error("[API] POST /api/service-orders/:id/photos/copy-from:", err);
      return res.status(500).json({ error: err?.message ?? "Erro ao copiar anexos." });
    }
  });

  // Renomear um anexo (foto/documento) da OS no Storage (move no mesmo bucket)
  app.patch("/api/service-orders/:id/photos/rename", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      const { path: currentPath, newName } = req.body as { path?: string; newName?: string };

      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }

      if (!currentPath || typeof currentPath !== "string" || !newName || typeof newName !== "string") {
        return res.status(400).json({ error: "Corpo inválido: envie path e newName." });
      }

      let trimmedNewName = newName.trim().replace(/\s+/g, " ");
      if (!trimmedNewName) {
        return res.status(400).json({ error: "Novo nome não pode ser vazio." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const folderPath = `${WORKSHOP_ID}/${serviceOrderId}`;
      if (!assertServiceOrderPhotoPath(serviceOrderId, currentPath)) {
        return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
      }

      // Preservar extensão do arquivo original (Storage exige key válida)
      const relative = currentPath.slice(folderPath.length + 1);
      const slashIdx = relative.lastIndexOf("/");
      const dirPrefix = slashIdx >= 0 ? relative.slice(0, slashIdx + 1) : "";
      const currentFileName = slashIdx >= 0 ? relative.slice(slashIdx + 1) : relative;
      const lastDot = currentFileName.lastIndexOf(".");
      const ext = lastDot > 0 ? currentFileName.slice(lastDot) : "";
      if (ext && !trimmedNewName.toLowerCase().endsWith(ext.toLowerCase())) {
        trimmedNewName = trimmedNewName + ext;
      }

      let safeName = sanitizeVehiclePhotoFileName(trimmedNewName);
      if (ext) {
        const safeBase = safeName.toLowerCase().endsWith(ext.toLowerCase())
          ? safeName.slice(0, -ext.length)
          : safeName;
        safeName = `${safeBase || "arquivo"}${ext.toLowerCase()}`;
      }

      let newPath = `${folderPath}/${dirPrefix}${safeName}`;
      if (newPath === currentPath) {
        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(VEHICLE_PHOTOS_BUCKET).getPublicUrl(currentPath);
        return res.json({
          url: publicUrl,
          name: currentFileName,
          path: currentPath,
        });
      }

      // Evita colisão: se o destino já existir, tenta de novo com sufixo único.
      const bucket = VEHICLE_PHOTOS_BUCKET;

      let { error: moveError } = await supabaseAdmin.storage
        .from(bucket)
        .move(currentPath, newPath);

      if (moveError && /exist|duplicate|already|taken/i.test(String(moveError.message || ""))) {
        const baseNoExt =
          ext && safeName.toLowerCase().endsWith(ext.toLowerCase())
            ? safeName.slice(0, -ext.length)
            : safeName;
        safeName = `${baseNoExt}_${Date.now()}${ext.toLowerCase() || ""}`;
        newPath = `${folderPath}/${dirPrefix}${safeName}`;
        ({ error: moveError } = await supabaseAdmin.storage
          .from(bucket)
          .move(currentPath, newPath));
      }

      if (moveError) {
        console.error("[API] Erro ao renomear anexo no Storage:", moveError);
        return res.status(500).json({ error: moveError.message });
      }

      await updateServiceOrderPhotoItemPath(serviceOrderId, currentPath, newPath, safeName);

      const { data: { publicUrl } } = supabaseAdmin.storage
        .from(bucket)
        .getPublicUrl(newPath);

      await touchServiceOrderUpdatedAt(serviceOrderId);

      return res.json({
        url: publicUrl,
        name: safeName,
        path: newPath,
      });
    } catch (err: any) {
      console.error("[API] Erro em PATCH /api/service-orders/:id/photos/rename:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Girar foto no Storage (substitui o mesmo path; imagem já rotacionada no cliente)
  const rotateServiceOrderPhotoHandler = async (
    req: express.Request,
    res: express.Response
  ) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      const objectPath =
        typeof req.body?.path === "string" ? req.body.path.trim() : "";
      const file = req.file;

      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      if (!objectPath) {
        return res.status(400).json({ error: "Corpo inválido: envie path." });
      }
      if (!file) {
        return res.status(400).json({ error: "Arquivo não enviado." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      if (!assertServiceOrderPhotoPath(serviceOrderId, objectPath)) {
        return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const fileName = objectPath.split("/").pop() || "photo.jpg";
      const contentType = file.mimetype?.startsWith("image/")
        ? file.mimetype
        : "image/jpeg";

      const { error: uploadError } = await supabaseAdmin.storage
        .from(bucket)
        .upload(objectPath, file.buffer, {
          contentType,
          upsert: true,
        });

      if (uploadError) {
        console.error("[API] Erro ao girar foto no Storage:", uploadError);
        return res.status(500).json({ error: uploadError.message });
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(bucket).getPublicUrl(objectPath);

      await touchServiceOrderUpdatedAt(serviceOrderId);

      return res.json({
        url: publicUrl,
        name: fileName,
        path: objectPath,
      });
    } catch (err: any) {
      console.error("[API] Erro em POST/PATCH /api/service-orders/:id/photos/rotate:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  };

  app.post(
    "/api/service-orders/:id/photos/rotate",
    upload.single("file"),
    rotateServiceOrderPhotoHandler
  );
  app.patch(
    "/api/service-orders/:id/photos/rotate",
    upload.single("file"),
    rotateServiceOrderPhotoHandler
  );

  // Excluir um anexo (foto/documento) da OS no Storage
  app.delete("/api/service-orders/:id/photos", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const serviceOrderId = reqOrderId(req);
      const { path: objectPath } = req.body as { path?: string };

      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }

      if (!objectPath || typeof objectPath !== "string") {
        return res.status(400).json({ error: "Corpo inválido: envie path." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      if (!assertServiceOrderPhotoPath(serviceOrderId, objectPath)) {
        return res.status(403).json({ error: "Arquivo não pertence a esta ordem de serviço." });
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const { error: removeError } = await supabaseAdmin.storage
        .from(bucket)
        .remove([objectPath]);

      if (removeError) {
        console.error("[API] Erro ao excluir anexo no Storage:", removeError);
        return res.status(500).json({ error: removeError.message });
      }

      await removeServiceOrderPhotoItemByPath(serviceOrderId, objectPath);

      await touchServiceOrderUpdatedAt(serviceOrderId);

      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/service-orders/:id/photos:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  async function loadApprovedPartsForOrder(serviceOrderId: string) {
    const { data: budgets, error } = await supabaseAdmin!
      .from("budgets")
      .select("id, parts")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID);
    if (error) throw error;
    return collectApprovedPartsFromBudgets(
      (budgets ?? []) as { id: string; parts?: { description?: string; quantity?: string; approved?: boolean; workshopPartId?: string; fromStock?: boolean }[] }[]
    );
  }

  async function loadFinalizeStockRows(serviceOrderId: string) {
    const { data, error } = await supabaseAdmin!
      .from("service_order_finalize_stock_lines")
      .select("description, quantity, workshop_part_id, budget_id, sort_order")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  async function loadApprovedServicesForOrder(serviceOrderId: string) {
    const { data: budgets, error } = await supabaseAdmin!
      .from("budgets")
      .select("id, services")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID);
    if (error) throw error;
    return collectApprovedServicesFromBudgets((budgets ?? []) as { id: string; services?: { description?: string; approved?: boolean }[] }[]);
  }

  async function loadServiceTechnicianRows(serviceOrderId: string) {
    const { data, error } = await supabaseAdmin!
      .from("service_order_service_technicians")
      .select("id, description, technician_id, budget_id, sort_order")
      .eq("service_order_id", serviceOrderId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  async function assertServiceTechniciansCompleteForFinalize(serviceOrderId: string) {
    const approved = await loadApprovedServicesForOrder(serviceOrderId);
    const rows = await loadServiceTechnicianRows(serviceOrderId);
    return validateServiceTechnicianLines(
      rows.map((r) => ({
        description: String(r.description ?? ""),
        technicianId: String(r.technician_id ?? ""),
      })),
      approved
    );
  }

  async function validateTechnicianIds(technicianIds: string[]) {
    const unique = [...new Set(technicianIds.filter(Boolean))];
    if (unique.length === 0) return { ok: false as const, error: "Nenhum técnico informado." };
    const { data, error } = await supabaseAdmin!
      .from("workshop_system_users")
      .select("id")
      .eq("workshop_id", WORKSHOP_ID)
      .eq("is_technician", true)
      .in("id", unique);
    if (error) throw error;
    if ((data ?? []).length !== unique.length) {
      return { ok: false as const, error: "Um ou mais técnicos são inválidos." };
    }
    return { ok: true as const };
  }

  // Técnicos por serviço (fechamento ao finalizar veículo)
  app.get("/api/service-orders/:id/service-technicians", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id: serviceOrderId } = req.params;
      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, finalize_stock_applied_at")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!so) return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      if (so.order_type === "module") {
        return res.status(400).json({ error: "Apenas OS de veículo." });
      }

      const approvedServices = await loadApprovedServicesForOrder(serviceOrderId);
      const approvedStockParts = await loadApprovedPartsForOrder(serviceOrderId);
      const rows = await loadServiceTechnicianRows(serviceOrderId);
      let stockRows: Awaited<ReturnType<typeof loadFinalizeStockRows>> = [];
      try {
        stockRows = await loadFinalizeStockRows(serviceOrderId);
      } catch (stockLoadErr: unknown) {
        const stockMsg = stockLoadErr instanceof Error ? stockLoadErr.message : String(stockLoadErr);
        if (!/service_order_finalize_stock_lines/i.test(stockMsg) || !/does not exist|relation/i.test(stockMsg)) {
          throw stockLoadErr;
        }
      }

      const savedLines = rows.map((r) => ({
        description: String(r.description ?? ""),
        technicianId: String(r.technician_id ?? ""),
        budgetId: r.budget_id ?? null,
      }));
      const draftLines = mergeServiceTechnicianDraftLines(savedLines, approvedServices);

      const savedStockLines = stockRows.map((r) => ({
        description: String(r.description ?? ""),
        quantity: String(r.quantity ?? "1"),
        workshopPartId: r.workshop_part_id ?? null,
        budgetId: r.budget_id ?? null,
      }));
      const draftStockParts = mergeFinalizeStockDraftLines(savedStockLines, approvedStockParts);

      const techIds = [
        ...new Set(
          draftLines
            .map((l) => l.technicianId.trim())
            .filter(Boolean)
        ),
      ];
      const techNames = await mapTechnicianUsersByIds(techIds);

      return res.json({
        lines: draftLines.map((l) => ({
          description: l.description,
          technicianId: l.technicianId,
          technicianName: l.technicianId ? techNames[l.technicianId] || "Técnico" : "",
          budgetId: l.budgetId,
        })),
        approvedServices: approvedServices.map((s) => ({
          description: s.description,
          budgetId: s.budgetId,
        })),
        stockParts: draftStockParts,
        approvedStockParts: approvedStockParts,
        stockAlreadyApplied: Boolean((so as { finalize_stock_applied_at?: string | null }).finalize_stock_applied_at),
      });
    } catch (err: unknown) {
      console.error("[API] GET service-technicians:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      if (/service_order_service_technicians/i.test(msg) && /does not exist|relation/i.test(msg)) {
        return res.status(500).json({
          error: "Tabela de técnicos por serviço não configurada. Aplique a migration no Supabase.",
        });
      }
      if (/service_order_finalize_stock_lines/i.test(msg) && /does not exist|relation/i.test(msg)) {
        return res.status(500).json({
          error: "Tabela de peças do fechamento não configurada. Aplique a migration no Supabase.",
        });
      }
      return res.status(500).json({ error: msg });
    }
  });

  app.put("/api/service-orders/:id/service-technicians", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id: serviceOrderId } = req.params;
      const rawLines = Array.isArray(req.body?.lines) ? req.body.lines : [];
      const recordedByName =
        typeof req.body?.recordedByName === "string" ? req.body.recordedByName.trim().slice(0, 200) : "";
      const rawStockParts = Array.isArray(req.body?.stockParts) ? req.body.stockParts : [];

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!so) return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      if (so.order_type === "module") {
        return res.status(400).json({ error: "Apenas OS de veículo." });
      }

      const lines = rawLines
        .map((row: unknown) => {
          if (!row || typeof row !== "object") return null;
          const r = row as Record<string, unknown>;
          return {
            description: typeof r.description === "string" ? r.description.trim() : "",
            technicianId:
              typeof r.technicianId === "string"
                ? r.technicianId.trim()
                : typeof r.technician_id === "string"
                  ? r.technician_id.trim()
                  : "",
            budgetId:
              typeof r.budgetId === "string"
                ? r.budgetId
                : typeof r.budget_id === "string"
                  ? r.budget_id
                  : null,
          };
        })
        .filter(Boolean) as { description: string; technicianId: string; budgetId: string | null }[];

      const approved = await loadApprovedServicesForOrder(serviceOrderId);
      const validation = validateServiceTechnicianLines(lines, approved);
      if (validation.ok === false) {
        return res.status(400).json({ error: validation.error });
      }

      const techCheck = await validateTechnicianIds(lines.map((l) => l.technicianId));
      if (techCheck.ok === false) {
        return res.status(400).json({ error: techCheck.error });
      }

      const stockParts = rawStockParts
        .map((row: unknown) => {
          if (!row || typeof row !== "object") return null;
          const r = row as Record<string, unknown>;
          const description = typeof r.description === "string" ? r.description.trim() : "";
          const quantity =
            typeof r.quantity === "string"
              ? r.quantity.trim()
              : typeof r.quantity === "number"
                ? String(r.quantity)
                : "";
          const workshopPartId =
            typeof r.workshopPartId === "string"
              ? r.workshopPartId.trim()
              : typeof r.workshop_part_id === "string"
                ? r.workshop_part_id.trim()
                : null;
          if (!description) return null;
          return { description, quantity: quantity || "1", workshopPartId };
        })
        .filter(Boolean) as { description: string; quantity: string; workshopPartId: string | null }[];

      // Inclui no orçamento (já aprovados) serviços/peças adicionados só no fechamento.
      const { data: budgetRowsForSync, error: budgetSyncLoadError } = await supabaseAdmin
        .from("budgets")
        .select("id, services, parts, created_at, updated_at, card_name")
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false });
      if (budgetSyncLoadError) throw budgetSyncLoadError;

      const closingSync = planClosingItemsBudgetSync(
        (budgetRowsForSync ?? []).map((b) => ({
          id: String(b.id),
          services: (b.services ?? null) as { description: string; approved?: boolean }[] | null,
          parts: (b.parts ?? null) as {
            description: string;
            quantity?: string | number;
            approved?: boolean;
            fromStock?: boolean;
            workshopPartId?: string;
          }[] | null,
          created_at: typeof b.created_at === "string" ? b.created_at : null,
          updated_at: typeof b.updated_at === "string" ? b.updated_at : null,
        })),
        lines.map((l) => ({ description: l.description })),
        stockParts.map((p) => ({
          description: p.description,
          quantity: p.quantity,
          workshopPartId: p.workshopPartId,
          fromStock: Boolean(p.workshopPartId),
        }))
      );

      const now = new Date().toISOString();

      if (closingSync.newBudget) {
        const cardName =
          typeof budgetRowsForSync?.[0]?.card_name === "string" && budgetRowsForSync[0].card_name.trim()
            ? budgetRowsForSync[0].card_name
            : "Fechamento da OS";
        const { data: createdClosingBudget, error: createClosingBudgetError } = await supabaseAdmin
          .from("budgets")
          .insert({
            workshop_id: WORKSHOP_ID,
            service_order_id: serviceOrderId,
            card_name: cardName,
            diagnosis: "Itens adicionados no fechamento do veículo",
            services: closingSync.newBudget.services,
            parts: closingSync.newBudget.parts,
            observations: "",
            updated_at: now,
          })
          .select("id")
          .single();
        if (createClosingBudgetError) throw createClosingBudgetError;
        const createdClosingBudgetId = createdClosingBudget?.id
          ? String(createdClosingBudget.id)
          : null;
        if (createdClosingBudgetId) {
          for (const svc of closingSync.newBudget.services) {
            closingSync.serviceBudgetIds[normalizeServiceDescription(svc.description)] =
              createdClosingBudgetId;
          }
          for (const part of closingSync.newBudget.parts) {
            closingSync.partBudgetIds[normalizeBudgetPartName(part.description)] =
              createdClosingBudgetId;
          }
        }
      }

      for (const upd of closingSync.updatedBudgets) {
        const budgetUpdate: Record<string, unknown> = {
          services: upd.services,
          parts: upd.parts,
          updated_at: now,
        };
        if (await hasBudgetVerifyColumns()) {
          budgetUpdate.verified_at = null;
          budgetUpdate.verified_by_name = null;
        }
        const { error: updBudgetError } = await supabaseAdmin
          .from("budgets")
          .update(budgetUpdate)
          .eq("id", upd.id)
          .eq("service_order_id", serviceOrderId)
          .eq("workshop_id", WORKSHOP_ID);
        if (updBudgetError) throw updBudgetError;
      }

      if (closingSync.updatedBudgets.length > 0 || closingSync.newBudget) {
        await touchServiceOrderUpdatedAt(serviceOrderId);
      }

      const resolveServiceBudgetId = (description: string, existing: string | null) => {
        if (existing) return existing;
        return closingSync.serviceBudgetIds[normalizeServiceDescription(description)] ?? null;
      };

      const { error: delError } = await supabaseAdmin
        .from("service_order_service_technicians")
        .delete()
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID);
      if (delError) throw delError;

      const payload = lines.map((line, index) => ({
        workshop_id: WORKSHOP_ID,
        service_order_id: serviceOrderId,
        description: line.description,
        technician_id: line.technicianId,
        budget_id: resolveServiceBudgetId(line.description, line.budgetId),
        sort_order: index,
        recorded_at: now,
        recorded_by_name: recordedByName,
      }));

      if (payload.length > 0) {
        const { error: insError } = await supabaseAdmin
          .from("service_order_service_technicians")
          .insert(payload);
        if (insError) throw insError;
      }

      const { error: delStockError } = await supabaseAdmin
        .from("service_order_finalize_stock_lines")
        .delete()
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID);
      if (delStockError) throw delStockError;

      // Baixa automática ao finalizar desativada: estoque só via leitor ou baixa manual.
      return res.json({
        ok: true,
        stockApplied: false,
        budgetSync: {
          updatedBudgetIds: closingSync.updatedBudgets.map((b) => b.id),
          createdBudget: Boolean(closingSync.newBudget),
          servicesLinked: lines.length,
          partsLinked: stockParts.length,
        },
      });
    } catch (err: unknown) {
      console.error("[API] PUT service-technicians:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      if (/service_order_service_technicians/i.test(msg) && /does not exist|relation/i.test(msg)) {
        return res.status(500).json({
          error: "Tabela de técnicos por serviço não configurada. Aplique a migration no Supabase.",
        });
      }
      if (/service_order_finalize_stock_lines/i.test(msg) && /does not exist|relation/i.test(msg)) {
        return res.status(500).json({
          error: "Tabela de peças do fechamento não configurada. Aplique a migration no Supabase.",
        });
      }
      return res.status(500).json({ error: msg });
    }
  });

  // Avaliação técnica do laboratório — cria orçamento e move etapa da OS.
  app.post("/api/service-orders/:id/lab-evaluation", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }

      const { id: serviceOrderId } = req.params;
      const evaluatedByName =
        typeof req.body?.evaluatedByName === "string"
          ? req.body.evaluatedByName.trim().slice(0, 200)
          : "";
      const observations =
        typeof req.body?.observations === "string" ? req.body.observations.trim().slice(0, 4000) : "";
      const rawServices = Array.isArray(req.body?.services) ? req.body.services : [];
      const rawParts = Array.isArray(req.body?.parts) ? req.body.parts : [];

      if (rawServices.length === 0) {
        return res.status(400).json({ error: "Adicione pelo menos um serviço à avaliação." });
      }

      const { data: so, error: fetchErr } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, status, lab_evaluated_service, lab_evaluated_at, plate, vehicle_model, customers(name)")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (fetchErr || !so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (String(so.order_type ?? "vehicle") !== "module") {
        return res.status(400).json({ error: "Avaliação técnica disponível apenas para OS de laboratório." });
      }

      if (String(so.lab_evaluated_at ?? "").trim() || String(so.lab_evaluated_service ?? "").trim()) {
        return res.status(400).json({ error: "Esta OS já possui avaliação técnica registrada." });
      }

      const openStatuses = ["AGUARDANDO_AVALIACAO", "AVALIACAO_TECNICA"];
      const currentStatus = String(so.status ?? "");
      if (!openStatuses.includes(currentStatus)) {
        return res.status(400).json({
          error:
            "Avaliação só pode ser registrada com a OS em Aguardando avaliação ou Avaliação técnica.",
        });
      }

      type NormLine = {
        description: string;
        lab_preset_id: string | null;
        outsourced: boolean;
        pre_approved: boolean;
        suggested_value: number | null;
        line_observations: string;
      };

      const normLines: NormLine[] = [];
      for (const row of rawServices) {
        const description =
          typeof row?.description === "string" ? row.description.trim().slice(0, 500) : "";
        if (!description) continue;
        const labPresetId =
          typeof row?.labPresetId === "string" && row.labPresetId.trim()
            ? row.labPresetId.trim().slice(0, 48)
            : typeof row?.lab_preset_id === "string" && row.lab_preset_id.trim()
              ? row.lab_preset_id.trim().slice(0, 48)
              : null;
        const preApproved = row?.preApproved === true || row?.pre_approved === true;
        let suggested: number | null = null;
        const sv = row?.suggestedValue ?? row?.suggested_value;
        if (sv != null && sv !== "" && Number.isFinite(Number(sv))) {
          suggested = Math.max(0, Number(sv));
        }
        normLines.push({
          description,
          lab_preset_id: labPresetId,
          outsourced: row?.outsourced === true,
          pre_approved: preApproved,
          suggested_value: suggested,
          line_observations:
            typeof row?.lineObservations === "string"
              ? row.lineObservations.trim().slice(0, 1000)
              : typeof row?.line_observations === "string"
                ? row.line_observations.trim().slice(0, 1000)
                : "",
        });
      }

      if (normLines.length === 0) {
        return res.status(400).json({ error: "Informe ao menos um serviço válido." });
      }

      const budgetServices = normLines.map((line) => ({
        description: line.description,
        labor_hours: null,
        approved: line.pre_approved ? true : undefined,
        outsourced: line.outsourced,
        suggested_value: line.suggested_value,
        lab_preset_id: line.lab_preset_id,
        pre_approved: line.pre_approved,
        source: "lab_evaluation",
        line_observations: line.line_observations || undefined,
      }));

      const budgetParts = rawParts
        .map((p: Record<string, unknown>) => {
          const description = typeof p?.description === "string" ? p.description.trim() : "";
          if (!description) return null;
          const row: Record<string, unknown> = {
            description: description.slice(0, 500),
            quantity: typeof p?.quantity === "string" ? p.quantity.trim().slice(0, 32) || "1" : "1",
          };
          if (p?.fromStock === true) {
            row.fromStock = true;
            if (typeof p?.workshopPartId === "string" && p.workshopPartId.trim()) {
              row.workshopPartId = p.workshopPartId.trim();
            }
          }
          return row;
        })
        .filter(Boolean);

      const isPreApprovedCleaningOnly =
        normLines.length === 1 &&
        normLines[0].pre_approved === true &&
        normLines[0].lab_preset_id === "limpeza_valvulas";

      const statusUpdate = isPreApprovedCleaningOnly ? "FINALIZADO" : "AGUARDANDO_APROVACAO";

      const evalSummary =
        normLines.length === 1
          ? normLines[0].description
          : `Avaliação técnica (${normLines.length} serviços)`;

      const cardName =
        normLines.length === 1 ? normLines[0].description : `Avaliação técnica — ${normLines.length} serviços`;

      const customerNameBudget =
        so.customers && typeof so.customers === "object" && "name" in so.customers
          ? String((so.customers as { name: string }).name ?? "")
          : "";

      const budgetPayload = {
        workshop_id: WORKSHOP_ID,
        service_order_id: serviceOrderId,
        card_name: cardName,
        diagnosis: "",
        services: budgetServices,
        parts: budgetParts,
        observations,
      };

      let { data: budgetData, error: budgetError } = await supabaseAdmin.rpc("create_budget_with_stock", {
        p_workshop_id: WORKSHOP_ID,
        p_service_order_id: serviceOrderId,
        p_card_name: budgetPayload.card_name,
        p_diagnosis: budgetPayload.diagnosis,
        p_services: budgetPayload.services,
        p_parts: budgetPayload.parts,
        p_observations: budgetPayload.observations,
      });

      if (budgetError && isMissingRpcFunctionError(budgetError.message || "")) {
        const legacy = await supabaseAdmin
          .from("budgets")
          .insert(budgetPayload)
          .select(await budgetRowSelect())
          .single();
        budgetData = legacy.data;
        budgetError = legacy.error;
      }

      if (budgetError) {
        const message = budgetError.message || "Erro ao criar orçamento da avaliação.";
        if (message.toLowerCase().includes("estoque insuficiente")) {
          return res.status(400).json({ error: message });
        }
        console.error("[API] lab-evaluation budget:", budgetError);
        return res.status(500).json({ error: message });
      }

      const createdBudget = Array.isArray(budgetData) ? budgetData[0] : budgetData;
      const budgetId = createdBudget?.id ? String(createdBudget.id) : null;

      const now = new Date().toISOString();
      const updatePayload: Record<string, unknown> = {
        lab_evaluated_service: evalSummary,
        lab_evaluated_at: now,
        lab_evaluated_by_name: evaluatedByName || "Técnico",
        status: statusUpdate,
        updated_at: now,
      };
      if (budgetId) {
        updatePayload.lab_evaluation_budget_id = budgetId;
      }

      let { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(updatePayload)
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*, customers(*)")
        .single();

      if (error) {
        const msg = error.message ?? "";
        if (/lab_evaluated_|lab_evaluation_budget/i.test(msg) && /does not exist|column/i.test(msg)) {
          delete updatePayload.lab_evaluation_budget_id;
          const retry = await supabaseAdmin
            .from("service_orders")
            .update(updatePayload)
            .eq("id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID)
            .select("*, customers(*)")
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          if (/lab_evaluated_/i.test(msg) && /does not exist|column/i.test(msg)) {
            return res.status(500).json({
              error: "Colunas de avaliação do laboratório não configuradas. Aplique a migration no Supabase.",
            });
          }
          throw error;
        }
      }

      const labActorMeta = await getAdminDisplayMeta();
      const budgetNotifyPayload = await buildBudgetNotifyPayload({
        serviceOrderId,
        budgetId,
        vehiclePlate: so?.plate ?? null,
        vehicleModel: so?.vehicle_model ?? null,
        customerName: customerNameBudget || null,
        authorDisplayName: labActorMeta.name,
        authorPhotoUrl: labActorMeta.photoUrl,
        source: "lab_evaluation",
        orderType: "module",
      });
      const technicianIds = await getTechnicianRecipientIdsForSystemType("budget_created");
      for (const techId of technicianIds) {
        await supabaseAdmin
          .from("notifications")
          .insert({
            workshop_id: WORKSHOP_ID,
            type: "budget_created",
            payload: budgetNotifyPayload,
            target_type: "technician",
            target_slug: techId,
          })
          .then(({ error: e }) => {
            if (e) console.error("[API] Notificação budget_created (lab-evaluation):", e);
          });
      }

      return res.json({ ...(data ?? {}), lab_evaluation_budget_id: budgetId });
    } catch (err: unknown) {
      console.error("[API] POST lab-evaluation:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      return res.status(500).json({ error: msg });
    }
  });

  // Excluir avaliação técnica do laboratório e orçamentos gerados automaticamente (serviços rápidos / avaliação).
  app.delete("/api/service-orders/:id/lab-evaluation", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }

      const { id: serviceOrderId } = req.params;

      const { data: so, error: fetchErr } = await supabaseAdmin
        .from("service_orders")
        .select(
          "id, order_type, status, lab_evaluated_service, lab_evaluated_at, lab_evaluation_budget_id"
        )
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (fetchErr || !so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (String(so.order_type ?? "vehicle") !== "module") {
        return res.status(400).json({ error: "Avaliação técnica disponível apenas para OS de laboratório." });
      }

      const hasEval =
        String(so.lab_evaluated_at ?? "").trim() || String(so.lab_evaluated_service ?? "").trim();
      if (!hasEval) {
        return res.status(400).json({ error: "Esta OS não possui avaliação técnica registrada." });
      }

      const budgetIdsToDelete = new Set<string>();
      const linkedBudgetId = so.lab_evaluation_budget_id
        ? String(so.lab_evaluation_budget_id).trim()
        : "";
      if (linkedBudgetId) budgetIdsToDelete.add(linkedBudgetId);

      const { data: soBudgets, error: budgetsErr } = await supabaseAdmin
        .from("budgets")
        .select("id, services")
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID);

      if (budgetsErr) {
        console.error("[API] DELETE lab-evaluation list budgets:", budgetsErr);
        return res.status(500).json({ error: budgetsErr.message });
      }

      for (const row of soBudgets ?? []) {
        const id = row?.id ? String(row.id) : "";
        if (!id) continue;
        const services = Array.isArray(row.services) ? row.services : [];
        const fromLabEval = services.some(
          (svc: unknown) =>
            svc &&
            typeof svc === "object" &&
            String((svc as { source?: unknown }).source ?? "") === "lab_evaluation"
        );
        if (fromLabEval) budgetIdsToDelete.add(id);
      }

      // Limpa o vínculo antes de excluir o orçamento (FK ON DELETE SET NULL, mas evita corrida).
      const clearPayload: Record<string, unknown> = {
        lab_evaluated_service: null,
        lab_evaluated_at: null,
        lab_evaluated_by_name: null,
        lab_evaluation_budget_id: null,
        status: "AVALIACAO_TECNICA",
        updated_at: new Date().toISOString(),
      };

      let { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(clearPayload)
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*, customers(*)")
        .single();

      if (error) {
        const msg = error.message ?? "";
        if (/lab_evaluated_|lab_evaluation_budget/i.test(msg) && /does not exist|column/i.test(msg)) {
          delete clearPayload.lab_evaluation_budget_id;
          const retry = await supabaseAdmin
            .from("service_orders")
            .update(clearPayload)
            .eq("id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID)
            .select("*, customers(*)")
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          console.error("[API] DELETE lab-evaluation update SO:", error);
          return res.status(500).json({ error: error.message });
        }
      }

      for (const budgetId of budgetIdsToDelete) {
        const { error: delErr } = await supabaseAdmin
          .from("budgets")
          .delete()
          .eq("id", budgetId)
          .eq("service_order_id", serviceOrderId)
          .eq("workshop_id", WORKSHOP_ID);
        if (delErr) {
          console.error("[API] DELETE lab-evaluation budget:", budgetId, delErr);
          return res.status(500).json({
            error: `Avaliação removida, mas falhou ao excluir orçamento vinculado: ${delErr.message}`,
          });
        }
      }

      return res.json({
        ...(data ?? {}),
        deleted_budget_ids: Array.from(budgetIdsToDelete),
      });
    } catch (err: unknown) {
      console.error("[API] DELETE lab-evaluation:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      return res.status(500).json({ error: msg });
    }
  });

  // Relatório: serviços executados por técnico (fechamento no Pátio)
  app.get("/api/reports/technician-services", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }

      const { data: rows, error } = await supabaseAdmin
        .from("service_order_service_technicians")
        .select(
          `
          id,
          description,
          technician_id,
          budget_id,
          recorded_at,
          service_order_id,
          service_orders (
            id,
            os_number,
            plate,
            vehicle_brand,
            vehicle_model,
            status,
            updated_at,
            order_type
          )
        `
        )
        .eq("workshop_id", WORKSHOP_ID)
        .order("recorded_at", { ascending: false });

      if (error) {
        const msg = error.message ?? "";
        if (/service_order_service_technicians/i.test(msg) && /does not exist|relation/i.test(msg)) {
          return res.json({ items: [] });
        }
        throw error;
      }

      const techIds = [
        ...new Set(
          (rows ?? [])
            .map((r: { technician_id?: string | null }) => r.technician_id)
            .filter((id): id is string => typeof id === "string" && !!id)
        ),
      ];
      const techNames = await mapTechnicianUsersByIds(techIds);

      const items = (rows ?? [])
        .map((row: Record<string, unknown>) => {
          const rawSo = row.service_orders as
            | {
                id: string;
                os_number?: number | null;
                plate?: string | null;
                vehicle_brand?: string | null;
                vehicle_model?: string | null;
                status?: string | null;
                updated_at?: string | null;
                order_type?: string | null;
              }
            | {
                id: string;
                os_number?: number | null;
                plate?: string | null;
                vehicle_brand?: string | null;
                vehicle_model?: string | null;
                status?: string | null;
                updated_at?: string | null;
                order_type?: string | null;
              }[]
            | null
            | undefined;
          const so = Array.isArray(rawSo) ? rawSo[0] : rawSo;
          if (!so?.id) return null;
          if (String(so.order_type ?? "vehicle").trim().toLowerCase() === "module") return null;

          const techId = String(row.technician_id ?? "");
          const isArchived = so.status === CANCELLED_STATUS;

          return {
            lineId: String(row.id ?? ""),
            description: String(row.description ?? "").trim(),
            technicianId: techId,
            technicianName: techNames[techId] || "Técnico",
            budgetId:
              typeof row.budget_id === "string" && row.budget_id.trim()
                ? row.budget_id.trim()
                : null,
            recordedAt: String(row.recorded_at ?? ""),
            serviceOrderId: so.id,
            osNumber: so.os_number ?? null,
            plate: so.plate ?? null,
            vehicleBrand: so.vehicle_brand ?? null,
            vehicleModel: so.vehicle_model ?? null,
            orderStatus: String(so.status ?? ""),
            archivedAt: isArchived && so.updated_at ? String(so.updated_at) : null,
          };
        })
        .filter(Boolean);

      return res.json({ items });
    } catch (err: unknown) {
      console.error("[API] GET /api/reports/technician-services:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      return res.status(500).json({ error: msg });
    }
  });

  app.delete("/api/reports/technician-services/:lineId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const lineId = String(req.params.lineId || "").trim();
      if (!lineId) {
        return res.status(400).json({ error: "ID do serviço inválido." });
      }

      const { data: existing, error: findError } = await supabaseAdmin
        .from("service_order_service_technicians")
        .select("id")
        .eq("id", lineId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();

      if (findError) {
        const msg = findError.message ?? "";
        if (/service_order_service_technicians/i.test(msg) && /does not exist|relation/i.test(msg)) {
          return res.status(404).json({ error: "Serviço não encontrado." });
        }
        throw findError;
      }
      if (!existing?.id) {
        return res.status(404).json({ error: "Serviço não encontrado no relatório." });
      }

      const { error: delError } = await supabaseAdmin
        .from("service_order_service_technicians")
        .delete()
        .eq("id", lineId)
        .eq("workshop_id", WORKSHOP_ID);
      if (delError) throw delError;

      return res.status(204).send();
    } catch (err: unknown) {
      console.error("[API] DELETE /api/reports/technician-services/:lineId:", err);
      const msg = err instanceof Error ? err.message : "Erro";
      return res.status(500).json({ error: msg });
    }
  });

  // Listar orçamentos de uma OS
  app.get("/api/service-orders/:id/budgets", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId } = req.params;

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const { data, error } = await supabaseAdmin
        .from("budgets")
        .select(await budgetRowSelect())
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] Erro ao listar orçamentos:", error);
        return res.status(500).json({ error: error.message });
      }

      const rows = ((data ?? []) as unknown as Array<{ created_at?: string; updated_at?: string }>).slice();
      rows.sort((a, b) => {
        const ta = Math.max(
          new Date(a.created_at ?? 0).getTime(),
          new Date((a.updated_at ?? a.created_at) ?? 0).getTime()
        );
        const tb = Math.max(
          new Date(b.created_at ?? 0).getTime(),
          new Date((b.updated_at ?? b.created_at) ?? 0).getTime()
        );
        return tb - ta;
      });
      return res.json(
        rows.map((row) => withBudgetVerifyDefaults(row as unknown as Record<string, unknown>))
      );
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/budgets:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Criar orçamento para uma OS
  app.post("/api/service-orders/:id/budgets", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId } = req.params;
      const { cardName, diagnosis, services, parts, observations, actor, actorTechnicianSlug, actorTechnicianName } = req.body;

      const { data: so, error: soError } = await supabaseAdmin
        .from("service_orders")
        .select("id, plate, vehicle_model, assigned_technician, order_type, customers(name)")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (soError || !so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const customerNameBudget = so.customers && typeof so.customers === "object" && "name" in so.customers
        ? String((so.customers as { name: string }).name ?? "")
        : "";

      const payload = {
        workshop_id: WORKSHOP_ID,
        service_order_id: serviceOrderId,
        card_name: cardName ?? null,
        diagnosis: typeof diagnosis === "string" ? diagnosis : "",
        services: Array.isArray(services) ? services : [],
        parts: Array.isArray(parts) ? parts : [],
        observations: typeof observations === "string" ? observations : "",
      };

      let { data, error } = await supabaseAdmin.rpc("create_budget_with_stock", {
        p_workshop_id: WORKSHOP_ID,
        p_service_order_id: serviceOrderId,
        p_card_name: payload.card_name,
        p_diagnosis: payload.diagnosis,
        p_services: payload.services,
        p_parts: payload.parts,
        p_observations: payload.observations,
      });

      if (error && isMissingRpcFunctionError(error.message || "")) {
        const legacy = await supabaseAdmin
          .from("budgets")
          .insert(payload)
          .select(await budgetRowSelect())
          .single();
        data = legacy.data;
        error = legacy.error;
      }

      if (error) {
        const message = error.message || "Erro ao criar orçamento.";
        if (message.toLowerCase().includes("estoque insuficiente")) {
          return res.status(400).json({ error: message });
        }
        console.error("[API] Erro ao criar orçamento:", error);
        return res.status(500).json({ error: message });
      }

      const created = Array.isArray(data) ? data[0] : data;
      const createdBudgetId =
        created && typeof created === "object" && "id" in created
          ? String((created as { id?: string }).id || "")
          : "";
      const sessionUserId = requestSessionUserId(req);
      const isTechnicianActor =
        actor === "technician" &&
        (typeof actorTechnicianSlug === "string" ||
          typeof actorTechnicianName === "string" ||
          !!sessionUserId);
      const actorMeta = await resolveBudgetActorMeta({
        actor,
        actorTechnicianSlug,
        actorTechnicianName,
        actorDisplayName: (req.body as { actorDisplayName?: unknown })?.actorDisplayName,
        trustedUserId: sessionUserId,
      });
      const budgetPayload = await buildBudgetNotifyPayload({
        serviceOrderId,
        budgetId: createdBudgetId || null,
        vehiclePlate: so?.plate ?? null,
        vehicleModel: so?.vehicle_model ?? null,
        customerName: customerNameBudget || null,
        authorDisplayName: actorMeta.name,
        authorPhotoUrl: actorMeta.photoUrl,
        authorUserId: actorMeta.userId ?? sessionUserId,
        orderType:
          String((so as { order_type?: string | null }).order_type ?? "vehicle") === "module"
            ? "module"
            : "vehicle",
      });
      if (isTechnicianActor) {
        const shouldAdmin = await shouldNotifyAdminForSystemType("budget_created");
        if (shouldAdmin) {
        await supabaseAdmin.from("notifications").insert({
          workshop_id: WORKSHOP_ID,
          type: "budget_created",
          payload: budgetPayload,
          target_type: "admin",
          target_slug: null,
        }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_created:", e); });
        }
      } else {
        const technicianIds = excludeSelfFromRecipients(
          await getTechnicianRecipientIdsForSystemType("budget_created"),
          actorMeta.userId ?? sessionUserId
        );
        for (const techId of technicianIds) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: "budget_created",
            payload: budgetPayload,
            target_type: "technician",
            target_slug: techId,
          }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_created (técnico):", e); });
        }
      }

      return res.status(201).json(withBudgetVerifyDefaults((created ?? {}) as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/budgets:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  function budgetsFamilyEnforced(): boolean {
    const family = productionAuthorizationPolicy().families.find((item) => item.id === "budgets");
    return !!family && effectiveFamilyMode(family) === "enforce";
  }

  async function budgetActorCaps(req: express.Request): Promise<{
    write: boolean;
    approve: boolean;
    read: boolean;
    lookupFailed: boolean;
  }> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return { write: false, approve: false, read: false, lookupFailed: false };
    if (auth.r === "admin") return { write: true, approve: true, read: true, lookupFailed: false };
    const userId = typeof auth.u === "string" ? auth.u.trim() : "";
    if (!userId || !supabaseAdmin || !WORKSHOP_ID) {
      return { write: false, approve: false, read: false, lookupFailed: true };
    }
    const loaded = await permissionSourceFromSupabase(supabaseAdmin).loadUser(WORKSHOP_ID, userId);
    if (!loaded.ok) return { write: false, approve: false, read: false, lookupFailed: true };
    if (!loaded.row) return { write: false, approve: false, read: false, lookupFailed: false };
    const perms =
      loaded.row.permissions && typeof loaded.row.permissions === "object" && !Array.isArray(loaded.row.permissions)
        ? (loaded.row.permissions as Record<string, unknown>)
        : {};
    const write =
      perms.full_access === true || perms.patio_edit_budgets === true || perms.access_orcamentos === true;
    const approve =
      perms.full_access === true ||
      perms.patio_approve_budget_items === true ||
      (perms.patio_approve_budget_items !== false && perms.patio_edit_budgets === true);
    const read =
      write ||
      approve ||
      perms.access_patio === true ||
      perms.access_laboratorio === true ||
      perms.access_reception === true;
    return { write, approve, read, lookupFailed: false };
  }

  // Atualizar orçamento
  app.put("/api/service-orders/:id/budgets/:budgetId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId, budgetId } = req.params;
      const { cardName, diagnosis, services, parts, observations, actor, actorTechnicianSlug, actorTechnicianName } = req.body;

      const { data: so, error: soError } = await supabaseAdmin
        .from("service_orders")
        .select("id, plate, vehicle_model, assigned_technician, order_type, customers(name)")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (soError || !so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const customerNameBudgetEdit = so.customers && typeof so.customers === "object" && "name" in so.customers
        ? String((so.customers as { name: string }).name ?? "")
        : "";

      const { data: prevBudgetRow } = await supabaseAdmin
        .from("budgets")
        .select("services, parts, diagnosis, observations, card_name, verified_at, verified_by_name, updated_at")
        .eq("id", budgetId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();

      const prevContentSig = budgetContentWithoutApprovals(prevBudgetRow ?? {});
      const nextContentSig = budgetContentWithoutApprovals({
        card_name: cardName ?? null,
        diagnosis: typeof diagnosis === "string" ? diagnosis : "",
        observations: typeof observations === "string" ? observations : "",
        services: Array.isArray(services) ? services : [],
        parts: Array.isArray(parts) ? parts : [],
      });
      const shouldInvalidateVerification = prevContentSig !== nextContentSig;
      const prevApprovalFp = budgetApprovalFingerprint(
        (prevBudgetRow as { services?: unknown } | null)?.services,
        (prevBudgetRow as { parts?: unknown } | null)?.parts
      );
      const nextApprovalFp = budgetApprovalFingerprint(services, parts);
      const approvalsChanged = prevApprovalFp !== nextApprovalFp;
      const approvalOnlyUpdate = !shouldInvalidateVerification && approvalsChanged;

      if (budgetsFamilyEnforced()) {
        const caps = await budgetActorCaps(req);
        if (caps.lookupFailed || (!caps.write && !caps.approve)) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
        if (!caps.write) {
          const assessed = assessBudgetApprovalPut(prevBudgetRow, req.body);
          if (!prevBudgetRow || assessed.kind !== "approval") {
            return res.status(409).json({
              error: "O orçamento mudou ou o corpo altera conteúdo protegido.",
              code: "budget_conflict",
            });
          }
          const stamp = new Date().toISOString();
          const seenUpdatedAt = (prevBudgetRow as { updated_at?: string | null }).updated_at;
          let approvalQuery = supabaseAdmin
            .from("budgets")
            .update({
              services: assessed.services,
              parts: assessed.parts,
              updated_at: stamp,
            })
            .eq("id", budgetId)
            .eq("service_order_id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID);
          approvalQuery =
            seenUpdatedAt != null && String(seenUpdatedAt).trim() !== ""
              ? approvalQuery.eq("updated_at", seenUpdatedAt)
              : approvalQuery.is("updated_at", null);
          const saved = await approvalQuery.select(await budgetRowSelect()).maybeSingle();
          if (saved.error || !saved.data) {
            return res.status(409).json({
              error: "O orçamento mudou ou o corpo altera conteúdo protegido.",
              code: "budget_conflict",
            });
          }
          const updatedApproval = saved.data;
          const sessionUserIdApproval = requestSessionUserId(req);
          const actorMetaApproval = await resolveBudgetActorMeta({
            actor,
            actorTechnicianSlug,
            actorTechnicianName,
            actorDisplayName: (req.body as { actorDisplayName?: unknown })?.actorDisplayName,
            trustedUserId: sessionUserIdApproval,
          });
          const approvalNotify = await buildBudgetNotifyPayload({
            serviceOrderId,
            budgetId,
            vehiclePlate: so?.plate ?? null,
            vehicleModel: so?.vehicle_model ?? null,
            customerName: customerNameBudgetEdit || null,
            authorDisplayName: actorMetaApproval.name,
            authorPhotoUrl: actorMetaApproval.photoUrl,
            authorUserId: actorMetaApproval.userId ?? sessionUserIdApproval,
            orderType:
              String((so as { order_type?: string | null }).order_type ?? "vehicle") === "module"
                ? "module"
                : "vehicle",
          });
          if (approvalsChanged) {
            const decisions = countBudgetApprovalDecisions(assessed.services, assessed.parts);
            const approvalPayload = {
              ...approvalNotify,
              approved_items_count: decisions.approvedItemsCount,
              rejected_items_count: decisions.rejectedItemsCount,
              pending_items_count: decisions.pendingItemsCount,
            };
            const notifType = "budget_items_approved";
            const shouldAdmin = await shouldNotifyAdminForSystemType(notifType);
            const actorIsAdminApproval =
              (req as unknown as { auth?: SessionPayload }).auth?.r === "admin";
            // Gerência/admin não recebe notificação da própria liberação.
            if (shouldAdmin && !actorIsAdminApproval) {
              await supabaseAdmin.from("notifications").insert({
                workshop_id: WORKSHOP_ID,
                type: notifType,
                payload: approvalPayload,
                target_type: "admin",
                target_slug: null,
              }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_items_approved:", e); });
            }
            const technicianIds = excludeSelfFromRecipients(
              await getTechnicianRecipientIdsForSystemType(notifType),
              actorMetaApproval.userId ?? sessionUserIdApproval
            );
            for (const techId of technicianIds) {
              await supabaseAdmin.from("notifications").insert({
                workshop_id: WORKSHOP_ID,
                type: notifType,
                payload: approvalPayload,
                target_type: "technician",
                target_slug: techId,
              }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_items_approved (técnico):", e); });
            }
          }
          return res.json(withBudgetVerifyDefaults(updatedApproval as unknown as Record<string, unknown>));
        }
      }

      const incomingServices = Array.isArray(services) ? services : [];
      const incomingParts = Array.isArray(parts) ? parts : [];
      const itemsUnchanged = budgetItemsUnchangedInOrder(
        (prevBudgetRow as { services?: unknown } | null)?.services,
        (prevBudgetRow as { parts?: unknown } | null)?.parts,
        incomingServices,
        incomingParts
      );
      // Edição de itens: ignora flags antigas do cliente e mantém aprovação só no que não mudou.
      // Itens iguais na mesma ordem seguem a gravação de aprovação (modal de aprovar).
      const retainedApprovals =
        prevBudgetRow && !itemsUnchanged
          ? retainBudgetApprovalsAfterEdit(prevBudgetRow, {
              services: incomingServices,
              parts: incomingParts,
            })
          : null;

      const updatePayload: Record<string, unknown> = {
        card_name: cardName ?? null,
        diagnosis: typeof diagnosis === "string" ? diagnosis : "",
        services: retainedApprovals ? retainedApprovals.services : incomingServices,
        parts: retainedApprovals ? retainedApprovals.parts : incomingParts,
        observations: typeof observations === "string" ? observations : "",
      };

      let { data, error } = await supabaseAdmin.rpc("update_budget_with_stock", {
        p_workshop_id: WORKSHOP_ID,
        p_service_order_id: serviceOrderId,
        p_budget_id: budgetId,
        p_card_name: updatePayload.card_name,
        p_diagnosis: updatePayload.diagnosis,
        p_services: updatePayload.services,
        p_parts: updatePayload.parts,
        p_observations: updatePayload.observations,
      });

      if (error && isMissingRpcFunctionError(error.message || "")) {
        const legacy = await supabaseAdmin
          .from("budgets")
          .update(updatePayload)
          .eq("id", budgetId)
          .eq("service_order_id", serviceOrderId)
          .eq("workshop_id", WORKSHOP_ID)
          .select(await budgetRowSelect())
          .single();
        data = legacy.data;
        error = legacy.error;
      }

      if (error) {
        const message = error.message || "Erro ao atualizar orçamento.";
        if (message.toLowerCase().includes("orçamento não encontrado") || message.toLowerCase().includes("orcamento nao encontrado")) {
          return res.status(404).json({ error: "Orçamento não encontrado." });
        }
        if (message.toLowerCase().includes("estoque insuficiente")) {
          return res.status(400).json({ error: message });
        }
        console.error("[API] Erro ao atualizar orçamento:", error);
        return res.status(500).json({ error: message });
      }

      let updated = Array.isArray(data) ? data[0] : data;
      if (!updated) {
        return res.status(404).json({ error: "Orçamento não encontrado." });
      }

      // Edição de conteúdo (não só aprovação do cliente) invalida o selo de verificação.
      if (await hasBudgetVerifyColumns()) {
        if (shouldInvalidateVerification) {
          const cleared = await supabaseAdmin
            .from("budgets")
            .update({ verified_at: null, verified_by_name: null })
            .eq("id", budgetId)
            .eq("service_order_id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID)
            .select(await budgetRowSelect())
            .single();
          if (!cleared.error && cleared.data) {
            updated = cleared.data;
          }
        } else if (
          prevBudgetRow &&
          (prevBudgetRow as { verified_at?: string | null }).verified_at
        ) {
          const reselect = await supabaseAdmin
            .from("budgets")
            .select(await budgetRowSelect())
            .eq("id", budgetId)
            .eq("service_order_id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID)
            .single();
          if (!reselect.error && reselect.data) {
            updated = reselect.data;
          }
        }
      }

      const sessionUserId = requestSessionUserId(req);
      const isTechnicianActor =
        actor === "technician" &&
        (typeof actorTechnicianSlug === "string" ||
          typeof actorTechnicianName === "string" ||
          !!sessionUserId);
      const actorMeta = await resolveBudgetActorMeta({
        actor,
        actorTechnicianSlug,
        actorTechnicianName,
        actorDisplayName: (req.body as { actorDisplayName?: unknown })?.actorDisplayName,
        trustedUserId: sessionUserId,
      });
      const budgetNotifyPayload = await buildBudgetNotifyPayload({
        serviceOrderId,
        budgetId,
        vehiclePlate: so?.plate ?? null,
        vehicleModel: so?.vehicle_model ?? null,
        customerName: customerNameBudgetEdit || null,
        authorDisplayName: actorMeta.name,
        authorPhotoUrl: actorMeta.photoUrl,
        authorUserId: actorMeta.userId ?? sessionUserId,
        orderType:
          String((so as { order_type?: string | null }).order_type ?? "vehicle") === "module"
            ? "module"
            : "vehicle",
      });

      if (approvalOnlyUpdate) {
        const decisions = countBudgetApprovalDecisions(services, parts);
        const approvalPayload = {
          ...budgetNotifyPayload,
          approved_items_count: decisions.approvedItemsCount,
          rejected_items_count: decisions.rejectedItemsCount,
          pending_items_count: decisions.pendingItemsCount,
        };
        const notifType = "budget_items_approved";
        // Notifica admins e técnicos (quem estiver inscrito) — aprovação é evento
        // transversal; o orçamentista no PC também precisa ver o banner.
        // O próprio autor é excluído dos destinatários técnicos; Gerência não notifica a si mesma.
        const shouldAdmin = await shouldNotifyAdminForSystemType(notifType);
        const actorIsAdmin =
          (req as unknown as { auth?: SessionPayload }).auth?.r === "admin";
        if (shouldAdmin && !actorIsAdmin) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: notifType,
            payload: approvalPayload,
            target_type: "admin",
            target_slug: null,
          }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_items_approved:", e); });
        }
        const technicianIds = excludeSelfFromRecipients(
          await getTechnicianRecipientIdsForSystemType(notifType),
          actorMeta.userId ?? sessionUserId
        );
        for (const techId of technicianIds) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: notifType,
            payload: approvalPayload,
            target_type: "technician",
            target_slug: techId,
          }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_items_approved (técnico):", e); });
        }
      } else if (shouldInvalidateVerification) {
        if (isTechnicianActor) {
          const shouldAdmin = await shouldNotifyAdminForSystemType("budget_edited");
          if (shouldAdmin) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: "budget_edited",
            payload: budgetNotifyPayload,
            target_type: "admin",
            target_slug: null,
          }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_edited:", e); });
          }
        } else {
          const technicianIds = excludeSelfFromRecipients(
            await getTechnicianRecipientIdsForSystemType("budget_edited"),
            actorMeta.userId ?? sessionUserId
          );
          for (const techId of technicianIds) {
            await supabaseAdmin.from("notifications").insert({
              workshop_id: WORKSHOP_ID,
              type: "budget_edited",
              payload: budgetNotifyPayload,
              target_type: "technician",
              target_slug: techId,
            }).then(({ error: e }) => { if (e) console.error("[API] Notificação budget_edited (técnico):", e); });
          }
        }
      }

      // Propaga rename de serviço do orçamento → linhas de fechamento (técnicos por serviço),
      // inclusive com a OS em FINALIZADO — Manutenções e relatório usam essas descrições.
      if (shouldInvalidateVerification && Array.isArray(services)) {
        try {
          const { data: techRowsForSync, error: techSyncLoadError } = await supabaseAdmin
            .from("service_order_service_technicians")
            .select("id, description, budget_id")
            .eq("service_order_id", serviceOrderId)
            .eq("workshop_id", WORKSHOP_ID);
          if (techSyncLoadError) throw techSyncLoadError;
          const descUpdates = planServiceTechnicianDescriptionUpdates({
            budgetId,
            prevServices: (prevBudgetRow as { services?: { description?: string }[] | null } | null)
              ?.services,
            nextServices: services as { description?: string }[],
            techRows: (techRowsForSync ?? []) as {
              id: string;
              description?: string | null;
              budget_id?: string | null;
            }[],
          });
          for (const upd of descUpdates) {
            const { error: techDescErr } = await supabaseAdmin
              .from("service_order_service_technicians")
              .update({ description: upd.description })
              .eq("id", upd.id)
              .eq("workshop_id", WORKSHOP_ID);
            if (techDescErr) throw techDescErr;
          }
        } catch (techSyncErr: unknown) {
          const msg = techSyncErr instanceof Error ? techSyncErr.message : String(techSyncErr);
          if (!/does not exist|relation|schema cache/i.test(msg)) {
            console.error(
              "[API] Sync service_order_service_technicians após editar orçamento:",
              techSyncErr
            );
          }
        }
      }

      return res.json(withBudgetVerifyDefaults((updated ?? {}) as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/service-orders/:id/budgets/:budgetId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Marcar orçamento como verificado (acesso total / admin)
  app.post("/api/service-orders/:id/budgets/:budgetId/verify", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId, budgetId } = req.params;
      const { verifiedByName } = req.body ?? {};
      const label =
        typeof verifiedByName === "string" && verifiedByName.trim()
          ? verifiedByName.trim()
          : "Administrador";

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      if (!(await hasBudgetVerifyColumns())) {
        return res.status(503).json({
          error:
            "Verificação de orçamento indisponível: aplique a migration budgets_verification no Supabase (colunas verified_at e verified_by_name).",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("budgets")
        .update({
          verified_at: new Date().toISOString(),
          verified_by_name: label,
        })
        .eq("id", budgetId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .select(await budgetRowSelect())
        .single();

      if (error || !data) {
        console.error("[API] Erro ao verificar orçamento:", error);
        return res.status(error?.code === "PGRST116" ? 404 : 500).json({
          error: error?.message ?? "Orçamento não encontrado.",
        });
      }

      return res.json(withBudgetVerifyDefaults((data ?? {}) as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/budgets/:budgetId/verify:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Excluir orçamento
  app.delete("/api/service-orders/:id/budgets/:budgetId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId, budgetId } = req.params;

      const { error } = await supabaseAdmin
        .from("budgets")
        .delete()
        .eq("id", budgetId)
        .eq("service_order_id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] Erro ao excluir orçamento:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/service-orders/:id/budgets/:budgetId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  function commentsFamilyEnforced(): boolean {
    const family = productionAuthorizationPolicy().families.find((item) => item.id === "comments");
    return !!family && effectiveFamilyMode(family) === "enforce";
  }

  async function commentSession(req: express.Request): Promise<
    | {
        ok: true;
        admin: boolean;
        fullAccess: boolean;
        readerKey: string;
        name: string;
        username: string;
        photoUrl: string | null;
      }
    | { ok: false; status: 403 }
  > {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return { ok: false, status: 403 };
    if (auth.r === "admin") {
      return {
        ok: true,
        admin: true,
        fullAccess: false,
        readerKey: "admin",
        name: "Gerência",
        username: "Gerência",
        photoUrl: null,
      };
    }
    const userId = typeof auth.u === "string" ? auth.u.trim() : "";
    if (!userId || !supabaseAdmin || !WORKSHOP_ID) return { ok: false, status: 403 };
    const { data, error } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id, username, display_name, photo_url, permissions")
      .eq("id", userId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (error || !data) return { ok: false, status: 403 };
    const perms =
      data.permissions && typeof data.permissions === "object" && !Array.isArray(data.permissions)
        ? (data.permissions as Record<string, unknown>)
        : {};
    const name = String(data.display_name || data.username || "Usuário").trim() || "Usuário";
    return {
      ok: true,
      admin: false,
      fullAccess: perms.full_access === true,
      readerKey: data.id,
      name,
      username: String(data.username || "").trim(),
      photoUrl: typeof data.photo_url === "string" && data.photo_url.trim() ? data.photo_url.trim() : null,
    };
  }

  function commentBelongsToSession(
    session: { admin: boolean; fullAccess: boolean; readerKey: string; name: string; username: string },
    comment: { author_key?: string | null; author_display_name?: string | null }
  ): boolean {
    if (session.admin || session.fullAccess) return true;
    return isOwnServiceOrderComment({
      authorKey: comment.author_key ?? null,
      authorName: String(comment.author_display_name || ""),
      readerKey: session.readerKey,
      sessionNames: [session.name, session.username],
      admin: session.admin,
    });
  }

  // Comentários do modal do veículo (autor = "Rei do ABS" ou nome do técnico)
  app.get("/api/service-orders/:id/comments", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId } = req.params;
      const { data: commentOrder, error: commentOrderError } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (commentOrderError || !commentOrder) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      const { data, error } = await supabaseAdmin
        .from("service_order_comments")
        .select("id, author_display_name, text, created_at, author_photo_url, updated_at, author_key")
        .eq("service_order_id", serviceOrderId)
        .order("created_at", { ascending: true });

      if (error) {
        // Compat: coluna author_key ainda não migrada.
        if (/author_key|schema cache|column/i.test(String(error.message || ""))) {
          const retry = await supabaseAdmin
            .from("service_order_comments")
            .select("id, author_display_name, text, created_at, author_photo_url, updated_at")
            .eq("service_order_id", serviceOrderId)
            .order("created_at", { ascending: true });
          if (retry.error) {
            console.error("[API] Erro ao listar comentários:", retry.error);
            return res.status(500).json({ error: retry.error.message });
          }
          const commentsFallback = retry.data ?? [];
          return res.json(
            commentsFallback.map((c: { id: string }) => ({
              ...c,
              author_key: null,
              views: [],
              reactions: [],
            }))
          );
        }
        console.error("[API] Erro ao listar comentários:", error);
        return res.status(500).json({ error: error.message });
      }

      const comments = data ?? [];
      const commentIds = comments.map((c: { id: string }) => c.id).filter(Boolean);
      let viewsByComment: Record<
        string,
        { reader_key: string; reader_display_name: string; viewed_at: string }[]
      > = {};
      let reactionsByComment: Record<
        string,
        {
          id: string;
          reactor_key: string;
          reactor_display_name: string;
          emoji: string;
          created_at: string;
        }[]
      > = {};

      if (commentIds.length > 0) {
        // Views + reações em paralelo (antes era sequencial).
        const [viewsRes, reactionsRes] = await Promise.all([
          supabaseAdmin
            .from("service_order_comment_views")
            .select("comment_id, reader_key, reader_display_name, viewed_at")
            .eq("workshop_id", WORKSHOP_ID)
            .in("comment_id", commentIds),
          supabaseAdmin
            .from("service_order_comment_reactions")
            .select("id, comment_id, reactor_key, reactor_display_name, emoji, created_at")
            .eq("workshop_id", WORKSHOP_ID)
            .in("comment_id", commentIds),
        ]);

        const viewsErr = viewsRes.error;
        if (viewsErr) {
          if (!/does not exist|schema cache|Could not find the table/i.test(String(viewsErr.message || ""))) {
            console.error("[API] Erro ao listar views de comentários:", viewsErr);
          }
        } else {
          for (const row of viewsRes.data ?? []) {
            const cid = String((row as { comment_id?: string }).comment_id || "");
            if (!cid) continue;
            if (!viewsByComment[cid]) viewsByComment[cid] = [];
            viewsByComment[cid].push({
              reader_key: String((row as { reader_key?: string }).reader_key || ""),
              reader_display_name: String(
                (row as { reader_display_name?: string }).reader_display_name || ""
              ),
              viewed_at: String((row as { viewed_at?: string }).viewed_at || ""),
            });
          }
          for (const cid of Object.keys(viewsByComment)) {
            viewsByComment[cid].sort((a, b) => a.viewed_at.localeCompare(b.viewed_at));
          }
        }

        const reactionsErr = reactionsRes.error;
        if (reactionsErr) {
          if (
            !/does not exist|schema cache|Could not find the table/i.test(
              String(reactionsErr.message || "")
            )
          ) {
            console.error("[API] Erro ao listar reações de comentários:", reactionsErr);
          }
        } else {
          for (const row of reactionsRes.data ?? []) {
            const cid = String((row as { comment_id?: string }).comment_id || "");
            if (!cid) continue;
            if (!reactionsByComment[cid]) reactionsByComment[cid] = [];
            reactionsByComment[cid].push({
              id: String((row as { id?: string }).id || ""),
              reactor_key: String((row as { reactor_key?: string }).reactor_key || ""),
              reactor_display_name: String(
                (row as { reactor_display_name?: string }).reactor_display_name || ""
              ),
              emoji: String((row as { emoji?: string }).emoji || ""),
              created_at: String((row as { created_at?: string }).created_at || ""),
            });
          }
        }
      }

      return res.json(
        comments.map((c: { id: string }) => ({
          ...c,
          views: viewsByComment[c.id] ?? [],
          reactions: reactionsByComment[c.id] ?? [],
        }))
      );
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/comments:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/service-orders/:id/comments", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id: serviceOrderId } = req.params;
      const { text, authorDisplayName, actor } = req.body;

      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Campo text é obrigatório." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id, plate, vehicle_model, assigned_technician, order_type, customers(name)")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      let author = typeof authorDisplayName === "string" && authorDisplayName.trim()
        ? authorDisplayName.trim()
        : "Usuário";

      // actor explícito evita bug: admin com nome diferente de "Rei do ABS" não receber notificação do próprio comentário
      let isAdminComment =
        actor === "admin" ? true : actor === "technician" ? false : /rei\s*do\s*abs/i.test(author);

      // Chave estável do autor (mesma de reader_key) para recibos/badges.
      const supportActor = await resolveSupportActor(req);
      let authorKey: string | null = supportActor?.readerKey ?? null;
      const bodyAuthorUserId =
        typeof (req.body as { authorUserId?: unknown })?.authorUserId === "string"
          ? String((req.body as { authorUserId?: string }).authorUserId).trim()
          : "";
      if (!authorKey) {
        if (isAdminComment || bodyAuthorUserId === "admin") authorKey = "admin";
        else if (bodyAuthorUserId) authorKey = bodyAuthorUserId;
      }

      let authorPhotoUrl: string | null = null;
      if (commentsFamilyEnforced()) {
        const session = await commentSession(req);
        if (!session.ok) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
        authorKey = session.readerKey;
        isAdminComment = session.admin;
        author = acceptedCommentAuthorName({
          requested: authorDisplayName,
          sessionNames: [session.name, session.username],
          fallback: session.name,
          admin: session.admin,
        });
        if (session.admin) {
          const { data: setting } = await supabaseAdmin
            .from("workshop_settings")
            .select("value")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("key", "admin_photo_url")
            .maybeSingle();
          authorPhotoUrl = setting?.value?.trim() || null;
        } else {
          authorPhotoUrl = session.photoUrl;
        }
      }
      if (!commentsFamilyEnforced()) {
        if (isAdminComment) {
          const { data: setting } = await supabaseAdmin
            .from("workshop_settings")
            .select("value")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("key", "admin_photo_url")
            .maybeSingle();
          authorPhotoUrl = setting?.value?.trim() || null;
        } else {
          const authorTrim = author.trim().toLowerCase();
          const { data: systemUsers } = await supabaseAdmin
            .from("workshop_system_users")
            .select("photo_url, display_name, username")
            .eq("workshop_id", WORKSHOP_ID);
          const u = (systemUsers ?? []).find(
            (t) =>
              (t.display_name && String(t.display_name).trim().toLowerCase() === authorTrim) ||
              (String(t.username).trim().toLowerCase() === authorTrim)
          );
          authorPhotoUrl = u?.photo_url?.trim() || null;
        }
      }

      const insertPayload: Record<string, unknown> = {
        service_order_id: serviceOrderId,
        author_display_name: author,
        text: text.trim(),
        author_photo_url: authorPhotoUrl,
      };
      if (authorKey) insertPayload.author_key = authorKey;

      let createdComment: {
        id: string;
        author_display_name: string;
        text: string;
        created_at: string;
        author_photo_url?: string | null;
        author_key?: string | null;
      } | null = null;

      {
        const { data, error } = await supabaseAdmin
          .from("service_order_comments")
          .insert(insertPayload)
          .select("id, author_display_name, text, created_at, author_photo_url, author_key")
          .single();

        if (error) {
          if (/author_key|schema cache|column/i.test(String(error.message || ""))) {
            const retry = await supabaseAdmin
              .from("service_order_comments")
              .insert({
                service_order_id: serviceOrderId,
                author_display_name: author,
                text: text.trim(),
                author_photo_url: authorPhotoUrl,
              })
              .select("id, author_display_name, text, created_at, author_photo_url")
              .single();
            if (retry.error) {
              console.error("[API] Erro ao criar comentário:", retry.error);
              return res.status(500).json({ error: retry.error.message });
            }
            createdComment = retry.data;
          } else {
            console.error("[API] Erro ao criar comentário:", error);
            return res.status(500).json({ error: error.message });
          }
        } else {
          createdComment = data;
        }
      }

      if (!createdComment) {
        return res.status(500).json({ error: "Falha ao criar comentário." });
      }

      const customerName = so.customers && typeof so.customers === "object" && "name" in so.customers
        ? String((so.customers as { name: string }).name ?? "")
        : "";
      const authorPhotoUrlForPayload = createdComment.author_photo_url ?? authorPhotoUrl;
      const commentOrderType =
        String((so as { order_type?: string | null }).order_type ?? "vehicle") === "module"
          ? "module"
          : "vehicle";
      const commentSessionUserId = requestSessionUserId(req);
      const commentAuthorUserId =
        commentSessionUserId ||
        (actor === "technician" &&
        typeof (req.body as { authorUserId?: unknown })?.authorUserId === "string"
          ? String((req.body as { authorUserId?: string }).authorUserId).trim()
          : null);
      const commentPayload = {
        service_order_id: serviceOrderId,
        comment_id: createdComment.id,
        author_display_name: author,
        author_photo_url: authorPhotoUrlForPayload,
        author_user_id: commentAuthorUserId,
        text: text.trim(),
        vehicle_plate: so.plate ?? null,
        vehicle_model: so.vehicle_model ?? null,
        customer_name: customerName || null,
        order_type: commentOrderType,
      };

      // Comentário de técnico / usuário → notificar admin + usuários com acesso total escolhidos para o modal
      if (!isAdminComment) {
        const shouldAdmin = await shouldNotifyAdminForSystemType("comment");
        if (shouldAdmin) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: "comment",
            payload: commentPayload,
            target_type: "admin",
            target_slug: null,
          }).then(({ error: notifErr }) => { if (notifErr) console.error("[API] Erro ao criar notificação de comentário (admin):", notifErr); });
        }

        const authorUserId = commentAuthorUserId;
        // Preferência: excluir pelo id do autor se enviado; senão tenta casar com display_name.
        let excludeId = authorUserId || null;
        if (!excludeId && author) {
          const authorTrim = author.trim().toLowerCase();
          const { data: maybeAuthor } = await supabaseAdmin
            .from("workshop_system_users")
            .select("id, display_name, username")
            .eq("workshop_id", WORKSHOP_ID);
          const match = (maybeAuthor || []).find(
            (t: { id: string; display_name?: string | null; username?: string | null }) =>
              (t.display_name && String(t.display_name).trim().toLowerCase() === authorTrim) ||
              (t.username && String(t.username).trim().toLowerCase() === authorTrim)
          );
          if (match?.id) excludeId = match.id;
        }
        const popupRecipients = await getCommentPopupRecipientIds(excludeId);
        for (const userId of popupRecipients) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: "comment",
            payload: commentPayload,
            target_type: "technician",
            target_slug: userId,
          }).then(({ error: notifErr }) => {
            if (notifErr) console.error("[API] Erro ao criar notificação de comentário (popup full_access):", notifErr);
          });
        }
      }
      // Comentário do admin → notificar o mecânico responsável do veículo; se não houver, notificar todos os técnicos
      if (isAdminComment) {
        const enabledTechnicianIds = await getTechnicianRecipientIdsForSystemType("comment");
        let technicianIds: string[] = [];
        const assignedId = (so as { assigned_technician?: string | null }).assigned_technician;
        if (assignedId && typeof assignedId === "string" && assignedId.trim()) {
          const { data: techUser } = await supabaseAdmin
            .from("workshop_system_users")
            .select("id")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("id", assignedId.trim())
            .eq("is_technician", true)
            .maybeSingle();
          if (techUser && enabledTechnicianIds.includes(techUser.id)) technicianIds = [techUser.id];
        }
        if (technicianIds.length === 0) technicianIds = enabledTechnicianIds;
        for (const techId of technicianIds) {
          await supabaseAdmin.from("notifications").insert({
            workshop_id: WORKSHOP_ID,
            type: "comment",
            payload: commentPayload,
            target_type: "technician",
            target_slug: techId,
          }).then(({ error: notifErr }) => { if (notifErr) console.error("[API] Erro ao criar notificação de comentário (técnico):", notifErr); });
        }
      }

      return res.status(201).json(createdComment);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/comments:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/service-orders/:id/comments/read", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const serviceOrderId = String(req.params.id || "").trim();
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da ordem de serviço é obrigatório." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }

      const now = new Date().toISOString();
      const { error } = await supabaseAdmin.from("service_order_comment_reads").upsert(
        {
          workshop_id: WORKSHOP_ID,
          service_order_id: serviceOrderId,
          reader_key: actor.readerKey,
          last_read_at: now,
          updated_at: now,
        },
        { onConflict: "workshop_id,service_order_id,reader_key" }
      );
      if (error) {
        console.error("[API] POST comments/read:", error);
        return res.status(500).json({ error: error.message });
      }

      // Também grava recibo por mensagem (exceto as próprias).
      const { data: comments } = await supabaseAdmin
        .from("service_order_comments")
        .select("id, author_display_name, author_key")
        .eq("service_order_id", serviceOrderId);

      const ownNames = new Set<string>();
      const pushOwn = (n: string) => {
        const t = normalizeCommentPersonName(n);
        if (t) ownNames.add(t);
      };
      if (actor.kind === "admin") {
        pushOwn("Rei do ABS");
        pushOwn("Gerência");
        pushOwn(actor.name);
      } else {
        pushOwn(actor.name);
        if (actor.userId) {
          const { data: urow } = await supabaseAdmin
            .from("workshop_system_users")
            .select("username, display_name")
            .eq("id", actor.userId)
            .eq("workshop_id", WORKSHOP_ID)
            .maybeSingle();
          if (urow) {
            pushOwn(String(urow.username || ""));
            pushOwn(String(urow.display_name || ""));
          }
        }
      }
      const isOwnAuthor = (author: string, authorKey?: string | null) => {
        if (authorKey && authorKey === actor.readerKey) return true;
        const a = normalizeCommentPersonName(author);
        if (!a) return false;
        if (ownNames.has(a)) return true;
        if (actor.kind === "admin" && /rei\s*do\s*abs/i.test(author)) return true;
        return false;
      };

      const viewRows = (comments ?? [])
        .filter(
          (c: { author_display_name?: string; author_key?: string | null }) =>
            !isOwnAuthor(String(c.author_display_name || ""), c.author_key ?? null)
        )
        .map((c: { id: string }) => ({
          comment_id: c.id,
          workshop_id: WORKSHOP_ID,
          reader_key: actor.readerKey,
          reader_display_name: actor.name,
          viewed_at: now,
        }));

      if (viewRows.length > 0) {
        const { error: viewsErr } = await supabaseAdmin
          .from("service_order_comment_views")
          .upsert(viewRows, { onConflict: "comment_id,reader_key" });
        if (viewsErr) {
          if (
            !/does not exist|schema cache|Could not find the table/i.test(
              String(viewsErr.message || "")
            )
          ) {
            console.error("[API] POST comments/read views:", viewsErr);
          }
        }
      }

      return res.json({ ok: true, lastReadAt: now });
    } catch (err: any) {
      console.error("[API] POST /api/service-orders/:id/comments/read:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Marca uma mensagem específica como visualizada. */
  app.post("/api/service-orders/:id/comments/:commentId/view", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const serviceOrderId = String(req.params.id || "").trim();
      const commentId = String(req.params.commentId || "").trim();
      if (!serviceOrderId || !commentId) {
        return res.status(400).json({ error: "IDs obrigatórios." });
      }

      const { data: comment, error: commentErr } = await supabaseAdmin
        .from("service_order_comments")
        .select("id, service_order_id, author_display_name, author_key")
        .eq("id", commentId)
        .eq("service_order_id", serviceOrderId)
        .maybeSingle();
      if (commentErr || !comment) {
        return res.status(404).json({ error: "Comentário não encontrado." });
      }

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!so) return res.status(404).json({ error: "Ordem de serviço não encontrada." });

      // Autor não marca a própria mensagem (nem gera badge/recibo para si).
      const commentAuthorKey =
        (comment as { author_key?: string | null }).author_key ?? null;
      const commentAuthorName = String(
        (comment as { author_display_name?: string }).author_display_name || ""
      );
      if (commentAuthorKey && commentAuthorKey === actor.readerKey) {
        return res.json({ ok: true, skippedOwn: true });
      }
      if (
        !commentAuthorKey &&
        normalizeCommentPersonName(commentAuthorName) ===
          normalizeCommentPersonName(actor.name)
      ) {
        return res.json({ ok: true, skippedOwn: true });
      }

      const now = new Date().toISOString();
      const { data: viewRow, error } = await supabaseAdmin
        .from("service_order_comment_views")
        .upsert(
          {
            comment_id: commentId,
            workshop_id: WORKSHOP_ID,
            reader_key: actor.readerKey,
            reader_display_name: actor.name,
            viewed_at: now,
          },
          { onConflict: "comment_id,reader_key" }
        )
        .select("comment_id, reader_key, reader_display_name, viewed_at")
        .single();

      if (error) {
        console.error("[API] POST comment view:", error);
        return res.status(500).json({ error: error.message });
      }

      // Atualiza watermark se não houver mais não-lidas para este leitor.
      await supabaseAdmin.from("service_order_comment_reads").upsert(
        {
          workshop_id: WORKSHOP_ID,
          service_order_id: serviceOrderId,
          reader_key: actor.readerKey,
          last_read_at: now,
          updated_at: now,
        },
        { onConflict: "workshop_id,service_order_id,reader_key" }
      );

      return res.json({
        ok: true,
        view: viewRow,
      });
    } catch (err: any) {
      console.error("[API] POST comment/:commentId/view:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Toggle reação emoji (adiciona se não existe; remove se já existe). */
  app.post("/api/service-orders/:id/comments/:commentId/reactions", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const serviceOrderId = String(req.params.id || "").trim();
      const commentId = String(req.params.commentId || "").trim();
      const emoji = String((req.body as { emoji?: unknown })?.emoji || "").trim();
      const allowed = new Set(["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "✅"]);
      if (!serviceOrderId || !commentId || !emoji || !allowed.has(emoji)) {
        return res.status(400).json({ error: "Emoji inválido." });
      }

      const { data: comment } = await supabaseAdmin
        .from("service_order_comments")
        .select("id")
        .eq("id", commentId)
        .eq("service_order_id", serviceOrderId)
        .maybeSingle();
      if (!comment) return res.status(404).json({ error: "Comentário não encontrado." });

      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (!so) return res.status(404).json({ error: "Ordem de serviço não encontrada." });

      const { data: existing } = await supabaseAdmin
        .from("service_order_comment_reactions")
        .select("id")
        .eq("comment_id", commentId)
        .eq("reactor_key", actor.readerKey)
        .eq("emoji", emoji)
        .maybeSingle();

      if (existing?.id) {
        await supabaseAdmin
          .from("service_order_comment_reactions")
          .delete()
          .eq("id", existing.id);
        return res.json({ ok: true, removed: true, emoji });
      }

      const { data: row, error } = await supabaseAdmin
        .from("service_order_comment_reactions")
        .insert({
          comment_id: commentId,
          workshop_id: WORKSHOP_ID,
          reactor_key: actor.readerKey,
          reactor_display_name: actor.name,
          emoji,
        })
        .select("id, reactor_key, reactor_display_name, emoji, created_at")
        .single();
      if (error) {
        console.error("[API] POST comment reaction:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true, removed: false, reaction: row });
    } catch (err: any) {
      console.error("[API] POST comment/:commentId/reactions:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/service-orders/:id/comments/:commentId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id: serviceOrderId, commentId } = req.params;
      if (!serviceOrderId || !commentId) {
        return res.status(400).json({ error: "ID da ordem de serviço e do comentário são obrigatórios." });
      }
      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (commentsFamilyEnforced()) {
        const session = await commentSession(req);
        if (!session.ok) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
        const { data: existing } = await supabaseAdmin
          .from("service_order_comments")
          .select("id, author_key, author_display_name")
          .eq("id", commentId)
          .eq("service_order_id", serviceOrderId)
          .maybeSingle();
        if (!existing) {
          return res.status(404).json({ error: "Comentário não encontrado." });
        }
        if (!commentBelongsToSession(session, existing)) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
      }
      const { error } = await supabaseAdmin
        .from("service_order_comments")
        .delete()
        .eq("id", commentId)
        .eq("service_order_id", serviceOrderId);
      if (error) {
        console.error("[API] Erro ao excluir comentário:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/service-orders/:id/comments/:commentId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/service-orders/:id/comments/:commentId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id: serviceOrderId, commentId } = req.params;
      const { text } = req.body ?? {};
      if (!serviceOrderId || !commentId) {
        return res.status(400).json({ error: "ID da ordem de serviço e do comentário são obrigatórios." });
      }
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Campo text é obrigatório." });
      }
      const { data: so } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!so) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (commentsFamilyEnforced()) {
        const session = await commentSession(req);
        if (!session.ok) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
        const { data: existing } = await supabaseAdmin
          .from("service_order_comments")
          .select("id, author_key, author_display_name")
          .eq("id", commentId)
          .eq("service_order_id", serviceOrderId)
          .maybeSingle();
        if (!existing) {
          return res.status(404).json({ error: "Comentário não encontrado." });
        }
        if (!commentBelongsToSession(session, existing)) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
      }
      const { data, error } = await supabaseAdmin
        .from("service_order_comments")
        .update({ text: text.trim(), updated_at: new Date().toISOString() })
        .eq("id", commentId)
        .eq("service_order_id", serviceOrderId)
        .select("id, author_display_name, text, created_at, author_photo_url, updated_at")
        .single();
      if (error) {
        console.error("[API] Erro ao atualizar comentário:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PATCH /api/service-orders/:id/comments/:commentId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- CENTRAL DE NOTIFICAÇÕES -----------------
  // O destinatário sai da sessão. for/slug do cliente não escolhem outra pessoa.
  function denyNotification(res: express.Response) {
    return res.status(403).json({
      error: "Sem permissão para esta operação.",
      code: "permission_denied",
    });
  }

  function applyNotificationScope(query: any, scope: NotificationScope): any {
    if (scope.kind === "workshop") return query;
    if (scope.kind === "admin") return query.or("target_type.eq.admin,target_type.is.null");
    return query.in("target_type", ["technician", "user"]).eq("target_slug", scope.userId);
  }

  async function resolveNotificationScope(
    req: express.Request,
    requestedFor: unknown,
    requestedSlug: unknown
  ): Promise<NotificationScope | null> {
    const actor = await loadWorkshopSettingsActor(req);
    if (actor.load !== "ok" || (actor.role !== "admin" && actor.role !== "user")) return null;
    return notificationScope({
      role: actor.role,
      userId: actor.userId,
      fullAccess: actor.permissions?.full_access === true,
      requestedFor,
      requestedSlug,
    });
  }

  app.post("/api/notifications", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await loadWorkshopSettingsActor(req);
      const privileged =
        actor.load === "ok" && (actor.role === "admin" || actor.permissions?.full_access === true);
      if (!privileged) return denyNotification(res);
      const { type, payload, targetType, targetSlug } = req.body || {};
      if (typeof type !== "string" || !type.trim()) {
        return res.status(400).json({ error: "Campo type é obrigatório." });
      }
      const target_type = targetType === "technician" && typeof targetSlug === "string" && targetSlug.trim() ? "technician" : "admin";
      const target_slug = target_type === "technician" ? targetSlug.trim() : null;
      const { data, error } = await supabaseAdmin
        .from("notifications")
        .insert({
          workshop_id: WORKSHOP_ID,
          type: type.trim(),
          payload: payload && typeof payload === "object" ? payload : {},
          target_type,
          target_slug,
        })
        .select("id, type, payload, read_at, created_at")
        .single();
      if (error) {
        console.error("[API] Erro ao criar notificação:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/notifications:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/notifications", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = await resolveNotificationScope(req, req.query.for, req.query.slug);
      if (!scope) return denyNotification(res);
      const limit = Math.min(Number(req.query.limit) || 50, 100);
      const since = req.query.since as string | undefined;

      let query = supabaseAdmin
        .from("notifications")
        .select("id, type, payload, read_at, created_at, target_type, target_slug")
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false })
        .limit(limit);
      query = applyNotificationScope(query, scope);
      if (since) {
        query = query.gt("created_at", since);
      }
      const { data, error } = await query;
      if (error) {
        console.error("[API] Erro em GET /api/notifications:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/notifications:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/notifications/unread-count", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = await resolveNotificationScope(req, req.query.for, req.query.slug);
      if (!scope) return denyNotification(res);
      let query = supabaseAdmin
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("workshop_id", WORKSHOP_ID)
        .is("read_at", null);
      query = applyNotificationScope(query, scope);
      const { count, error } = await query;
      if (error) {
        console.error("[API] Erro em GET /api/notifications/unread-count:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json({ count: count ?? 0 });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/notifications/unread-count:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = await resolveNotificationScope(req, req.query.for, req.query.slug);
      if (!scope) return denyNotification(res);
      const { id } = req.params;
      let updateQuery = supabaseAdmin
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      updateQuery = applyNotificationScope(updateQuery, scope);
      const { data, error } = await updateQuery.select("id");
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      if (!data || data.length === 0) {
        return res.status(404).json({ error: "Notificação não encontrada." });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em PATCH /api/notifications/:id/read:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/notifications/read-all", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const rawFor = req.body?.for ?? req.query.for;
      const rawSlug = req.body?.slug ?? req.query.slug;
      const scope = await resolveNotificationScope(req, rawFor, rawSlug);
      if (!scope) return denyNotification(res);
      let updateQuery = supabaseAdmin
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("workshop_id", WORKSHOP_ID)
        .is("read_at", null);
      updateQuery = applyNotificationScope(updateQuery, scope);
      const { error } = await updateQuery;
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em POST /api/notifications/read-all:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/notifications", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = await resolveNotificationScope(req, req.query.for, req.query.slug);
      if (!scope) return denyNotification(res);
      let query = supabaseAdmin.from("notifications").delete().eq("workshop_id", WORKSHOP_ID);
      query = applyNotificationScope(query, scope);
      const { error } = await query;
      if (error) {
        console.error("[API] Erro em DELETE /api/notifications:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/notifications:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- LEMBRETES (PÁTIO / LABORATÓRIO — compartilhados na oficina) -----------------
  function mapWorkshopReminderRow(row: {
    id: string;
    text: string;
    done: boolean;
    created_by: string | null;
    created_at: string;
  }) {
    return {
      id: row.id,
      text: row.text,
      done: row.done,
      createdAt: row.created_at,
      createdBy: row.created_by ?? "",
    };
  }

  app.get("/api/workshop-reminders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = String(req.query.scope ?? "").trim();
      if (scope !== "vehicle" && scope !== "module") {
        return res.status(400).json({ error: "Parâmetro scope deve ser vehicle ou module." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_reminders")
        .select("id, text, done, created_by, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("scope", scope)
        .order("created_at", { ascending: false });
      if (error) {
        console.error("[API] GET /api/workshop-reminders:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json((data ?? []).map(mapWorkshopReminderRow));
    } catch (err: any) {
      console.error("[API] GET /api/workshop-reminders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-reminders", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const scope = String(req.body?.scope ?? "").trim();
      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const createdBy =
        typeof req.body?.createdBy === "string" ? req.body.createdBy.trim() : "";
      if (scope !== "vehicle" && scope !== "module") {
        return res.status(400).json({ error: "scope deve ser vehicle ou module." });
      }
      if (!text) {
        return res.status(400).json({ error: "Texto do lembrete é obrigatório." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_reminders")
        .insert({
          workshop_id: WORKSHOP_ID,
          scope,
          text,
          done: false,
          created_by: createdBy || "Oficina",
        })
        .select("id, text, done, created_by, created_at")
        .single();
      if (error) {
        console.error("[API] POST /api/workshop-reminders:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(mapWorkshopReminderRow(data as any));
    } catch (err: any) {
      console.error("[API] POST /api/workshop-reminders:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.patch("/api/workshop-reminders/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const scope = String(req.body?.scope ?? "").trim();
      if (scope !== "vehicle" && scope !== "module") {
        return res.status(400).json({ error: "scope deve ser vehicle ou module." });
      }
      const hasText = typeof req.body?.text === "string";
      const hasDone = typeof req.body?.done === "boolean";
      if (!hasText && !hasDone) {
        return res.status(400).json({ error: "Informe text e/ou done." });
      }
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (hasText) {
        const t = String(req.body.text).trim();
        if (!t) {
          return res.status(400).json({ error: "Texto não pode ser vazio." });
        }
        updates.text = t;
      }
      if (hasDone) {
        updates.done = req.body.done;
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_reminders")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .eq("scope", scope)
        .select("id, text, done, created_by, created_at")
        .maybeSingle();
      if (error) {
        console.error("[API] PATCH /api/workshop-reminders/:id:", error);
        return res.status(500).json({ error: error.message });
      }
      if (!data) {
        return res.status(404).json({ error: "Lembrete não encontrado." });
      }
      return res.json(mapWorkshopReminderRow(data as any));
    } catch (err: any) {
      console.error("[API] PATCH /api/workshop-reminders/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-reminders/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const scope = String(req.query.scope ?? "").trim();
      if (scope !== "vehicle" && scope !== "module") {
        return res.status(400).json({ error: "Parâmetro scope deve ser vehicle ou module." });
      }
      const { error } = await supabaseAdmin
        .from("workshop_reminders")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .eq("scope", scope);
      if (error) {
        console.error("[API] DELETE /api/workshop-reminders/:id:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE /api/workshop-reminders/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- SUPORTE / BUGS (chat estilo WhatsApp) -----------------
  const SUPPORT_AUTHOR_PALETTE = [
    "#0EA5E9",
    "#8B5CF6",
    "#F59E0B",
    "#EC4899",
    "#14B8A6",
    "#F97316",
    "#6366F1",
    "#84CC16",
    "#EF4444",
    "#06B6D4",
  ];

  const SUPPORT_ACCENT_HEX: Record<string, string> = {
    blue: "#2563EB",
    emerald: "#059669",
    violet: "#7C3AED",
    amber: "#D97706",
    rose: "#E11D48",
    cyan: "#0891B2",
    orange: "#EA580C",
    zinc: "#52525B",
  };

  function supportColorFromKey(key: string): string {
    let h = 0;
    const s = String(key || "x");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return SUPPORT_AUTHOR_PALETTE[h % SUPPORT_AUTHOR_PALETTE.length];
  }

  function normalizeSupportHexColor(value: unknown, fallbackKey: string): string {
    const raw = typeof value === "string" ? value.trim() : "";
    if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw;
    const named = SUPPORT_ACCENT_HEX[raw.toLowerCase()];
    if (named) return named;
    return supportColorFromKey(fallbackKey);
  }

  type SupportActor = {
    kind: "admin" | "user";
    userId: string | null;
    name: string;
    color: string;
    photoUrl: string | null;
    readerKey: string;
    canDelete: boolean;
    canReply: boolean;
    /** Admin ou usuário com full_access — badge só some ao marcar como lida. */
    requiresExplicitRead: boolean;
  };

  async function resolveSupportActor(req: express.Request): Promise<SupportActor | null> {
    const auth = (req as unknown as { auth?: SessionPayload }).auth;
    if (!auth) return null;
    if (auth.r === "admin") {
      return {
        kind: "admin",
        userId: null,
        name: "Gerência",
        color: "#16A34A",
        photoUrl: null,
        readerKey: "admin",
        canDelete: true,
        canReply: true,
        requiresExplicitRead: true,
      };
    }
    if (auth.r !== "user" || !auth.u || !supabaseAdmin || !WORKSHOP_ID) return null;
    const { data, error } = await supabaseAdmin
      .from("workshop_system_users")
      .select("id, username, display_name, accent_color, photo_url, permissions")
      .eq("id", auth.u)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (error || !data) return null;
    const perms = (data.permissions as Record<string, boolean> | null) || {};
    const full = !!perms.full_access;
    const name =
      String(data.display_name || data.username || auth.n || "Usuário").trim() || "Usuário";
    return {
      kind: "user",
      userId: data.id,
      name,
      color: normalizeSupportHexColor(data.accent_color, data.id),
      photoUrl: typeof data.photo_url === "string" && data.photo_url.trim() ? data.photo_url.trim() : null,
      readerKey: data.id,
      canDelete: full,
      canReply: full,
      requiresExplicitRead: full,
    };
  }

  function mapSupportMessageRow(row: {
    id: string;
    body: string;
    author_kind: string;
    author_user_id: string | null;
    author_name: string;
    author_color: string;
    author_photo_url: string | null;
    is_staff_reply: boolean;
    created_at: string;
  }) {
    return {
      id: row.id,
      body: row.body,
      authorKind: row.author_kind === "admin" ? "admin" : "user",
      authorUserId: row.author_user_id,
      authorName: row.author_name || "Usuário",
      authorColor: normalizeSupportHexColor(row.author_color, row.author_user_id || row.author_name || row.id),
      authorPhotoUrl: row.author_photo_url,
      isStaffReply: !!row.is_staff_reply,
      createdAt: row.created_at,
    };
  }

  app.get("/api/support/messages", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const limitRaw = Number(req.query.limit ?? 200);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 500) : 200;

      const { data, error } = await supabaseAdmin
        .from("workshop_support_messages")
        .select(
          "id, body, author_kind, author_user_id, author_name, author_color, author_photo_url, is_staff_reply, created_at"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: true })
        .limit(limit);

      if (error) {
        console.error("[API] GET /api/support/messages:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.json({
        messages: (data ?? []).map((row) => mapSupportMessageRow(row as any)),
        me: {
          readerKey: actor.readerKey,
          name: actor.name,
          color: actor.color,
          photoUrl: actor.photoUrl,
          canDelete: actor.canDelete,
          canReply: actor.canReply,
        },
      });
    } catch (err: any) {
      console.error("[API] GET /api/support/messages:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/support/unread-count", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const { data: readRow } = await supabaseAdmin
        .from("workshop_support_reads")
        .select("last_read_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("reader_key", actor.readerKey)
        .maybeSingle();

      const lastReadAt =
        typeof readRow?.last_read_at === "string" && readRow.last_read_at
          ? readRow.last_read_at
          : "1970-01-01T00:00:00.000Z";

      let query = supabaseAdmin
        .from("workshop_support_messages")
        .select("id", { count: "exact", head: true })
        .eq("workshop_id", WORKSHOP_ID)
        .gt("created_at", lastReadAt);

      if (actor.kind === "admin") {
        query = query.neq("author_kind", "admin");
      } else if (actor.userId) {
        query = query.or(`author_user_id.is.null,author_user_id.neq.${actor.userId}`);
      }

      const { count, error } = await query;
      if (error) {
        console.error("[API] GET /api/support/unread-count:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json({ count: count ?? 0 });
    } catch (err: any) {
      console.error("[API] GET /api/support/unread-count:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/support/read", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const now = new Date().toISOString();
      const { error } = await supabaseAdmin.from("workshop_support_reads").upsert(
        {
          workshop_id: WORKSHOP_ID,
          reader_key: actor.readerKey,
          last_read_at: now,
        },
        { onConflict: "workshop_id,reader_key" }
      );
      if (error) {
        console.error("[API] POST /api/support/read:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true, lastReadAt: now });
    } catch (err: any) {
      console.error("[API] POST /api/support/read:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/support/messages", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });

      const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
      if (!body) {
        return res.status(400).json({ error: "Escreva a mensagem." });
      }
      if (body.length > 4000) {
        return res.status(400).json({ error: "Mensagem muito longa (máx. 4000 caracteres)." });
      }

      // Acesso total / gerência: resposta da equipe. Demais: registro de bug.
      const isStaffReply = actor.canReply;

      const { data, error } = await supabaseAdmin
        .from("workshop_support_messages")
        .insert({
          workshop_id: WORKSHOP_ID,
          body,
          author_kind: actor.kind,
          author_user_id: actor.userId,
          author_name: actor.name,
          author_color: actor.color,
          author_photo_url: actor.photoUrl,
          is_staff_reply: isStaffReply,
        })
        .select(
          "id, body, author_kind, author_user_id, author_name, author_color, author_photo_url, is_staff_reply, created_at"
        )
        .single();

      if (error) {
        console.error("[API] POST /api/support/messages:", error);
        return res.status(500).json({ error: error.message });
      }

      // Quem envia já “leu” até esta mensagem.
      await supabaseAdmin.from("workshop_support_reads").upsert(
        {
          workshop_id: WORKSHOP_ID,
          reader_key: actor.readerKey,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: "workshop_id,reader_key" }
      );

      return res.status(201).json(mapSupportMessageRow(data as any));
    } catch (err: any) {
      console.error("[API] POST /api/support/messages:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/support/messages/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const actor = await resolveSupportActor(req);
      if (!actor) return res.status(401).json({ error: "Sessão inválida." });
      if (!actor.canDelete) {
        return res.status(403).json({ error: "Somente quem tem acesso total pode apagar registros." });
      }

      const { id } = req.params;
      const { data, error } = await supabaseAdmin
        .from("workshop_support_messages")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id");

      if (error) {
        console.error("[API] DELETE /api/support/messages/:id:", error);
        return res.status(500).json({ error: error.message });
      }
      if (!data?.length) {
        return res.status(404).json({ error: "Mensagem não encontrada." });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE /api/support/messages/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- SERVIÇOS DA OFICINA (para orçamentos) -----------------
  app.get("/api/workshop-services", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_services")
        .select("id, name, category, labor_hours, sort_order, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: true })
        .order("category", { ascending: true })
        .order("name", { ascending: true });

      if (error) {
        console.error("[API] Erro ao listar serviços da oficina:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-services:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-services", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { name, category, labor_hours } = req.body;
      const trimmed = typeof name === "string" ? name.trim() : "";
      const categoryTrimmed = typeof category === "string" ? category.trim() : "";
      const hasLaborHours = labor_hours !== undefined && labor_hours !== null && labor_hours !== "";
      const laborHoursNumber = hasLaborHours ? Number(labor_hours) : null;

      if (!trimmed) {
        return res.status(400).json({ error: "Nome do serviço é obrigatório." });
      }
      if (!categoryTrimmed) {
        return res.status(400).json({ error: "Categoria do serviço é obrigatória." });
      }
      if (hasLaborHours && (!Number.isFinite(laborHoursNumber) || laborHoursNumber! <= 0)) {
        return res.status(400).json({ error: "Horas de serviço inválidas." });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_services")
        .insert({
          workshop_id: WORKSHOP_ID,
          name: trimmed,
          category: categoryTrimmed,
          labor_hours: laborHoursNumber,
          sort_order: 0,
        })
        .select("id, name, category, labor_hours, sort_order, created_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe um serviço com este nome." });
        }
        console.error("[API] Erro ao criar serviço:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-services:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-services/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;
      const { name, category, labor_hours } = req.body;
      const trimmed = typeof name === "string" ? name.trim() : "";
      const categoryTrimmed = typeof category === "string" ? category.trim() : "";
      const hasLaborHours = labor_hours !== undefined && labor_hours !== null && labor_hours !== "";
      const laborHoursNumber = hasLaborHours ? Number(labor_hours) : null;

      if (!trimmed) {
        return res.status(400).json({ error: "Nome do serviço é obrigatório." });
      }
      if (!categoryTrimmed) {
        return res.status(400).json({ error: "Categoria do serviço é obrigatória." });
      }
      if (hasLaborHours && (!Number.isFinite(laborHoursNumber) || laborHoursNumber! <= 0)) {
        return res.status(400).json({ error: "Horas de serviço inválidas." });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_services")
        .update({ name: trimmed, category: categoryTrimmed, labor_hours: laborHoursNumber })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id, name, category, labor_hours, sort_order, created_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe um serviço com este nome." });
        }
        console.error("[API] Erro ao atualizar serviço:", error);
        return res.status(500).json({ error: error.message });
      }

      if (!data) {
        return res.status(404).json({ error: "Serviço não encontrado." });
      }

      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop-services/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-services/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;

      const { error } = await supabaseAdmin
        .from("workshop_services")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] Erro ao excluir serviço:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-services/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Mapa part_id -> lista de category_id (estoque). */
  async function loadWorkshopPartCategoryMap(partIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (!supabaseAdmin || partIds.length === 0) return map;
    const { data, error } = await supabaseAdmin
      .from("workshop_part_category_members")
      .select("part_id, category_id")
      .in("part_id", partIds);
    if (error) {
      console.error("[API] Erro ao carregar categorias das peças:", error);
      return map;
    }
    for (const row of data ?? []) {
      const pid = row.part_id as string;
      const cid = row.category_id as string;
      const arr = map.get(pid) ?? [];
      arr.push(cid);
      map.set(pid, arr);
    }
    return map;
  }

  function workshopPartsWithCategories(
    rows: Record<string, unknown>[],
    catMap: Map<string, string[]>
  ) {
    return rows.map((p) => ({
      ...p,
      category_ids: catMap.get(p.id as string) ?? [],
    }));
  }

  const WORKSHOP_PART_SELECT_CORE =
    "id, name, brand, unit_price, stock_qty, photo_url, sort_order, created_at, " +
    "original_code, numeric_code, location, application_similar, notes, " +
    "description, model, content_qty, content_unit, characteristics, storage_site, " +
    "ncm_code, unit_of_measure, min_stock_qty, max_stock_qty, fiscal_origin, " +
    "premium_amount, commission_pct, default_profit_pct, km_limit, validity_months, " +
    "unit_cost, fiscal_extra, primary_category_id";

  const WORKSHOP_PART_SELECT_WITH_BARCODE =
    "id, name, brand, unit_price, stock_qty, photo_url, sort_order, created_at, " +
    "original_code, numeric_code, barcode, location, application_similar, notes, " +
    "description, model, content_qty, content_unit, characteristics, storage_site, " +
    "ncm_code, unit_of_measure, min_stock_qty, max_stock_qty, fiscal_origin, " +
    "premium_amount, commission_pct, default_profit_pct, km_limit, validity_months, " +
    "unit_cost, fiscal_extra, primary_category_id";

  /** null = ainda não detectado; true/false após probe ou erro. */
  let workshopPartsHasBarcodeColumn: boolean | null = null;

  function isMissingDbColumnError(message: string | undefined, column: string): boolean {
    const m = String(message || "");
    return (
      new RegExp(`column[^\\n]*${column}[^\\n]*does not exist`, "i").test(m) ||
      new RegExp(`${column}[^\\n]*does not exist`, "i").test(m) ||
      new RegExp(`could not find[^\\n]*column[^\\n]*${column}`, "i").test(m) ||
      new RegExp(`Could not find the '${column}' column`, "i").test(m)
    );
  }

  function workshopPartSelect(): string {
    return workshopPartsHasBarcodeColumn === false
      ? WORKSHOP_PART_SELECT_CORE
      : WORKSHOP_PART_SELECT_WITH_BARCODE;
  }

  async function ensureWorkshopPartBarcodeCapability(): Promise<boolean> {
    if (workshopPartsHasBarcodeColumn != null) return workshopPartsHasBarcodeColumn;
    if (!supabaseAdmin) {
      workshopPartsHasBarcodeColumn = false;
      return false;
    }
    const { error } = await supabaseAdmin.from("workshop_parts").select("id, barcode").limit(1);
    if (error && isMissingDbColumnError(error.message, "barcode")) {
      workshopPartsHasBarcodeColumn = false;
      console.warn(
        "[API] Coluna workshop_parts.barcode ausente. " +
          "Aplique supabase/migrations/20260904150802_workshop_part_stock_movements.sql. " +
          "Enquanto isso, o estoque funciona sem código de barras (busca por original/numérico)."
      );
      return false;
    }
    // Outros erros (rede/RLS) não marcam a coluna como ausente — tentamos o SELECT completo.
    if (!error) workshopPartsHasBarcodeColumn = true;
    return workshopPartsHasBarcodeColumn !== false;
  }

  function stripUnsupportedWorkshopPartPatch(patch: Record<string, unknown>): Record<string, unknown> {
    if (workshopPartsHasBarcodeColumn !== false) return patch;
    if (!("barcode" in patch)) return patch;
    const next = { ...patch };
    delete next.barcode;
    return next;
  }

  function markWorkshopPartBarcodeMissingFromError(message: string | undefined): boolean {
    if (!isMissingDbColumnError(message, "barcode")) return false;
    workshopPartsHasBarcodeColumn = false;
    return true;
  }

  // Compat removida: use workshopPartSelect() / ensureWorkshopPartBarcodeCapability().

  function parseOptionalText(v: unknown): string | null {
    if (v === undefined || v === null) return null;
    const s = String(v).trim();
    return s || null;
  }

  function parseWorkshopPartBody(body: Record<string, unknown>, forCreate: boolean) {
    const errors: string[] = [];
    const patch: Record<string, unknown> = {};

    if (forCreate || body.name !== undefined) {
      const trimmed = typeof body.name === "string" ? body.name.trim() : "";
      if (!trimmed) errors.push("Nome da peça é obrigatório.");
      else patch.name = trimmed;
    }

    const numFields: { key: string; min?: number }[] = [
      { key: "unit_price", min: 0 },
      { key: "stock_qty", min: 0 },
      { key: "min_stock_qty", min: 0 },
      { key: "premium_amount", min: 0 },
      { key: "commission_pct", min: 0 },
      { key: "default_profit_pct", min: 0 },
      { key: "unit_cost", min: 0 },
    ];
    for (const { key, min = 0 } of numFields) {
      if (body[key] === undefined) continue;
      const n = Number(body[key]);
      if (!Number.isFinite(n) || n < min) errors.push(`${key} inválido.`);
      else patch[key] = n;
    }

    if (body.max_stock_qty !== undefined) {
      if (body.max_stock_qty === null || body.max_stock_qty === "") {
        patch.max_stock_qty = null;
      } else {
        const n = Number(body.max_stock_qty);
        if (!Number.isFinite(n) || n < 0) errors.push("max_stock_qty inválido.");
        else patch.max_stock_qty = n;
      }
    }

    if (body.km_limit !== undefined) {
      if (body.km_limit === null || body.km_limit === "") patch.km_limit = null;
      else {
        const n = Number(body.km_limit);
        if (!Number.isFinite(n) || n < 0) errors.push("km_limit inválido.");
        else patch.km_limit = n;
      }
    }

    if (body.validity_months !== undefined) {
      if (body.validity_months === null || body.validity_months === "") patch.validity_months = null;
      else {
        const n = Math.round(Number(body.validity_months));
        if (!Number.isFinite(n) || n < 0) errors.push("validity_months inválido.");
        else patch.validity_months = n;
      }
    }

    const textFields = [
      "brand",
      "original_code",
      "numeric_code",
      "barcode",
      "location",
      "application_similar",
      "notes",
      "description",
      "model",
      "content_unit",
      "characteristics",
      "ncm_code",
      "unit_of_measure",
      "fiscal_origin",
    ] as const;
    for (const key of textFields) {
      if (body[key] !== undefined) patch[key] = parseOptionalText(body[key]) ?? (key === "unit_of_measure" ? "UN" : key === "fiscal_origin" ? "0" : null);
    }

    if (body.storage_site !== undefined) {
      const site = String(body.storage_site ?? "").trim().toLowerCase();
      if (site === "deposito" || site === "oficina") patch.storage_site = site;
      else if (site === "") patch.storage_site = "oficina";
      else errors.push("storage_site inválido (use oficina ou deposito).");
    }

    if (body.content_qty !== undefined) {
      if (body.content_qty === null || body.content_qty === "") patch.content_qty = null;
      else {
        const n = Number(body.content_qty);
        if (!Number.isFinite(n) || n < 0) errors.push("content_qty inválido.");
        else patch.content_qty = n;
      }
    }

    if (body.primary_category_id !== undefined) {
      patch.primary_category_id =
        body.primary_category_id === null || body.primary_category_id === ""
          ? null
          : String(body.primary_category_id);
    }

    if (body.photo_url !== undefined) {
      patch.photo_url = parseOptionalText(body.photo_url);
    }

    if (body.fiscal_extra !== undefined) {
      const fe = body.fiscal_extra;
      patch.fiscal_extra =
        fe && typeof fe === "object" && !Array.isArray(fe) ? fe : {};
    }

    if (forCreate) {
      if (patch.unit_price === undefined) patch.unit_price = 0;
      if (patch.stock_qty === undefined) patch.stock_qty = 0;
      if (patch.min_stock_qty === undefined) patch.min_stock_qty = 0;
      if (patch.unit_cost === undefined) patch.unit_cost = 0;
      if (patch.unit_of_measure === undefined) patch.unit_of_measure = "UN";
      if (patch.fiscal_origin === undefined) patch.fiscal_origin = "0";
      if (patch.fiscal_extra === undefined) patch.fiscal_extra = {};
      if (patch.storage_site === undefined) patch.storage_site = "oficina";
    }

    return { patch, errors };
  }

  const WORKSHOP_PART_PHOTOS_MAX = 8;

  async function loadWorkshopPartPhotosMap(partIds: string[]) {
    const map = new Map<
      string,
      Array<{ id: string; part_id: string; photo_url: string; sort_order: number }>
    >();
    if (!partIds.length || !supabaseAdmin || !WORKSHOP_ID) return map;
    const { data, error } = await supabaseAdmin
      .from("workshop_part_photos")
      .select("id, part_id, photo_url, sort_order")
      .eq("workshop_id", WORKSHOP_ID)
      .in("part_id", partIds)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[API] Erro ao carregar fotos das peças:", error);
      return map;
    }
    for (const row of data ?? []) {
      const pid = row.part_id as string;
      const arr = map.get(pid) ?? [];
      arr.push({
        id: row.id as string,
        part_id: pid,
        photo_url: row.photo_url as string,
        sort_order: Number(row.sort_order ?? 0),
      });
      map.set(pid, arr);
    }
    return map;
  }

  /** `workshop_parts.photo_url` = primeira foto (menor sort_order). */
  async function syncWorkshopPartCoverPhoto(partId: string): Promise<string | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const { data: photos, error } = await supabaseAdmin
      .from("workshop_part_photos")
      .select("photo_url")
      .eq("part_id", partId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(1);
    if (error) {
      console.error("[API] Erro ao sincronizar capa da peça:", error);
      return null;
    }
    const cover =
      photos?.[0]?.photo_url && String(photos[0].photo_url).trim()
        ? String(photos[0].photo_url).trim()
        : null;
    await supabaseAdmin
      .from("workshop_parts")
      .update({ photo_url: cover })
      .eq("id", partId)
      .eq("workshop_id", WORKSHOP_ID);
    return cover;
  }

  async function renumberWorkshopPartPhotoSortOrders(partId: string): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID) return;
    const { data: photos, error } = await supabaseAdmin
      .from("workshop_part_photos")
      .select("id, sort_order")
      .eq("part_id", partId)
      .eq("workshop_id", WORKSHOP_ID)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[API] Erro ao reordenar fotos da peça:", error);
      return;
    }
    for (let i = 0; i < (photos ?? []).length; i++) {
      const row = photos![i];
      if (Number(row.sort_order) !== i) {
        await supabaseAdmin
          .from("workshop_part_photos")
          .update({ sort_order: i })
          .eq("id", row.id as string)
          .eq("workshop_id", WORKSHOP_ID);
      }
    }
  }

  async function respondWorkshopPart(res: any, partRow: Record<string, unknown>) {
    const id = partRow.id as string;
    const [catMap, photosMap] = await Promise.all([
      loadWorkshopPartCategoryMap([id]),
      loadWorkshopPartPhotosMap([id]),
    ]);
    const photos = photosMap.get(id) ?? [];
    const coverFromGallery =
      photos[0]?.photo_url && String(photos[0].photo_url).trim()
        ? String(photos[0].photo_url).trim()
        : null;
    const legacyCover = parseOptionalText(partRow.photo_url);
    return res.json({
      ...partRow,
      photo_url: coverFromGallery ?? legacyCover,
      category_ids: catMap.get(id) ?? [],
      photos,
    });
  }

  // ----------------- ESTOQUE DE PEÇAS (para orçamentos) -----------------
  app.get("/api/workshop-parts/analytics", async (req, res) => {
    try {
      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        const now = new Date();
        const to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const from = new Date(to);
        from.setDate(from.getDate() - 29);
        from.setHours(0, 0, 0, 0);
        return res.json(
          buildWorkshopPartsAnalytics({
            parts: listDevMemoryParts().map((p) => ({
              id: p.id,
              name: p.name,
              original_code: p.original_code,
              created_at: p.created_at,
              stock_qty: p.stock_qty,
              unit_price: p.unit_price,
              unit_cost: p.unit_cost,
              min_stock_qty: p.min_stock_qty,
              unit_of_measure: p.unit_of_measure,
            })),
            categories: [],
            categoryMembers: new Map(),
            budgets: [],
            purchases: [],
            from,
            to,
            periodLabel: "Últimos 30 dias (dev)",
          })
        );
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error: "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const presetRaw = String(req.query.preset || "30d");
      const validPresets = new Set(["7d", "30d", "90d", "month", "year"]);
      const preset = validPresets.has(presetRaw) ? presetRaw : "30d";

      const now = new Date();
      const to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      let from: Date;
      let periodLabel: string;

      if (req.query.from && req.query.to) {
        from = new Date(String(req.query.from));
        const toParam = new Date(String(req.query.to));
        if (!Number.isFinite(from.getTime()) || !Number.isFinite(toParam.getTime())) {
          return res.status(400).json({ error: "Período inválido." });
        }
        to.setTime(toParam.getTime());
        to.setHours(23, 59, 59, 999);
        from.setHours(0, 0, 0, 0);
        periodLabel = "Período personalizado";
      } else if (preset === "7d") {
        from = new Date(to);
        from.setDate(from.getDate() - 6);
        periodLabel = "Últimos 7 dias";
      } else if (preset === "90d") {
        from = new Date(to);
        from.setDate(from.getDate() - 89);
        periodLabel = "Últimos 90 dias";
      } else if (preset === "year") {
        from = new Date(now.getFullYear(), 0, 1);
        periodLabel = `Ano ${now.getFullYear()}`;
      } else if (preset === "month") {
        from = new Date(now.getFullYear(), now.getMonth(), 1);
        periodLabel = "Este mês";
      } else {
        from = new Date(to);
        from.setDate(from.getDate() - 29);
        periodLabel = "Últimos 30 dias";
      }
      from.setHours(0, 0, 0, 0);

      const fromIso = from.toISOString();
      const toIso = to.toISOString();

      const [partsRes, categoriesRes, budgetsCreatedRes, budgetsUpdatedRes] = await Promise.all([
        supabaseAdmin
          .from("workshop_parts")
          .select(
            "id, name, original_code, created_at, stock_qty, unit_price, unit_cost, min_stock_qty, unit_of_measure"
          )
          .eq("workshop_id", WORKSHOP_ID),
        supabaseAdmin
          .from("workshop_part_categories")
          .select("id, name")
          .eq("workshop_id", WORKSHOP_ID),
        supabaseAdmin
          .from("budgets")
          .select("id, created_at, updated_at, parts")
          .eq("workshop_id", WORKSHOP_ID)
          .gte("created_at", fromIso)
          .lte("created_at", toIso),
        supabaseAdmin
          .from("budgets")
          .select("id, created_at, updated_at, parts")
          .eq("workshop_id", WORKSHOP_ID)
          .gte("updated_at", fromIso)
          .lte("updated_at", toIso),
      ]);

      if (partsRes.error) {
        return res.status(500).json({ error: partsRes.error.message });
      }

      const partsList = partsRes.data ?? [];
      const partIds = partsList.map((p: { id: string }) => p.id);
      const catMap = await loadWorkshopPartCategoryMap(partIds);

      const purchasesRes =
        partIds.length > 0
          ? await supabaseAdmin
              .from("workshop_part_purchases")
              .select("id, part_id, quantity, unit_cost, status, created_at")
              .in("part_id", partIds)
              .gte("created_at", fromIso)
              .lte("created_at", toIso)
          : { data: [], error: null };

      const budgetById = new Map<string, Record<string, unknown>>();
      for (const row of budgetsCreatedRes.data ?? []) {
        budgetById.set(row.id as string, row as Record<string, unknown>);
      }
      for (const row of budgetsUpdatedRes.data ?? []) {
        budgetById.set(row.id as string, row as Record<string, unknown>);
      }

      if (purchasesRes.error) {
        return res.status(500).json({ error: purchasesRes.error.message });
      }

      const purchasesFiltered = purchasesRes.data ?? [];

      const analytics = buildWorkshopPartsAnalytics({
        parts: partsList.map((p: Record<string, unknown>) => ({
          id: p.id as string,
          name: String(p.name ?? ""),
          original_code: p.original_code as string | null,
          created_at: String(p.created_at ?? ""),
          stock_qty: Number(p.stock_qty ?? 0),
          unit_price: Number(p.unit_price ?? 0),
          unit_cost: Number(p.unit_cost ?? 0),
          min_stock_qty: Number(p.min_stock_qty ?? 0),
          unit_of_measure: String(p.unit_of_measure ?? "UN"),
          category_ids: catMap.get(p.id as string) ?? [],
        })),
        categories: (categoriesRes.data ?? []).map((c: { id: string; name: string }) => ({
          id: c.id,
          name: c.name,
        })),
        categoryMembers: catMap,
        budgets: [...budgetById.values()].map((b) => ({
          id: b.id as string,
          created_at: String(b.created_at ?? ""),
          updated_at: b.updated_at ? String(b.updated_at) : null,
          parts: b.parts,
        })),
        purchases: purchasesFiltered.map((p: Record<string, unknown>) => ({
          id: p.id as string,
          part_id: p.part_id as string,
          quantity: Number(p.quantity ?? 0),
          unit_cost: Number(p.unit_cost ?? 0),
          status: String(p.status ?? "pending"),
          created_at: String(p.created_at ?? ""),
        })),
        from,
        to,
        periodLabel,
      });

      return res.json(analytics);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/analytics:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/workshop-parts/pending-reservations", async (_req, res) => {
    try {
      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        return res.json({ items: [], reservedQtyByPartId: {} });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { data: serviceOrders, error: soError } = await supabaseAdmin
        .from("service_orders")
        .select("id, plate, vehicle_model, os_number, status")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("order_type", "vehicle")
        .neq("status", "CANCELLED")
        .neq("status", "FINALIZADO");

      if (soError) {
        console.error("[API] Erro ao listar OS para reservas de estoque:", soError);
        return res.status(500).json({ error: soError.message });
      }

      const orders = (serviceOrders ?? []) as Array<{
        id: string;
        plate?: string | null;
        vehicle_model?: string | null;
        os_number?: number | null;
        status?: string | null;
      }>;
      const orderIds = orders.map((o) => o.id);
      if (orderIds.length === 0) {
        return res.json({ items: [], reservedQtyByPartId: {} });
      }

      const { data: budgets, error: budgetError } = await supabaseAdmin
        .from("budgets")
        .select("id, card_name, parts, service_order_id")
        .eq("workshop_id", WORKSHOP_ID)
        .in("service_order_id", orderIds);

      if (budgetError) {
        console.error("[API] Erro ao listar orçamentos para reservas:", budgetError);
        return res.status(500).json({ error: budgetError.message });
      }

      // Baixas já feitas na OS (produtos do estoque) deixam de contar como “em orçamento”.
      type DeliveryRow = { serviceOrderId: string; partId: string; quantity: number };
      let deliveries: DeliveryRow[] = [];
      if (movementsHaveServiceOrderId !== false) {
        let movQuery = supabaseAdmin
          .from("workshop_part_stock_movements")
          .select("part_id, quantity, service_order_id, movement_type")
          .eq("workshop_id", WORKSHOP_ID)
          .in("service_order_id", orderIds)
          .in("movement_type", ["consumable", "sale"])
          .limit(5000);
        let { data: movRows, error: movError } = await movQuery;
        if (movError && markMovementsServiceOrderMissingFromError(movError.message)) {
          movRows = [];
          movError = null;
        }
        if (movError && markMovementsPurchaseMetaMissingFromError(movError.message)) {
          ({ data: movRows, error: movError } = await supabaseAdmin
            .from("workshop_part_stock_movements")
            .select("part_id, quantity, service_order_id, movement_type")
            .eq("workshop_id", WORKSHOP_ID)
            .in("service_order_id", orderIds)
            .in("movement_type", ["consumable", "sale"])
            .limit(5000));
        }
        if (movError) {
          console.warn(
            "[API] Reservas: não foi possível ler baixas da OS; mantém orçamento bruto:",
            movError.message
          );
        } else {
          if (movementsHaveServiceOrderId == null) movementsHaveServiceOrderId = true;
          deliveries = (movRows ?? [])
            .map((row) => {
              const r = row as {
                part_id?: string;
                quantity?: number;
                service_order_id?: string | null;
              };
              return {
                serviceOrderId: String(r.service_order_id ?? "").trim(),
                partId: String(r.part_id ?? "").trim(),
                quantity: Number(r.quantity ?? 0),
              };
            })
            .filter((d) => d.serviceOrderId && d.partId && d.quantity > 0);
        }
      }

      const result = collectPendingStockReservations({
        budgets: (budgets ?? []) as unknown as import("./utils/workshopPartReservations.js").BudgetForReservation[],
        serviceOrders: orders,
        deliveries,
      });

      return res.json(result);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/pending-reservations:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  const MOVEMENT_SELECT =
    "id, workshop_id, part_id, movement_type, quantity, unit_price, total_amount, notes, " +
    "barcode_scanned, recorded_by_name, stock_before, stock_after, created_at, service_order_id, " +
    "supplier_id, supplier_name, nfe_number, unit_cost, product_total, invoice_total, purchase_id";
  const MOVEMENT_SELECT_LEGACY =
    "id, workshop_id, part_id, movement_type, quantity, unit_price, total_amount, notes, " +
    "barcode_scanned, recorded_by_name, stock_before, stock_after, created_at";
  let movementsHaveServiceOrderId: boolean | null = null;
  let movementsHavePurchaseMeta: boolean | null = null;

  function markMovementsServiceOrderMissingFromError(message: string | undefined): boolean {
    if (!message) return false;
    if (/service_order_id/i.test(message)) {
      movementsHaveServiceOrderId = false;
      return true;
    }
    return false;
  }

  function movementSelectColumns(): string {
    // Só inclui colunas novas depois de confirmar que existem
    // (evita quebrar cancelamento/listagem antes da migration).
    if (movementsHavePurchaseMeta === false) {
      return movementsHaveServiceOrderId === true
        ? "id, workshop_id, part_id, movement_type, quantity, unit_price, total_amount, notes, " +
            "barcode_scanned, recorded_by_name, stock_before, stock_after, created_at, service_order_id"
        : MOVEMENT_SELECT_LEGACY;
    }
    return movementsHaveServiceOrderId === false
      ? MOVEMENT_SELECT_LEGACY +
          ", supplier_id, supplier_name, nfe_number, unit_cost, product_total, invoice_total, purchase_id"
      : MOVEMENT_SELECT;
  }

  function markMovementsPurchaseMetaMissingFromError(message: string | undefined): boolean {
    if (!message) return false;
    if (
      /nfe_number|supplier_name|unit_cost|product_total|invoice_total|purchase_id|supplier_id/i.test(
        message
      )
    ) {
      movementsHavePurchaseMeta = false;
      return true;
    }
    return false;
  }

  async function lookupWorkshopPartRowByCode(codeRaw: string): Promise<Record<string, unknown> | null> {
    if (!supabaseAdmin || !WORKSHOP_ID) return null;
    const code = normalizeBarcodeInput(codeRaw);
    if (!code) return null;
    await ensureWorkshopPartBarcodeCapability();

    const tryExact = async (column: "barcode" | "original_code" | "numeric_code") => {
      if (column === "barcode" && workshopPartsHasBarcodeColumn === false) return null;
      const { data, error } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("workshop_id", WORKSHOP_ID)
        .eq(column, code)
        .limit(1)
        .maybeSingle();
      if (error) {
        if (markWorkshopPartBarcodeMissingFromError(error.message)) {
          if (column === "barcode") return null;
          const retry = await supabaseAdmin
            .from("workshop_parts")
            .select(workshopPartSelect())
            .eq("workshop_id", WORKSHOP_ID)
            .eq(column, code)
            .limit(1)
            .maybeSingle();
          if (retry.error) throw new Error(retry.error.message);
          return (retry.data as unknown as Record<string, unknown> | null) ?? null;
        }
        throw new Error(error.message);
      }
      return (data as unknown as Record<string, unknown> | null) ?? null;
    };

    return (
      (await tryExact("barcode")) ||
      (await tryExact("original_code")) ||
      (await tryExact("numeric_code"))
    );
  }

  async function applyStockOutboundViaRpcOrFallback(opts: {
    partId: string;
    movementType: WorkshopPartStockMovementType;
    quantity: number;
    unitPrice: number | null;
    notes: string | null;
    barcodeScanned: string | null;
    recordedByName: string | null;
    serviceOrderId?: string | null;
  }) {
    if (!supabaseAdmin || !WORKSHOP_ID) {
      throw new Error("Supabase ou WORKSHOP_ID não configurados.");
    }

    const rpcPayload: Record<string, unknown> = {
      p_workshop_id: WORKSHOP_ID,
      p_part_id: opts.partId,
      p_movement_type: opts.movementType,
      p_quantity: opts.quantity,
      p_unit_price: opts.unitPrice,
      p_notes: opts.notes,
      p_barcode_scanned: opts.barcodeScanned,
      p_recorded_by_name: opts.recordedByName,
    };
    if (opts.serviceOrderId && movementsHaveServiceOrderId !== false) {
      rpcPayload.p_service_order_id = opts.serviceOrderId;
    }

    const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
      "apply_workshop_part_stock_outbound",
      rpcPayload
    );

    if (!rpcError && rpcData) {
      if (opts.serviceOrderId && rpcPayload.p_service_order_id) {
        movementsHaveServiceOrderId = true;
      }
      return rpcData as { movement: Record<string, unknown>; part: Record<string, unknown> };
    }

    const rpcMissing =
      !!rpcError &&
      (/apply_workshop_part_stock_outbound/i.test(rpcError.message || "") ||
        rpcError.code === "PGRST202" ||
        rpcError.code === "42883");

    // RPC antiga sem p_service_order_id — tenta de novo sem o parâmetro.
    if (
      rpcError &&
      opts.serviceOrderId &&
      /p_service_order_id|service_order_id/i.test(rpcError.message || "")
    ) {
      movementsHaveServiceOrderId = false;
      const { data: rpcRetry, error: rpcRetryErr } = await supabaseAdmin.rpc(
        "apply_workshop_part_stock_outbound",
        {
          p_workshop_id: WORKSHOP_ID,
          p_part_id: opts.partId,
          p_movement_type: opts.movementType,
          p_quantity: opts.quantity,
          p_unit_price: opts.unitPrice,
          p_notes: opts.notes,
          p_barcode_scanned: opts.barcodeScanned,
          p_recorded_by_name: opts.recordedByName,
        }
      );
      if (!rpcRetryErr && rpcRetry) {
        return rpcRetry as { movement: Record<string, unknown>; part: Record<string, unknown> };
      }
      if (rpcRetryErr && !rpcMissing) {
        // continua para fallback tabular
      } else if (!rpcRetryErr) {
        return rpcRetry as { movement: Record<string, unknown>; part: Record<string, unknown> };
      }
    }

    if (rpcError && !rpcMissing && !/p_service_order_id|service_order_id/i.test(rpcError.message || "")) {
      throw new Error(rpcError.message);
    }

    // Fallback sem RPC: baixa + insert na tabela de movimentações.
    await ensureWorkshopPartBarcodeCapability();
    let { data: partRow, error: partErr } = await supabaseAdmin
      .from("workshop_parts")
      .select(workshopPartSelect())
      .eq("id", opts.partId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (partErr && markWorkshopPartBarcodeMissingFromError(partErr.message)) {
      ({ data: partRow, error: partErr } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("id", opts.partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle());
    }
    if (partErr) throw new Error(partErr.message);
    if (!partRow) throw new Error("Produto não encontrado.");

    const before = Math.round(Number((partRow as { stock_qty?: number }).stock_qty ?? 0) * 1000) / 1000;
    const qty = Math.round(Number(opts.quantity) * 1000) / 1000;
    if (!(qty > 0)) throw new Error("Quantidade inválida.");
    if (before < qty) {
      throw new Error(
        `Estoque insuficiente para "${(partRow as { name?: string }).name}". Disponível: ${before}.`
      );
    }
    const after = Math.round((before - qty) * 1000) / 1000;

    let unitPrice: number | null = null;
    let totalAmount: number | null = null;
    if (opts.movementType === "sale") {
      const raw =
        opts.unitPrice != null
          ? Number(opts.unitPrice)
          : Number((partRow as { unit_price?: number }).unit_price ?? 0);
      if (!Number.isFinite(raw) || raw < 0) throw new Error("Preço unitário inválido.");
      unitPrice = Math.round(raw * 100) / 100;
      totalAmount = Math.round(unitPrice * qty * 100) / 100;
    }

    const { error: updErr } = await supabaseAdmin
      .from("workshop_parts")
      .update({ stock_qty: after })
      .eq("id", opts.partId)
      .eq("workshop_id", WORKSHOP_ID);
    if (updErr) throw new Error(updErr.message);

    const insertPayload: Record<string, unknown> = {
      workshop_id: WORKSHOP_ID,
      part_id: opts.partId,
      movement_type: opts.movementType,
      quantity: qty,
      unit_price: unitPrice,
      total_amount: totalAmount,
      notes: opts.notes,
      barcode_scanned: opts.barcodeScanned,
      recorded_by_name: opts.recordedByName,
      stock_before: before,
      stock_after: after,
    };
    if (opts.serviceOrderId && movementsHaveServiceOrderId !== false) {
      insertPayload.service_order_id = opts.serviceOrderId;
    }

    let { data: movement, error: movErr } = await supabaseAdmin
      .from("workshop_part_stock_movements")
      .insert(insertPayload)
      .select(movementSelectColumns())
      .single();

    if (movErr && markMovementsServiceOrderMissingFromError(movErr.message)) {
      delete insertPayload.service_order_id;
      ({ data: movement, error: movErr } = await supabaseAdmin
        .from("workshop_part_stock_movements")
        .insert(insertPayload)
        .select(movementSelectColumns())
        .single());
    }

    if (movErr) {
      // Tenta reverter a baixa se o histórico falhar.
      await supabaseAdmin
        .from("workshop_parts")
        .update({ stock_qty: before })
        .eq("id", opts.partId)
        .eq("workshop_id", WORKSHOP_ID);
      if (/workshop_part_stock_movements/i.test(movErr.message || "")) {
        throw new Error(
          "Tabela de movimentações não encontrada. Aplique a migration workshop_part_stock_movements."
        );
      }
      throw new Error(movErr.message);
    }

    if (opts.serviceOrderId && movementsHaveServiceOrderId !== false) {
      movementsHaveServiceOrderId = true;
    }

    const part = partRow as unknown as Record<string, unknown>;
    return {
      movement: movement as unknown as Record<string, unknown>,
      part: {
        id: part.id,
        name: part.name,
        stock_qty: after,
        unit_price: part.unit_price,
        unit_of_measure: part.unit_of_measure ?? "UN",
        photo_url: part.photo_url ?? null,
        barcode: part.barcode ?? null,
      },
    };
  }

  app.get("/api/workshop-parts/lookup", async (req, res) => {
    try {
      const code = normalizeBarcodeInput(String(req.query.code ?? ""));
      if (!code) {
        return res.status(400).json({ error: "Informe o código (code)." });
      }

      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        const part = lookupDevMemoryPart(code);
        if (!part) return res.status(404).json({ error: "Produto não encontrado para este código." });
        return res.json({ part });
      }

      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const part = await lookupWorkshopPartRowByCode(code);
      if (!part) {
        return res.status(404).json({ error: "Produto não encontrado para este código." });
      }
      const id = part.id as string;
      const [catMap, photosMap] = await Promise.all([
        loadWorkshopPartCategoryMap([id]),
        loadWorkshopPartPhotosMap([id]),
      ]);
      const photos = photosMap.get(id) ?? [];
      const coverFromGallery =
        photos[0]?.photo_url && String(photos[0].photo_url).trim()
          ? String(photos[0].photo_url).trim()
          : null;
      const legacyCover = parseOptionalText(part.photo_url);
      return res.json({
        part: {
          ...part,
          photo_url: coverFromGallery ?? legacyCover,
          category_ids: catMap.get(id) ?? [],
          photos,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/lookup:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/workshop-parts/movements", async (req, res) => {
    try {
      const typeRaw = String(req.query.type ?? "").trim().toLowerCase();
      const movementType =
        typeRaw === "sale" || typeRaw === "consumable" || typeRaw === "purchase"
          ? (typeRaw as WorkshopPartStockMovementType)
          : null;
      const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 40) || 40));
      const serviceOrderId = String(req.query.service_order_id ?? "").trim() || null;

      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        return res.json({
          items: listDevMemoryMovements({
            movementType: movementType ?? undefined,
            limit,
            serviceOrderId: serviceOrderId ?? undefined,
          }),
        });
      }

      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      // Filtra por OS sempre que pedirem — exceto se já soubermos que a coluna não existe.
      // (Antes: só filtrava com flag === true; em cold start a flag era null e a API
      // devolvia TODAS as baixas, poluindo "Peças do estoque" de cada veículo.)
      const filterByOsColumn =
        !!serviceOrderId && movementsHaveServiceOrderId !== false;
      let appliedOsColumnFilter = false;

      let query = supabaseAdmin
        .from("workshop_part_stock_movements")
        .select(movementSelectColumns())
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (movementType) query = query.eq("movement_type", movementType);
      if (filterByOsColumn) {
        query = query.eq("service_order_id", serviceOrderId);
        appliedOsColumnFilter = true;
      }

      let { data, error } = await query;
      if (error && markMovementsPurchaseMetaMissingFromError(error.message)) {
        appliedOsColumnFilter = false;
        let retry = supabaseAdmin
          .from("workshop_part_stock_movements")
          .select(movementSelectColumns())
          .eq("workshop_id", WORKSHOP_ID)
          .order("created_at", { ascending: false })
          .limit(limit);
        if (movementType) retry = retry.eq("movement_type", movementType);
        if (filterByOsColumn && movementsHaveServiceOrderId !== false) {
          retry = retry.eq("service_order_id", serviceOrderId);
          appliedOsColumnFilter = true;
        }
        ({ data, error } = await retry);
      }
      if (error && markMovementsServiceOrderMissingFromError(error.message)) {
        appliedOsColumnFilter = false;
        let retry = supabaseAdmin
          .from("workshop_part_stock_movements")
          .select(movementSelectColumns())
          .eq("workshop_id", WORKSHOP_ID)
          .order("created_at", { ascending: false })
          .limit(limit);
        if (movementType) retry = retry.eq("movement_type", movementType);
        // Coluna ausente: sem eq(service_order_id); o filtro em memória usa OS_ID: nas notes.
        ({ data, error } = await retry);
      }
      if (error) {
        if (/workshop_part_stock_movements/i.test(error.message || "")) {
          return res.json({ items: [] });
        }
        console.error("[API] Erro ao listar movimentações:", error);
        return res.status(500).json({ error: error.message });
      }
      if (movementsHavePurchaseMeta == null) movementsHavePurchaseMeta = true;
      if (appliedOsColumnFilter) {
        movementsHaveServiceOrderId = true;
      }

      let rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
      // Rede de segurança: nunca devolver baixas de outras OS quando service_order_id foi pedido.
      if (serviceOrderId) {
        const marker = `OS_ID:${serviceOrderId}`;
        rows = rows.filter((r) => {
          const rowOs =
            r.service_order_id != null && String(r.service_order_id).trim()
              ? String(r.service_order_id).trim()
              : "";
          if (rowOs) return rowOs === serviceOrderId;
          // Select pode omitir a coluna (retry de purchase meta); se o DB já filtrou, confia.
          if (appliedOsColumnFilter) return true;
          return String(r.notes ?? "").includes(marker);
        });
      }
      const partIds = [...new Set(rows.map((r) => String(r.part_id)).filter(Boolean))];
      let nameById = new Map<string, { name: string; unit_of_measure: string; photo_url: string | null }>();
      if (partIds.length > 0) {
        const { data: partsRows } = await supabaseAdmin
          .from("workshop_parts")
          .select("id, name, unit_of_measure, photo_url")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", partIds);
        nameById = new Map(
          ((partsRows ?? []) as Array<{
            id: string;
            name: string;
            unit_of_measure?: string | null;
            photo_url?: string | null;
          }>).map((p) => [
            p.id,
            {
              name: p.name,
              unit_of_measure: p.unit_of_measure || "UN",
              photo_url: p.photo_url ?? null,
            },
          ])
        );
      }

      const osIds = [
        ...new Set(
          rows
            .map((r) => (r.service_order_id != null ? String(r.service_order_id) : ""))
            .filter(Boolean)
        ),
      ];
      const osLabelById = new Map<string, string>();
      if (osIds.length > 0) {
        const { data: osRows } = await supabaseAdmin
          .from("service_orders")
          .select("id, plate, os_number, vehicle_model, customers(name)")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", osIds);
        for (const os of (osRows ?? []) as Array<Record<string, unknown>>) {
          const cust = os.customers as { name?: string } | null;
          const bits = [
            os.os_number != null ? `OS ${os.os_number}` : null,
            os.plate ? String(os.plate) : null,
            cust?.name ? String(cust.name) : null,
            os.vehicle_model ? String(os.vehicle_model) : null,
          ].filter(Boolean);
          osLabelById.set(String(os.id), bits.join(" · ") || String(os.id));
        }
      }

      const items = rows.map((r) => {
        const meta = nameById.get(String(r.part_id));
        const osId = r.service_order_id != null ? String(r.service_order_id) : null;
        return {
          ...r,
          quantity: Number(r.quantity ?? 0),
          unit_price: r.unit_price != null ? Number(r.unit_price) : null,
          total_amount: r.total_amount != null ? Number(r.total_amount) : null,
          unit_cost: r.unit_cost != null ? Number(r.unit_cost) : null,
          product_total: r.product_total != null ? Number(r.product_total) : null,
          invoice_total: r.invoice_total != null ? Number(r.invoice_total) : null,
          stock_before: Number(r.stock_before ?? 0),
          stock_after: Number(r.stock_after ?? 0),
          part_name: meta?.name ?? null,
          part_unit_of_measure: meta?.unit_of_measure ?? "UN",
          part_photo_url: meta?.photo_url ?? null,
          service_order_label: osId ? osLabelById.get(osId) ?? null : null,
        };
      });

      return res.json({ items });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/movements:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-parts/movements", async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const movementTypeRaw = String(body.movement_type ?? body.type ?? "").trim().toLowerCase();
      if (movementTypeRaw !== "sale" && movementTypeRaw !== "consumable") {
        return res.status(400).json({ error: "movement_type deve ser sale ou consumable." });
      }
      const movementType = movementTypeRaw as WorkshopPartStockMovementType;
      const quantity = Number(body.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return res.status(400).json({ error: "Quantidade inválida." });
      }

      let partId = typeof body.part_id === "string" ? body.part_id.trim() : "";
      const code = normalizeBarcodeInput(String(body.code ?? body.barcode ?? ""));
      const notes =
        typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null;
      const barcodeScanned =
        typeof body.barcode_scanned === "string" && body.barcode_scanned.trim()
          ? body.barcode_scanned.trim()
          : code || null;
      const recordedByName =
        typeof body.recorded_by_name === "string" && body.recorded_by_name.trim()
          ? body.recorded_by_name.trim()
          : null;
      const serviceOrderId =
        typeof body.service_order_id === "string" && body.service_order_id.trim()
          ? body.service_order_id.trim()
          : null;

      let unitPrice: number | null = null;
      if (body.unit_price !== undefined && body.unit_price !== null && body.unit_price !== "") {
        const n = Number(body.unit_price);
        if (!Number.isFinite(n) || n < 0) {
          return res.status(400).json({ error: "Preço unitário inválido." });
        }
        unitPrice = n;
      }

      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        if (!partId && code) {
          const found = lookupDevMemoryPart(code);
          if (!found) {
            return res.status(404).json({ error: "Produto não encontrado para este código." });
          }
          partId = found.id;
        }
        if (!partId) {
          return res.status(400).json({ error: "Informe part_id ou code." });
        }
        try {
          const result = applyDevMemoryOutbound({
            partId,
            movementType,
            quantity,
            unitPrice,
            notes,
            barcodeScanned,
            recordedByName,
            serviceOrderId,
          });
          return res.status(201).json(result);
        } catch (e: any) {
          const msg = e?.message ?? "Falha na movimentação.";
          const status = /não encontrado/i.test(msg)
            ? 404
            : /insuficiente|inválid/i.test(msg)
              ? 400
              : 500;
          return res.status(status).json({ error: msg });
        }
      }

      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      if (!partId && code) {
        const found = await lookupWorkshopPartRowByCode(code);
        if (!found) {
          return res.status(404).json({ error: "Produto não encontrado para este código." });
        }
        partId = String(found.id);
      }
      if (!partId) {
        return res.status(400).json({ error: "Informe part_id ou code." });
      }

      try {
        const result = await applyStockOutboundViaRpcOrFallback({
          partId,
          movementType,
          quantity,
          unitPrice,
          notes,
          barcodeScanned,
          recordedByName,
          serviceOrderId,
        });
        return res.status(201).json(result);
      } catch (e: any) {
        const msg = e?.message ?? "Falha na movimentação.";
        const status = /não encontrado/i.test(msg)
          ? 404
          : /insuficiente|inválid/i.test(msg)
            ? 400
            : 500;
        return res.status(status).json({ error: msg });
      }
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-parts/movements:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Confere senha de proteção do estoque (Gerência ou senha dedicada). */
  app.post("/api/workshop-parts/verify-stock-guard", async (req, res) => {
    try {
      const pwd = String((req.body || {}).password ?? "").trim();
      if (!pwd) return res.status(400).json({ error: "Informe a senha." });
      const ok = await verifyStockGuardPassword(pwd);
      if (!ok) {
        return respondElevationPasswordDenied(
          req,
          res,
          "Senha incorreta. Use a senha da Gerência ou a senha de proteção do estoque em Alterar senhas."
        );
      }
      await resetElevationPasswordFailures(req);
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-parts/verify-stock-guard:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Cancela uma baixa (consumo/venda): devolve a quantidade ao estoque. Exige senha. */
  app.delete("/api/workshop-parts/movements/:movementId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const movementId = String(req.params.movementId || "").trim();
      const pwd = String((req.body || {}).password ?? req.query.password ?? "").trim();
      if (!movementId) return res.status(400).json({ error: "ID da movimentação ausente." });
      if (!pwd) return res.status(400).json({ error: "Informe a senha." });
      if (!(await verifyStockGuardPassword(pwd))) {
        return respondElevationPasswordDenied(
          req,
          res,
          "Senha incorreta. Use a senha da Gerência ou a senha de proteção do estoque em Alterar senhas."
        );
      }
      await resetElevationPasswordFailures(req);

      let { data: movement, error: fetchErr } = await supabaseAdmin
        .from("workshop_part_stock_movements")
        .select(movementSelectColumns())
        .eq("id", movementId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (fetchErr && markMovementsServiceOrderMissingFromError(fetchErr.message)) {
        ({ data: movement, error: fetchErr } = await supabaseAdmin
          .from("workshop_part_stock_movements")
          .select(movementSelectColumns())
          .eq("id", movementId)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle());
      }
      if (fetchErr) return res.status(500).json({ error: fetchErr.message });
      if (!movement) return res.status(404).json({ error: "Movimentação não encontrada." });

      const partId = String((movement as { part_id?: string }).part_id || "");
      const qty = Math.round(Number((movement as { quantity?: number }).quantity ?? 0) * 1000) / 1000;
      if (!partId || !(qty > 0)) {
        return res.status(400).json({ error: "Movimentação inválida." });
      }

      const { data: partRow, error: partErr } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (partErr) return res.status(500).json({ error: partErr.message });
      if (!partRow) return res.status(404).json({ error: "Produto não encontrado." });

      const before = Math.round(Number((partRow as { stock_qty?: number }).stock_qty ?? 0) * 1000) / 1000;
      const after = Math.round((before + qty) * 1000) / 1000;

      const { error: updErr } = await supabaseAdmin
        .from("workshop_parts")
        .update({ stock_qty: after })
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID);
      if (updErr) return res.status(500).json({ error: updErr.message });

      const { error: delErr } = await supabaseAdmin
        .from("workshop_part_stock_movements")
        .delete()
        .eq("id", movementId)
        .eq("workshop_id", WORKSHOP_ID);
      if (delErr) {
        await supabaseAdmin
          .from("workshop_parts")
          .update({ stock_qty: before })
          .eq("id", partId)
          .eq("workshop_id", WORKSHOP_ID);
        return res.status(500).json({ error: delErr.message });
      }

      const part = partRow as unknown as Record<string, unknown>;
      return res.json({
        ok: true,
        part: {
          id: part.id,
          name: part.name,
          stock_qty: after,
          unit_price: part.unit_price,
          unit_of_measure: part.unit_of_measure ?? "UN",
          photo_url: part.photo_url ?? null,
          barcode: part.barcode ?? null,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-parts/movements/:movementId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/workshop-parts", async (_req, res) => {
    try {
      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        return res.json(listDevMemoryParts());
      }

      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      await ensureWorkshopPartBarcodeCapability();
      let { data, error } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });

      if (error && markWorkshopPartBarcodeMissingFromError(error.message)) {
        ({ data, error } = await supabaseAdmin
          .from("workshop_parts")
          .select(workshopPartSelect())
          .eq("workshop_id", WORKSHOP_ID)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }));
      }

      if (error) {
        console.error("[API] Erro ao listar peças:", error);
        return res.status(500).json({ error: error.message });
      }

      const list = (data ?? []) as unknown as Array<{ id: string }>;
      const partIds = list.map((p) => p.id);
      const [catMap, photosMap] = await Promise.all([
        loadWorkshopPartCategoryMap(partIds),
        loadWorkshopPartPhotosMap(partIds),
      ]);
      const enrichedList = (list as unknown as Record<string, unknown>[]).map((row) => {
        const id = row.id as string;
        const gallery = photosMap.get(id) ?? [];
        const coverFromGallery =
          gallery[0]?.photo_url && String(gallery[0].photo_url).trim()
            ? String(gallery[0].photo_url).trim()
            : null;
        const legacyCover = parseOptionalText(row.photo_url);
        return {
          ...row,
          photo_url: coverFromGallery ?? legacyCover,
        };
      });
      return res.json(workshopPartsWithCategories(enrichedList, catMap));
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-parts", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { patch, errors } = parseWorkshopPartBody((req.body || {}) as Record<string, unknown>, true);
      if (errors.length) return res.status(400).json({ error: errors[0] });
      await ensureWorkshopPartBarcodeCapability();
      const safePatch = stripUnsupportedWorkshopPartPatch(patch);

      let { data, error } = await supabaseAdmin
        .from("workshop_parts")
        .insert({ workshop_id: WORKSHOP_ID, sort_order: 0, ...safePatch })
        .select(workshopPartSelect())
        .single();

      if (error && markWorkshopPartBarcodeMissingFromError(error.message)) {
        const retryPatch = stripUnsupportedWorkshopPartPatch(safePatch);
        ({ data, error } = await supabaseAdmin
          .from("workshop_parts")
          .insert({ workshop_id: WORKSHOP_ID, sort_order: 0, ...retryPatch })
          .select(workshopPartSelect())
          .single());
      }

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe uma peça com este nome." });
        }
        console.error("[API] Erro ao criar peça:", error);
        return res.status(500).json({ error: error.message });
      }

      return respondWorkshopPart(res.status(201), data as unknown as Record<string, unknown>);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-parts:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-parts/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;
      const { patch, errors } = parseWorkshopPartBody((req.body || {}) as Record<string, unknown>, false);
      if (errors.length) return res.status(400).json({ error: errors[0] });
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: "Nenhum campo para atualizar." });
      }

      await ensureWorkshopPartBarcodeCapability();
      let safePatch = stripUnsupportedWorkshopPartPatch(patch);
      if (Object.keys(safePatch).length === 0) {
        return res.status(400).json({ error: "Nenhum campo para atualizar." });
      }

      let { data, error } = await supabaseAdmin
        .from("workshop_parts")
        .update(safePatch)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select(workshopPartSelect())
        .single();

      if (error && markWorkshopPartBarcodeMissingFromError(error.message)) {
        safePatch = stripUnsupportedWorkshopPartPatch(safePatch);
        if (Object.keys(safePatch).length === 0) {
          return res.status(400).json({
            error:
              "Coluna barcode ainda não existe no banco. Aplique a migration workshop_part_stock_movements.",
          });
        }
        ({ data, error } = await supabaseAdmin
          .from("workshop_parts")
          .update(safePatch)
          .eq("id", id)
          .eq("workshop_id", WORKSHOP_ID)
          .select(workshopPartSelect())
          .single());
      }

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe uma peça com este nome." });
        }
        console.error("[API] Erro ao atualizar peça:", error);
        return res.status(500).json({ error: error.message });
      }

      if (!data) return res.status(404).json({ error: "Peça não encontrada." });
      return respondWorkshopPart(res, data as unknown as Record<string, unknown>);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop-parts/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-parts/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;

      // Movimentações referenciam a peça com ON DELETE RESTRICT (legado).
      // Remover antes de excluir o produto evita violação de FK.
      const { error: movError } = await supabaseAdmin
        .from("workshop_part_stock_movements")
        .delete()
        .eq("part_id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (movError) {
        console.error("[API] Erro ao excluir movimentações da peça:", movError);
        return res.status(500).json({
          error:
            movError.message ||
            "Não foi possível excluir as movimentações vinculadas a este produto.",
        });
      }

      const { error } = await supabaseAdmin
        .from("workshop_parts")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        console.error("[API] Erro ao excluir peça:", error);
        const msg = String(error.message || "");
        if (/workshop_part_stock_movements_part_id_fkey|foreign key/i.test(msg)) {
          return res.status(500).json({
            error:
              "Este produto ainda tem movimentações de estoque vinculadas. Aplique a migration que remove a restrição (CASCADE) ou tente novamente.",
          });
        }
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-parts/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.get("/api/workshop-parts/:id/photos", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const id = String(req.params.id || "");
      const photosMap = await loadWorkshopPartPhotosMap([id]);
      return res.json(photosMap.get(id) ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/:id/photos:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Adiciona ou substitui foto. `photo_url` da peça = capa (primeira foto, sort_order 0). */
  app.post("/api/workshop-parts/:id/photo", upload.single("file"), async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const id = String(req.params.id || "");
      const file = req.file;
      const replacePhotoId =
        parseOptionalText((req.body as Record<string, unknown> | undefined)?.replace_photo_id) ||
        parseOptionalText(req.query?.replace_photo_id);
      if (!id) return res.status(400).json({ error: "ID da peça é obrigatório." });
      if (!file) return res.status(400).json({ error: "Arquivo não enviado." });
      const mime = file.mimetype || "application/octet-stream";
      if (!mime.startsWith("image/")) {
        return res.status(400).json({ error: "Envie apenas imagem." });
      }

      let sortOrder = 0;
      if (replacePhotoId) {
        const { data: oldRow, error: oldErr } = await supabaseAdmin
          .from("workshop_part_photos")
          .select("sort_order")
          .eq("id", replacePhotoId)
          .eq("part_id", id)
          .eq("workshop_id", WORKSHOP_ID)
          .maybeSingle();
        if (oldErr) {
          console.error("[API] Erro ao buscar foto para substituir:", oldErr);
          return res.status(500).json({ error: oldErr.message });
        }
        if (!oldRow) return res.status(404).json({ error: "Foto não encontrada." });
        sortOrder = Number(oldRow.sort_order ?? 0);
        const { error: delErr } = await supabaseAdmin
          .from("workshop_part_photos")
          .delete()
          .eq("id", replacePhotoId)
          .eq("part_id", id)
          .eq("workshop_id", WORKSHOP_ID);
        if (delErr) {
          console.error("[API] Erro ao remover foto antiga:", delErr);
          return res.status(500).json({ error: delErr.message });
        }
      } else {
        const { count, error: countErr } = await supabaseAdmin
          .from("workshop_part_photos")
          .select("id", { count: "exact", head: true })
          .eq("part_id", id)
          .eq("workshop_id", WORKSHOP_ID);
        if (countErr) {
          console.error("[API] Erro ao contar fotos da peça:", countErr);
          return res.status(500).json({ error: countErr.message });
        }
        if ((count ?? 0) >= WORKSHOP_PART_PHOTOS_MAX) {
          return res.status(400).json({ error: `Máximo de ${WORKSHOP_PART_PHOTOS_MAX} fotos por produto.` });
        }
        sortOrder = count ?? 0;
      }

      const bucket = VEHICLE_PHOTOS_BUCKET;
      const ext = (file.originalname?.split(".").pop() || "jpg").toLowerCase();
      const safeExt = /^[a-z0-9]+$/.test(ext) ? ext : "jpg";
      const pathInBucket = `${WORKSHOP_ID}/parts/${id}/${Date.now()}.${safeExt}`;

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(bucket)
        .upload(pathInBucket, file.buffer, { contentType: mime, upsert: true });
      if (uploadErr) {
        console.error("[API] Erro upload foto da peça:", uploadErr);
        return res.status(500).json({ error: uploadErr.message });
      }

      const { data: { publicUrl } } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
      const photoUrlWithCacheBust = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;

      const { error: insertErr } = await supabaseAdmin.from("workshop_part_photos").insert({
        workshop_id: WORKSHOP_ID,
        part_id: id,
        photo_url: photoUrlWithCacheBust,
        sort_order: sortOrder,
      });
      if (insertErr) {
        console.error("[API] Erro ao registrar foto da peça:", insertErr);
        return res.status(500).json({ error: insertErr.message });
      }

      await syncWorkshopPartCoverPhoto(id);

      const { data, error } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (error || !data) {
        console.error("[API] Erro ao recarregar peça após foto:", error);
        return res.status(500).json({ error: error?.message ?? "Peça não encontrada." });
      }
      return respondWorkshopPart(res, data as unknown as Record<string, unknown>);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-parts/:id/photo:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-parts/:id/photos/:photoId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const id = String(req.params.id || "");
      const photoId = String(req.params.photoId || "");
      const { error } = await supabaseAdmin
        .from("workshop_part_photos")
        .delete()
        .eq("id", photoId)
        .eq("part_id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        console.error("[API] Erro ao excluir foto da peça:", error);
        return res.status(500).json({ error: error.message });
      }
      await renumberWorkshopPartPhotoSortOrders(id);
      await syncWorkshopPartCoverPhoto(id);
      const { data, error: loadErr } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (loadErr || !data) {
        return res.status(404).json({ error: "Peça não encontrada." });
      }
      return respondWorkshopPart(res, data as unknown as Record<string, unknown>);
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-parts/:id/photos/:photoId:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** Quantidade que entra no estoque conforme status da compra. */
  function purchaseReceivedStockQty(status: string, quantity: number): number {
    return status === "received" && Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  }

  async function adjustWorkshopPartStockQty(partId: string, delta: number): Promise<void> {
    if (!supabaseAdmin || !WORKSHOP_ID || !Number.isFinite(delta) || delta === 0) return;
    const { data: part, error: fetchErr } = await supabaseAdmin
      .from("workshop_parts")
      .select("stock_qty")
      .eq("id", partId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!part) throw new Error("Peça não encontrada.");
    const next = Math.max(0, Number(part.stock_qty ?? 0) + delta);
    const { error } = await supabaseAdmin
      .from("workshop_parts")
      .update({ stock_qty: Number(next.toFixed(3)) })
      .eq("id", partId)
      .eq("workshop_id", WORKSHOP_ID);
    if (error) throw new Error(error.message);
  }

  // ----------------- LISTA DE COMPRAS (por peça) -----------------
  app.get("/api/workshop-parts/:partId/purchases", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { partId } = req.params;
      const { data, error } = await supabaseAdmin
        .from("workshop_part_purchases")
        .select("id, part_id, supplier_name, quantity, unit_cost, expected_date, notes, status, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .eq("part_id", partId)
        .order("created_at", { ascending: false });
      if (error) return res.status(500).json({ error: error.message });
      return res.json(data ?? []);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-parts/:partId/purchases", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { partId } = req.params;
      const body = req.body || {};
      const quantity = Number(body.quantity ?? 1);
      const unitCost = Number(body.unit_cost ?? 0);
      const status = String(body.status ?? "pending");
      const allowed = ["pending", "ordered", "received", "cancelled"];
      if (!Number.isFinite(quantity) || quantity < 0) {
        return res.status(400).json({ error: "Quantidade inválida." });
      }
      if (!Number.isFinite(unitCost) || unitCost < 0) {
        return res.status(400).json({ error: "Custo unitário inválido." });
      }
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: "Status inválido." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_part_purchases")
        .insert({
          workshop_id: WORKSHOP_ID,
          part_id: partId,
          supplier_name: parseOptionalText(body.supplier_name),
          quantity,
          unit_cost: unitCost,
          expected_date: parseOptionalText(body.expected_date),
          notes: parseOptionalText(body.notes),
          status,
        })
        .select("id, part_id, supplier_name, quantity, unit_cost, expected_date, notes, status, created_at")
        .single();
      if (error) return res.status(500).json({ error: error.message });
      const receivedQty = purchaseReceivedStockQty(status, quantity);
      if (receivedQty > 0) {
        await adjustWorkshopPartStockQty(partId, receivedQty);
      }
      return res.status(201).json(data);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-parts/:partId/purchases/:purchaseId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { partId, purchaseId } = req.params;
      const body = req.body || {};

      const { data: existing, error: fetchExistingErr } = await supabaseAdmin
        .from("workshop_part_purchases")
        .select("quantity, status")
        .eq("id", purchaseId)
        .eq("part_id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (fetchExistingErr) return res.status(500).json({ error: fetchExistingErr.message });
      if (!existing) return res.status(404).json({ error: "Compra não encontrada." });

      const patch: Record<string, unknown> = {};
      if (body.supplier_name !== undefined) patch.supplier_name = parseOptionalText(body.supplier_name);
      if (body.notes !== undefined) patch.notes = parseOptionalText(body.notes);
      if (body.expected_date !== undefined) patch.expected_date = parseOptionalText(body.expected_date);
      if (body.quantity !== undefined) {
        const q = Number(body.quantity);
        if (!Number.isFinite(q) || q < 0) return res.status(400).json({ error: "Quantidade inválida." });
        patch.quantity = q;
      }
      if (body.unit_cost !== undefined) {
        const c = Number(body.unit_cost);
        if (!Number.isFinite(c) || c < 0) return res.status(400).json({ error: "Custo inválido." });
        patch.unit_cost = c;
      }
      if (body.status !== undefined) {
        const status = String(body.status);
        const allowed = ["pending", "ordered", "received", "cancelled"];
        if (!allowed.includes(status)) return res.status(400).json({ error: "Status inválido." });
        patch.status = status;
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_part_purchases")
        .update(patch)
        .eq("id", purchaseId)
        .eq("part_id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id, part_id, supplier_name, quantity, unit_cost, expected_date, notes, status, created_at")
        .single();
      if (error) return res.status(500).json({ error: error.message });
      if (!data) return res.status(404).json({ error: "Compra não encontrada." });

      const oldStatus = String(existing.status ?? "pending");
      const oldQty = Number(existing.quantity ?? 0);
      const newStatus = String(data.status ?? oldStatus);
      const newQty = Number(data.quantity ?? oldQty);
      const stockDelta =
        purchaseReceivedStockQty(newStatus, newQty) - purchaseReceivedStockQty(oldStatus, oldQty);
      if (stockDelta !== 0) {
        await adjustWorkshopPartStockQty(partId, stockDelta);
      }

      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-parts/:partId/purchases/:purchaseId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { partId, purchaseId } = req.params;

      const { data: existing, error: fetchExistingErr } = await supabaseAdmin
        .from("workshop_part_purchases")
        .select("quantity, status")
        .eq("id", purchaseId)
        .eq("part_id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (fetchExistingErr) return res.status(500).json({ error: fetchExistingErr.message });
      if (!existing) return res.status(404).json({ error: "Compra não encontrada." });

      const { error } = await supabaseAdmin
        .from("workshop_part_purchases")
        .delete()
        .eq("id", purchaseId)
        .eq("part_id", partId)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) return res.status(500).json({ error: error.message });

      const receivedQty = purchaseReceivedStockQty(
        String(existing.status ?? "pending"),
        Number(existing.quantity ?? 0)
      );
      if (receivedQty > 0) {
        await adjustWorkshopPartStockQty(partId, -receivedQty);
      }

      return res.status(204).send();
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- RECEBIMENTO (entrada + NF-e) -----------------
  app.post("/api/workshop-parts/:partId/receive", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { partId } = req.params;
      const body = (req.body || {}) as Record<string, unknown>;
      const quantity = Number(body.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return res.status(400).json({ error: "Informe a quantidade recebida." });
      }
      const unitCostRaw =
        body.unit_cost !== undefined && body.unit_cost !== null && body.unit_cost !== ""
          ? Number(body.unit_cost)
          : 0;
      if (!Number.isFinite(unitCostRaw) || unitCostRaw < 0) {
        return res.status(400).json({ error: "Custo unitário inválido." });
      }
      const productTotalRaw =
        body.product_total !== undefined && body.product_total !== null && body.product_total !== ""
          ? Number(body.product_total)
          : unitCostRaw * quantity;
      if (!Number.isFinite(productTotalRaw) || productTotalRaw < 0) {
        return res.status(400).json({ error: "Valor do produto inválido." });
      }
      const invoiceTotalRaw =
        body.invoice_total !== undefined && body.invoice_total !== null && body.invoice_total !== ""
          ? Number(body.invoice_total)
          : null;
      if (invoiceTotalRaw != null && (!Number.isFinite(invoiceTotalRaw) || invoiceTotalRaw < 0)) {
        return res.status(400).json({ error: "Valor total da nota inválido." });
      }

      const nfeNumber = parseOptionalText(body.nfe_number);
      const supplierId =
        typeof body.supplier_id === "string" && body.supplier_id.trim()
          ? body.supplier_id.trim()
          : null;
      const supplierName = parseOptionalText(body.supplier_name);
      const notes = parseOptionalText(body.notes);
      const recordedByName = parseOptionalText(body.recorded_by_name);
      const updatePartCost = body.update_part_cost === true;

      const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
        "apply_workshop_part_stock_inbound",
        {
          p_workshop_id: WORKSHOP_ID,
          p_part_id: partId,
          p_quantity: quantity,
          p_unit_cost: unitCostRaw,
          p_product_total: productTotalRaw,
          p_invoice_total: invoiceTotalRaw,
          p_nfe_number: nfeNumber,
          p_supplier_id: supplierId,
          p_supplier_name: supplierName,
          p_notes: notes,
          p_recorded_by_name: recordedByName,
          p_update_part_cost: updatePartCost,
        }
      );

      if (!rpcError && rpcData) {
        const payload = rpcData as Record<string, unknown>;
        return res.status(201).json(payload);
      }

      // Fallback sem RPC (migration ainda não aplicada): só ajusta estoque + compra básica.
      if (rpcError) {
        console.warn("[API] receive RPC:", rpcError.message);
      }

      const { data: partRow, error: partErr } = await supabaseAdmin
        .from("workshop_parts")
        .select("id, name, stock_qty, unit_price, unit_of_measure, photo_url, barcode")
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (partErr) return res.status(500).json({ error: partErr.message });
      if (!partRow) return res.status(404).json({ error: "Produto não encontrado." });

      const before = Number(partRow.stock_qty ?? 0);
      const after = Math.round((before + quantity) * 1000) / 1000;
      const partPatch: Record<string, unknown> = { stock_qty: after };
      if (updatePartCost && unitCostRaw > 0) partPatch.unit_price = unitCostRaw;
      const { error: updErr } = await supabaseAdmin
        .from("workshop_parts")
        .update(partPatch)
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID);
      if (updErr) return res.status(500).json({ error: updErr.message });

      const purchaseInsert: Record<string, unknown> = {
        workshop_id: WORKSHOP_ID,
        part_id: partId,
        supplier_name: supplierName,
        quantity,
        unit_cost: unitCostRaw,
        notes,
        status: "received",
      };
      if (supplierId) purchaseInsert.supplier_id = supplierId;
      if (nfeNumber) purchaseInsert.nfe_number = nfeNumber;
      purchaseInsert.product_total = productTotalRaw;
      if (invoiceTotalRaw != null) purchaseInsert.invoice_total = invoiceTotalRaw;
      if (recordedByName) purchaseInsert.recorded_by_name = recordedByName;

      const { data: purchase, error: purchaseErr } = await supabaseAdmin
        .from("workshop_part_purchases")
        .insert(purchaseInsert)
        .select("*")
        .single();
      if (purchaseErr) {
        // Reverte estoque se a compra falhar por colunas novas ausentes.
        await supabaseAdmin
          .from("workshop_parts")
          .update({ stock_qty: before })
          .eq("id", partId)
          .eq("workshop_id", WORKSHOP_ID);
        return res.status(500).json({
          error:
            purchaseErr.message.includes("nfe_number") ||
            purchaseErr.message.includes("product_total")
              ? "Aplique a migration de recebimento/fornecedores no Supabase."
              : purchaseErr.message,
        });
      }

      const movementInsert: Record<string, unknown> = {
        workshop_id: WORKSHOP_ID,
        part_id: partId,
        movement_type: "purchase",
        quantity,
        unit_price: null,
        total_amount: productTotalRaw,
        notes,
        recorded_by_name: recordedByName,
        stock_before: before,
        stock_after: after,
      };
      if (supplierId) movementInsert.supplier_id = supplierId;
      if (supplierName) movementInsert.supplier_name = supplierName;
      if (nfeNumber) movementInsert.nfe_number = nfeNumber;
      movementInsert.unit_cost = unitCostRaw;
      movementInsert.product_total = productTotalRaw;
      if (invoiceTotalRaw != null) movementInsert.invoice_total = invoiceTotalRaw;
      if (purchase?.id) movementInsert.purchase_id = purchase.id;

      let movement: Record<string, unknown> | null = null;
      const { data: movData, error: movErr } = await supabaseAdmin
        .from("workshop_part_stock_movements")
        .insert(movementInsert)
        .select("*")
        .single();
      if (movErr) {
        // Estoque/compra já ok — histórico pode falhar se CHECK ainda não aceita purchase.
        console.warn("[API] receive movement insert:", movErr.message);
      } else {
        movement = movData as Record<string, unknown>;
        movementsHavePurchaseMeta = true;
      }

      return res.status(201).json({
        movement,
        purchase,
        part: {
          id: partRow.id,
          name: partRow.name,
          stock_qty: after,
          unit_price: updatePartCost && unitCostRaw > 0 ? unitCostRaw : partRow.unit_price,
          unit_of_measure: partRow.unit_of_measure || "UN",
          photo_url: partRow.photo_url,
          barcode: partRow.barcode,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-parts/:partId/receive:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- FORNECEDORES -----------------
  const SUPPLIER_SELECT =
    "id, workshop_id, name, trade_name, document, email, phone, whatsapp, contact_name, " +
    "address_street, address_number, address_complement, address_neighborhood, address_city, " +
    "address_state, address_zip, notes, active, created_at, updated_at";

  function supplierPayloadFromBody(body: Record<string, unknown>, partial = false) {
    const name = parseOptionalText(body.name);
    if (!partial && !name) {
      throw new Error("Informe o nome do fornecedor.");
    }
    const patch: Record<string, unknown> = {};
    if (body.name !== undefined || !partial) patch.name = name;
    if (body.trade_name !== undefined || !partial)
      patch.trade_name = parseOptionalText(body.trade_name);
    if (body.document !== undefined || !partial)
      patch.document = normalizeSupplierDocument(parseOptionalText(body.document));
    if (body.email !== undefined || !partial) patch.email = parseOptionalText(body.email);
    if (body.phone !== undefined || !partial) patch.phone = parseOptionalText(body.phone);
    if (body.whatsapp !== undefined || !partial)
      patch.whatsapp = parseOptionalText(body.whatsapp);
    if (body.contact_name !== undefined || !partial)
      patch.contact_name = parseOptionalText(body.contact_name);
    if (body.address_street !== undefined || !partial)
      patch.address_street = parseOptionalText(body.address_street);
    if (body.address_number !== undefined || !partial)
      patch.address_number = parseOptionalText(body.address_number);
    if (body.address_complement !== undefined || !partial)
      patch.address_complement = parseOptionalText(body.address_complement);
    if (body.address_neighborhood !== undefined || !partial)
      patch.address_neighborhood = parseOptionalText(body.address_neighborhood);
    if (body.address_city !== undefined || !partial)
      patch.address_city = parseOptionalText(body.address_city);
    if (body.address_state !== undefined || !partial) {
      const st = parseOptionalText(body.address_state);
      patch.address_state = st ? st.toUpperCase().slice(0, 2) : null;
    }
    if (body.address_zip !== undefined || !partial)
      patch.address_zip = parseOptionalText(body.address_zip);
    if (body.notes !== undefined || !partial) patch.notes = parseOptionalText(body.notes);
    if (body.active !== undefined) patch.active = body.active !== false;
    else if (!partial) patch.active = true;
    patch.updated_at = new Date().toISOString();
    return patch;
  }

  app.get("/api/workshop-suppliers", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const q = String(req.query.q ?? "").trim();
      const activeMode = String(req.query.active ?? "1").toLowerCase();
      let query = supabaseAdmin
        .from("workshop_suppliers")
        .select(SUPPLIER_SELECT)
        .eq("workshop_id", WORKSHOP_ID)
        .order("name", { ascending: true })
        .limit(200);
      if (activeMode !== "all") query = query.eq("active", true);
      const { data, error } = await query;
      if (error) {
        if (/workshop_suppliers/i.test(error.message || "")) {
          return res.json({ items: [] });
        }
        return res.status(500).json({ error: error.message });
      }
      let items = (data ?? []) as unknown as Array<Record<string, unknown>>;
      if (q) {
        const needle = q.toLocaleLowerCase("pt-BR");
        items = items.filter((row) =>
          [row.name, row.trade_name, row.document, row.email, row.phone, row.contact_name, row.address_city]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase("pt-BR")
            .includes(needle)
        );
      }
      return res.json({ items });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-suppliers", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      let patch: Record<string, unknown>;
      try {
        patch = supplierPayloadFromBody((req.body || {}) as Record<string, unknown>, false);
      } catch (e: any) {
        return res.status(400).json({ error: e?.message ?? "Dados inválidos." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_suppliers")
        .insert({ ...patch, workshop_id: WORKSHOP_ID })
        .select(SUPPLIER_SELECT)
        .single();
      if (error) {
        if (/workshop_suppliers/i.test(error.message || "")) {
          return res.status(500).json({
            error: "Aplique a migration de fornecedores no Supabase (workshop_suppliers).",
          });
        }
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(data);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-suppliers/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { id } = req.params;
      let patch: Record<string, unknown>;
      try {
        patch = supplierPayloadFromBody((req.body || {}) as Record<string, unknown>, true);
      } catch (e: any) {
        return res.status(400).json({ error: e?.message ?? "Dados inválidos." });
      }
      if (patch.name === null) {
        return res.status(400).json({ error: "Informe o nome do fornecedor." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_suppliers")
        .update(patch)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select(SUPPLIER_SELECT)
        .maybeSingle();
      if (error) return res.status(500).json({ error: error.message });
      if (!data) return res.status(404).json({ error: "Fornecedor não encontrado." });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-suppliers/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const { id } = req.params;
      // Soft-delete: preserva histórico de compras.
      const { data, error } = await supabaseAdmin
        .from("workshop_suppliers")
        .update({ active: false, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id")
        .maybeSingle();
      if (error) return res.status(500).json({ error: error.message });
      if (!data) return res.status(404).json({ error: "Fornecedor não encontrado." });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- HISTÓRICO UNIFICADO (peças + ABS) -----------------
  app.get("/api/estoque/ledger", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase não configurado." });
      }
      const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 100) || 100));
      const perSource = Math.min(150, Math.max(limit, 40));

      let partItems: Array<Record<string, unknown>> = [];
      {
        let query = supabaseAdmin
          .from("workshop_part_stock_movements")
          .select(movementSelectColumns())
          .eq("workshop_id", WORKSHOP_ID)
          .order("created_at", { ascending: false })
          .limit(perSource);
        let { data, error } = await query;
        if (error && markMovementsPurchaseMetaMissingFromError(error.message)) {
          ({ data, error } = await supabaseAdmin
            .from("workshop_part_stock_movements")
            .select(movementSelectColumns())
            .eq("workshop_id", WORKSHOP_ID)
            .order("created_at", { ascending: false })
            .limit(perSource));
        }
        if (error && markMovementsServiceOrderMissingFromError(error.message)) {
          ({ data, error } = await supabaseAdmin
            .from("workshop_part_stock_movements")
            .select(movementSelectColumns())
            .eq("workshop_id", WORKSHOP_ID)
            .order("created_at", { ascending: false })
            .limit(perSource));
        }
        if (!error) {
          partItems = (data ?? []) as unknown as Array<Record<string, unknown>>;
        }
      }

      const partIds = [...new Set(partItems.map((r) => String(r.part_id)).filter(Boolean))];
      const nameById = new Map<string, { name: string; unit_of_measure: string }>();
      if (partIds.length > 0) {
        const { data: partsRows } = await supabaseAdmin
          .from("workshop_parts")
          .select("id, name, unit_of_measure")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", partIds);
        for (const p of (partsRows ?? []) as Array<Record<string, unknown>>) {
          nameById.set(String(p.id), {
            name: String(p.name ?? "Produto"),
            unit_of_measure: String(p.unit_of_measure || "UN"),
          });
        }
      }

      const osIds = [
        ...new Set(
          partItems
            .map((r) => (r.service_order_id != null ? String(r.service_order_id) : ""))
            .filter(Boolean)
        ),
      ];
      const osLabelById = new Map<string, string>();
      if (osIds.length > 0) {
        const { data: osRows } = await supabaseAdmin
          .from("service_orders")
          .select("id, plate, os_number, vehicle_model, customers(name)")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", osIds);
        for (const os of (osRows ?? []) as Array<Record<string, unknown>>) {
          const cust = os.customers as { name?: string } | null;
          const bits = [
            os.os_number != null ? `OS ${os.os_number}` : null,
            os.plate ? String(os.plate) : null,
            cust?.name ? String(cust.name) : null,
            os.vehicle_model ? String(os.vehicle_model) : null,
          ].filter(Boolean);
          osLabelById.set(String(os.id), bits.join(" · ") || String(os.id));
        }
      }

      const partMovements = partItems.map((r) => {
        const meta = nameById.get(String(r.part_id));
        const osId = r.service_order_id != null ? String(r.service_order_id) : null;
        return {
          id: String(r.id),
          workshop_id: String(r.workshop_id ?? WORKSHOP_ID),
          part_id: String(r.part_id),
          movement_type: String(r.movement_type) as WorkshopPartStockMovementType,
          quantity: Number(r.quantity ?? 0),
          unit_price: r.unit_price != null ? Number(r.unit_price) : null,
          total_amount: r.total_amount != null ? Number(r.total_amount) : null,
          notes: (r.notes as string) ?? null,
          barcode_scanned: (r.barcode_scanned as string) ?? null,
          recorded_by_name: (r.recorded_by_name as string) ?? null,
          stock_before: Number(r.stock_before ?? 0),
          stock_after: Number(r.stock_after ?? 0),
          created_at: String(r.created_at),
          service_order_id: osId,
          service_order_label: osId ? osLabelById.get(osId) ?? null : null,
          supplier_id: r.supplier_id != null ? String(r.supplier_id) : null,
          supplier_name: (r.supplier_name as string) ?? null,
          nfe_number: (r.nfe_number as string) ?? null,
          unit_cost: r.unit_cost != null ? Number(r.unit_cost) : null,
          product_total: r.product_total != null ? Number(r.product_total) : null,
          invoice_total: r.invoice_total != null ? Number(r.invoice_total) : null,
          purchase_id: r.purchase_id != null ? String(r.purchase_id) : null,
          part_name: meta?.name ?? null,
          part_unit_of_measure: meta?.unit_of_measure ?? "UN",
          part_photo_url: null,
        };
      });

      let absMovements: WorkshopAbsModuleMovementListItem[] = [];
      const { data: absRows, error: absErr } = await supabaseAdmin
        .from("workshop_abs_module_movements")
        .select(
          "id, workshop_id, module_id, movement_type, from_status, to_status, from_location, to_location, " +
            "reason_type, reason_ref, notes, recorded_by_name, service_order_id, created_at, " +
            "module:workshop_abs_modules(public_id, module_kind, manufacturer, sequence_number, status, original_code, unit_cost, unit_price)"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .order("created_at", { ascending: false })
        .limit(perSource);
      if (!absErr && absRows) {
        absMovements = (absRows as unknown as Array<Record<string, unknown>>).map((row) => {
          const mod = (row.module as Record<string, unknown> | null) || {};
          return {
            id: String(row.id),
            workshop_id: String(row.workshop_id ?? ""),
            module_id: String(row.module_id),
            movement_type: row.movement_type as WorkshopAbsModuleMovementListItem["movement_type"],
            from_status: (row.from_status as string) ?? null,
            to_status: (row.to_status as string) ?? null,
            from_location: (row.from_location as string) ?? null,
            to_location: (row.to_location as string) ?? null,
            reason_type: (row.reason_type as string) ?? null,
            reason_ref: (row.reason_ref as string) ?? null,
            notes: (row.notes as string) ?? null,
            recorded_by_name: (row.recorded_by_name as string) ?? null,
            service_order_id: row.service_order_id != null ? String(row.service_order_id) : null,
            created_at: String(row.created_at),
            public_id: String(mod.public_id ?? ""),
            module_kind: (mod.module_kind as string) ?? null,
            manufacturer: (mod.manufacturer as string) ?? null,
            sequence_number: mod.sequence_number != null ? Number(mod.sequence_number) : null,
            status: (mod.status as string) ?? null,
            original_code: (mod.original_code as string) ?? null,
            unit_cost: mod.unit_cost != null ? Number(mod.unit_cost) : null,
            unit_price: mod.unit_price != null ? Number(mod.unit_price) : null,
          };
        });
      }

      const items = mergeEstoqueLedger(partMovements as any, absMovements, limit);
      return res.json({ items });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/estoque/ledger:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- CATEGORIAS DO ESTOQUE DE PEÇAS -----------------
  app.get("/api/workshop-part-categories", async (_req, res) => {
    try {
      if (isWorkshopPartDevMemoryActive(!!(supabaseAdmin && WORKSHOP_ID))) {
        return res.json([]);
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_part_categories")
        .select("id, name, sort_order, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) {
        console.error("[API] Erro ao listar categorias do estoque:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-part-categories:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-part-categories", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { name, sort_order } = req.body || {};
      const trimmed = typeof name === "string" ? name.trim() : "";
      if (!trimmed) {
        return res.status(400).json({ error: "Nome da categoria é obrigatório." });
      }
      const sortOrder = Number(sort_order ?? 0);
      const { data, error } = await supabaseAdmin
        .from("workshop_part_categories")
        .insert({
          workshop_id: WORKSHOP_ID,
          name: trimmed,
          sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
        })
        .select("id, name, sort_order, created_at")
        .single();
      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe uma categoria com este nome." });
        }
        console.error("[API] Erro ao criar categoria do estoque:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-part-categories:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-part-categories/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;
      const { name, sort_order } = req.body || {};
      const patch: Record<string, unknown> = {};
      if (name !== undefined) {
        const trimmed = String(name).trim();
        if (!trimmed) return res.status(400).json({ error: "Nome da categoria é obrigatório." });
        patch.name = trimmed;
      }
      if (sort_order !== undefined) {
        const n = Number(sort_order);
        if (!Number.isFinite(n)) {
          return res.status(400).json({ error: "Ordem inválida." });
        }
        patch.sort_order = n;
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ error: "Nada para atualizar." });
      }
      const { data, error } = await supabaseAdmin
        .from("workshop_part_categories")
        .update(patch)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id, name, sort_order, created_at")
        .single();
      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe uma categoria com este nome." });
        }
        console.error("[API] Erro ao atualizar categoria do estoque:", error);
        return res.status(500).json({ error: error.message });
      }
      if (!data) return res.status(404).json({ error: "Categoria não encontrada." });
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop-part-categories/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-part-categories/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { id } = req.params;
      const { error } = await supabaseAdmin
        .from("workshop_part_categories")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        console.error("[API] Erro ao excluir categoria do estoque:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-part-categories/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-parts/:partId/categories", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const { partId } = req.params;
      const { categoryIds } = req.body || {};
      if (!Array.isArray(categoryIds)) {
        return res.status(400).json({ error: "categoryIds deve ser um array de IDs." });
      }
      const ids = categoryIds.map((x: unknown) => String(x)).filter(Boolean);
      const { data: partRow, error: partErr } = await supabaseAdmin
        .from("workshop_parts")
        .select("id")
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (partErr || !partRow) {
        return res.status(404).json({ error: "Peça não encontrada." });
      }
      if (ids.length > 0) {
        const { data: cats, error: catErr } = await supabaseAdmin
          .from("workshop_part_categories")
          .select("id")
          .eq("workshop_id", WORKSHOP_ID)
          .in("id", ids);
        if (catErr) {
          console.error("[API] Erro ao validar categorias da peça:", catErr);
          return res.status(500).json({ error: catErr.message });
        }
        const valid = new Set((cats ?? []).map((c: { id: string }) => c.id));
        for (const cid of ids) {
          if (!valid.has(cid)) {
            return res.status(400).json({ error: "Categoria inválida ou de outra oficina." });
          }
        }
      }
      const { error: delErr } = await supabaseAdmin
        .from("workshop_part_category_members")
        .delete()
        .eq("part_id", partId);
      if (delErr) {
        console.error("[API] Erro ao limpar categorias da peça:", delErr);
        return res.status(500).json({ error: delErr.message });
      }
      if (ids.length > 0) {
        const rows = ids.map((category_id: string) => ({ part_id: partId, category_id }));
        const { error: insErr } = await supabaseAdmin.from("workshop_part_category_members").insert(rows);
        if (insErr) {
          console.error("[API] Erro ao vincular categorias da peça:", insErr);
          return res.status(500).json({ error: insErr.message });
        }
      }
      const { data: fullPart, error: fullErr } = await supabaseAdmin
        .from("workshop_parts")
        .select(workshopPartSelect())
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (fullErr || !fullPart) {
        return res.status(500).json({ error: fullErr?.message ?? "Peça não encontrada após atualizar." });
      }
      return respondWorkshopPart(res, fullPart as unknown as Record<string, unknown>);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop-parts/:partId/categories:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /** OS do laboratório vinculada ao produto (identificação do módulo ou peça em orçamento). */
  app.get("/api/workshop-parts/:id/lab-context", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }
      const partId = String(req.params.id || "").trim();
      if (!partId) {
        return res.status(400).json({ error: "ID do produto é obrigatório." });
      }

      const { data: part, error: partErr } = await supabaseAdmin
        .from("workshop_parts")
        .select("id, name, numeric_code, original_code")
        .eq("id", partId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();

      if (partErr) {
        console.error("[API] lab-context (part):", partErr);
        return res.status(500).json({ error: partErr.message });
      }
      if (!part) {
        return res.status(404).json({ error: "Produto não encontrado." });
      }

      const matchKeys = new Set<string>();
      for (const raw of [part.name, part.numeric_code, part.original_code]) {
        const k = String(raw ?? "").trim().toLowerCase();
        if (k) matchKeys.add(k);
      }

      const { data: moduleOrders, error: ordersErr } = await supabaseAdmin
        .from("service_orders")
        .select(
          "id, os_number, issue_description, vehicle_model, vehicle_brand, module_identification, module_kind, module_vehicle_kind, module_product_other, plate, mileage_km, vehicle_year, vehicle_engine_info, status, updated_at, created_at, customers(name)"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .eq("order_type", "module")
        .order("updated_at", { ascending: false })
        .limit(400);

      if (ordersErr) {
        console.error("[API] lab-context (orders):", ordersErr);
        return res.status(500).json({ error: ordersErr.message });
      }

      const orders = (moduleOrders ?? []) as Record<string, unknown>[];
      let best: Record<string, unknown> | null = null;
      let bestTs = 0;

      const consider = (row: Record<string, unknown>) => {
        const ts = Math.max(
          new Date(String(row.updated_at ?? 0)).getTime(),
          new Date(String(row.created_at ?? 0)).getTime()
        );
        if (!best || ts > bestTs) {
          best = row;
          bestTs = ts;
        }
      };

      for (const o of orders) {
        const modId = String(o.module_identification ?? "").trim().toLowerCase();
        const modOther = String(o.module_product_other ?? "").trim().toLowerCase();
        if ((modId && matchKeys.has(modId)) || (modOther && matchKeys.has(modOther))) {
          consider(o);
        }
      }

      const moduleIds = orders.map((o) => String(o.id ?? "")).filter(Boolean);
      if (moduleIds.length > 0) {
        const chunkSize = 150;
        for (let i = 0; i < moduleIds.length; i += chunkSize) {
          const chunk = moduleIds.slice(i, i + chunkSize);
          const { data: budgets, error: budgetsErr } = await supabaseAdmin
            .from("budgets")
            .select("service_order_id, parts, updated_at, created_at")
            .eq("workshop_id", WORKSHOP_ID)
            .in("service_order_id", chunk);

          if (budgetsErr) {
            console.error("[API] lab-context (budgets):", budgetsErr);
            continue;
          }

          const linkedOrderIds = new Set<string>();
          for (const b of budgets ?? []) {
            const parts = b.parts;
            if (!Array.isArray(parts)) continue;
            const hit = parts.some(
              (p: unknown) =>
                p &&
                typeof p === "object" &&
                String((p as { workshopPartId?: string }).workshopPartId ?? "") === partId
            );
            if (hit && b.service_order_id) {
              linkedOrderIds.add(String(b.service_order_id));
            }
          }

          for (const o of orders) {
            if (linkedOrderIds.has(String(o.id ?? ""))) {
              consider(o);
            }
          }
        }
      }

      if (!best) {
        return res.json({ context: null });
      }

      const customer =
        best.customers && typeof best.customers === "object" && "name" in best.customers
          ? String((best.customers as { name?: string }).name ?? "")
          : null;

      return res.json({
        context: {
          service_order_id: best.id,
          os_number: best.os_number ?? null,
          issue_description: best.issue_description ?? null,
          customer_name: customer,
          vehicle_model: best.vehicle_model ?? null,
          vehicle_brand: best.vehicle_brand ?? null,
          module_identification: best.module_identification ?? null,
          module_kind: best.module_kind ?? null,
          module_vehicle_kind: best.module_vehicle_kind ?? null,
          module_product_other: best.module_product_other ?? null,
          plate: best.plate ?? null,
          mileage_km: best.mileage_km ?? null,
          vehicle_year: best.vehicle_year ?? null,
          vehicle_engine_info: best.vehicle_engine_info ?? null,
          status: best.status ?? null,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-parts/:id/lab-context:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- MÓDULOS ABS (inventário individual + QR) -----------------
  registerAbsModuleRoutes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    upload,
    photosBucket: VEHICLE_PHOTOS_BUCKET,
    // Excluir módulos ABS do estoque: senha da Gerência (ou proteção do estoque).
    verifyDeletePassword: verifyStockGuardPassword,
    denyElevationPassword: async (req, baseError) =>
      elevationPasswordDeniedPayload(req as express.Request, baseError),
    clearElevationPasswordFailures: async (req) => {
      await resetElevationPasswordFailures(req as express.Request);
    },
  });

  // ----------------- TÉCNICOS DA OFICINA (atribuição nos cards) -----------------
  const capitalizeTechnicianName = (s: string) =>
    (s || "").trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");

  app.get("/api/workshop-technicians", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_technicians")
        .select("id, slug, name, color_style, sort_order, photo_url, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });

      if (error) {
        if (isMissingRelationError(error.message)) {
          return res.json([]);
        }
        // Coluna photo_url ausente em schema antigo: tenta sem ela.
        if (/photo_url/i.test(error.message || "")) {
          const retry = await supabaseAdmin
            .from("workshop_technicians")
            .select("id, slug, name, color_style, sort_order, created_at")
            .eq("workshop_id", WORKSHOP_ID)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });
          if (!retry.error) return res.json(retry.data ?? []);
        }
        console.error("[API] Erro ao listar técnicos:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop-technicians:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.post("/api/workshop-technicians", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { slug, name, color_style } = req.body;
      const slugTrimmed = typeof slug === "string" ? String(slug).trim().toLowerCase().replace(/\s+/g, "_") : "";
      const nameTrimmed = typeof name === "string" ? name.trim() : "";
      const color = typeof color_style === "string" && color_style.trim() ? color_style.trim().toLowerCase() : null;

      if (!slugTrimmed) {
        return res.status(400).json({ error: "Identificador (slug) do técnico é obrigatório." });
      }
      if (!nameTrimmed) {
        return res.status(400).json({ error: "Nome do técnico é obrigatório." });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_technicians")
        .insert({
          workshop_id: WORKSHOP_ID,
          slug: slugTrimmed,
          name: capitalizeTechnicianName(nameTrimmed),
          color_style: color,
          sort_order: 0,
        })
        .select("id, slug, name, color_style, sort_order, photo_url, created_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe um técnico com este identificador." });
        }
        console.error("[API] Erro ao criar técnico:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(201).json(data);
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop-technicians:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.put("/api/workshop-technicians/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;
      const { slug, name, color_style } = req.body;
      const slugTrimmed = typeof slug === "string" ? String(slug).trim().toLowerCase().replace(/\s+/g, "_") : undefined;
      const nameTrimmed = typeof name === "string" ? name.trim() : undefined;
      const color = color_style !== undefined
        ? (typeof color_style === "string" && color_style.trim() ? color_style.trim().toLowerCase() : null)
        : undefined;

      const updatePayload: any = {};
      if (slugTrimmed !== undefined) updatePayload.slug = slugTrimmed;
      if (nameTrimmed !== undefined) updatePayload.name = capitalizeTechnicianName(nameTrimmed);
      if (color !== undefined) updatePayload.color_style = color;

      if (Object.keys(updatePayload).length === 0) {
        return res.status(400).json({ error: "Nada para atualizar." });
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_technicians")
        .update(updatePayload)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id, slug, name, color_style, sort_order, photo_url, created_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({ error: "Já existe um técnico com este identificador." });
        }
        console.error("[API] Erro ao atualizar técnico:", error);
        return res.status(500).json({ error: error.message });
      }

      if (!data) {
        return res.status(404).json({ error: "Técnico não encontrado." });
      }

      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop-technicians/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  app.delete("/api/workshop-technicians/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;

      const { error } = await supabaseAdmin
        .from("workshop_technicians")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] Erro ao excluir técnico:", error);
        return res.status(500).json({ error: error.message });
      }

      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop-technicians/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Upload da foto do técnico (arquivo ou câmera)
  app.post(
    "/api/workshop-technicians/:id/photo",
    upload.single("file"),
    async (req, res) => {
      try {
        if (!supabaseAdmin || !WORKSHOP_ID) {
          return res.status(500).json({
            error:
              "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
          });
        }

        const { id: technicianId } = req.params;
        const file = req.file;

        if (!file) {
          return res.status(400).json({ error: "Arquivo de imagem não enviado." });
        }

        const { data: tech, error: techError } = await supabaseAdmin
          .from("workshop_technicians")
          .select("id")
          .eq("id", technicianId)
          .eq("workshop_id", WORKSHOP_ID)
          .single();

        if (techError || !tech) {
          return res.status(404).json({ error: "Técnico não encontrado." });
        }

        const bucket = VEHICLE_PHOTOS_BUCKET;
        const ext = (file.mimetype === "image/jpeg" || file.mimetype === "image/jpg") ? "jpg" : file.mimetype === "image/png" ? "png" : "webp";
        const pathInBucket = `${WORKSHOP_ID}/technicians/${technicianId}/photo.${ext}`;

        const { error: uploadError } = await supabaseAdmin.storage
          .from(bucket)
          .upload(pathInBucket, file.buffer, {
            contentType: file.mimetype,
            upsert: true,
          });

        if (uploadError) {
          console.error("[API] Erro ao enviar foto do técnico:", uploadError);
          return res.status(500).json({ error: uploadError.message });
        }

        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
        const photoUrlWithCacheBust = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;

        const { data: updated, error: updateError } = await supabaseAdmin
          .from("workshop_technicians")
          .update({ photo_url: photoUrlWithCacheBust })
          .eq("id", technicianId)
          .eq("workshop_id", WORKSHOP_ID)
          .select("id, slug, name, color_style, sort_order, photo_url, created_at")
          .single();

        if (updateError) {
          console.error("[API] Erro ao atualizar photo_url do técnico:", updateError);
          return res.status(500).json({ error: updateError.message });
        }

        return res.json(updated);
      } catch (err: any) {
        console.error("[API] Erro em POST /api/workshop-technicians/:id/photo:", err);
        return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  );

  // Upload da foto do perfil do administrador (SEC-04.2: só Gerência, antes do Storage)
  app.post(
    "/api/workshop-admin/photo",
    async (req, res, next) => {
      const actor = await loadWorkshopSettingsActor(req);
      const authz = authorizeAdminPhotoUpload(actor);
      if (!authz.ok) {
        console.warn(
          "[API] workshop-admin photo authz deny",
          JSON.stringify(
            workshopSettingsAuthzLogFields(authz, {
              route: "POST /api/workshop-admin/photo",
              role: actor.role,
            })
          )
        );
        return res.status(403).json({
          error: workshopSettingsAuthzErrorMessage(authz),
          code: "permission_denied",
        });
      }
      return next();
    },
    upload.single("file"),
    async (req, res) => {
      try {
        if (!supabaseAdmin || !WORKSHOP_ID) {
          return res.status(500).json({
            error:
              "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
          });
        }
        const file = req.file;
        if (!file || !file.buffer?.length) {
          return res.status(400).json({ error: "Arquivo de imagem não enviado." });
        }
        const bucket = VEHICLE_PHOTOS_BUCKET;
        const mime = (file.mimetype || "").toLowerCase();
        const ext =
          mime === "image/png"
            ? "png"
            : mime === "image/webp"
              ? "webp"
              : "jpg";
        const contentType =
          mime === "image/png" || mime === "image/webp" || mime === "image/jpeg" || mime === "image/jpg"
            ? mime === "image/jpg"
              ? "image/jpeg"
              : mime
            : "image/jpeg";
        const pathInBucket = `${WORKSHOP_ID}/admin/photo.${ext}`;
        const { error: uploadError } = await supabaseAdmin.storage
          .from(bucket)
          .upload(pathInBucket, file.buffer, {
            contentType,
            upsert: true,
          });
        if (uploadError) {
          console.error("[API] Erro ao enviar foto do admin:", uploadError);
          return res.status(500).json({ error: uploadError.message });
        }
        const { data: { publicUrl } } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
        if (!publicUrl) {
          return res.status(500).json({ error: "Não foi possível obter a URL pública da foto." });
        }
        const photoUrlWithCacheBust = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;
        const { error: updateErr } = await supabaseAdmin.from("workshop_settings").upsert(
          { workshop_id: WORKSHOP_ID, key: "admin_photo_url", value: photoUrlWithCacheBust, updated_at: new Date().toISOString() },
          { onConflict: "workshop_id,key" }
        );
        if (updateErr) {
          console.error("[API] Erro ao atualizar admin_photo_url:", updateErr);
          return res.status(500).json({ error: updateErr.message });
        }
        return res.json({ adminPhotoUrl: photoUrlWithCacheBust });
      } catch (err: any) {
        console.error("[API] Erro em POST /api/workshop-admin/photo:", err);
        return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  );

  /** Foto ilustrativa de um tipo de peça do laboratório (atualiza lab_product_kinds). SEC-04.2: política G2 antes do Storage. */
  app.post(
    "/api/lab-product-kinds/:kindId/photo",
    async (req, res, next) => {
      const actor = await loadWorkshopSettingsActor(req);
      const authz = authorizeLabProductKindPhoto(actor);
      if (!authz.ok) {
        console.warn(
          "[API] lab-product-kinds photo authz deny",
          JSON.stringify(
            workshopSettingsAuthzLogFields(authz, {
              route: "POST /api/lab-product-kinds/:kindId/photo",
              role: actor.role,
            })
          )
        );
        return res.status(403).json({
          error: workshopSettingsAuthzErrorMessage(authz),
          code: "permission_denied",
        });
      }
      return next();
    },
    upload.single("file"),
    async (req, res) => {
      try {
        if (!supabaseAdmin || !WORKSHOP_ID) {
          return res.status(500).json({
            error:
              "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
          });
        }
        const kindId = slugifyKindId(req.params.kindId);
        if (!kindId) {
          return res.status(400).json({ error: "Tipo de peça inválido." });
        }
        const file = req.file;
        if (!file) {
          return res.status(400).json({ error: "Arquivo de imagem não enviado." });
        }
        const bucket = VEHICLE_PHOTOS_BUCKET;
        const ext =
          file.mimetype === "image/jpeg" || file.mimetype === "image/jpg"
            ? "jpg"
            : file.mimetype === "image/png"
              ? "png"
              : "webp";
        const pathInBucket = `${WORKSHOP_ID}/lab-product-kinds/${kindId}.${ext}`;
        const { error: uploadError } = await supabaseAdmin.storage
          .from(bucket)
          .upload(pathInBucket, file.buffer, {
            contentType: file.mimetype,
            upsert: true,
          });
        if (uploadError) {
          console.error("[API] Erro ao enviar foto do tipo de peça:", uploadError);
          return res.status(500).json({ error: uploadError.message });
        }
        const {
          data: { publicUrl },
        } = supabaseAdmin.storage.from(bucket).getPublicUrl(pathInBucket);
        const photoUrlWithCacheBust = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;

        const rawKinds = await getWorkshopSettingValue("lab_product_kinds");
        const kinds = parseLabProductKindsValue(rawKinds);
        let found = false;
        const nextKinds = kinds.map((k) => {
          if (k.id !== kindId) return k;
          found = true;
          return { ...k, photoUrl: photoUrlWithCacheBust };
        });
        if (!found) {
          return res.status(404).json({
            error: "Tipo de peça não encontrado. Salve o tipo antes de enviar a foto.",
          });
        }
        const { error: updateErr } = await supabaseAdmin.from("workshop_settings").upsert(
          {
            workshop_id: WORKSHOP_ID,
            key: "lab_product_kinds",
            value: JSON.stringify(normalizeLabProductKinds(nextKinds)),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "workshop_id,key" }
        );
        if (updateErr) {
          console.error("[API] Erro ao atualizar lab_product_kinds com foto:", updateErr);
          return res.status(500).json({ error: updateErr.message });
        }
        return res.json({
          photoUrl: photoUrlWithCacheBust,
          labProductKinds: normalizeLabProductKinds(nextKinds),
        });
      } catch (err: any) {
        console.error("[API] Erro em POST /api/lab-product-kinds/:kindId/photo:", err);
        return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
      }
    }
  );

  app.put("/api/service-orders/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({
          error:
            "Supabase ou WORKSHOP_ID não configurados. Verifique variáveis de ambiente.",
        });
      }

      const { id } = req.params;
      const {
        status,
        issueDescription,
        aiAnalysis,
        assignedTechnician,
        garantiaTag,
        temporarilyAbsent,
        mileageKm,
        deliveryDate,
        vehicleObservations,
        vehicleModel,
        moduleIdentification,
        plate,
        orderType: bodyOrderType,
        vehicleCategory: bodyVehicleCategoryPut,
        referenceLinks: bodyReferenceLinks,
        labServiceLinks: bodyLabServiceLinks,
        vehicleColor: bodyVehicleColorPut,
        vehicleYear: bodyVehicleYearPut,
        vehicleEngineInfo: bodyVehicleEngineInfoPut,
        vehicleChassis: bodyVehicleChassisPut,
        vehicleBrand: bodyVehicleBrandPut,
        moduleKind: bodyModuleKindPut,
        moduleVehicleKind: bodyModuleVehicleKindPut,
        moduleProductOther: bodyModuleProductOtherPut,
        diagnosticAuthorizationSignaturePath,
      } = req.body;
      const putActor = await loadWorkshopSettingsActor(req);
      if (putActor.load !== "ok" || (putActor.role !== "admin" && putActor.role !== "user")) {
        return res.status(403).json({
          error: "Sem permissão para esta operação.",
          code: "permission_denied",
        });
      }
      const putDecision = assessServiceOrderPut({
        body: req.body,
        role: putActor.role,
        fullAccess: putActor.permissions?.full_access === true,
        permissions: putActor.permissions || {},
      });
      if (!putDecision.ok) {
        return res.status(403).json({
          error: "Sem permissão para esta operação.",
          code: "permission_denied",
        });
      }
      const sessionActor = await resolvePutNotificationActor(putActor);
      if (!sessionActor.ok) {
        return res.status(403).json({
          error: "Sem permissão para esta operação.",
          code: "permission_denied",
        });
      }

      const updatePayload: any = {};
      /** Links normalizados quando o body manda `labServiceLinks` (para cascatear exclusão das OS lab removidas). */
      let normalizedLabServiceLinks:
        | {
            id: string;
            serviceLabel: string;
            serviceDetails: string | null;
            source: "budget" | "manual";
            sourceBudgetId: string | null;
            sourceBudgetItemIndex: number | null;
            laboratoryOrderId: string;
            createdAt: string;
          }[]
        | null = null;
      if (vehicleModel !== undefined) {
        updatePayload.vehicle_model = typeof vehicleModel === "string" ? vehicleModel.trim() : "";
      }
      if (bodyVehicleBrandPut !== undefined) {
        updatePayload.vehicle_brand =
          bodyVehicleBrandPut == null || String(bodyVehicleBrandPut).trim() === ""
            ? null
            : String(bodyVehicleBrandPut).trim();
      }
      if (moduleIdentification !== undefined) {
        updatePayload.module_identification = typeof moduleIdentification === "string" ? moduleIdentification.trim() : null;
      }
      if (bodyModuleKindPut !== undefined) {
        const mk = parseModuleKind(bodyModuleKindPut);
        updatePayload.module_kind = mk;
      }
      if (bodyModuleVehicleKindPut !== undefined) {
        const mv = parseModuleVehicleKind(bodyModuleVehicleKindPut);
        updatePayload.module_vehicle_kind = mv;
      }
      if (bodyModuleProductOtherPut !== undefined) {
        const otherT =
          bodyModuleProductOtherPut == null
            ? null
            : String(bodyModuleProductOtherPut).trim() || null;
        updatePayload.module_product_other = otherT;
      }
      if (bodyModuleKindPut !== undefined) {
        const mkPut = parseModuleKind(bodyModuleKindPut);
        if (mkPut !== "outro") {
          updatePayload.module_product_other = null;
        }
      }
      if (plate !== undefined) {
        updatePayload.plate = typeof plate === "string" ? String(plate).trim().toUpperCase() : "";
      }
      if (mileageKm !== undefined) {
        updatePayload.mileage_km = mileageKm == null || String(mileageKm).trim() === '' ? null : String(mileageKm).trim();
      }
      if (deliveryDate !== undefined) {
        updatePayload.delivery_date = deliveryDate == null || String(deliveryDate).trim() === '' ? null : String(deliveryDate).trim();
      }
      if (vehicleObservations !== undefined) {
        updatePayload.vehicle_observations =
          vehicleObservations == null || String(vehicleObservations).trim() === ''
            ? null
            : String(vehicleObservations).trim();
      }
      if (status !== undefined) {
        if (!ALL_STATUSES.includes(status)) {
          return res.status(400).json({ error: "Status inválido." });
        }
        updatePayload.status = status;
        if (status === "GARANTIA") {
          updatePayload.garantia_tag = true;
        }
      }
      if (issueDescription !== undefined)
        updatePayload.issue_description = issueDescription;
      if (aiAnalysis !== undefined) updatePayload.ai_analysis = aiAnalysis;
      if (assignedTechnician !== undefined) {
        if (assignedTechnician === null || assignedTechnician === "") {
          updatePayload.assigned_technician = null;
        } else {
          const techId = typeof assignedTechnician === "string" ? assignedTechnician.trim() : "";
          const { data: techUser } = await supabaseAdmin
            .from("workshop_system_users")
            .select("id")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("id", techId)
            .eq("is_technician", true)
            .maybeSingle();
          if (techUser) {
            updatePayload.assigned_technician = techId;
          } else {
            return res.status(400).json({ error: "Técnico inválido. Marque o usuário como técnico da oficina em Usuários do sistema." });
          }
        }
      }
      if (garantiaTag === true) {
        updatePayload.garantia_tag = true;
      }
      if (garantiaTag === false) {
        updatePayload.garantia_tag = false;
      }
      if (temporarilyAbsent === true) {
        updatePayload.temporarily_absent = true;
      }
      if (temporarilyAbsent === false) {
        updatePayload.temporarily_absent = false;
      }
      if (bodyOrderType === "vehicle" || bodyOrderType === "module") {
        updatePayload.order_type = bodyOrderType;
        if (bodyOrderType === "module") {
          updatePayload.plate = null;
          updatePayload.mileage_km = null;
          updatePayload.vehicle_color = null;
          updatePayload.vehicle_year = null;
          updatePayload.vehicle_engine_info = null;
          updatePayload.vehicle_chassis = null;
          updatePayload.vehicle_brand = null;
        } else if (bodyOrderType === "vehicle") {
          updatePayload.module_kind = null;
          updatePayload.module_vehicle_kind = null;
        }
      }
      if (bodyVehicleCategoryPut !== undefined) {
        if (bodyVehicleCategoryPut === null || bodyVehicleCategoryPut === "") {
          updatePayload.vehicle_category = null;
        } else if (typeof bodyVehicleCategoryPut === "string") {
          updatePayload.vehicle_category = bodyVehicleCategoryPut.trim() || null;
        }
      }
      if (bodyVehicleColorPut !== undefined) {
        updatePayload.vehicle_color =
          bodyVehicleColorPut == null || String(bodyVehicleColorPut).trim() === ""
            ? null
            : String(bodyVehicleColorPut).trim();
      }
      if (bodyVehicleYearPut !== undefined) {
        updatePayload.vehicle_year =
          bodyVehicleYearPut == null || String(bodyVehicleYearPut).trim() === ""
            ? null
            : String(bodyVehicleYearPut).trim();
      }
      if (bodyVehicleEngineInfoPut !== undefined) {
        updatePayload.vehicle_engine_info =
          bodyVehicleEngineInfoPut == null || String(bodyVehicleEngineInfoPut).trim() === ""
            ? null
            : String(bodyVehicleEngineInfoPut).trim();
      }
      if (bodyVehicleChassisPut !== undefined) {
        updatePayload.vehicle_chassis =
          bodyVehicleChassisPut == null || String(bodyVehicleChassisPut).trim() === ""
            ? null
            : String(bodyVehicleChassisPut).trim();
      }
      if (bodyReferenceLinks !== undefined) {
        if (!Array.isArray(bodyReferenceLinks)) {
          return res.status(400).json({ error: "referenceLinks deve ser um array." });
        }
        const normalized: { id: string; label: string; url: string }[] = [];
        for (const item of bodyReferenceLinks.slice(0, 30)) {
          if (!item || typeof item !== "object") continue;
          const o = item as Record<string, unknown>;
          const labelRaw = typeof o.label === "string" ? o.label.trim().slice(0, 120) : "";
          let urlStr = typeof o.url === "string" ? o.url.trim() : "";
          if (!urlStr) continue;
          if (!/^https?:\/\//i.test(urlStr)) {
            urlStr = urlStr.startsWith("//") ? `https:${urlStr}` : `https://${urlStr.replace(/^\/+/, "")}`;
          }
          let href: string;
          try {
            const u = new URL(urlStr);
            if (u.protocol !== "http:" && u.protocol !== "https:") continue;
            href = u.href;
          } catch {
            continue;
          }
          const id =
            typeof o.id === "string" && o.id.trim()
              ? o.id.trim().slice(0, 80)
              : crypto.randomUUID();
          const label = labelRaw || href;
          normalized.push({ id, label, url: href });
        }
        updatePayload.reference_links = normalized;
      }
      if (bodyLabServiceLinks !== undefined) {
        if (!Array.isArray(bodyLabServiceLinks)) {
          return res.status(400).json({ error: "labServiceLinks deve ser um array." });
        }
        const normalized: {
          id: string;
          serviceLabel: string;
          serviceDetails: string | null;
          source: "budget" | "manual";
          sourceBudgetId: string | null;
          sourceBudgetItemIndex: number | null;
          laboratoryOrderId: string;
          createdAt: string;
        }[] = [];
        for (const item of bodyLabServiceLinks.slice(0, 80)) {
          if (!item || typeof item !== "object") continue;
          const o = item as Record<string, unknown>;
          const serviceLabel = typeof o.serviceLabel === "string" ? o.serviceLabel.trim().slice(0, 180) : "";
          const serviceDetailsRaw =
            typeof o.serviceDetails === "string" ? o.serviceDetails.trim().slice(0, 2000) : "";
          const serviceDetails = serviceDetailsRaw || null;
          const sourceRaw = typeof o.source === "string" ? o.source.trim().toLowerCase() : "";
          const source = sourceRaw === "budget" ? "budget" : "manual";
          const laboratoryOrderId =
            typeof o.laboratoryOrderId === "string" ? o.laboratoryOrderId.trim().slice(0, 80) : "";
          if (!serviceLabel || !laboratoryOrderId) continue;
          const sourceBudgetId =
            typeof o.sourceBudgetId === "string" && o.sourceBudgetId.trim()
              ? o.sourceBudgetId.trim().slice(0, 80)
              : null;
          const sourceBudgetItemIndex = Number.isFinite(Number(o.sourceBudgetItemIndex))
            ? Number(o.sourceBudgetItemIndex)
            : null;
          const id =
            typeof o.id === "string" && o.id.trim()
              ? o.id.trim().slice(0, 80)
              : crypto.randomUUID();
          const createdAt =
            typeof o.createdAt === "string" && o.createdAt.trim()
              ? o.createdAt.trim()
              : new Date().toISOString();
          normalized.push({
            id,
            serviceLabel,
            serviceDetails,
            source,
            sourceBudgetId,
            sourceBudgetItemIndex,
            laboratoryOrderId,
            createdAt,
          });
        }
        normalizedLabServiceLinks = normalized;
        updatePayload.lab_service_links = normalized;
      }

      if (diagnosticAuthorizationSignaturePath !== undefined) {
        const raw = diagnosticAuthorizationSignaturePath;
        if (raw === null || (typeof raw === "string" && raw.trim() === "")) {
          updatePayload.diagnostic_authorization_signature_path = null;
          updatePayload.diagnostic_authorization_signed_at = null;
        } else if (typeof raw === "string") {
          const p = raw.trim();
          const prefix = `${WORKSHOP_ID}/${id}/`;
          if (!p.startsWith(prefix)) {
            return res.status(400).json({
              error: "Caminho da assinatura inválido para esta ordem de serviço.",
            });
          }
          updatePayload.diagnostic_authorization_signature_path = p;
          updatePayload.diagnostic_authorization_signed_at = new Date().toISOString();
        } else {
          return res.status(400).json({ error: "diagnosticAuthorizationSignaturePath inválido." });
        }
      }

      if (Object.keys(updatePayload).length === 0) {
        return res.status(400).json({ error: "Nada para atualizar." });
      }

      const { data: previous } = await supabaseAdmin
        .from("service_orders")
        .select(
          "status, issue_description, delivery_date, assigned_technician, plate, vehicle_model, order_type, bench_slot, bench_queued_at, oficina_shelf, external_repair, lab_service_links, customers(name)"
        )
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (status !== undefined) {
        const reopen = assessServiceOrderPut({
          body: { status },
          role: putActor.role,
          fullAccess: putActor.permissions?.full_access === true,
          permissions: putActor.permissions || {},
          previousStatus: previous ? String((previous as { status?: string }).status ?? "") : null,
        });
        if (!reopen.ok) {
          return res.status(403).json({
            error: "Sem permissão para esta operação.",
            code: "permission_denied",
          });
        }
      }

      // Pátio (veículo): sair de Aguardando avaliação exige técnico responsável.
      if (previous && updatePayload.status !== undefined) {
        const prevStatus = String((previous as { status?: string }).status ?? "");
        const nextStatus = String(updatePayload.status);
        const prevOrderType = String((previous as { order_type?: string }).order_type ?? "");
        const effectiveTech =
          updatePayload.assigned_technician !== undefined
            ? updatePayload.assigned_technician
            : (previous as { assigned_technician?: string | null }).assigned_technician;
        if (
          patioRequiresTechnicianToLeaveWaitingEval({
            orderType: prevOrderType,
            fromStatus: prevStatus,
            toStatus: nextStatus,
            hasTechnician: Boolean(effectiveTech && String(effectiveTech).trim()),
          })
        ) {
          return res.status(400).json({
            error: PATIO_WAITING_EVAL_TECH_REQUIRED_MESSAGE,
            code: "technician_required",
          });
        }
      }

      // Bancada do laboratório: endereço físico (oficina/depósito) NÃO muda com a etapa —
      // só via Saída/Retorno, editores manuais ou arquivamento.
      // Paralelo: letra da oficina A–X.
      const effectiveOrderType =
        (updatePayload.order_type as string | undefined) ??
        (previous as { order_type?: string } | null)?.order_type ??
        null;

      // Marcar garantia no lab sem status: direciona para a etapa Garantia (bancada).
      if (
        effectiveOrderType === "module" &&
        updatePayload.garantia_tag === true &&
        updatePayload.status === undefined &&
        previous &&
        String((previous as { status?: string }).status ?? "") !== "GARANTIA"
      ) {
        updatePayload.status = "GARANTIA";
      }

      if (
        updatePayload.status !== undefined &&
        effectiveOrderType === "module" &&
        previous &&
        (previous as { status?: string }).status !== updatePayload.status
      ) {
        const nextStatus = String(updatePayload.status);
        // Endereço físico (oficina/depósito) NÃO muda com a etapa — só via Saída/Retorno
        // ou editores manuais. Arquivamento limpa o local.
        if (nextStatus === CANCELLED_STATUS) {
          updatePayload.bench_slot = null;
          updatePayload.bench_slot_at = null;
          updatePayload.bench_queued_at = null;
          updatePayload.oficina_shelf = null;
        }

        // Conserto externo: carimba datas automaticamente ao enviar/registrar retorno.
        const prevStatus = String((previous as { status?: string }).status ?? "");
        const today = new Date().toISOString().slice(0, 10);
        const prevExternal =
          (previous as { external_repair?: ExternalRepair | null }).external_repair ?? null;
        if (nextStatus === "EM_CONSERTO_EXTERNO") {
          const merged: ExternalRepair = { ...(prevExternal ?? {}) };
          if (!merged.sentAt) merged.sentAt = today;
          updatePayload.external_repair = merged;
        } else if (
          (nextStatus === "CHEGADA_CONSERTO" ||
            nextStatus === "EM_SERVICO" ||
            nextStatus === "FINALIZADO") &&
          prevStatus === "EM_CONSERTO_EXTERNO"
        ) {
          const merged: ExternalRepair = { ...(prevExternal ?? {}) };
          if (!merged.returnedAt) merged.returnedAt = today;
          updatePayload.external_repair = merged;
        }
      } else if (
        // Cura: módulo sem nenhum endereço → atribui letra na oficina.
        effectiveOrderType === "module" &&
        previous &&
        updatePayload.bench_slot === undefined &&
        updatePayload.bench_queued_at === undefined &&
        updatePayload.oficina_shelf === undefined
      ) {
        const statusAfter =
          (updatePayload.status as string | undefined) ??
          String((previous as { status?: string }).status ?? "");
        const prevSlot =
          typeof (previous as { bench_slot?: number | null }).bench_slot === "number"
            ? ((previous as { bench_slot?: number | null }).bench_slot as number)
            : null;
        const prevQueued = (previous as { bench_queued_at?: string | null }).bench_queued_at;
        const prevOficina = normalizeOficinaShelf(
          (previous as { oficina_shelf?: string | null }).oficina_shelf
        );
        if (
          statusUsesOficinaShelf(statusAfter) &&
          prevSlot == null &&
          !prevQueued &&
          prevOficina == null
        ) {
          updatePayload.oficina_shelf = await pickOficinaShelfForStatus(
            statusAfter,
            null,
            id
          );
          const curedSlot = await pickBenchSlotForStatus(statusAfter, null, id);
          if (curedSlot != null) {
            updatePayload.bench_slot = curedSlot;
            updatePayload.bench_slot_at = new Date().toISOString();
            updatePayload.bench_queued_at = null;
          }
        }
      }

      // Fechamento (técnicos por serviço) só na finalização do fluxo ativo.
      // Desarquivar (CANCELLED → FINALIZADO) não deve exigir isso de novo —
      // a OS já passou pelo fechamento antes de ser arquivada.
      const previousStatusForFinalize = String((previous as { status?: string } | null)?.status ?? "");
      if (
        updatePayload.status === "FINALIZADO" &&
        effectiveOrderType === "vehicle" &&
        previous &&
        previousStatusForFinalize !== "FINALIZADO" &&
        previousStatusForFinalize !== CANCELLED_STATUS
      ) {
        try {
          const techCheck = await assertServiceTechniciansCompleteForFinalize(id);
          if (techCheck.ok === false) {
            return res.status(400).json({ error: techCheck.error });
          }
        } catch (finalizeCheckErr: unknown) {
          const msg = finalizeCheckErr instanceof Error ? finalizeCheckErr.message : "Erro";
          if (/service_order_service_technicians/i.test(msg) && /does not exist|relation/i.test(msg)) {
            return res.status(500).json({
              error: "Tabela de técnicos por serviço não configurada. Aplique a migration no Supabase.",
            });
          }
          console.error("[API] Validação técnicos por serviço:", finalizeCheckErr);
          return res.status(500).json({ error: msg });
        }
      }

      updatePayload.updated_at = new Date().toISOString();

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(updatePayload)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();

      if (error) {
        console.error("[API] Erro ao atualizar service_order:", error);
        return res.status(500).json({ error: error.message });
      }

      // Remover vínculo no Pátio → arquivar também a OS/card criada no Laboratório.
      if (
        normalizedLabServiceLinks &&
        previous &&
        String((previous as { order_type?: string | null }).order_type ?? "vehicle") !== "module"
      ) {
        const prevLinksRaw = (previous as { lab_service_links?: unknown }).lab_service_links;
        const prevLabIds = new Set(
          (Array.isArray(prevLinksRaw) ? prevLinksRaw : [])
            .map((item) => {
              if (!item || typeof item !== "object") return "";
              const oid = (item as { laboratoryOrderId?: unknown }).laboratoryOrderId;
              return typeof oid === "string" ? oid.trim() : "";
            })
            .filter(Boolean)
        );
        const nextLabIds = new Set(normalizedLabServiceLinks.map((l) => l.laboratoryOrderId));
        const removedLabIds = [...prevLabIds].filter((labId) => !nextLabIds.has(labId));
        if (removedLabIds.length > 0) {
          const archivedAt = new Date().toISOString();
          const { error: cascadeErr } = await supabaseAdmin
            .from("service_orders")
            .update({
              status: CANCELLED_STATUS,
              bench_slot: null,
              bench_slot_at: null,
              bench_queued_at: null,
              oficina_shelf: null,
              updated_at: archivedAt,
            })
            .in("id", removedLabIds)
            .eq("workshop_id", WORKSHOP_ID)
            .eq("order_type", "module")
            .neq("status", CANCELLED_STATUS);
          if (cascadeErr) {
            console.error(
              "[API] Falha ao arquivar OS do laboratório ao remover vínculo do pátio:",
              cascadeErr
            );
          } else {
            await processIntakeBenchQueue();
          }
        }
      }

      if (effectiveOrderType === "module") {
        await processIntakeBenchQueue();
      }

      const techSlug = data?.assigned_technician ?? null;
      const customerNameSo = previous?.customers && typeof previous.customers === "object" && "name" in previous.customers
        ? String((previous.customers as { name: string }).name ?? "")
        : "";
      const moduleIdent =
        typeof data?.module_identification === "string" && data.module_identification.trim()
          ? data.module_identification.trim()
          : null;
      const payloadBase = {
        service_order_id: id,
        vehicle_plate: data?.plate ?? previous?.plate ?? null,
        vehicle_model:
          (typeof data?.vehicle_model === "string" && data.vehicle_model.trim()
            ? data.vehicle_model.trim()
            : null) ||
          moduleIdent ||
          (previous?.vehicle_model ?? null),
        customer_name: customerNameSo || null,
        module_identification: moduleIdent,
        os_number: data?.os_number ?? null,
        order_type: effectiveOrderType,
      };
      if (previous) {
        const statusChanged =
          updatePayload.status !== undefined && previous.status !== data?.status;
        if (statusChanged && supabaseAdmin && WORKSHOP_ID) {
          const prevStatus = String(previous.status ?? "");
          const nextStatus = String(data?.status ?? "");
          // Permanência real na etapa (Fase 3): status_entered_at + histórico.
          // Não engolir falha de histórico (evita inconsistência silenciosa).
          try {
            const actorUserIdForStage =
              typeof (req as { auth?: { u?: string } }).auth?.u === "string"
                ? String((req as { auth?: { u?: string } }).auth?.u)
                : null;
            const stageRec = await recordServiceOrderStageEntry({
              supabase: supabaseAdmin,
              workshopId: WORKSHOP_ID,
              serviceOrderId: id,
              fromStatus: prevStatus || null,
              toStatus: nextStatus,
              actorUserId: actorUserIdForStage,
              source: "api_service_order_update",
              enteredAt:
                typeof (data as { status_entered_at?: string | null })?.status_entered_at ===
                "string"
                  ? String((data as { status_entered_at?: string }).status_entered_at)
                  : undefined,
            });
            if (!stageRec.eventConfirmed && stageRec.via !== "schema_missing") {
              console.error(
                "[patio-intel] histórico de etapa não confirmado após mudança de status:",
                stageRec.via,
                stageRec.error || ""
              );
              return res.status(500).json({
                error:
                  "Etapa atualizada, mas o histórico de entrada na etapa não foi confirmado. Recarregue e verifique a OS.",
                code: "RDA_STAGE_HISTORY_INCOMPLETE",
                detail: stageRec.error || stageRec.via,
                serviceOrder: data,
              });
            }
            if (!stageRec.ok && stageRec.via === "schema_missing") {
              console.error(
                "[patio-intel] schema de histórico de etapa ausente:",
                stageRec.error || ""
              );
            }
          } catch (stageErr) {
            const msg = stageErr instanceof Error ? stageErr.message : String(stageErr);
            console.error("[patio-intel] falha ao registrar entrada na etapa:", stageErr);
            return res.status(500).json({
              error:
                "Etapa atualizada, mas falhou o registro do histórico de permanência na etapa.",
              code: "RDA_STAGE_HISTORY_EXCEPTION",
              detail: msg,
              serviceOrder: data,
            });
          }
          const kindsToPause = timeKindsToAutoPauseOnStageChange({
            previousStatus: prevStatus,
            nextStatus,
          });
          if (kindsToPause.length > 0) {
            // O trigger SQL já pausou na mesma transação do UPDATE.
            // A RPC abaixo é idempotente (só afeta status=running) e atribui ator quando ainda houver sessão.
            const actorUserId =
              typeof (req as { auth?: { u?: string } }).auth?.u === "string"
                ? String((req as { auth?: { u?: string } }).auth?.u)
                : null;
            let pauseResult: Awaited<
              ReturnType<typeof autoPauseWorkSessionsOnStageChange>
            >;
            try {
              pauseResult = await autoPauseWorkSessionsOnStageChange({
                supabase: supabaseAdmin,
                workshopId: WORKSHOP_ID,
                serviceOrderId: id,
                previousStatus: prevStatus,
                nextStatus,
                actorUserId,
              });
            } catch (pauseErr) {
              const msg =
                pauseErr instanceof Error ? pauseErr.message : String(pauseErr);
              console.error("[RDA] auto-pause on stage change threw:", pauseErr);
              pauseResult = {
                pausedCount: 0,
                sessionIds: [],
                kinds: kindsToPause,
                via: "error",
                error: msg,
              };
            }

            if (pauseResult.pausedCount > 0) {
              console.info(
                `[RDA] auto-pause ${pauseResult.pausedCount} sessão(ões) (${pauseResult.via}) OS=${id} ${prevStatus}→${nextStatus}`
              );
            }

            const lingering = await listRunningWorkSessionIdsForKinds({
              supabase: supabaseAdmin,
              workshopId: WORKSHOP_ID,
              serviceOrderId: id,
              kinds: kindsToPause,
            });
            if (lingering.error) {
              console.error(
                "[RDA] falha ao verificar sessões running após mudança de etapa:",
                lingering.error
              );
              return res.status(500).json({
                error:
                  "Etapa atualizada, mas não foi possível confirmar a pausa automática do cronômetro. Verifique os apontamentos.",
                code: "RDA_AUTO_PAUSE_VERIFY_FAILED",
                detail: lingering.error,
                serviceOrder: data,
              });
            }
            if (lingering.ids.length > 0) {
              console.error(
                `[RDA] sessões ainda running após saída de etapa OS=${id}:`,
                lingering.ids,
                pauseResult.error || pauseResult.via
              );
              return res.status(500).json({
                error:
                  "Etapa atualizada, mas há apontamento produtivo ainda ativo fora da etapa permitida. Recarregue e pause manualmente se necessário.",
                code: "RDA_AUTO_PAUSE_INCOMPLETE",
                sessionIds: lingering.ids,
                pauseError: pauseResult.error || null,
                serviceOrder: data,
              });
            }
            if (pauseResult.via === "error") {
              // Trigger provavelmente já pausou; RPC falhou sem deixar running.
              console.error(
                "[RDA] auto-pause RPC falhou após etapa (sem sessões running residual):",
                pauseResult.error
              );
            }
          }
        }
        const enteredLabSemConserto =
          statusChanged &&
          effectiveOrderType === "module" &&
          String(data?.status ?? "") === "SEM_CONSERTO";
        if (sessionActor.audience === "technicians") {
          // Gerência: avisa os técnicos inscritos. O body não escolhe o destinatário.
          // Inclui autor no payload para o cliente poder omitir self-notify se a mesma
          // conta estiver na lista de destinatários.
          const managementActorPayload = {
            author_display_name: sessionActor.displayName,
            author_user_id: sessionActor.userId,
          };
          const stageTechIds = excludeSelfFromRecipients(
            await getTechnicianRecipientIdsForSystemType("stage_change"),
            sessionActor.userId
          );
          const labSemConsertoTechIds = enteredLabSemConserto
            ? excludeSelfFromRecipients(
                await getTechnicianRecipientIdsForSystemType("lab_sem_conserto"),
                sessionActor.userId
              )
            : [];
          const complaintTechIds = excludeSelfFromRecipients(
            await getTechnicianRecipientIdsForSystemType("complaint_edited"),
            sessionActor.userId
          );
          const deliveryTechIds = excludeSelfFromRecipients(
            await getTechnicianRecipientIdsForSystemType("delivery_date_changed"),
            sessionActor.userId
          );
          if (statusChanged) {
            if (enteredLabSemConserto) {
              for (const techId of labSemConsertoTechIds) {
                await supabaseAdmin.from("notifications").insert({
                  workshop_id: WORKSHOP_ID,
                  type: "lab_sem_conserto",
                  payload: { ...payloadBase, ...managementActorPayload, new_status: data?.status },
                  target_type: "technician",
                  target_slug: techId,
                }).then(({ error: e }) => { if (e) console.error("[API] Notificação lab_sem_conserto:", e); });
              }
            } else {
              for (const techId of stageTechIds) {
                await supabaseAdmin.from("notifications").insert({
                  workshop_id: WORKSHOP_ID,
                  type: "stage_change",
                  payload: { ...payloadBase, ...managementActorPayload, new_status: data?.status },
                  target_type: "technician",
                  target_slug: techId,
                }).then(({ error: e }) => { if (e) console.error("[API] Notificação stage_change:", e); });
              }
            }
          }
          if (updatePayload.issue_description !== undefined && previous.issue_description !== data?.issue_description) {
            for (const techId of complaintTechIds) {
              await supabaseAdmin.from("notifications").insert({
                workshop_id: WORKSHOP_ID,
                type: "complaint_edited",
                payload: { ...payloadBase, ...managementActorPayload },
                target_type: "technician",
                target_slug: techId,
              }).then(({ error: e }) => { if (e) console.error("[API] Notificação complaint_edited:", e); });
            }
          }
          if (updatePayload.delivery_date !== undefined && String(previous?.delivery_date ?? "") !== String(data?.delivery_date ?? "")) {
            for (const techId of deliveryTechIds) {
              await supabaseAdmin.from("notifications").insert({
                workshop_id: WORKSHOP_ID,
                type: "delivery_date_changed",
                payload: {
                  ...payloadBase,
                  ...managementActorPayload,
                  delivery_date: data?.delivery_date ?? null,
                },
                target_type: "technician",
                target_slug: techId,
              }).then(({ error: e }) => { if (e) console.error("[API] Notificação delivery_date_changed:", e); });
            }
          }
        } else {
          // Funcionário: avisa a Gerência com o nome gravado na sessão, não o nome enviado.
          const technicianLabel = sessionActor.displayName;
          const technicianUserId = sessionActor.userId;
          const shouldAdminStage = await shouldNotifyAdminForSystemType("stage_change");
          const shouldAdminLabSemConserto = enteredLabSemConserto
            ? await shouldNotifyAdminForSystemType("lab_sem_conserto")
            : false;
          const shouldAdminComplaint = await shouldNotifyAdminForSystemType("complaint_edited");
          const shouldAdminDelivery = await shouldNotifyAdminForSystemType("delivery_date_changed");
          if (statusChanged) {
            if (enteredLabSemConserto) {
              if (shouldAdminLabSemConserto) {
                await supabaseAdmin.from("notifications").insert({
                  workshop_id: WORKSHOP_ID,
                  type: "lab_sem_conserto",
                  payload: { ...payloadBase, new_status: data?.status, technician_name: technicianLabel, technician_user_id: technicianUserId },
                  target_type: "admin",
                  target_slug: null,
                }).then(({ error: e }) => { if (e) console.error("[API] Notificação lab_sem_conserto (admin):", e); });
              }
            } else if (shouldAdminStage) {
              await supabaseAdmin.from("notifications").insert({
                workshop_id: WORKSHOP_ID,
                type: "stage_change",
                payload: { ...payloadBase, new_status: data?.status, technician_name: technicianLabel, technician_user_id: technicianUserId },
                target_type: "admin",
                target_slug: null,
              }).then(({ error: e }) => { if (e) console.error("[API] Notificação stage_change (admin):", e); });
            }
          }
          if (updatePayload.issue_description !== undefined && previous.issue_description !== data?.issue_description) {
            if (shouldAdminComplaint) {
            await supabaseAdmin.from("notifications").insert({
              workshop_id: WORKSHOP_ID,
              type: "complaint_edited",
              payload: { ...payloadBase, technician_name: technicianLabel, technician_user_id: technicianUserId },
              target_type: "admin",
              target_slug: null,
            }).then(({ error: e }) => { if (e) console.error("[API] Notificação complaint_edited (admin):", e); });
            }
          }
          if (updatePayload.delivery_date !== undefined && String(previous?.delivery_date ?? "") !== String(data?.delivery_date ?? "")) {
            if (shouldAdminDelivery) {
            await supabaseAdmin.from("notifications").insert({
              workshop_id: WORKSHOP_ID,
              type: "delivery_date_changed",
              payload: { ...payloadBase, delivery_date: data?.delivery_date ?? null, technician_name: technicianLabel, technician_user_id: technicianUserId },
              target_type: "admin",
              target_slug: null,
            }).then(({ error: e }) => { if (e) console.error("[API] Notificação delivery_date_changed (admin):", e); });
            }
          }
        }
      }

      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro inesperado em PUT /api/service-orders/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Bancada do laboratório: definir/limpar manualmente o compartimento (1..24) de uma OS de módulo.
  app.put("/api/service-orders/:id/bench-slot", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const rawSlot = req.body?.slot ?? req.body?.benchSlot;
      const clearing = rawSlot === null || rawSlot === "" || rawSlot === undefined;
      const slot = clearing ? null : normalizeBenchSlot(rawSlot);
      if (!clearing && slot == null) {
        return res.status(400).json({ error: "Compartimento inválido (use 1 a 24)." });
      }

      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, status, bench_slot")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((order as { order_type?: string }).order_type !== "module") {
        return res.status(400).json({ error: "A bancada é exclusiva do laboratório." });
      }

      if (slot != null) {
        // Compartimento já ocupado por outra OS ativa?
        const { data: clash } = await supabaseAdmin
          .from("service_orders")
          .select("id")
          .eq("workshop_id", WORKSHOP_ID)
          .eq("order_type", "module")
          .eq("bench_slot", slot)
          .neq("status", CANCELLED_STATUS)
          .neq("id", id)
          .maybeSingle();
        if (clash) {
          return res.status(409).json({ error: `Compartimento ${slot} já está ocupado.` });
        }
      }

      const nowBench = new Date().toISOString();
      // Um endereço ativo: ao fixar depósito, limpa oficina.
      const benchUpdate: Record<string, unknown> = {
        bench_slot: slot,
        bench_slot_at: slot != null ? nowBench : null,
        updated_at: nowBench,
      };
      if (slot != null) {
        benchUpdate.bench_queued_at = null;
        benchUpdate.oficina_shelf = null;
      }
      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(benchUpdate)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        console.error("[API] PUT bench-slot:", error);
        return res.status(500).json({ error: error.message });
      }
      await processIntakeBenchQueue();
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/service-orders/:id/bench-slot:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Oficina: definir/limpar flag (*). Mantém o compartimento 1–24 (mesma bancada).
  app.put("/api/service-orders/:id/oficina-shelf", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const raw = req.body?.oficinaShelf ?? req.body?.shelf ?? req.body?.letter;
      const clearing = raw === null || raw === "" || raw === undefined;
      const letter = clearing ? null : normalizeOficinaShelf(raw);
      if (!clearing && letter == null) {
        return res.status(400).json({ error: "Localização de oficina inválida." });
      }

      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, status, oficina_shelf, bench_slot")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((order as { order_type?: string }).order_type !== "module") {
        return res.status(400).json({ error: "Localização da oficina é exclusiva do laboratório." });
      }

      const nowShelf = new Date().toISOString();
      const shelfUpdate: Record<string, unknown> = {
        oficina_shelf: letter,
        updated_at: nowShelf,
      };
      if (letter != null) {
        // Mantém o número do compartimento; se ainda não tiver, atribui um livre.
        const prevSlot =
          typeof (order as { bench_slot?: number | null }).bench_slot === "number"
            ? ((order as { bench_slot?: number | null }).bench_slot as number)
            : null;
        const statusForPick = String((order as { status?: string }).status ?? "AGUARDANDO_AVALIACAO");
        const slot = await pickBenchSlotForStatus(
          statusUsesBench(statusForPick) ? statusForPick : "AGUARDANDO_AVALIACAO",
          prevSlot,
          id
        );
        if (slot != null) {
          shelfUpdate.bench_slot = slot;
          if (prevSlot == null) shelfUpdate.bench_slot_at = nowShelf;
        }
        shelfUpdate.bench_queued_at = null;
      }
      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(shelfUpdate)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        if (
          /oficina_shelf/i.test(error.message || "") &&
          /does not exist|Could not find/i.test(error.message || "")
        ) {
          return res.status(503).json({
            error:
              "Coluna oficina_shelf ainda não existe. Aplique a migration 20261007120000_service_orders_oficina_shelf.",
          });
        }
        console.error("[API] PUT oficina-shelf:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/service-orders/:id/oficina-shelf:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /**
   * Saída → Laboratório: libera oficina e acomoda vaga 1–24 (ou fila).
   * Body opcional: { actorName, actorUserId, force }
   */
  app.post("/api/service-orders/:id/oficina-saida", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const force = req.body?.force === true;
      const actorName =
        typeof req.body?.actorName === "string" ? req.body.actorName.trim() : null;
      const actorUserId =
        typeof req.body?.actorUserId === "string" ? req.body.actorUserId.trim() : null;

      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, status, oficina_shelf, bench_slot, bench_queued_at")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((order as { order_type?: string }).order_type !== "module") {
        return res.status(400).json({ error: "Saída é exclusiva do laboratório." });
      }
      const prevStatus = String((order as { status?: string }).status ?? "");
      // Arquivada/entregue: não move. Finalizado ainda pode ir Oficina ↔ Laboratório.
      if (prevStatus === CANCELLED_STATUS) {
        return res.status(400).json({ error: "Não é possível registrar saída nesta etapa." });
      }

      const fromLetter = normalizeOficinaShelf(
        (order as { oficina_shelf?: string | null }).oficina_shelf
      );
      const fromSlot =
        typeof (order as { bench_slot?: number | null }).bench_slot === "number"
          ? ((order as { bench_slot?: number | null }).bench_slot as number)
          : null;
      const fromQueued = Boolean(
        (order as { bench_queued_at?: string | null }).bench_queued_at
      );

      // Já no laboratório / fila
      if (!fromLetter && (fromSlot != null || fromQueued)) {
        return res.status(409).json({
          error:
            fromSlot != null
              ? `Peça já está no laboratório (vaga ${fromSlot}).`
              : "Peça já está na fila do laboratório.",
          code: "already_at_destination",
          already: true,
          location: fromSlot != null ? { kind: "deposito", value: String(fromSlot) } : { kind: "fila", value: null },
        });
      }

      if (!fromLetter && !force) {
        return res.status(400).json({
          error: "Peça sem localização na oficina. Use força para enviar ao laboratório mesmo assim.",
          code: "not_in_oficina",
        });
      }

      // Mantém o compartimento já atribuído na oficina; só busca livre se ainda não tiver.
      const slot = await pickBenchSlotForStatus("AGUARDANDO_AVALIACAO", fromSlot, id);
      const now = new Date().toISOString();
      const patch: Record<string, unknown> = {
        oficina_shelf: null,
        updated_at: now,
      };
      let toKind: "deposito" | "fila" = "fila";
      let toValue: string | null = null;
      if (slot != null) {
        patch.bench_slot = slot;
        if (fromSlot == null) patch.bench_slot_at = now;
        patch.bench_queued_at = null;
        toKind = "deposito";
        toValue = String(slot);
      } else {
        patch.bench_slot = null;
        patch.bench_slot_at = null;
        patch.bench_queued_at = now;
        toKind = "fila";
        toValue = null;
      }

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(patch)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        console.error("[API] POST oficina-saida:", error);
        return res.status(500).json({ error: error.message });
      }

      await insertLocationMove({
        serviceOrderId: id,
        direction: "saida",
        fromKind: fromLetter ? "oficina" : "none",
        fromValue: fromSlot != null ? String(fromSlot) : fromLetter,
        toKind,
        toValue,
        actorName,
        actorUserId,
      });
      await processIntakeBenchQueue();

      return res.json({
        ...data,
        move: {
          direction: "saida",
          feedback:
            toKind === "deposito" ? `OK · Laboratório ${toValue}` : "OK · Fila",
          toKind,
          toValue,
          fromKind: fromLetter ? "oficina" : "none",
          fromValue: fromSlot != null ? String(fromSlot) : fromLetter,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/oficina-saida:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /**
   * Retorno → Oficina: marca flag Oficina e **mantém** o compartimento 1–24
   * (mesma numeração da bancada). Se estiver só na fila, atribui vaga livre.
   */
  app.post("/api/service-orders/:id/oficina-retorno", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const force = req.body?.force === true;
      const actorName =
        typeof req.body?.actorName === "string" ? req.body.actorName.trim() : null;
      const actorUserId =
        typeof req.body?.actorUserId === "string" ? req.body.actorUserId.trim() : null;
      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type, status, oficina_shelf, bench_slot, bench_queued_at")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((order as { order_type?: string }).order_type !== "module") {
        return res.status(400).json({ error: "Retorno é exclusivo do laboratório." });
      }

      const prevStatus = String((order as { status?: string }).status ?? "");
      // Arquivada/entregue: não move. Finalizado ainda pode ir Oficina ↔ Laboratório.
      if (prevStatus === CANCELLED_STATUS) {
        return res.status(400).json({ error: "Não é possível registrar retorno nesta etapa." });
      }

      const fromLetter = normalizeOficinaShelf(
        (order as { oficina_shelf?: string | null }).oficina_shelf
      );
      const fromSlot =
        typeof (order as { bench_slot?: number | null }).bench_slot === "number"
          ? ((order as { bench_slot?: number | null }).bench_slot as number)
          : null;
      const fromQueued = Boolean(
        (order as { bench_queued_at?: string | null }).bench_queued_at
      );

      if (fromLetter) {
        return res.status(409).json({
          error:
            fromSlot != null
              ? `Peça já está na oficina (comp. ${fromSlot}).`
              : "Peça já está na oficina.",
          code: "already_at_destination",
          already: true,
          location: { kind: "oficina", value: fromSlot != null ? String(fromSlot) : null },
        });
      }

      if (!fromSlot && !fromQueued && !force) {
        return res.status(400).json({
          error: "Peça não está no laboratório nem na fila. Use força para acomodar na oficina.",
          code: "not_in_deposito",
        });
      }

      const letter = await pickOficinaShelfForStatus("AGUARDANDO_AVALIACAO", null, id);
      if (letter == null) {
        return res.status(409).json({
          error: "Não foi possível marcar a peça na oficina.",
        });
      }

      const slot = await pickBenchSlotForStatus("AGUARDANDO_AVALIACAO", fromSlot, id);
      const now = new Date().toISOString();
      const retornoPatch: Record<string, unknown> = {
        oficina_shelf: letter,
        bench_queued_at: null,
        updated_at: now,
      };
      if (slot != null) {
        retornoPatch.bench_slot = slot;
        if (fromSlot == null) retornoPatch.bench_slot_at = now;
      }

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update(retornoPatch)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        if (
          /oficina_shelf/i.test(error.message || "") &&
          /does not exist|Could not find/i.test(error.message || "")
        ) {
          return res.status(503).json({
            error:
              "Coluna oficina_shelf ainda não existe. Aplique a migration 20261007120000_service_orders_oficina_shelf.",
          });
        }
        console.error("[API] POST oficina-retorno:", error);
        return res.status(500).json({ error: error.message });
      }

      const fromKind = fromSlot != null ? "deposito" : fromQueued ? "fila" : "none";
      const fromValue = fromSlot != null ? String(fromSlot) : null;
      const toValue = slot != null ? String(slot) : null;
      await insertLocationMove({
        serviceOrderId: id,
        direction: "retorno",
        fromKind,
        fromValue,
        toKind: "oficina",
        toValue,
        actorName,
        actorUserId,
      });
      // Não chama processIntakeBenchQueue: o compartimento continua ocupado pela peça na oficina.

      return res.json({
        ...data,
        move: {
          direction: "retorno",
          feedback: slot != null ? `OK · Oficina ${slot}` : "OK · Oficina",
          toKind: "oficina",
          toValue,
          fromKind,
          fromValue,
        },
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/oficina-retorno:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Histórico de movimentação Oficina ↔ Depósito
  app.get("/api/service-orders/:id/location-moves", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });
      if (!(await assertServiceOrderInWorkshop(id))) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      const { data, error } = await supabaseAdmin
        .from("service_order_location_moves")
        .select(
          "id, direction, from_kind, from_value, to_kind, to_value, actor_name, actor_user_id, created_at"
        )
        .eq("workshop_id", WORKSHOP_ID)
        .eq("service_order_id", id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) {
        if (/does not exist|schema cache/i.test(error.message || "")) {
          return res.json([]);
        }
        return res.status(500).json({ error: error.message });
      }
      return res.json(data ?? []);
    } catch (err: any) {
      console.error("[API] GET location-moves:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Conserto externo (terceiros): grava os dados do conserto em outro lugar na OS de módulo.
  app.put("/api/service-orders/:id/external-repair", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const id = reqOrderId(req);
      if (!id) return res.status(400).json({ error: "ID da OS inválido." });

      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id, order_type")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((order as { order_type?: string }).order_type !== "module") {
        return res.status(400).json({ error: "Conserto externo é exclusivo do laboratório." });
      }

      const body = req.body ?? {};
      const clearing = body.externalRepair === null || body.clear === true;
      const trimField = (v: unknown) => {
        if (v == null) return null;
        const t = String(v).trim();
        return t === "" ? null : t.slice(0, 500);
      };
      const externalRepair: ExternalRepair | null = clearing
        ? null
        : {
            vehicleRef: trimField(body.vehicleRef),
            productIdentification: trimField(body.productIdentification),
            productType: trimField(body.productType),
            productTypeOther: trimField(body.productTypeOther),
            service: trimField(body.service),
            vendor: trimField(body.vendor),
            sentAt: trimField(body.sentAt),
            expectedAt: trimField(body.expectedAt),
            returnedAt: trimField(body.returnedAt),
            cost: trimField(body.cost),
            notes: body.notes == null ? null : String(body.notes).trim().slice(0, 4000) || null,
          };

      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update({
          external_repair: externalRepair,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();
      if (error) {
        console.error("[API] PUT external-repair:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(data);
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/service-orders/:id/external-repair:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Excluir veículo do sistema (arquivar como CANCELLED) — exige senha configurada em "Alterar senhas"
  app.post("/api/service-orders/:id/delete-with-password", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const { password } = req.body || {};
      const pwd = String(password ?? "").trim();
      if (!pwd) {
        return res.status(400).json({ error: "Informe a senha." });
      }
      const adminOk = await verifyAdminPasswordOnly(pwd);
      if (!adminOk) {
        const expected = await supabaseAdmin
          .from("workshop_settings")
          .select("value")
          .eq("workshop_id", WORKSHOP_ID)
          .eq("key", "vehicle_delete_password")
          .maybeSingle();
        const expectedPassword = expected?.data?.value?.trim() ?? "";
        if (!expectedPassword || pwd !== expectedPassword) {
          return respondElevationPasswordDenied(
            req,
            res,
            expectedPassword
              ? "Senha incorreta. Use a senha do administrador (login Gerência) ou a senha de exclusão em Alterar senhas."
              : "Senha incorreta. Use a senha do administrador (login Gerência) ou configure a senha de exclusão em Alterar senhas."
          );
        }
      }
      await resetElevationPasswordFailures(req);
      const archivedAt = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .update({
          status: CANCELLED_STATUS,
          bench_slot: null,
          bench_slot_at: null,
          bench_queued_at: null,
          oficina_shelf: null,
          updated_at: archivedAt,
        })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("id, order_type")
        .single();
      if (error) {
        console.error("[API] Falha ao arquivar OS:", id, error);
        return res.status(500).json({ error: error.message || "Falha ao arquivar a ordem de serviço." });
      }
      if (!data) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if ((data as { order_type?: string }).order_type === "module") {
        await processIntakeBenchQueue();
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/delete-with-password:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  /**
   * Exclusão permanente de OS arquivada (CANCELLED).
   * Só aceita senha da Gerência — não usa a senha de “excluir veículos” (que apenas arquiva).
   */
  app.post("/api/service-orders/:id/purge-archived-with-password", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const serviceOrderId = String(id || "").trim();
      if (!serviceOrderId) {
        return res.status(400).json({ error: "ID da OS inválido." });
      }
      const pwd = String((req.body || {}).password ?? "").trim();
      if (!pwd) {
        return res.status(400).json({ error: "Informe a senha da Gerência." });
      }

      const adminOk = await verifyAdminPasswordOnly(pwd);
      if (!adminOk) {
        return respondElevationPasswordDenied(
          req,
          res,
          "Senha incorreta. Use a senha do login Gerência."
        );
      }
      await resetElevationPasswordFailures(req);

      const { data: so, error: soError } = await supabaseAdmin
        .from("service_orders")
        .select("id, status, order_type, os_number, plate")
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      if (soError) {
        console.error("[API] purge-archived load OS:", soError);
        return res.status(500).json({ error: soError.message || "Falha ao carregar a OS." });
      }
      if (!so?.id) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      if (String((so as { status?: string }).status ?? "") !== CANCELLED_STATUS) {
        return res.status(409).json({
          error: "Só é possível excluir permanentemente OS arquivadas.",
          code: "not_archived",
        });
      }

      const orderType = String((so as { order_type?: string | null }).order_type ?? "vehicle")
        .trim()
        .toLowerCase();

      // Remove arquivos do Storage (fotos, assinatura de diagnóstico, etc.).
      try {
        const folderPath = serviceOrderPhotoFolderPath(serviceOrderId);
        const bucket = VEHICLE_PHOTOS_BUCKET;
        const { data: files, error: listErr } = await supabaseAdmin.storage
          .from(bucket)
          .list(folderPath, { limit: 1000 });
        if (listErr) {
          console.warn("[API] purge-archived list storage:", listErr.message);
        } else {
          const paths = (files || [])
            .map((f) => String(f.name || "").trim())
            .filter((name) => name && !name.endsWith("/"))
            .map((name) => `${folderPath}/${name}`);
          if (paths.length > 0) {
            const { error: remErr } = await supabaseAdmin.storage.from(bucket).remove(paths);
            if (remErr) {
              console.warn("[API] purge-archived remove storage:", remErr.message);
            }
          }
        }
      } catch (storageErr) {
        console.warn("[API] purge-archived storage cleanup:", storageErr);
      }

      // Se for módulo do lab, limpa vínculos em OS de veículo que apontam para ele.
      if (orderType === "module") {
        try {
          const { data: linkRows, error: linkErr } = await supabaseAdmin
            .from("service_orders")
            .select("id, lab_service_links")
            .eq("workshop_id", WORKSHOP_ID)
            .eq("order_type", "vehicle")
            .neq("id", serviceOrderId)
            .limit(3000);
          if (linkErr) {
            console.warn("[API] purge-archived lab links load:", linkErr.message);
          } else {
            for (const row of linkRows ?? []) {
              const links = Array.isArray((row as { lab_service_links?: unknown }).lab_service_links)
                ? ([...(row as { lab_service_links: unknown[] }).lab_service_links] as unknown[])
                : [];
              if (links.length === 0) continue;
              const next = links.filter((item) => {
                if (!item || typeof item !== "object") return true;
                const labId = (item as { laboratoryOrderId?: unknown }).laboratoryOrderId;
                return !(typeof labId === "string" && labId === serviceOrderId);
              });
              if (next.length === links.length) continue;
              const { error: updLinkErr } = await supabaseAdmin
                .from("service_orders")
                .update({ lab_service_links: next })
                .eq("id", String((row as { id: string }).id))
                .eq("workshop_id", WORKSHOP_ID);
              if (updLinkErr) {
                console.warn("[API] purge-archived scrub lab link:", updLinkErr.message);
              }
            }
          }
        } catch (linkScrubErr) {
          console.warn("[API] purge-archived lab link scrub:", linkScrubErr);
        }
      }

      const { error: delError } = await supabaseAdmin
        .from("service_orders")
        .delete()
        .eq("id", serviceOrderId)
        .eq("workshop_id", WORKSHOP_ID)
        .eq("status", CANCELLED_STATUS);
      if (delError) {
        console.error("[API] purge-archived delete OS:", delError);
        return res.status(500).json({
          error:
            delError.message ||
            "Não foi possível excluir a OS. Verifique vínculos no banco e tente de novo.",
        });
      }

      if (orderType === "module") {
        try {
          await processIntakeBenchQueue();
        } catch (benchErr) {
          console.warn("[API] purge-archived bench queue:", benchErr);
        }
      }

      return res.json({
        ok: true,
        purged: true,
        id: serviceOrderId,
        osNumber: (so as { os_number?: number | null }).os_number ?? null,
        plate: (so as { plate?: string | null }).plate ?? null,
        orderType: orderType === "module" ? "module" : "vehicle",
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/service-orders/:id/purge-archived-with-password:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- CHECKLIST TEMPLATES (PÁTIO) -----------------
  // Listar templates com itens (admin na página inicial e modal do veículo no Pátio)
  app.get("/api/workshop/checklist-templates", async (_req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { data: templates, error: tErr } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .select("id, name, sort_order, created_at")
        .eq("workshop_id", WORKSHOP_ID)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (tErr) {
        console.error("[API] Erro ao listar checklist templates:", tErr);
        return res.status(500).json({ error: tErr.message });
      }
      const list = (templates ?? []) as { id: string; name: string; sort_order: number; created_at: string }[];
      if (list.length === 0) {
        return res.json([]);
      }
      const templateIds = list.map((t) => t.id);
      const { data: items, error: iErr } = await supabaseAdmin
        .from("workshop_checklist_template_items")
        .select("id, template_id, text, sort_order")
        .in("template_id", templateIds)
        .order("sort_order", { ascending: true });
      if (iErr) {
        console.error("[API] Erro ao listar checklist template items:", iErr);
        return res.status(500).json({ error: iErr.message });
      }
      const itemsList = (items ?? []) as { id: string; template_id: string; text: string; sort_order: number }[];
      const byTemplate: Record<string, typeof itemsList> = {};
      itemsList.forEach((i) => {
        if (!byTemplate[i.template_id]) byTemplate[i.template_id] = [];
        byTemplate[i.template_id].push(i);
      });
      const result = list.map((t) => ({
        id: t.id,
        name: t.name,
        sort_order: t.sort_order,
        created_at: t.created_at,
        items: (byTemplate[t.id] ?? []).map((it) => ({ id: it.id, text: it.text, sort_order: it.sort_order })),
      }));
      return res.json(result);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/workshop/checklist-templates:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Criar template com itens (admin)
  app.post("/api/workshop/checklist-templates", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { name, items } = req.body ?? {};
      const trimmedName = typeof name === "string" ? name.trim() : "";
      if (!trimmedName) {
        return res.status(400).json({ error: "Nome do checklist é obrigatório." });
      }
      const itemTexts = Array.isArray(items)
        ? items.map((x: unknown) => (typeof x === "string" ? x.trim() : String(x).trim())).filter(Boolean)
        : [];
      const { data: template, error: tErr } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .insert({
          workshop_id: WORKSHOP_ID,
          name: trimmedName,
          sort_order: 0,
        })
        .select("id")
        .single();
      if (tErr || !template) {
        console.error("[API] Erro ao criar checklist template:", tErr);
        return res.status(500).json({ error: tErr?.message ?? "Erro ao criar checklist." });
      }
      const templateId = (template as { id: string }).id;
      if (itemTexts.length > 0) {
        const rows = itemTexts.map((text, i) => ({
          template_id: templateId,
          text,
          sort_order: i,
        }));
        const { error: iErr } = await supabaseAdmin.from("workshop_checklist_template_items").insert(rows);
        if (iErr) {
          console.error("[API] Erro ao criar itens do checklist:", iErr);
          // template já criado; podemos continuar
        }
      }
      const { data: created } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .select("id, name, sort_order, created_at")
        .eq("id", templateId)
        .single();
      const { data: createdItems } = await supabaseAdmin
        .from("workshop_checklist_template_items")
        .select("id, text, sort_order")
        .eq("template_id", templateId)
        .order("sort_order", { ascending: true });
      return res.status(201).json({
        ...(created ?? { id: templateId, name: trimmedName, sort_order: 0, created_at: new Date().toISOString() }),
        items: (createdItems ?? []).map((it: { id: string; text: string; sort_order: number }) => ({
          id: it.id,
          text: it.text,
          sort_order: it.sort_order,
        })),
      });
    } catch (err: any) {
      console.error("[API] Erro em POST /api/workshop/checklist-templates:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Atualizar template (nome e itens)
  app.put("/api/workshop/checklist-templates/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const { name, items } = req.body ?? {};
      const trimmedName = typeof name === "string" ? name.trim() : "";
      if (!trimmedName) {
        return res.status(400).json({ error: "Nome do checklist é obrigatório." });
      }
      const { data: existing, error: exErr } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .select("id")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (exErr || !existing) {
        return res.status(404).json({ error: "Checklist não encontrado." });
      }
      await supabaseAdmin
        .from("workshop_checklist_templates")
        .update({ name: trimmedName })
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      const itemTexts = Array.isArray(items)
        ? items.map((x: unknown) => (typeof x === "string" ? x.trim() : String(x).trim())).filter(Boolean)
        : [];
      // Substituir itens: remover antigos e inserir novos
      await supabaseAdmin.from("workshop_checklist_template_items").delete().eq("template_id", id);
      if (itemTexts.length > 0) {
        const rows = itemTexts.map((text, i) => ({ template_id: id, text, sort_order: i }));
        await supabaseAdmin.from("workshop_checklist_template_items").insert(rows);
      }
      const { data: updated } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .select("id, name, sort_order, created_at")
        .eq("id", id)
        .single();
      const { data: updatedItems } = await supabaseAdmin
        .from("workshop_checklist_template_items")
        .select("id, text, sort_order")
        .eq("template_id", id)
        .order("sort_order", { ascending: true });
      return res.json({
        ...updated,
        items: (updatedItems ?? []).map((it: { id: string; text: string; sort_order: number }) => ({
          id: it.id,
          text: it.text,
          sort_order: it.sort_order,
        })),
      });
    } catch (err: any) {
      console.error("[API] Erro em PUT /api/workshop/checklist-templates/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Excluir template
  app.delete("/api/workshop/checklist-templates/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const { error } = await supabaseAdmin
        .from("workshop_checklist_templates")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);
      if (error) {
        if (error.code === "23503") return res.status(404).json({ error: "Checklist não encontrado." });
        console.error("[API] Erro ao excluir checklist template:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] Erro em DELETE /api/workshop/checklist-templates/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Estado dos itens de checklist por OS (para exibir no modal do veículo)
  app.get("/api/service-orders/:id/checklist-state", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      const { data: checks } = await supabaseAdmin
        .from("service_order_checklist_checks")
        .select("template_item_id, state")
        .eq("service_order_id", id);
      const state: Record<string, "complete" | "incomplete"> = {};
      (checks ?? []).forEach((c: { template_item_id: string; state: string }) => {
        state[c.template_item_id] = c.state === "complete" ? "complete" : "incomplete";
      });
      return res.json(state);
    } catch (err: any) {
      console.error("[API] Erro em GET /api/service-orders/:id/checklist-state:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // Marcar/desmarcar item de checklist para uma OS
  app.patch("/api/service-orders/:id/checklist-state", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Servidor não configurado." });
      }
      const { id } = req.params;
      const { templateItemId, state } = req.body ?? {};
      const templateItemIdStr = typeof templateItemId === "string" ? templateItemId.trim() : "";
      const stateStr = state === "complete" ? "complete" : "incomplete";
      if (!templateItemIdStr) {
        return res.status(400).json({ error: "templateItemId é obrigatório." });
      }
      const { data: order } = await supabaseAdmin
        .from("service_orders")
        .select("id")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();
      if (!order) {
        return res.status(404).json({ error: "Ordem de serviço não encontrada." });
      }
      const { error } = await supabaseAdmin
        .from("service_order_checklist_checks")
        .upsert(
          {
            service_order_id: id,
            template_item_id: templateItemIdStr,
            state: stateStr,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "service_order_id,template_item_id" }
        );
      if (error) {
        console.error("[API] Erro ao atualizar checklist state:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      console.error("[API] Erro em PATCH /api/service-orders/:id/checklist-state:", err);
      return res.status(500).json({ error: err?.message ?? "Erro desconhecido" });
    }
  });

  // ----------------- BOLETIM DE ERROS -----------------
  const mapBulletinRow = (row: Record<string, unknown>) => ({
    id: row.id,
    workshopId: row.workshop_id,
    title: row.title ?? "",
    vehicleBrand: row.vehicle_brand ?? "",
    vehicleModel: row.vehicle_model ?? "",
    vehicleYear: row.vehicle_year ?? "",
    plate: row.plate ?? "",
    engineInfo: row.engine_info ?? "",
    dtcCodes: row.dtc_codes ?? "",
    symptoms: row.symptoms ?? "",
    possibleCauses: row.possible_causes ?? "",
    probableCauses: row.probable_causes ?? "",
    solution: row.solution ?? "",
    notes: row.notes ?? "",
    status: row.status ?? "published",
    tags: Array.isArray(row.tags) ? row.tags : [],
    referenceLinks: Array.isArray(row.reference_links) ? row.reference_links : [],
    serviceOrderId: row.service_order_id ?? null,
    createdByUserId: row.created_by_user_id ?? null,
    createdByName: row.created_by_name ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  const mapAttachmentRow = (row: Record<string, unknown>) => ({
    id: row.id,
    bulletinId: row.bulletin_id,
    kind: row.kind ?? "file",
    name: row.name ?? "",
    url: row.url ?? "",
    storagePath: row.storage_path ?? null,
    mimeType: row.mime_type ?? null,
    fileSizeBytes: row.file_size_bytes ?? null,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
  });

  async function assertBulletinInWorkshop(bulletinId: string) {
    const { data, error } = await supabaseAdmin!
      .from("workshop_error_bulletins")
      .select("id, workshop_id")
      .eq("id", bulletinId)
      .single();
    if (error || !data || data.workshop_id !== WORKSHOP_ID) return null;
    return data;
  }

  app.get("/api/error-bulletins", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
      const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

      let query = supabaseAdmin
        .from("workshop_error_bulletins")
        .select("*")
        .eq("workshop_id", WORKSHOP_ID)
        .order("updated_at", { ascending: false });

      if (status && status !== "all") {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) {
        console.error("[API] GET error-bulletins:", error);
        return res.status(500).json({ error: error.message });
      }

      let rows = (data ?? []) as Record<string, unknown>[];
      if (q) {
        rows = rows.filter((row) => {
          const hay = [
            row.title,
            row.vehicle_brand,
            row.vehicle_model,
            row.plate,
            row.dtc_codes,
            row.symptoms,
            row.possible_causes,
            row.probable_causes,
            row.solution,
            ...(Array.isArray(row.tags) ? row.tags : []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return hay.includes(q);
        });
      }

      return res.json(rows.map(mapBulletinRow));
    } catch (err: any) {
      console.error("[API] GET error-bulletins:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.get("/api/error-bulletins/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const { data: bulletin, error } = await supabaseAdmin
        .from("workshop_error_bulletins")
        .select("*")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (error || !bulletin) {
        return res.status(404).json({ error: "Boletim não encontrado." });
      }

      const { data: attachments } = await supabaseAdmin
        .from("workshop_error_bulletin_attachments")
        .select("*")
        .eq("bulletin_id", id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      return res.json({
        ...mapBulletinRow(bulletin as Record<string, unknown>),
        attachments: (attachments ?? []).map((a) =>
          mapAttachmentRow(a as Record<string, unknown>)
        ),
      });
    } catch (err: any) {
      console.error("[API] GET error-bulletins/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/error-bulletins", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const b = req.body ?? {};
      const now = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("workshop_error_bulletins")
        .insert({
          workshop_id: WORKSHOP_ID,
          title: (b.title ?? "").toString().trim(),
          vehicle_brand: b.vehicleBrand ?? null,
          vehicle_model: b.vehicleModel ?? null,
          vehicle_year: b.vehicleYear ?? null,
          plate: b.plate ? String(b.plate).toUpperCase() : null,
          engine_info: b.engineInfo ?? null,
          dtc_codes: (b.dtcCodes ?? "").toString(),
          symptoms: (b.symptoms ?? "").toString(),
          possible_causes: (b.possibleCauses ?? "").toString(),
          probable_causes: (b.probableCauses ?? "").toString(),
          solution: (b.solution ?? "").toString(),
          notes: (b.notes ?? "").toString(),
          status: ["draft", "published", "archived"].includes(b.status) ? b.status : "published",
          tags: Array.isArray(b.tags) ? b.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
          reference_links: Array.isArray(b.referenceLinks) ? b.referenceLinks : [],
          service_order_id: b.serviceOrderId ?? null,
          created_by_user_id: b.createdByUserId ?? null,
          created_by_name: (b.createdByName ?? "").toString(),
          updated_at: now,
        })
        .select("*")
        .single();

      if (error) {
        console.error("[API] POST error-bulletins:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(201).json(mapBulletinRow(data as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] POST error-bulletins:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.patch("/api/error-bulletins/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const existing = await assertBulletinInWorkshop(id);
      if (!existing) return res.status(404).json({ error: "Boletim não encontrado." });

      const b = req.body ?? {};
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (b.title !== undefined) updates.title = String(b.title).trim();
      if (b.vehicleBrand !== undefined) updates.vehicle_brand = b.vehicleBrand;
      if (b.vehicleModel !== undefined) updates.vehicle_model = b.vehicleModel;
      if (b.vehicleYear !== undefined) updates.vehicle_year = b.vehicleYear;
      if (b.plate !== undefined) updates.plate = b.plate ? String(b.plate).toUpperCase() : null;
      if (b.engineInfo !== undefined) updates.engine_info = b.engineInfo;
      if (b.dtcCodes !== undefined) updates.dtc_codes = String(b.dtcCodes);
      if (b.symptoms !== undefined) updates.symptoms = String(b.symptoms);
      if (b.possibleCauses !== undefined) updates.possible_causes = String(b.possibleCauses);
      if (b.probableCauses !== undefined) updates.probable_causes = String(b.probableCauses);
      if (b.solution !== undefined) updates.solution = String(b.solution);
      if (b.notes !== undefined) updates.notes = String(b.notes);
      if (b.status !== undefined && ["draft", "published", "archived"].includes(b.status)) {
        updates.status = b.status;
      }
      if (b.tags !== undefined && Array.isArray(b.tags)) {
        updates.tags = b.tags.map((t: unknown) => String(t).trim()).filter(Boolean);
      }
      if (b.referenceLinks !== undefined && Array.isArray(b.referenceLinks)) {
        updates.reference_links = b.referenceLinks;
      }
      if (b.serviceOrderId !== undefined) updates.service_order_id = b.serviceOrderId;

      const { data, error } = await supabaseAdmin
        .from("workshop_error_bulletins")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();

      if (error) {
        console.error("[API] PATCH error-bulletins:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.json(mapBulletinRow(data as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] PATCH error-bulletins:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/error-bulletins/:id", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const existing = await assertBulletinInWorkshop(id);
      if (!existing) return res.status(404).json({ error: "Boletim não encontrado." });

      const { error } = await supabaseAdmin
        .from("workshop_error_bulletins")
        .delete()
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID);

      if (error) {
        console.error("[API] DELETE error-bulletins:", error);
        return res.status(500).json({ error: error.message });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE error-bulletins:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/error-bulletins/:id/attachments", upload.single("file"), async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const bulletinId = String(req.params.id || "").trim();
      const existing = await assertBulletinInWorkshop(bulletinId);
      if (!existing) return res.status(404).json({ error: "Boletim não encontrado." });

      const file = req.file;
      if (!file) return res.status(400).json({ error: "Arquivo não enviado." });

      const safeName = sanitizeVehiclePhotoFileName(file.originalname);
      const pathInBucket = `${WORKSHOP_ID}/bulletins/${bulletinId}/${Date.now()}_${safeName}`;
      const contentType =
        resolveServiceOrderPhotoContentType(safeName, file.mimetype) ??
        (file.mimetype || "application/octet-stream");
      const isPhoto = contentType.startsWith("image/");

      const { error: uploadError } = await supabaseAdmin.storage
        .from(ERROR_BULLETINS_BUCKET)
        .upload(pathInBucket, file.buffer, { contentType, upsert: false });

      if (uploadError) {
        console.error("[API] upload error-bulletin attachment:", uploadError);
        return res.status(500).json({ error: uploadError.message });
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(ERROR_BULLETINS_BUCKET).getPublicUrl(pathInBucket);

      const { data: row, error } = await supabaseAdmin
        .from("workshop_error_bulletin_attachments")
        .insert({
          workshop_id: WORKSHOP_ID,
          bulletin_id: bulletinId,
          kind: isPhoto ? "photo" : "document",
          name: safeName,
          url: publicUrl,
          storage_path: pathInBucket,
          mime_type: contentType,
          file_size_bytes: file.size,
        })
        .select("*")
        .single();

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      await supabaseAdmin
        .from("workshop_error_bulletins")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", bulletinId);

      return res.status(201).json(mapAttachmentRow(row as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] POST error-bulletin attachment:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/error-bulletins/:id/links", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const bulletinId = String(req.params.id || "").trim();
      const existing = await assertBulletinInWorkshop(bulletinId);
      if (!existing) return res.status(404).json({ error: "Boletim não encontrado." });

      const name = (req.body?.name ?? req.body?.title ?? "Link").toString().trim();
      const url = (req.body?.url ?? "").toString().trim();
      if (!url) return res.status(400).json({ error: "URL obrigatória." });

      const { data: row, error } = await supabaseAdmin
        .from("workshop_error_bulletin_attachments")
        .insert({
          workshop_id: WORKSHOP_ID,
          bulletin_id: bulletinId,
          kind: "link",
          name: name || "Link",
          url,
          storage_path: null,
        })
        .select("*")
        .single();

      if (error) return res.status(500).json({ error: error.message });

      await supabaseAdmin
        .from("workshop_error_bulletins")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", bulletinId);

      return res.status(201).json(mapAttachmentRow(row as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] POST error-bulletin link:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/error-bulletins/:id/attachments/:attachmentId", async (req, res) => {
    try {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const bulletinId = String(req.params.id || "").trim();
      const attachmentId = String(req.params.attachmentId || "").trim();
      const existing = await assertBulletinInWorkshop(bulletinId);
      if (!existing) return res.status(404).json({ error: "Boletim não encontrado." });

      const { data: att } = await supabaseAdmin
        .from("workshop_error_bulletin_attachments")
        .select("*")
        .eq("id", attachmentId)
        .eq("bulletin_id", bulletinId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!att) return res.status(404).json({ error: "Anexo não encontrado." });

      if (att.storage_path) {
        await supabaseAdmin.storage.from(ERROR_BULLETINS_BUCKET).remove([att.storage_path]);
      }

      const { error } = await supabaseAdmin
        .from("workshop_error_bulletin_attachments")
        .delete()
        .eq("id", attachmentId);

      if (error) return res.status(500).json({ error: error.message });
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE error-bulletin attachment:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  // ----------------- RADAR DE QUALIDADE (ocorrências por mecânico) -----------------
  const QUALITY_CATEGORIES = [
    "montagem",
    "diagnostico",
    "retrabalho",
    "prazo",
    "comunicacao",
    "seguranca",
    "peca_material",
    "cliente",
    "organizacao",
    "procedimentos",
    "outro",
  ] as const;
  const QUALITY_SEVERITIES = ["baixa", "media", "alta", "critica"] as const;
  const QUALITY_STATUSES = ["aberta", "em_analise", "plano_acao", "resolvida", "arquivada"] as const;

  const mapQualityIncidentRow = (row: Record<string, unknown>) => ({
    id: row.id,
    workshopId: row.workshop_id,
    technicianId: row.technician_id ?? null,
    systemUserId: row.system_user_id ?? null,
    technicianName: row.technician_name ?? "",
    title: row.title ?? "",
    category: row.category ?? "outro",
    severity: row.severity ?? "media",
    status: row.status ?? "aberta",
    faultAttribution: isFaultAttribution(row.fault_attribution)
      ? row.fault_attribution
      : "investigacao",
    occurredAt: row.occurred_at,
    description: row.description ?? "",
    impact: row.impact ?? "",
    rootCause: row.root_cause ?? "",
    correctiveAction: row.corrective_action ?? "",
    preventiveAction: row.preventive_action ?? "",
    lessonLearned: row.lesson_learned ?? "",
    outcomeResult: row.outcome_result ?? "",
    plate: row.plate ?? "",
    vehicleSummary: row.vehicle_summary ?? "",
    serviceOrderId: row.service_order_id ?? null,
    serviceOrderLabel: row.service_order_label ?? "",
    registeredByUserId: row.registered_by_user_id ?? null,
    registeredByName: row.registered_by_name ?? "",
    resolvedAt: row.resolved_at ?? null,
    resolvedByName: row.resolved_by_name ?? "",
    tags: Array.isArray(row.tags) ? row.tags : [],
    deletedAt: row.deleted_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  const mapQualityAttachmentRow = (row: Record<string, unknown>) => ({
    id: row.id,
    incidentId: row.incident_id,
    kind: row.kind ?? "file",
    name: row.name ?? "",
    url: row.url ?? "",
    storagePath: row.storage_path ?? null,
    mimeType: row.mime_type ?? null,
    fileSizeBytes: row.file_size_bytes ?? null,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
  });

  async function resolveTechnicianName(technicianId: string | null | undefined): Promise<string> {
    if (!technicianId || !supabaseAdmin || !WORKSHOP_ID) return "";
    const { data: wt } = await supabaseAdmin
      .from("workshop_technicians")
      .select("name")
      .eq("id", technicianId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    const wtName = (wt?.name ?? "").toString().trim();
    if (wtName) return wtName;
    const { data: su } = await supabaseAdmin
      .from("workshop_system_users")
      .select("display_name, username")
      .eq("id", technicianId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (!su) return "";
    return ((su as { display_name?: string | null; username?: string | null }).display_name ||
      (su as { username?: string | null }).username ||
      ""
    )
      .toString()
      .trim();
  }

  async function resolveSystemUserDisplayName(userId: string): Promise<string> {
    if (!userId || !supabaseAdmin || !WORKSHOP_ID) return "";
    const { data } = await supabaseAdmin
      .from("workshop_system_users")
      .select("display_name, username")
      .eq("id", userId)
      .eq("workshop_id", WORKSHOP_ID)
      .maybeSingle();
    if (!data) return "";
    return ((data as { display_name?: string | null; username?: string | null }).display_name ||
      (data as { username?: string | null }).username ||
      ""
    )
      .toString()
      .trim();
  }

  async function assertQualityIncidentInWorkshop(incidentId: string) {
    const { data, error } = await supabaseAdmin!
      .from("workshop_technician_incidents")
      .select("id, workshop_id")
      .eq("id", incidentId)
      .single();
    if (error || !data || data.workshop_id !== WORKSHOP_ID) return null;
    return data;
  }

  app.get("/api/quality-incidents", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
      const technicianId =
        typeof req.query.technicianId === "string" ? req.query.technicianId.trim() : "";
      const technicianSystemUserId =
        typeof req.query.technicianSystemUserId === "string"
          ? req.query.technicianSystemUserId.trim()
          : "";
      const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
      const severity = typeof req.query.severity === "string" ? req.query.severity.trim() : "";
      const from = typeof req.query.from === "string" ? req.query.from.trim() : "";
      const to = typeof req.query.to === "string" ? req.query.to.trim() : "";
      const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

      const includeDeleted =
        typeof req.query.includeDeleted === "string" &&
        ["1", "true"].includes(req.query.includeDeleted.trim().toLowerCase());

      let query = supabaseAdmin
        .from("workshop_technician_incidents")
        .select("*")
        .eq("workshop_id", WORKSHOP_ID)
        .order("occurred_at", { ascending: false });

      if (!includeDeleted) {
        // Coluna deleted_at existe após migration Fase 1; se falhar, lista completa legado.
        query = query.is("deleted_at", null);
      }

      if (status && status !== "all") query = query.eq("status", status);
      if (technicianId && technicianSystemUserId) {
        // Pessoa vinculada: une por qualquer dos dois IDs estáveis (sem depender só do nome).
        query = query.or(
          `technician_id.eq.${technicianId},system_user_id.eq.${technicianSystemUserId}`
        );
      } else if (technicianId) {
        query = query.eq("technician_id", technicianId);
      } else if (technicianSystemUserId) {
        const sysName = await resolveSystemUserDisplayName(technicianSystemUserId);
        if (sysName) {
          query = query.or(
            `system_user_id.eq.${technicianSystemUserId},technician_name.eq.${sysName}`
          );
        } else {
          query = query.eq("system_user_id", technicianSystemUserId);
        }
      }
      if (category) query = query.eq("category", category);
      if (severity) query = query.eq("severity", severity);
      if (from) query = query.gte("occurred_at", from);
      if (to) query = query.lte("occurred_at", to);

      let { data, error } = await query;
      if (error && /deleted_at|column/i.test(error.message) && !includeDeleted) {
        // Schema pré-Fase1: reconsulta sem filtro deleted_at
        let legacy = supabaseAdmin
          .from("workshop_technician_incidents")
          .select("*")
          .eq("workshop_id", WORKSHOP_ID)
          .order("occurred_at", { ascending: false });
        if (status && status !== "all") legacy = legacy.eq("status", status);
        if (technicianId && technicianSystemUserId) {
          legacy = legacy.or(
            `technician_id.eq.${technicianId},system_user_id.eq.${technicianSystemUserId}`
          );
        } else if (technicianId) legacy = legacy.eq("technician_id", technicianId);
        if (category) legacy = legacy.eq("category", category);
        if (severity) legacy = legacy.eq("severity", severity);
        if (from) legacy = legacy.gte("occurred_at", from);
        if (to) legacy = legacy.lte("occurred_at", to);
        ({ data, error } = await legacy);
      }
      if (error) {
        if (isMissingRelationError(error.message)) {
          // Homologação com schema reduzido: Radar/avaliações seguem sem ocorrências.
          return res.json([]);
        }
        console.error("[API] GET quality-incidents:", error);
        return res.status(500).json({ error: error.message });
      }

      let rows = (data ?? []) as Record<string, unknown>[];
      if (q) {
        rows = rows.filter((row) => {
          const hay = [
            row.title,
            row.technician_name,
            row.description,
            row.plate,
            row.vehicle_summary,
            row.service_order_label,
            ...(Array.isArray(row.tags) ? row.tags : []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return hay.includes(q);
        });
      }

      return res.json(rows.map(mapQualityIncidentRow));
    } catch (err: any) {
      console.error("[API] GET quality-incidents:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.get("/api/quality-incidents/:id", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const { data: incident, error } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .select("*")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (error || !incident) {
        return res.status(404).json({ error: "Ocorrência não encontrada." });
      }

      const { data: attachments } = await supabaseAdmin
        .from("workshop_technician_incident_attachments")
        .select("*")
        .eq("incident_id", id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      return res.json({
        ...mapQualityIncidentRow(incident as Record<string, unknown>),
        attachments: (attachments ?? []).map((a) =>
          mapQualityAttachmentRow(a as Record<string, unknown>)
        ),
      });
    } catch (err: any) {
      console.error("[API] GET quality-incidents/:id:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/quality-incidents", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const b = req.body ?? {};
      const now = new Date().toISOString();
      const technicianId = b.technicianId ?? null;
      const systemUserId =
        typeof b.systemUserId === "string" && b.systemUserId.trim()
          ? b.systemUserId.trim()
          : null;
      let technicianName = (b.technicianName ?? "").toString().trim();
      if (technicianId && !technicianName) {
        technicianName = await resolveTechnicianName(technicianId);
      }
      if (!technicianName && systemUserId) {
        technicianName = await resolveSystemUserDisplayName(systemUserId);
      }
      const status = QUALITY_STATUSES.includes(b.status) ? b.status : "aberta";
      const resolvedAt =
        status === "resolvida"
          ? b.resolvedAt ?? now
          : b.resolvedAt ?? null;
      const faultAttribution = isFaultAttribution(b.faultAttribution)
        ? b.faultAttribution
        : "investigacao";

      const insertPayload: Record<string, unknown> = {
        workshop_id: WORKSHOP_ID,
        technician_id: technicianId,
        technician_name: technicianName,
        title: (b.title ?? "").toString().trim(),
        category: QUALITY_CATEGORIES.includes(b.category) ? b.category : "outro",
        severity: QUALITY_SEVERITIES.includes(b.severity) ? b.severity : "media",
        status,
        occurred_at: b.occurredAt ?? now,
        description: (b.description ?? "").toString(),
        impact: (b.impact ?? "").toString(),
        root_cause: (b.rootCause ?? "").toString(),
        corrective_action: (b.correctiveAction ?? "").toString(),
        preventive_action: (b.preventiveAction ?? "").toString(),
        lesson_learned: (b.lessonLearned ?? "").toString(),
        plate: b.plate ? String(b.plate).toUpperCase() : null,
        vehicle_summary: b.vehicleSummary ?? null,
        service_order_id: b.serviceOrderId ?? null,
        service_order_label: b.serviceOrderLabel ?? null,
        registered_by_user_id: b.registeredByUserId ?? null,
        registered_by_name: (b.registeredByName ?? "").toString(),
        resolved_at: resolvedAt,
        resolved_by_name: b.resolvedByName ?? null,
        tags: Array.isArray(b.tags) ? b.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
        updated_at: now,
        system_user_id: systemUserId,
        fault_attribution: faultAttribution,
        outcome_result: (b.outcomeResult ?? "").toString(),
      };

      let { data, error } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .insert(insertPayload)
        .select("*")
        .single();

      // Migration ainda sem colunas novas: tenta sem campos Fase 1
      if (
        error &&
        /fault_attribution|system_user_id|outcome_result|column/i.test(error.message)
      ) {
        delete insertPayload.system_user_id;
        delete insertPayload.fault_attribution;
        delete insertPayload.outcome_result;
        ({ data, error } = await supabaseAdmin
          .from("workshop_technician_incidents")
          .insert(insertPayload)
          .select("*")
          .single());
      }

      if (error) {
        console.error("[API] POST quality-incidents:", error);
        return res.status(500).json({ error: error.message });
      }
      const mapped = mapQualityIncidentRow(data as Record<string, unknown>);
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      await insertIncidentRevision(supabaseAdmin, WORKSHOP_ID, {
        incidentId: String(mapped.id),
        actorUserId: auth?.u ?? (typeof b.registeredByUserId === "string" ? b.registeredByUserId : null),
        actorName: (b.registeredByName ?? auth?.n ?? "").toString(),
        action: "create",
        previousSnapshot: null,
        nextSnapshot: mapped,
      });
      return res.status(201).json(mapped);
    } catch (err: any) {
      console.error("[API] POST quality-incidents:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.patch("/api/quality-incidents/:id", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const existing = await assertQualityIncidentInWorkshop(id);
      if (!existing) return res.status(404).json({ error: "Ocorrência não encontrada." });

      const b = req.body ?? {};
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      const { data: beforeRow } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .select("*")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();

      if (b.technicianId !== undefined) {
        updates.technician_id = b.technicianId;
        if (b.technicianId) {
          const name = await resolveTechnicianName(b.technicianId);
          if (name) updates.technician_name = name;
        }
      }
      if (b.systemUserId !== undefined) {
        updates.system_user_id =
          typeof b.systemUserId === "string" && b.systemUserId.trim()
            ? b.systemUserId.trim()
            : null;
      }
      if (b.technicianName !== undefined) updates.technician_name = String(b.technicianName).trim();
      if (b.title !== undefined) updates.title = String(b.title).trim();
      if (b.category !== undefined && QUALITY_CATEGORIES.includes(b.category)) {
        updates.category = b.category;
      }
      if (b.severity !== undefined && QUALITY_SEVERITIES.includes(b.severity)) {
        updates.severity = b.severity;
      }
      if (b.status !== undefined && QUALITY_STATUSES.includes(b.status)) {
        updates.status = b.status;
        if (b.status === "resolvida" && b.resolvedAt === undefined) {
          updates.resolved_at = new Date().toISOString();
        }
      }
      if (b.faultAttribution !== undefined && isFaultAttribution(b.faultAttribution)) {
        updates.fault_attribution = b.faultAttribution;
      }
      if (b.occurredAt !== undefined) updates.occurred_at = b.occurredAt;
      if (b.description !== undefined) updates.description = String(b.description);
      if (b.impact !== undefined) updates.impact = String(b.impact);
      if (b.rootCause !== undefined) updates.root_cause = String(b.rootCause);
      if (b.correctiveAction !== undefined) updates.corrective_action = String(b.correctiveAction);
      if (b.preventiveAction !== undefined) updates.preventive_action = String(b.preventiveAction);
      if (b.lessonLearned !== undefined) updates.lesson_learned = String(b.lessonLearned);
      if (b.outcomeResult !== undefined) updates.outcome_result = String(b.outcomeResult);
      if (b.plate !== undefined) updates.plate = b.plate ? String(b.plate).toUpperCase() : null;
      if (b.vehicleSummary !== undefined) updates.vehicle_summary = b.vehicleSummary;
      if (b.serviceOrderId !== undefined) updates.service_order_id = b.serviceOrderId;
      if (b.serviceOrderLabel !== undefined) updates.service_order_label = b.serviceOrderLabel;
      if (b.resolvedAt !== undefined) updates.resolved_at = b.resolvedAt;
      if (b.resolvedByName !== undefined) updates.resolved_by_name = b.resolvedByName;
      if (b.tags !== undefined && Array.isArray(b.tags)) {
        updates.tags = b.tags.map((t: unknown) => String(t).trim()).filter(Boolean);
      }

      const { data, error } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .update(updates)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .single();

      if (error) {
        console.error("[API] PATCH quality-incidents:", error);
        return res.status(500).json({ error: error.message });
      }
      const mapped = mapQualityIncidentRow(data as Record<string, unknown>);
      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      await insertIncidentRevision(supabaseAdmin, WORKSHOP_ID, {
        incidentId: id,
        actorUserId: auth?.u ?? null,
        actorName: auth?.n ?? "",
        action: "update",
        previousSnapshot: beforeRow
          ? mapQualityIncidentRow(beforeRow as Record<string, unknown>)
          : null,
        nextSnapshot: mapped,
      });
      return res.json(mapped);
    } catch (err: any) {
      console.error("[API] PATCH quality-incidents:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/quality-incidents/:id", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const id = String(req.params.id || "").trim();
      const existing = await assertQualityIncidentInWorkshop(id);
      if (!existing) return res.status(404).json({ error: "Ocorrência não encontrada." });

      const { data: beforeRow } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .select("*")
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();

      const auth = (req as unknown as { auth?: SessionPayload }).auth;
      const now = new Date().toISOString();
      // Soft-delete: preserva histórico e anexos (sem exclusão silenciosa).
      const softPayload: Record<string, unknown> = {
        deleted_at: now,
        deleted_by_user_id: auth?.u ?? null,
        deleted_by_name: auth?.n ?? "",
        updated_at: now,
        status: "arquivada",
      };
      let { data, error } = await supabaseAdmin
        .from("workshop_technician_incidents")
        .update(softPayload)
        .eq("id", id)
        .eq("workshop_id", WORKSHOP_ID)
        .select("*")
        .maybeSingle();

      if (error && /deleted_at|column/i.test(error.message)) {
        // Schema antigo: arquiva sem coluna deleted_at
        ({ data, error } = await supabaseAdmin
          .from("workshop_technician_incidents")
          .update({ status: "arquivada", updated_at: now })
          .eq("id", id)
          .eq("workshop_id", WORKSHOP_ID)
          .select("*")
          .maybeSingle());
      }

      if (error) {
        console.error("[API] DELETE quality-incidents:", error);
        return res.status(500).json({ error: error.message });
      }
      if (data) {
        await insertIncidentRevision(supabaseAdmin, WORKSHOP_ID, {
          incidentId: id,
          actorUserId: auth?.u ?? null,
          actorName: auth?.n ?? "",
          action: "soft_delete",
          previousSnapshot: beforeRow
            ? mapQualityIncidentRow(beforeRow as Record<string, unknown>)
            : null,
          nextSnapshot: mapQualityIncidentRow(data as Record<string, unknown>),
        });
      }
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE quality-incidents:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/quality-incidents/:id/attachments", upload.single("file"), async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const incidentId = String(req.params.id || "").trim();
      const existing = await assertQualityIncidentInWorkshop(incidentId);
      if (!existing) return res.status(404).json({ error: "Ocorrência não encontrada." });

      const file = req.file;
      if (!file) return res.status(400).json({ error: "Arquivo não enviado." });

      const safeName = sanitizeVehiclePhotoFileName(file.originalname);
      const pathInBucket = `${WORKSHOP_ID}/incidents/${incidentId}/${Date.now()}_${safeName}`;
      const isPhoto = (file.mimetype || "").startsWith("image/");

      const { error: uploadError } = await supabaseAdmin.storage
        .from(QUALITY_INCIDENTS_BUCKET)
        .upload(pathInBucket, file.buffer, { contentType: file.mimetype, upsert: false });

      if (uploadError) {
        console.error("[API] upload quality-incident attachment:", uploadError);
        return res.status(500).json({ error: uploadError.message });
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from(QUALITY_INCIDENTS_BUCKET).getPublicUrl(pathInBucket);

      const { data: row, error } = await supabaseAdmin
        .from("workshop_technician_incident_attachments")
        .insert({
          workshop_id: WORKSHOP_ID,
          incident_id: incidentId,
          kind: isPhoto ? "photo" : "document",
          name: safeName,
          url: publicUrl,
          storage_path: pathInBucket,
          mime_type: file.mimetype,
          file_size_bytes: file.size,
        })
        .select("*")
        .single();

      if (error) return res.status(500).json({ error: error.message });

      await supabaseAdmin
        .from("workshop_technician_incidents")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", incidentId);

      return res.status(201).json(mapQualityAttachmentRow(row as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] POST quality-incident attachment:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.post("/api/quality-incidents/:id/links", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const incidentId = String(req.params.id || "").trim();
      const existing = await assertQualityIncidentInWorkshop(incidentId);
      if (!existing) return res.status(404).json({ error: "Ocorrência não encontrada." });

      const name = (req.body?.name ?? req.body?.title ?? "Link").toString().trim();
      const url = (req.body?.url ?? "").toString().trim();
      if (!url) return res.status(400).json({ error: "URL obrigatória." });

      const { data: row, error } = await supabaseAdmin
        .from("workshop_technician_incident_attachments")
        .insert({
          workshop_id: WORKSHOP_ID,
          incident_id: incidentId,
          kind: "link",
          name: name || "Link",
          url,
          storage_path: null,
        })
        .select("*")
        .single();

      if (error) return res.status(500).json({ error: error.message });

      await supabaseAdmin
        .from("workshop_technician_incidents")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", incidentId);

      return res.status(201).json(mapQualityAttachmentRow(row as Record<string, unknown>));
    } catch (err: any) {
      console.error("[API] POST quality-incident link:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  app.delete("/api/quality-incidents/:id/attachments/:attachmentId", async (req, res) => {
    try {
      if (!(await requestCanAccessQualityRadar(req))) {
        return res.status(403).json({ error: "Acesso negado ao Radar de Qualidade." });
      }
      if (!supabaseAdmin || !WORKSHOP_ID) {
        return res.status(500).json({ error: "Supabase ou WORKSHOP_ID não configurados." });
      }
      const incidentId = String(req.params.id || "").trim();
      const attachmentId = String(req.params.attachmentId || "").trim();
      const existing = await assertQualityIncidentInWorkshop(incidentId);
      if (!existing) return res.status(404).json({ error: "Ocorrência não encontrada." });

      const { data: att } = await supabaseAdmin
        .from("workshop_technician_incident_attachments")
        .select("*")
        .eq("id", attachmentId)
        .eq("incident_id", incidentId)
        .eq("workshop_id", WORKSHOP_ID)
        .single();

      if (!att) return res.status(404).json({ error: "Anexo não encontrado." });

      if (att.storage_path) {
        await supabaseAdmin.storage.from(QUALITY_INCIDENTS_BUCKET).remove([att.storage_path]);
      }

      const { error } = await supabaseAdmin
        .from("workshop_technician_incident_attachments")
        .delete()
        .eq("id", attachmentId);

      if (error) return res.status(500).json({ error: error.message });
      return res.status(204).send();
    } catch (err: any) {
      console.error("[API] DELETE quality-incident attachment:", err);
      return res.status(500).json({ error: err?.message ?? "Erro" });
    }
  });

  // ----------------- Inspeção de Entrada (veículo) -----------------
  registerVehicleEntryInspectionRoutes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
  });

  // ----------------- RDA Intelligence (motor real + flag admin) -----------------
  registerRdaIntelligenceRoutes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    getWorkshopSettingValue,
    setWorkshopSettingValue: async (key: string, value: string) => {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        throw new Error("Supabase/WORKSHOP_ID não configurados.");
      }
      const { error } = await supabaseAdmin.from("workshop_settings").upsert(
        {
          workshop_id: WORKSHOP_ID,
          key,
          value,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workshop_id,key" }
      );
      if (error) throw new Error(error.message);
    },
    loadUserPermissions: async (userId: string) => {
      if (!supabaseAdmin || !WORKSHOP_ID || !userId) return null;
      const { data: me } = await supabaseAdmin
        .from("workshop_system_users")
        .select("permissions")
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      return (me?.permissions as Record<string, boolean> | null) ?? null;
    },
  });

  // ----------------- RDA: controle de tempo dos mecânicos -----------------
  registerRdaWorkSessionRoutes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
  });

  // ----------------- RDA: avaliações gerenciais (Radar) -----------------
  registerRdaEvaluationRoutes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
  });

  // ----------------- Radar Fase 1: identidade, reconhecimentos, revisões ---
  registerQualityRadarPhase1Routes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    requestCanAccessQualityRadar,
  });

  // ----------------- Radar Fase 2: carreira, PDI, reuniões -----------------
  registerQualityRadarPhase2Routes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    requestCanAccessQualityRadar,
  });

  // ----------------- Radar Fase 3: Revisão Semanal com RDA -----------------
  registerQualityRadarPhase3Routes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    requestCanAccessQualityRadar,
    getWorkshopSettingValue,
    loadUserPermissions: async (userId: string) => {
      if (!supabaseAdmin || !WORKSHOP_ID || !userId) return null;
      const { data: me } = await supabaseAdmin
        .from("workshop_system_users")
        .select("permissions")
        .eq("id", userId)
        .eq("workshop_id", WORKSHOP_ID)
        .maybeSingle();
      return (me?.permissions as Record<string, boolean> | null) ?? null;
    },
  });

  // ----------------- Radar Fase 4: ciclo semanal / relatórios -----------------
  registerQualityRadarPhase4Routes(app, {
    WORKSHOP_ID,
    supabaseAdmin,
    requestCanAccessQualityRadar,
    getWorkshopSettingValue,
    setWorkshopSettingValue: async (key: string, value: string) => {
      if (!supabaseAdmin || !WORKSHOP_ID) {
        throw new Error("Supabase/WORKSHOP_ID não configurados.");
      }
      const { error } = await supabaseAdmin.from("workshop_settings").upsert(
        {
          workshop_id: WORKSHOP_ID,
          key,
          value,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workshop_id,key" }
      );
      if (error) throw new Error(error.message);
    },
  });

  return app;
}
