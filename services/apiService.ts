import { Customer, type LabServiceLink, type VehicleReferenceLink } from "../types";
import type { Appointment } from "../types";
import type { ServiceOrderStatus } from "../constants/serviceOrderStages";
import type { ExternalRepair } from "../constants/labBench";
import { API_BASE } from "./apiConfig";
import "./httpClient";
import { getSupabaseBrowser } from "./supabaseBrowser";
import { isTvVideoFile } from "../utils/tvMediaFile";
import { getOrCreateDeviceId } from "../utils/deviceSessionId";
import { collectDeviceClientInfo } from "../utils/deviceIdentity";

async function readResponseJson<T>(response: Response, emptyMessage: string, invalidMessage: string): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(response.ok ? emptyMessage : `Falha na requisição (${response.status}).`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(response.ok ? invalidMessage : `Falha na requisição (${response.status}).`);
  }
}
import {
  isAttachmentImageFile,
  prepareServiceOrderUploadPayload,
} from "../utils/imageUpload";
import type { BudgetPartFields } from "../utils/budgetPartStock";
import { normalizeTvChimeConfig, type TvChimeScheduleConfig } from "@/utils/tvChimeSchedule";
import {
  DEFAULT_TV_VIDEO_SETTINGS,
  normalizeTvVideoSettings,
  type TvVideoLayoutMode,
  type TvVideoSettings,
} from "@/utils/tvVideoSettings";
import type {
  WorkshopPartStockMovement,
  WorkshopPartStockMovementType,
} from "../utils/workshopPartStockOutbound";
import type { WorkshopSupplier, WorkshopSupplierWriteInput } from "../utils/workshopSuppliers";
import type { EstoqueLedgerEntry } from "../utils/estoqueLedger";
import type { EmployeePermissions, ServerAccessSnapshot } from "../utils/employeeAccess";
import { asPermissionRecord, normalizePermissionsForAdminSave } from "../utils/employeeAccess";
import { throwIfNotOk } from "../utils/apiHttpError";
type SystemUserPermissions = EmployeePermissions;

export type { TvChimeAlert, TvChimeKind, TvChimeSoundPreset } from "@/utils/tvChimeSchedule";
export type {
  WorkshopPartStockMovementType,
  WorkshopPartStockMovement,
} from "../utils/workshopPartStockOutbound";
export type { WorkshopSupplier, WorkshopSupplierWriteInput } from "../utils/workshopSuppliers";
export type { EstoqueLedgerEntry } from "../utils/estoqueLedger";

export interface ApiCustomer {
  id: string;
  name: string;
  cpf: string | null;
  phone: string;
  email: string | null;
  cep: string | null;
  address: string | null;
  city: string | null;
  address_number: string | null;
  created_at: string;
}

/** Lista todos os clientes da oficina (para buscas / assistente). */
export async function getCustomers(): Promise<ApiCustomer[]> {
  const response = await fetch(`${API_BASE}/customers`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar clientes (${response.status})`);
  }
  return response.json();
}

interface ApiServiceOrder {
  id: string;
  os_number?: number | null;
  customer_id: string;
  vehicle_model: string;
  vehicle_brand?: string | null;
  plate: string;
  mileage_km: string | null;
  delivery_date: string | null;
  vehicle_observations?: string | null;
  issue_description: string | null;
  ai_analysis: string | null;
  status: string;
  garantia_tag?: boolean;
  temporarily_absent?: boolean;
  vehicle_category?: string | null;
  vehicle_color?: string | null;
  vehicle_year?: string | null;
  vehicle_engine_info?: string | null;
  vehicle_chassis?: string | null;
  bench_slot?: number | null;
  bench_slot_at?: string | null;
  bench_queued_at?: string | null;
  /** Letra A–Z na oficina (independente do depósito/bancada). */
  oficina_shelf?: string | null;
  external_repair?: ExternalRepair | null;
  diagnostic_authorization_signed_at?: string | null;
  diagnostic_authorization_signature_path?: string | null;
  created_at: string;
  updated_at: string;
}

/** Tipo da OS: veículo (Pátio) ou módulo (Laboratório). */
export type ServiceOrderType = "vehicle" | "module";

/** OS na listagem (com customer resumido) */
export interface ServiceOrderListItem {
  id: string;
  os_number?: number | null;
  customer_id: string;
  vehicle_model: string | null;
  module_identification: string | null;
  module_kind?: string | null;
  module_vehicle_kind?: string | null;
  module_product_other?: string | null;
  plate: string | null;
  mileage_km: string | null;
  delivery_date: string | null;
  vehicle_observations?: string | null;
  issue_description: string | null;
  ai_analysis: string | null;
  status: ServiceOrderStatus;
  assigned_technician: string | null;
  /** Preenchido pelo backend na listagem. */
  assigned_technician_name?: string | null;
  garantia_tag?: boolean;
  /** Saída Temporária — fora do quadro principal do pátio. */
  temporarily_absent?: boolean;
  /** Veículo criado pelo fluxo Chegou ao pátio (Agenda). */
  agenda_tag?: boolean;
  order_type?: ServiceOrderType;
  /** Recepção — veículo: Compacto, Médio/SUV, Pick-Up, Premium */
  vehicle_category?: string | null;
  vehicle_brand?: string | null;
  vehicle_color?: string | null;
  vehicle_year?: string | null;
  vehicle_engine_info?: string | null;
  vehicle_chassis?: string | null;
  /** Links anexados ao modal (JSON no banco). */
  reference_links?: VehicleReferenceLink[] | null;
  /** Vínculos de serviços do pátio enviados ao laboratório. */
  lab_service_links?: LabServiceLink[] | null;
  /** Bancada do laboratório: compartimento físico (1..24) ou null (fora da bancada). */
  bench_slot?: number | null;
  bench_slot_at?: string | null;
  bench_queued_at?: string | null;
  /** Letra A–Z na oficina (independente do depósito/bancada). */
  oficina_shelf?: string | null;
  /** Dados do conserto em terceiros. */
  external_repair?: ExternalRepair | null;
  /** Avaliação técnica do laboratório — serviço decidido pelo técnico. */
  lab_evaluated_service?: string | null;
  lab_evaluated_at?: string | null;
  lab_evaluated_by_name?: string | null;
  diagnostic_authorization_signed_at?: string | null;
  diagnostic_authorization_signature_path?: string | null;
  created_at: string;
  updated_at: string;
  customers: { id: string; name: string; phone: string | null } | null;
  /** Nome do cliente (preenchido pelo backend para garantir exibição no Pátio/Laboratório) */
  customer_name?: string | null;
}

/** OS em detalhe (com cliente completo para Recepção) */
export interface ServiceOrderDetail {
  id: string;
  /** Incluído na resposta GET; usado para Realtime no browser (filtro lembretes). */
  workshop_id?: string;
  os_number?: number | null;
  customer_id: string;
  vehicle_model: string;
  module_identification: string | null;
  module_kind?: string | null;
  module_vehicle_kind?: string | null;
  module_product_other?: string | null;
  plate: string;
  mileage_km: string | null;
  delivery_date: string | null;
  vehicle_observations?: string | null;
  issue_description: string | null;
  ai_analysis: string | null;
  status: string;
  order_type?: ServiceOrderType;
  vehicle_category?: string | null;
  vehicle_brand?: string | null;
  vehicle_color?: string | null;
  vehicle_year?: string | null;
  vehicle_engine_info?: string | null;
  vehicle_chassis?: string | null;
  reference_links?: VehicleReferenceLink[] | null;
  /** Vínculos de serviços do pátio enviados ao laboratório. */
  lab_service_links?: LabServiceLink[] | null;
  /** Bancada do laboratório: compartimento físico (1..24) ou null (fora da bancada). */
  bench_slot?: number | null;
  bench_slot_at?: string | null;
  bench_queued_at?: string | null;
  /** Letra A–Z na oficina (independente do depósito/bancada). */
  oficina_shelf?: string | null;
  /** Dados do conserto em terceiros. */
  external_repair?: ExternalRepair | null;
  /** Avaliação técnica do laboratório — serviço decidido pelo técnico. */
  lab_evaluated_service?: string | null;
  lab_evaluated_at?: string | null;
  lab_evaluated_by_name?: string | null;
  diagnostic_authorization_signed_at?: string | null;
  diagnostic_authorization_signature_path?: string | null;
  created_at: string;
  updated_at: string;
  customers: ApiCustomer | null;
}

/** Resposta de POST /api/consulta-placa (PlacaFipe via servidor). */
export interface PlacaFipeLookupResult {
  /** Placa consultada (preserva Mercosul digitada; a API às vezes só tem o formato antigo). */
  plate: string;
  vehicleBrand: string | null;
  vehicleModel: string | null;
  vehicleColor: string | null;
  vehicleYear: string | null;
  vehicleEngineInfo: string | null;
  /** Chassi (pode vir mascarado da PlacaFipe, ex.: ******6889) */
  vehicleChassis: string | null;
  /** Sugestão para o campo cidade (município — UF) */
  citySuggestion: string | null;
}

export async function consultPlacaFipe(placa: string): Promise<PlacaFipeLookupResult> {
  const response = await fetch(`${API_BASE}/consulta-placa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ placa }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body.error === "string" && body.error.trim()
        ? body.error
        : `Falha na consulta da placa (${response.status})`
    );
  }
  return body as PlacaFipeLookupResult;
}

export type AiImproveTextKind = "budget_diagnosis" | "general";

/** Melhora texto curto via OpenAI no servidor (ex.: diagnóstico do orçamento). */
export async function improveTextWithAi(
  text: string,
  kind: AiImproveTextKind = "general"
): Promise<{ text: string; model: string }> {
  const response = await fetch(`${API_BASE}/ai/improve-text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, kind }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body.error === "string" && body.error.trim()
        ? body.error
        : `Falha ao melhorar texto (${response.status})`
    );
  }
  const improved = typeof body.text === "string" ? body.text.trim() : "";
  if (!improved) {
    throw new Error("A IA não retornou texto.");
  }
  return {
    text: improved,
    model: typeof body.model === "string" ? body.model : "",
  };
}

/** Linha da tabela workshop_appointments (API) */
interface ApiAppointmentRow {
  id: string;
  workshop_id: string;
  title: string;
  customer_name: string;
  phone: string | null;
  email: string | null;
  customer_cpf?: string | null;
  vehicle_brand?: string | null;
  vehicle_model: string;
  plate: string;
  notes: string | null;
  scheduled_date: string;
  scheduled_time: string;
  status: string;
  trello_card_id: string | null;
  created_at: string;
  updated_at: string;
}

function mapAppointmentRowToAppointment(row: ApiAppointmentRow): Appointment {
  const date = new Date(row.scheduled_date + "T00:00:00");
  return {
    id: row.id,
    title: row.title,
    customerName: row.customer_name,
    phone: row.phone ?? undefined,
    email: row.email ?? undefined,
    customerCpf: row.customer_cpf ?? undefined,
    vehicleBrand: row.vehicle_brand ?? undefined,
    vehicleModel: row.vehicle_model,
    plate: row.plate,
    date,
    time: row.scheduled_time,
    notes: row.notes ?? undefined,
    status: row.status as Appointment["status"],
    trelloCardId: row.trello_card_id ?? undefined,
  };
}

export async function getAppointments(): Promise<Appointment[]> {
  const response = await fetch(`${API_BASE}/appointments`);
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `Falha ao listar agendamentos (status ${response.status})`);
  }
  const rows: ApiAppointmentRow[] = await response.json();
  return rows.map(mapAppointmentRowToAppointment);
}

export async function createAppointment(appointment: {
  title: string;
  customerName: string;
  phone?: string;
  email?: string;
  customerCpf?: string;
  vehicleBrand?: string;
  vehicleModel: string;
  plate: string;
  notes?: string;
  date: Date;
  time: string;
  status?: Appointment["status"];
  trelloCardId?: string;
}): Promise<Appointment> {
  const dateStr = appointment.date.toISOString().slice(0, 10);
  const response = await fetch(`${API_BASE}/appointments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: appointment.title,
      customerName: appointment.customerName,
      phone: appointment.phone ?? null,
      email: appointment.email ?? null,
      customerCpf: appointment.customerCpf ?? null,
      vehicleBrand: appointment.vehicleBrand ?? null,
      vehicleModel: appointment.vehicleModel,
      plate: appointment.plate,
      notes: appointment.notes ?? null,
      date: dateStr,
      time: appointment.time,
      status: appointment.status ?? "scheduled",
      trelloCardId: appointment.trelloCardId ?? null,
    }),
  });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `Falha ao criar agendamento (status ${response.status})`);
  }
  const row: ApiAppointmentRow = await response.json();
  return mapAppointmentRowToAppointment(row);
}

export async function updateAppointment(
  id: string,
  appointment: {
    title?: string;
    customerName?: string;
    phone?: string;
    email?: string;
    customerCpf?: string;
    vehicleBrand?: string;
    vehicleModel?: string;
    plate?: string;
    notes?: string;
    date?: Date;
    time?: string;
    status?: Appointment["status"];
    trelloCardId?: string;
  }
): Promise<Appointment> {
  const body: Record<string, unknown> = {};
  if (appointment.title !== undefined) body.title = appointment.title;
  if (appointment.customerName !== undefined) body.customerName = appointment.customerName;
  if (appointment.phone !== undefined) body.phone = appointment.phone;
  if (appointment.email !== undefined) body.email = appointment.email;
  if (appointment.customerCpf !== undefined) body.customerCpf = appointment.customerCpf;
  if (appointment.vehicleBrand !== undefined) body.vehicleBrand = appointment.vehicleBrand;
  if (appointment.vehicleModel !== undefined) body.vehicleModel = appointment.vehicleModel;
  if (appointment.plate !== undefined) body.plate = appointment.plate;
  if (appointment.notes !== undefined) body.notes = appointment.notes;
  if (appointment.date !== undefined) body.date = appointment.date.toISOString().slice(0, 10);
  if (appointment.time !== undefined) body.time = appointment.time;
  if (appointment.status !== undefined) body.status = appointment.status;
  if (appointment.trelloCardId !== undefined) body.trelloCardId = appointment.trelloCardId;

  const response = await fetch(`${API_BASE}/appointments/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `Falha ao atualizar agendamento (status ${response.status})`);
  }
  const row: ApiAppointmentRow = await response.json();
  return mapAppointmentRowToAppointment(row);
}

export async function deleteAppointment(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/appointments/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `Falha ao excluir agendamento (status ${response.status})`);
  }
}

// ---------- Boletim de Erros ----------

export type ErrorBulletinStatus = "draft" | "published" | "archived";

export type ErrorBulletinReferenceLink = {
  title?: string;
  url: string;
};

export type ErrorBulletinAttachment = {
  id: string;
  bulletinId: string;
  kind: "photo" | "document" | "link";
  name: string;
  url: string;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  sortOrder: number;
  createdAt: string;
};

export type ErrorBulletin = {
  id: string;
  workshopId: string;
  title: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleYear: string;
  plate: string;
  engineInfo: string;
  dtcCodes: string;
  symptoms: string;
  possibleCauses: string;
  probableCauses: string;
  solution: string;
  notes: string;
  status: ErrorBulletinStatus;
  tags: string[];
  referenceLinks: ErrorBulletinReferenceLink[];
  serviceOrderId: string | null;
  createdByUserId: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

export type ErrorBulletinDetail = ErrorBulletin & {
  attachments: ErrorBulletinAttachment[];
};

export async function getErrorBulletins(params?: {
  status?: string;
  q?: string;
}): Promise<ErrorBulletin[]> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.q) search.set("q", params.q);
  const qs = search.toString();
  const response = await fetch(`${API_BASE}/error-bulletins${qs ? `?${qs}` : ""}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar boletins (${response.status})`);
  }
  return response.json();
}

export async function getErrorBulletinById(id: string): Promise<ErrorBulletinDetail> {
  const response = await fetch(`${API_BASE}/error-bulletins/${id}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar boletim (${response.status})`);
  }
  return response.json();
}

export async function createErrorBulletin(payload: {
  title?: string;
  vehicleBrand?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  plate?: string;
  engineInfo?: string;
  dtcCodes?: string;
  symptoms?: string;
  possibleCauses?: string;
  probableCauses?: string;
  solution?: string;
  notes?: string;
  status?: ErrorBulletinStatus;
  tags?: string[];
  referenceLinks?: ErrorBulletinReferenceLink[];
  serviceOrderId?: string | null;
  createdByUserId?: string | null;
  createdByName?: string;
}): Promise<ErrorBulletin> {
  const response = await fetch(`${API_BASE}/error-bulletins`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar boletim (${response.status})`);
  }
  return response.json();
}

export async function updateErrorBulletin(
  id: string,
  payload: Partial<{
    title: string;
    vehicleBrand: string;
    vehicleModel: string;
    vehicleYear: string;
    plate: string;
    engineInfo: string;
    dtcCodes: string;
    symptoms: string;
    possibleCauses: string;
    probableCauses: string;
    solution: string;
    notes: string;
    status: ErrorBulletinStatus;
    tags: string[];
    referenceLinks: ErrorBulletinReferenceLink[];
    serviceOrderId: string | null;
  }>
): Promise<ErrorBulletin> {
  const response = await fetch(`${API_BASE}/error-bulletins/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar boletim (${response.status})`);
  }
  return response.json();
}

export async function deleteErrorBulletin(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/error-bulletins/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir boletim (${response.status})`);
  }
}

export async function uploadErrorBulletinAttachment(
  bulletinId: string,
  file: File
): Promise<ErrorBulletinAttachment> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE}/error-bulletins/${bulletinId}/attachments`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar anexo (${response.status})`);
  }
  return response.json();
}

export async function addErrorBulletinLink(
  bulletinId: string,
  payload: { name?: string; url: string }
): Promise<ErrorBulletinAttachment> {
  const response = await fetch(`${API_BASE}/error-bulletins/${bulletinId}/links`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao adicionar link (${response.status})`);
  }
  return response.json();
}

export async function deleteErrorBulletinAttachment(
  bulletinId: string,
  attachmentId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/error-bulletins/${bulletinId}/attachments/${attachmentId}`,
    { method: "DELETE" }
  );
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao remover anexo (${response.status})`);
  }
}

// ---------- Radar de Qualidade (ocorrências por mecânico) ----------

export type QualityIncidentCategory =
  | "montagem"
  | "diagnostico"
  | "retrabalho"
  | "prazo"
  | "comunicacao"
  | "seguranca"
  | "peca_material"
  | "cliente"
  | "organizacao"
  | "procedimentos"
  | "outro";

export type QualityIncidentSeverity = "baixa" | "media" | "alta" | "critica";

export type QualityIncidentStatus =
  | "aberta"
  | "em_analise"
  | "plano_acao"
  | "resolvida"
  | "arquivada";

export type QualityFaultAttribution =
  | "investigacao"
  | "erro_comprovado"
  | "fator_externo"
  | "nao_aplicavel";

export type QualityRecognitionCategory =
  | "diagnostico_complexo"
  | "qualidade_execucao"
  | "autonomia"
  | "iniciativa"
  | "organizacao"
  | "colaboracao"
  | "evolucao"
  | "procedimentos"
  | "ajuda_colegas"
  | "melhoria_oficina"
  | "outro";

export type QualityIncidentAttachment = {
  id: string;
  incidentId: string;
  kind: "photo" | "document" | "link";
  name: string;
  url: string;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  sortOrder: number;
  createdAt: string;
};

export type QualityIncident = {
  id: string;
  workshopId: string;
  technicianId: string | null;
  systemUserId?: string | null;
  technicianName: string;
  title: string;
  category: QualityIncidentCategory;
  severity: QualityIncidentSeverity;
  status: QualityIncidentStatus;
  faultAttribution?: QualityFaultAttribution;
  occurredAt: string;
  description: string;
  impact: string;
  rootCause: string;
  correctiveAction: string;
  preventiveAction: string;
  lessonLearned: string;
  outcomeResult?: string;
  plate: string;
  vehicleSummary: string;
  serviceOrderId: string | null;
  serviceOrderLabel: string;
  registeredByUserId: string | null;
  registeredByName: string;
  resolvedAt: string | null;
  resolvedByName: string;
  tags: string[];
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QualityRecognition = {
  id: string;
  workshopId: string;
  technicianId: string | null;
  systemUserId: string | null;
  personName: string;
  category: QualityRecognitionCategory;
  title: string;
  description: string;
  serviceOrderId: string | null;
  serviceOrderLabel: string;
  occurredAt: string;
  registeredByUserId: string | null;
  registeredByName: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QualityRadarPerson = {
  id: string;
  name: string;
  workshopTechnicianId: string | null;
  systemUserId: string | null;
  jobTitle: string | null;
  source: "linked" | "workshop_technician" | "system_user";
  possibleDuplicateIds: string[];
};

export type QualityIncidentDetail = QualityIncident & {
  attachments: QualityIncidentAttachment[];
};

export async function getQualityIncidents(params?: {
  status?: string;
  technicianId?: string;
  /** Usuário do sistema (is_technician) — filtra por technician_name na ocorrência. */
  technicianSystemUserId?: string;
  category?: string;
  severity?: string;
  from?: string;
  to?: string;
  q?: string;
}): Promise<QualityIncident[]> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.technicianId) search.set("technicianId", params.technicianId);
  if (params?.technicianSystemUserId) search.set("technicianSystemUserId", params.technicianSystemUserId);
  if (params?.category) search.set("category", params.category);
  if (params?.severity) search.set("severity", params.severity);
  if (params?.from) search.set("from", params.from);
  if (params?.to) search.set("to", params.to);
  if (params?.q) search.set("q", params.q);
  const qs = search.toString();
  const response = await fetch(`${API_BASE}/quality-incidents${qs ? `?${qs}` : ""}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar ocorrências (${response.status})`);
  }
  return response.json();
}

export async function getQualityIncidentById(id: string): Promise<QualityIncidentDetail> {
  const response = await fetch(`${API_BASE}/quality-incidents/${id}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar ocorrência (${response.status})`);
  }
  return response.json();
}

export async function getQualityRadarPeople(): Promise<{
  people: QualityRadarPerson[];
  suggestions: Array<{
    workshopTechnicianId: string;
    systemUserId: string;
    normalizedName: string;
  }>;
  pendingProposals: unknown[];
  linksMissing?: boolean;
}> {
  const response = await fetch(`${API_BASE}/quality-radar/people`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar pessoas do Radar.");
  }
  return response.json();
}

export async function confirmQualityPersonLink(input: {
  workshopTechnicianId: string;
  systemUserId: string;
  note?: string;
  proposalId?: string;
}): Promise<void> {
  const response = await fetch(`${API_BASE}/quality-radar/person-links`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao confirmar vínculo.");
  }
}

export async function proposeQualityPersonLink(input: {
  workshopTechnicianId: string;
  systemUserId: string;
  proposedReason: string;
  normalizedNameHint?: string;
}): Promise<void> {
  const response = await fetch(`${API_BASE}/quality-radar/person-link-proposals`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao propor vínculo.");
  }
}

export async function getQualityRecognitions(params?: {
  technicianId?: string;
  systemUserId?: string;
  from?: string;
  to?: string;
}): Promise<QualityRecognition[]> {
  const search = new URLSearchParams();
  if (params?.technicianId) search.set("technicianId", params.technicianId);
  if (params?.systemUserId) search.set("systemUserId", params.systemUserId);
  if (params?.from) search.set("from", params.from);
  if (params?.to) search.set("to", params.to);
  const qs = search.toString();
  const response = await fetch(`${API_BASE}/quality-recognitions${qs ? `?${qs}` : ""}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao listar reconhecimentos.");
  }
  const data = await response.json();
  return (data?.recognitions as QualityRecognition[]) ?? [];
}

export async function createQualityRecognition(payload: {
  technicianId?: string | null;
  systemUserId?: string | null;
  personName: string;
  category?: QualityRecognitionCategory;
  title?: string;
  description?: string;
  serviceOrderId?: string | null;
  serviceOrderLabel?: string;
  occurredAt?: string;
}): Promise<QualityRecognition> {
  const response = await fetch(`${API_BASE}/quality-recognitions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao registrar reconhecimento.");
  }
  return response.json();
}

export async function deleteQualityRecognition(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/quality-recognitions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao arquivar reconhecimento.");
  }
}

// ---------- Radar Fase 2: carreira / PDI / reuniões ----------

export async function getQualityCareerCatalog(): Promise<{
  competencies: Array<{
    id: string;
    code: string;
    name: string;
    kind: "technical" | "professional";
    rubrics: Array<{ level: number; label: string; description: string }>;
  }>;
  careerLevels: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
    requirements: Array<{ competencyId: string; minLevel: number }>;
  }>;
  code?: string;
  error?: string;
}> {
  const response = await fetch(`${API_BASE}/quality-career/catalog`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 503) {
      return {
        competencies: [],
        careerLevels: [],
        code: (data as { code?: string }).code,
        error: (data as { error?: string }).error,
      };
    }
    throw new Error((data as { error?: string }).error || "Falha ao carregar catálogo de carreira.");
  }
  return data;
}

export async function getQualityPersonCareerSummary(params: {
  systemUserId?: string | null;
  technicianId?: string | null;
  personName?: string;
}): Promise<Record<string, unknown>> {
  const q = new URLSearchParams();
  if (params.systemUserId) q.set("systemUserId", params.systemUserId);
  if (params.technicianId) q.set("technicianId", params.technicianId);
  if (params.personName) q.set("personName", params.personName);
  const response = await fetch(`${API_BASE}/quality-career/person-summary?${q.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar resumo de carreira.");
  }
  return response.json();
}

export async function putQualityCompetencyAssessment(input: {
  competencyId: string;
  personName: string;
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  score: number | null;
  note?: string;
}): Promise<unknown> {
  const response = await fetch(`${API_BASE}/quality-career/assessments`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar competência.");
  }
  return response.json();
}

export async function putQualityPersonCareerLevel(input: {
  personName: string;
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  careerLevelId: string | null;
  notes?: string;
}): Promise<unknown> {
  const response = await fetch(`${API_BASE}/quality-career/person-level`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao atribuir nível.");
  }
  return response.json();
}

export async function getQualityPdiPlans(params?: {
  systemUserId?: string;
  technicianId?: string;
}): Promise<{ plans: Array<Record<string, unknown>>; code?: string }> {
  const q = new URLSearchParams();
  if (params?.systemUserId) q.set("systemUserId", params.systemUserId);
  if (params?.technicianId) q.set("technicianId", params.technicianId);
  const response = await fetch(`${API_BASE}/quality-career/pdi?${q.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao listar PDI.");
  }
  return response.json();
}

export async function createQualityPdiPlan(input: {
  personName: string;
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  currentSituation?: string;
  strengthsSummary?: string;
  developmentSummary?: string;
  targetDate?: string;
}): Promise<{ plan: Record<string, unknown> }> {
  const response = await fetch(`${API_BASE}/quality-career/pdi`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao criar PDI.");
  }
  return response.json();
}

export async function createQualityPdiGoal(
  planId: string,
  input: {
    title: string;
    description?: string;
    competencyId?: string | null;
    trainingNeeded?: string;
    dueDate?: string;
  }
): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-career/pdi/${encodeURIComponent(planId)}/goals`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao criar meta.");
  }
  return response.json();
}

export async function patchQualityPdiGoal(
  goalId: string,
  input: { status?: string; progressNote?: string; evidence?: string; trainingNeeded?: string }
): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-career/pdi/goals/${encodeURIComponent(goalId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao atualizar meta.");
  }
  return response.json();
}

export async function getQualityMeetings(params?: {
  systemUserId?: string;
  technicianId?: string;
}): Promise<{ meetings: Array<Record<string, unknown>>; code?: string }> {
  const q = new URLSearchParams();
  if (params?.systemUserId) q.set("systemUserId", params.systemUserId);
  if (params?.technicianId) q.set("technicianId", params.technicianId);
  const response = await fetch(`${API_BASE}/quality-meetings?${q.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao listar reuniões.");
  }
  return response.json();
}

export async function createQualityMeeting(input: {
  personName: string;
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  kind?: string;
  title?: string;
  agenda?: string;
  observations?: string;
  outcomes?: string;
  participants?: string;
  heldAt?: string;
  followUpAt?: string;
  commitments?: Array<{ description: string; ownerName?: string; dueDate?: string }>;
}): Promise<unknown> {
  const response = await fetch(`${API_BASE}/quality-meetings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao registrar reunião.");
  }
  return response.json();
}

export async function ackQualityMeeting(id: string, note?: string): Promise<unknown> {
  const response = await fetch(`${API_BASE}/quality-meetings/${encodeURIComponent(id)}/ack`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao registrar ciência.");
  }
  return response.json();
}

export async function getQualityDecisionInsights(params: {
  systemUserId?: string;
  technicianId?: string;
}): Promise<{ signals: string[]; disclaimer: string; scoredCount: number; meetingCount: number }> {
  const q = new URLSearchParams();
  if (params.systemUserId) q.set("systemUserId", params.systemUserId);
  if (params.technicianId) q.set("technicianId", params.technicianId);
  const response = await fetch(`${API_BASE}/quality-career/decision-insights?${q.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar insights.");
  }
  return response.json();
}

// ---------- Radar Fase 3: Revisão Semanal com RDA ----------

export type QualityWeeklyReview = {
  id: string;
  scope: "person" | "team";
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  personName: string;
  weekFrom: string;
  weekTo: string;
  status: string;
  rdaConversationId?: string | null;
  topicsCovered?: string[];
  incompleteSignals?: string[];
  progressPct: number;
  openedByName?: string;
  closedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type QualityWeeklyDraft = {
  id: string;
  reviewId: string;
  version: number;
  status: string;
  weekSummary: string;
  strengths: string;
  difficulties: string;
  observedSkills: string;
  evolution: string;
  recommendedActions: string;
  proposedGoals: string;
  followUps: string;
  decidedByName?: string;
  decidedAt?: string | null;
  decisionNote?: string;
};

export async function listQualityWeeklyReviews(params?: {
  status?: string;
  systemUserId?: string;
}): Promise<{ reviews: QualityWeeklyReview[]; code?: string; error?: string }> {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.systemUserId) q.set("systemUserId", params.systemUserId);
  const response = await fetch(`${API_BASE}/quality-radar/weekly-reviews?${q.toString()}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 503) {
    throw new Error((data as { error?: string }).error || "Falha ao listar revisões.");
  }
  return data as { reviews: QualityWeeklyReview[]; code?: string; error?: string };
}

export async function createQualityWeeklyReview(input: {
  scope?: "person" | "team";
  personName?: string;
  systemUserId?: string | null;
  workshopTechnicianId?: string | null;
  weekFrom?: string;
  weekTo?: string;
}): Promise<{ review: QualityWeeklyReview }> {
  const response = await fetch(`${API_BASE}/quality-radar/weekly-reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || "Falha ao criar revisão.");
  }
  return data as { review: QualityWeeklyReview };
}

export async function getQualityWeeklyReview(id: string): Promise<{
  review: QualityWeeklyReview;
  progress: { covered: string[]; remaining: string[]; progressPct: number };
  observations: Array<Record<string, unknown>>;
  drafts: QualityWeeklyDraft[];
  messages: Array<{ id?: string; role: string; content: string; createdAt?: string }>;
}> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-reviews/${encodeURIComponent(id)}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar revisão.");
  }
  return response.json();
}

export async function postQualityWeeklyReviewChat(
  id: string,
  input: { message: string }
): Promise<{
  conversationId: string;
  assistantMessage: string;
  toolTrace: Array<{ toolId: string; ok: boolean; summary: string }>;
  progress: { covered: string[]; remaining: string[]; progressPct: number };
  reviewId: string;
}> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-reviews/${encodeURIComponent(id)}/chat`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha no chat da revisão.");
  }
  return response.json();
}

export async function saveQualityWeeklyDraft(
  id: string,
  fields: {
    weekSummary?: string;
    strengths?: string;
    difficulties?: string;
    observedSkills?: string;
    evolution?: string;
    recommendedActions?: string;
    proposedGoals?: string;
    followUps?: string;
    generatedBy?: "rda" | "leader";
  }
): Promise<{ draft: QualityWeeklyDraft; note?: string }> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-reviews/${encodeURIComponent(id)}/draft`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar rascunho.");
  }
  return response.json();
}

export async function decideQualityWeeklyDraft(
  id: string,
  input: { decision: "approve" | "reject"; note?: string }
): Promise<{ draft: QualityWeeklyDraft; note?: string }> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-reviews/${encodeURIComponent(id)}/draft/decide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao decidir rascunho.");
  }
  return response.json();
}

export async function getQualityPersonMemory(params: {
  personName?: string;
  systemUserId?: string;
  technicianId?: string;
  months?: number;
}): Promise<Record<string, unknown>> {
  const q = new URLSearchParams();
  if (params.personName) q.set("personName", params.personName);
  if (params.systemUserId) q.set("systemUserId", params.systemUserId);
  if (params.technicianId) q.set("technicianId", params.technicianId);
  if (params.months) q.set("months", String(params.months));
  const response = await fetch(`${API_BASE}/quality-radar/person-memory?${q.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao consultar memória.");
  }
  return response.json();
}

// ---------- Radar Fase 4: ciclo semanal / relatórios ----------

export type QualityWeeklyCycle = {
  id: string;
  week_from: string;
  week_to: string;
  status: string;
  person_count: number;
  approved_count: number;
  skipped_count?: number;
  prepared_at?: string | null;
  timezone?: string;
};

export type QualityWeeklyPersonReport = {
  id: string;
  cycle_id: string;
  person_name: string;
  job_title?: string;
  status: string;
  weekly_review_id?: string | null;
  current_version?: number;
  leader_name?: string;
  system_user_id?: string | null;
  workshop_technician_id?: string | null;
  incomplete_signals?: string[];
};

export async function getQualityWeeklyCycleSettings(): Promise<{
  schedule: {
    enabled: boolean;
    weekday: number;
    hour: number;
    minute: number;
    timezone: string;
  };
  lastRun: Record<string, unknown> | null;
  schedulerNotes?: { vercel?: string; preferred?: string; noLongLlm?: boolean };
}> {
  const response = await fetch(`${API_BASE}/quality-radar/weekly-cycle/settings`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar agenda.");
  }
  return response.json();
}

export async function updateQualityWeeklyCycleSettings(input: {
  enabled?: boolean;
  weekday?: number;
  hour?: number;
  minute?: number;
  timezone?: string;
}): Promise<{ schedule: { enabled: boolean; weekday: number; hour: number; minute: number; timezone: string } }> {
  const response = await fetch(`${API_BASE}/quality-radar/weekly-cycle/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar agenda.");
  }
  return response.json();
}

export async function prepareQualityWeeklyCycle(input?: {
  force?: boolean;
  notify?: boolean;
  weekFrom?: string;
  weekTo?: string;
  respectSchedule?: boolean;
}): Promise<{
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  cycleId?: string;
  personsPrepared?: number;
  error?: string;
}> {
  const response = await fetch(`${API_BASE}/quality-radar/weekly-cycle/prepare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input || { force: true }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 503) {
    throw new Error((data as { error?: string }).error || "Falha na preparação.");
  }
  return data as {
    ok: boolean;
    skipped?: boolean;
    skipReason?: string;
    cycleId?: string;
    personsPrepared?: number;
    error?: string;
  };
}

export async function listQualityWeeklyCycles(): Promise<{
  cycles: QualityWeeklyCycle[];
  code?: string;
  error?: string;
}> {
  const response = await fetch(`${API_BASE}/quality-radar/weekly-cycles`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 503) {
    throw new Error((data as { error?: string }).error || "Falha ao listar ciclos.");
  }
  return data as { cycles: QualityWeeklyCycle[]; code?: string; error?: string };
}

export async function getQualityWeeklyCycle(id: string): Promise<{
  cycle: QualityWeeklyCycle;
  reports: QualityWeeklyPersonReport[];
  teamReport: Record<string, unknown> | null;
}> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-cycles/${encodeURIComponent(id)}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar ciclo.");
  }
  return response.json();
}

export async function getQualityPersonWeeklyReport(id: string): Promise<{
  report: QualityWeeklyPersonReport;
  versions: Array<{
    version: number;
    status: string;
    header_json?: Record<string, unknown>;
    indicators_json?: Record<string, unknown>;
    analysis_json?: Record<string, unknown>;
    action_plan_json?: Record<string, unknown>;
    conclusion_json?: Record<string, unknown>;
    unavailable_fields?: unknown;
    created_at?: string;
  }>;
}> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-person-reports/${encodeURIComponent(id)}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar relatório.");
  }
  return response.json();
}

export async function saveQualityPersonWeeklyReport(
  id: string,
  body: Record<string, unknown>
): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-person-reports/${encodeURIComponent(id)}/content`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar relatório.");
  }
  return response.json();
}

export async function approveQualityPersonWeeklyReport(id: string): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-person-reports/${encodeURIComponent(id)}/approve`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao aprovar.");
  }
  return response.json();
}

export async function skipQualityPersonWeeklyReport(
  id: string,
  input: { reason?: string; insufficientData?: boolean }
): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-person-reports/${encodeURIComponent(id)}/skip`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao pular.");
  }
  return response.json();
}

export async function getQualityTeamWeeklyReport(cycleId: string): Promise<{
  teamReport: { approved_by_name?: string; status?: string } | null;
  versions: Array<{ body_json?: Record<string, unknown>; version?: number }>;
}> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-cycles/${encodeURIComponent(cycleId)}/team-report`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar consolidado.");
  }
  return response.json();
}

export async function saveQualityTeamWeeklyReport(
  cycleId: string,
  body: Record<string, unknown>
): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-cycles/${encodeURIComponent(cycleId)}/team-report`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar consolidado.");
  }
  return response.json();
}

export async function approveQualityTeamWeeklyReport(cycleId: string): Promise<unknown> {
  const response = await fetch(
    `${API_BASE}/quality-radar/weekly-cycles/${encodeURIComponent(cycleId)}/team-report/approve`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao aprovar consolidado.");
  }
  return response.json();
}

export async function createQualityIncident(payload: {
  technicianId?: string | null;
  systemUserId?: string | null;
  technicianName?: string;
  title?: string;
  category?: QualityIncidentCategory;
  severity?: QualityIncidentSeverity;
  status?: QualityIncidentStatus;
  faultAttribution?: QualityFaultAttribution;
  occurredAt?: string;
  description?: string;
  impact?: string;
  rootCause?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  lessonLearned?: string;
  outcomeResult?: string;
  plate?: string;
  vehicleSummary?: string;
  serviceOrderId?: string | null;
  serviceOrderLabel?: string;
  registeredByUserId?: string | null;
  registeredByName?: string;
  resolvedAt?: string | null;
  resolvedByName?: string;
  tags?: string[];
}): Promise<QualityIncident> {
  const response = await fetch(`${API_BASE}/quality-incidents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao registrar ocorrência (${response.status})`);
  }
  return response.json();
}

export async function updateQualityIncident(
  id: string,
  payload: Partial<{
    technicianId: string | null;
    systemUserId: string | null;
    technicianName: string;
    title: string;
    category: QualityIncidentCategory;
    severity: QualityIncidentSeverity;
    status: QualityIncidentStatus;
    faultAttribution: QualityFaultAttribution;
    occurredAt: string;
    description: string;
    impact: string;
    rootCause: string;
    correctiveAction: string;
    preventiveAction: string;
    lessonLearned: string;
    outcomeResult: string;
    plate: string;
    vehicleSummary: string;
    serviceOrderId: string | null;
    serviceOrderLabel: string;
    resolvedAt: string | null;
    resolvedByName: string;
    tags: string[];
  }>
): Promise<QualityIncident> {
  const response = await fetch(`${API_BASE}/quality-incidents/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar ocorrência (${response.status})`);
  }
  return response.json();
}

export async function deleteQualityIncident(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/quality-incidents/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir ocorrência (${response.status})`);
  }
}

export async function uploadQualityIncidentAttachment(
  incidentId: string,
  file: File
): Promise<QualityIncidentAttachment> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE}/quality-incidents/${incidentId}/attachments`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar anexo (${response.status})`);
  }
  return response.json();
}

export async function addQualityIncidentLink(
  incidentId: string,
  payload: { name?: string; url: string }
): Promise<QualityIncidentAttachment> {
  const response = await fetch(`${API_BASE}/quality-incidents/${incidentId}/links`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao adicionar link (${response.status})`);
  }
  return response.json();
}

export async function deleteQualityIncidentAttachment(
  incidentId: string,
  attachmentId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/quality-incidents/${incidentId}/attachments/${attachmentId}`,
    { method: "DELETE" }
  );
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao remover anexo (${response.status})`);
  }
}

export async function createCustomer(customer: Customer): Promise<ApiCustomer> {
  const response = await fetch(`${API_BASE}/customers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: customer.name,
      cpf: customer.cpf || null,
      phone: customer.phone,
      email: customer.email || null,
      cep: customer.cep || null,
      address: customer.address || null,
      city: customer.city || null,
      addressNumber: customer.addressNumber || null,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(
      errorBody.error || `Falha ao criar cliente (status ${response.status})`
    );
  }

  return response.json();
}

export async function updateCustomer(
  id: string,
  data: { name?: string; cpf?: string | null; phone?: string; email?: string | null; cep?: string | null; address?: string | null; city?: string | null; addressNumber?: string | null }
): Promise<ApiCustomer> {
  const body: Record<string, unknown> = {};
  if (data.name !== undefined) body.name = data.name;
  if (data.cpf !== undefined) body.cpf = data.cpf;
  if (data.phone !== undefined) body.phone = data.phone;
  if (data.email !== undefined) body.email = data.email;
  if (data.cep !== undefined) body.cep = data.cep;
  if (data.address !== undefined) body.address = data.address;
  if (data.city !== undefined) body.city = data.city;
  if (data.addressNumber !== undefined) body.addressNumber = data.addressNumber;
  const response = await fetch(`${API_BASE}/customers/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar cliente (${response.status})`);
  }
  return response.json();
}

export async function createServiceOrder(params: {
  customerId: string;
  vehicleModel: string;
  moduleIdentification?: string | null;
  moduleKind?: string | null;
  moduleVehicleKind?: string | null;
  moduleProductOther?: string | null;
  plate?: string | null;
  mileageKm?: string | null;
  issueDescription?: string;
  aiAnalysis?: string;
  orderType?: ServiceOrderType;
  /** Laboratório: etapa inicial no quadro (padrão: aguardando avaliação). */
  status?: ServiceOrderStatus;
  vehicleBrand?: string | null;
  vehicleColor?: string | null;
  vehicleYear?: string | null;
  vehicleEngineInfo?: string | null;
  vehicleChassis?: string | null;
  /** Marca OS criada a partir da Agenda (Chegou ao pátio). */
  agendaTag?: boolean;
  /** Etiqueta de garantia (laboratório / pátio). */
  garantiaTag?: boolean;
}): Promise<ApiServiceOrder> {
  const orderType = params.orderType === "module" ? "module" : "vehicle";
  const body: Record<string, unknown> = {
    customerId: params.customerId,
    vehicleModel: params.vehicleModel ?? (orderType === "module" ? "" : undefined),
    issueDescription: params.issueDescription ?? null,
    aiAnalysis: params.aiAnalysis ?? null,
    orderType,
  };
  if (orderType === "vehicle") {
    body.plate = (params.plate || '').toUpperCase();
    body.mileageKm = params.mileageKm ?? null;
    if (params.vehicleBrand !== undefined) body.vehicleBrand = params.vehicleBrand?.trim() || null;
    if (params.vehicleColor !== undefined) body.vehicleColor = params.vehicleColor?.trim() || null;
    if (params.vehicleYear !== undefined) body.vehicleYear = params.vehicleYear?.trim() || null;
    if (params.vehicleEngineInfo !== undefined)
      body.vehicleEngineInfo = params.vehicleEngineInfo?.trim() || null;
    if (params.vehicleChassis !== undefined)
      body.vehicleChassis = params.vehicleChassis?.trim() || null;
    if (params.agendaTag === true) body.agendaTag = true;
  } else {
    body.plate = null;
    body.mileageKm = null;
    body.moduleIdentification = params.moduleIdentification ?? null;
    if (params.moduleKind) body.moduleKind = params.moduleKind;
    if (params.moduleVehicleKind) body.moduleVehicleKind = params.moduleVehicleKind;
    if (params.moduleProductOther) body.moduleProductOther = params.moduleProductOther;
    if (params.status) body.status = params.status;
  }
  if (params.garantiaTag === true) body.garantiaTag = true;
  const response = await fetch(`${API_BASE}/service-orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(
      errorBody.error ||
        `Falha ao criar ordem de serviço (status ${response.status})`
    );
  }

  return response.json();
}

export async function saveReceptionIntake(
  customer: Customer,
  orderType: ServiceOrderType = "vehicle",
  moduleInitialStatus?: ServiceOrderStatus,
  options?: { agendaTag?: boolean; garantiaTag?: boolean }
) {
  const createdCustomer = await createCustomer(customer);

  const createdServiceOrder = await createServiceOrder({
    customerId: createdCustomer.id,
    vehicleModel: customer.vehicleModel || '',
    moduleIdentification: orderType === "module" ? (customer.moduleIdentification ?? null) : undefined,
    moduleKind: orderType === "module" ? customer.moduleKind ?? null : undefined,
    moduleVehicleKind: orderType === "module" ? customer.moduleVehicleKind ?? null : undefined,
    moduleProductOther:
      orderType === "module" && customer.moduleKind === "outro"
        ? customer.moduleProductOther?.trim() || null
        : undefined,
    plate: orderType === "vehicle" ? (customer.plate || '').toUpperCase() : undefined,
    mileageKm: orderType === "vehicle" ? (customer.mileageKm ?? null) : undefined,
    issueDescription: customer.issueDescription,
    aiAnalysis: customer.aiAnalysis,
    orderType,
    vehicleBrand: orderType === "vehicle" ? customer.vehicleBrand?.trim() || null : undefined,
    vehicleColor: orderType === "vehicle" ? customer.vehicleColor?.trim() || null : undefined,
    vehicleYear: orderType === "vehicle" ? customer.vehicleYear?.trim() || null : undefined,
    vehicleEngineInfo:
      orderType === "vehicle" ? customer.vehicleEngineInfo?.trim() || null : undefined,
    vehicleChassis:
      orderType === "vehicle" ? customer.vehicleChassis?.trim() || null : undefined,
    status: orderType === "module" ? moduleInitialStatus : undefined,
    agendaTag: orderType === "vehicle" && options?.agendaTag === true ? true : undefined,
    garantiaTag: options?.garantiaTag === true ? true : undefined,
  });

  return {
    customer: createdCustomer,
    serviceOrder: createdServiceOrder,
  };
}

/** Nova OS para um cliente que já existe (ex.: segundo carro ou outro módulo). Não cria registro em `customers`. */
export async function saveReceptionIntakeForExistingCustomer(
  customerId: string,
  customer: Customer,
  orderType: ServiceOrderType = "vehicle",
  moduleInitialStatus?: ServiceOrderStatus,
  options?: { agendaTag?: boolean; garantiaTag?: boolean }
) {
  const createdServiceOrder = await createServiceOrder({
    customerId,
    vehicleModel: customer.vehicleModel || "",
    moduleIdentification: orderType === "module" ? (customer.moduleIdentification ?? null) : undefined,
    moduleKind: orderType === "module" ? customer.moduleKind ?? null : undefined,
    moduleVehicleKind: orderType === "module" ? customer.moduleVehicleKind ?? null : undefined,
    moduleProductOther:
      orderType === "module" && customer.moduleKind === "outro"
        ? customer.moduleProductOther?.trim() || null
        : undefined,
    plate: orderType === "vehicle" ? (customer.plate || "").toUpperCase() : undefined,
    mileageKm: orderType === "vehicle" ? (customer.mileageKm ?? null) : undefined,
    issueDescription: customer.issueDescription,
    aiAnalysis: customer.aiAnalysis,
    orderType,
    vehicleBrand: orderType === "vehicle" ? customer.vehicleBrand?.trim() || null : undefined,
    vehicleColor: orderType === "vehicle" ? customer.vehicleColor?.trim() || null : undefined,
    vehicleYear: orderType === "vehicle" ? customer.vehicleYear?.trim() || null : undefined,
    vehicleEngineInfo: orderType === "vehicle" ? customer.vehicleEngineInfo?.trim() || null : undefined,
    vehicleChassis: orderType === "vehicle" ? customer.vehicleChassis?.trim() || null : undefined,
    status: orderType === "module" ? moduleInitialStatus : undefined,
    agendaTag: orderType === "vehicle" && options?.agendaTag === true ? true : undefined,
    garantiaTag: options?.garantiaTag === true ? true : undefined,
  });
  const all = await getCustomers();
  const row = all.find((c) => c.id === customerId);
  if (!row) {
    throw new Error("Cliente não encontrado após criar a OS. Atualize a página e confira o cadastro.");
  }
  return { customer: row, serviceOrder: createdServiceOrder };
}

// ---------- Pátio (listagem e movimentação) ----------

export async function getServiceOrders(
  status?: string,
  orderType?: ServiceOrderType,
  opts?: { limit?: number }
): Promise<ServiceOrderListItem[]> {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (orderType === "vehicle" || orderType === "module") params.set("orderType", orderType);
  const limit =
    typeof opts?.limit === "number" && Number.isFinite(opts.limit)
      ? Math.max(1, Math.min(500, Math.floor(opts.limit)))
      : null;
  if (limit != null) params.set("limit", String(limit));
  const url = `${API_BASE}/service-orders${params.toString() ? `?${params.toString()}` : ""}`;
  const response = await fetch(url);
  if (!response.ok) {
    const err = await readResponseJson<{ error?: string }>(
      response,
      `Falha ao listar ordens (${response.status}).`,
      `Falha ao listar ordens (${response.status}).`
    ).catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao listar ordens (${response.status})`);
  }
  const data = await readResponseJson<unknown>(
    response,
    "Servidor retornou resposta vazia ao listar ordens. Tente novamente em instantes.",
    "Resposta incompleta ao listar ordens. Atualize a página ou tente de novo em instantes."
  );
  if (!Array.isArray(data)) {
    const message =
      data && typeof data === "object" && "error" in data && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Resposta inválida ao listar ordens.";
    throw new Error(message);
  }
  return data;
}

export async function getServiceOrderById(id: string): Promise<ServiceOrderDetail> {
  const response = await fetch(`${API_BASE}/service-orders/${id}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar OS (${response.status})`);
  }
  return response.json();
}

/** Serviço aprovado no histórico de manutenções do veículo. */
export type VehicleMaintenanceServiceItem = {
  description: string;
  laborHours: number | null;
  technicianName: string | null;
  budgetId: string | null;
  serviceOrderId?: string;
  osNumber?: number | null;
  customerName?: string | null;
  at?: string | null;
  finalized?: boolean;
  statusLabel?: string;
};

/** Peça aprovada/trocada no histórico de manutenções do veículo. */
export type VehicleMaintenancePartItem = {
  description: string;
  quantity: string;
  fromStock: boolean;
  workshopPartId: string | null;
  budgetId: string | null;
  serviceOrderId?: string;
  osNumber?: number | null;
  customerName?: string | null;
  at?: string | null;
  finalized?: boolean;
  statusLabel?: string;
};

export type VehicleMaintenanceVisit = {
  serviceOrderId: string;
  osNumber: number | null;
  status: string;
  statusLabel: string;
  finalized: boolean;
  archived?: boolean;
  isCurrent: boolean;
  plate: string | null;
  vehicleModel: string | null;
  customerName?: string | null;
  customerId?: string | null;
  mileageKm: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  services: VehicleMaintenanceServiceItem[];
  parts: VehicleMaintenancePartItem[];
};

export type VehicleMaintenanceHistory = {
  plate: string | null;
  /** Chave de identidade (Mercosul e formato antigo colapsam, ex.: ABC1C34 ≡ ABC1234). */
  plateKey?: string | null;
  /** Sempre "plate" — histórico não é filtrado por cliente. */
  lookupBy?: "plate";
  vehicleModel: string | null;
  vehicleBrand: string | null;
  visits: VehicleMaintenanceVisit[];
  services: VehicleMaintenanceServiceItem[];
  parts: VehicleMaintenancePartItem[];
  summary: { visits: number; services: number; parts: number; owners?: number };
};

/** Histórico de manutenções do veículo — sempre pela placa (todos os cadastros/donos). */
export async function getVehicleMaintenanceHistory(
  serviceOrderId: string,
  opts?: { plate?: string | null }
): Promise<VehicleMaintenanceHistory> {
  const qs = new URLSearchParams();
  const plate = (opts?.plate ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (plate.length >= 5) qs.set("plate", plate);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/maintenance-history${suffix}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico (${response.status})`);
  }
  return response.json();
}

// ---------- Checklists do Pátio (templates criados pelo admin) ----------

export interface ChecklistTemplateItem {
  id: string;
  text: string;
  sort_order: number;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
  items: ChecklistTemplateItem[];
}

export async function getChecklistTemplates(): Promise<ChecklistTemplate[]> {
  const response = await fetch(`${API_BASE}/workshop/checklist-templates`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar checklists (${response.status})`);
  }
  return response.json();
}

export async function createChecklistTemplate(name: string, items: string[]): Promise<ChecklistTemplate> {
  const response = await fetch(`${API_BASE}/workshop/checklist-templates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name.trim(), items }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar checklist (${response.status})`);
  }
  return response.json();
}

export async function updateChecklistTemplate(
  id: string,
  name: string,
  items: string[]
): Promise<ChecklistTemplate> {
  const response = await fetch(`${API_BASE}/workshop/checklist-templates/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name.trim(), items }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar checklist (${response.status})`);
  }
  return response.json();
}

export async function deleteChecklistTemplate(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop/checklist-templates/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir checklist (${response.status})`);
  }
}

/** Estado dos itens por OS: template_item_id -> 'complete' | 'incomplete' */
export async function getServiceOrderChecklistState(
  serviceOrderId: string
): Promise<Record<string, "complete" | "incomplete">> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/checklist-state`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar estado do checklist (${response.status})`);
  }
  return response.json();
}

// ---------- Inspeção de Entrada (veículo) ----------

export type EntryInspectionStatusDto = "pending" | "in_progress" | "completed";
export type EntryRoadTestStatusDto =
  | "not_requested"
  | "blocked"
  | "cleared"
  | "performed";

export type EntryAnswerValueDto =
  | "sim"
  | "nao"
  | "normal"
  | "anormal"
  | "baixo"
  | "bom"
  | "escurecido"
  | "contaminado"
  | "acesa"
  | "apagada"
  | "intermitente"
  | "rodando"
  | "guincho"
  | "nao_verificado"
  | "nao_aplicavel"
  | "nao_equipado";

export type EntryAnswerRecordDto = {
  value: EntryAnswerValueDto | null;
  note?: string | null;
  answeredAt?: string | null;
};

export type EntryQuestionSnapshotDto = {
  id: string;
  group: string;
  order: number;
  prompt: string;
  options: EntryAnswerValueDto[];
  anomalyValues: EntryAnswerValueDto[];
  criticalValues: EntryAnswerValueDto[];
  requireJustificationIfUnchecked: boolean;
};

export type VehicleEntryInspectionDto = {
  id: string;
  serviceOrderId: string;
  checklistId: string;
  checklistVersion: number;
  status: EntryInspectionStatusDto;
  answers: Record<string, EntryAnswerRecordDto>;
  questionSnapshot: EntryQuestionSnapshotDto[];
  observations: string | null;
  anomalySummary: string[];
  responsibleUserId: string | null;
  responsibleName: string | null;
  startedAt: string | null;
  completedAt: string | null;
  roadTestStatus: EntryRoadTestStatusDto;
  roadTestConfirmedAt: string | null;
  roadTestConfirmedBy: string | null;
  criticalCleared: boolean;
  criticalClearedAt: string | null;
  criticalClearedBy: string | null;
  criticalClearanceNote: string | null;
  updatedAt: string;
  createdAt: string;
  progress: { answered: number; total: number; percent: number };
  safety: {
    blocksRoadTest: boolean;
    criticalCount: number;
    anomalyCount: number;
    criticalFindings: Array<{ questionId: string; prompt: string; value: string; message: string }>;
    anomalyFindings: Array<{ questionId: string; prompt: string; value: string; message: string }>;
  };
  diagnosticClaim: false;
};

export type VehicleEntryInspectionResponse = {
  orderType: string;
  definition: {
    checklistId: string;
    checklistVersion: number;
    questions: EntryQuestionSnapshotDto[];
  };
  inspection: VehicleEntryInspectionDto | null;
  events: Array<{
    id: string;
    eventType: string;
    actorName: string | null;
    payload: Record<string, unknown>;
    createdAt: string;
  }>;
  note: string;
};

export async function getVehicleEntryInspection(
  serviceOrderId: string
): Promise<VehicleEntryInspectionResponse> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/entry-inspection`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar inspeção de entrada (${response.status})`);
  }
  return response.json();
}

export async function startVehicleEntryInspection(
  serviceOrderId: string
): Promise<{ inspection: VehicleEntryInspectionDto; created: boolean }> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/entry-inspection/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao iniciar inspeção (${response.status})`);
  }
  return response.json();
}

export async function saveVehicleEntryInspection(
  serviceOrderId: string,
  body: {
    answers: Record<string, EntryAnswerRecordDto>;
    observations?: string | null;
    expectedUpdatedAt: string;
    markCompleted?: boolean;
  }
): Promise<{ inspection: VehicleEntryInspectionDto }> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/entry-inspection`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const error = new Error(err.error || `Falha ao salvar inspeção (${response.status})`) as Error & {
      code?: string;
      inspection?: VehicleEntryInspectionDto;
    };
    error.code = err.code;
    error.inspection = err.inspection;
    throw error;
  }
  return response.json();
}

export async function clearVehicleEntryInspectionCritical(
  serviceOrderId: string,
  body: { note: string; expectedUpdatedAt: string }
): Promise<{ inspection: VehicleEntryInspectionDto }> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/entry-inspection/clear-critical`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao liberar bloqueio (${response.status})`);
  }
  return response.json();
}

export async function confirmVehicleEntryRoadTest(
  serviceOrderId: string,
  body: { confirm: true; expectedUpdatedAt: string }
): Promise<{ inspection: VehicleEntryInspectionDto }> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/entry-inspection/confirm-road-test`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao confirmar teste de rodagem (${response.status})`);
  }
  return response.json();
}

export async function updateServiceOrderChecklistItem(
  serviceOrderId: string,
  templateItemId: string,
  state: "complete" | "incomplete"
): Promise<void> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/checklist-state`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ templateItemId, state }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar item (${response.status})`);
  }
}

/** Opções para identificar quem está fazendo a ação (admin vs técnico) — define quem recebe a notificação. */
export interface ServiceOrderUpdateActor {
  actor?: "admin" | "technician";
  actorTechnicianSlug?: string;
  actorTechnicianName?: string;
  /** Nome exibido do ator (admin ou técnico) — usado em banners/notificações. */
  actorDisplayName?: string;
}

function mergeActorIntoBody<T extends Record<string, unknown>>(body: T, options?: ServiceOrderUpdateActor): T {
  if (!options?.actor) return body;
  return {
    ...body,
    actor: options.actor,
    actorTechnicianSlug: options.actorTechnicianSlug,
    actorTechnicianName: options.actorTechnicianName,
    actorDisplayName: options.actorDisplayName,
  };
}

export async function updateServiceOrderStatus(
  id: string,
  status: ServiceOrderStatus,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ status }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar status (${response.status})`);
  }
  return response.json();
}

/** Define (1..24) ou limpa (null) o compartimento da bancada do laboratório. */
export async function updateServiceOrderBenchSlot(
  id: string,
  slot: number | null
): Promise<ApiServiceOrder> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/bench-slot`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slot }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar compartimento (${response.status})`);
  }
  return response.json();
}

/** Define (A–X) ou limpa (null) a letra da oficina (bancada 24 vagas). */
export async function updateServiceOrderOficinaShelf(
  id: string,
  letter: string | null
): Promise<ApiServiceOrder> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/oficina-shelf`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ oficinaShelf: letter }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar letra da oficina (${response.status})`);
  }
  return response.json();
}

export type LabLocationMoveResult = ApiServiceOrder & {
  move?: {
    direction: "saida" | "retorno";
    feedback: string;
    toKind: string;
    toValue: string | null;
    fromKind: string;
    fromValue: string | null;
  };
  already?: boolean;
  code?: string;
  location?: { kind: string; value: string | null };
};

export type LabLocationMoveActor = {
  actorName?: string | null;
  actorUserId?: string | null;
  force?: boolean;
  letter?: string | null;
};

/** Saída → Laboratório (limpa flag oficina; mantém/atribui vaga 1–24 ou fila). */
export async function registerOficinaSaida(
  id: string,
  opts?: LabLocationMoveActor
): Promise<LabLocationMoveResult> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/oficina-saida`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      actorName: opts?.actorName ?? null,
      actorUserId: opts?.actorUserId ?? null,
      force: opts?.force === true,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error || `Falha ao registrar saída (${response.status})`) as Error & {
      code?: string;
      already?: boolean;
      location?: { kind: string; value: string | null };
    };
    err.code = body.code;
    err.already = body.already;
    err.location = body.location;
    throw err;
  }
  return body;
}

/** Retorno → Oficina (flag oficina; mantém o mesmo compartimento 1–24). */
export async function registerOficinaRetorno(
  id: string,
  opts?: LabLocationMoveActor
): Promise<LabLocationMoveResult> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/oficina-retorno`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      actorName: opts?.actorName ?? null,
      actorUserId: opts?.actorUserId ?? null,
      force: opts?.force === true,
      letter: opts?.letter ?? null,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error || `Falha ao registrar retorno (${response.status})`) as Error & {
      code?: string;
      already?: boolean;
      location?: { kind: string; value: string | null };
    };
    err.code = body.code;
    err.already = body.already;
    err.location = body.location;
    throw err;
  }
  return body;
}

export type ServiceOrderLocationMove = {
  id: string;
  direction: "saida" | "retorno";
  from_kind: string;
  from_value: string | null;
  to_kind: string;
  to_value: string | null;
  actor_name: string | null;
  actor_user_id: string | null;
  created_at: string;
};

export async function getServiceOrderLocationMoves(
  id: string
): Promise<ServiceOrderLocationMove[]> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/location-moves`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico (${response.status})`);
  }
  return response.json();
}

/** Grava (ou limpa, passando null) os dados do conserto externo de uma OS de módulo. */
export async function updateServiceOrderExternalRepair(
  id: string,
  data: ExternalRepair | null
): Promise<ApiServiceOrder> {
  const body = data === null ? { externalRepair: null, clear: true } : { ...data };
  const response = await fetch(`${API_BASE}/service-orders/${id}/external-repair`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar conserto externo (${response.status})`);
  }
  return response.json();
}

export async function updateServiceOrderDescription(
  id: string,
  issueDescription: string,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ issueDescription }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar descrição (${response.status})`);
  }
  return response.json();
}

/** Atualiza o técnico responsável da OS (gabryel, jhow, fabio). */
export async function updateServiceOrderTechnician(
  id: string,
  assignedTechnician: string | null,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ assignedTechnician: assignedTechnician ?? null }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atribuir técnico (${response.status})`);
  }
  return response.json();
}

/** Remove a etiqueta de garantia da OS (persiste em qualquer etapa até remover pelo modal). */
export async function updateServiceOrderGarantiaTag(
  id: string,
  garantiaTag: boolean,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ garantiaTag }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar etiqueta garantia (${response.status})`);
  }
  return response.json();
}

/** Marca ou remove Saída Temporária (veículo ausente do pátio). */
export async function updateServiceOrderTemporarilyAbsent(
  id: string,
  temporarilyAbsent: boolean,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ temporarilyAbsent }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar saída temporária (${response.status})`);
  }
  return response.json();
}

/** Atualiza a quilometragem do veículo da OS. */
export async function updateServiceOrderMileage(
  id: string,
  mileageKm: string | null,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ mileageKm: mileageKm == null || mileageKm.trim() === '' ? null : mileageKm.trim() }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar quilometragem (${response.status})`);
  }
  return response.json();
}

/** Atualiza a data de entrega prevista do veículo (YYYY-MM-DD ou null). */
export async function updateServiceOrderDeliveryDate(
  id: string,
  deliveryDate: string | null,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ deliveryDate: deliveryDate == null || deliveryDate.trim() === '' ? null : deliveryDate.trim() }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar data de entrega (${response.status})`);
  }
  return response.json();
}

/** Atualiza observações internas do veículo (modal do Pátio). */
export async function updateServiceOrderVehicleObservations(
  id: string,
  vehicleObservations: string | null,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody(
    {
      vehicleObservations:
        vehicleObservations == null || vehicleObservations.trim() === ''
          ? null
          : vehicleObservations.trim(),
    },
    options
  );
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar observações do veículo (${response.status})`);
  }
  return response.json();
}

/** Atualiza modelo do veículo, identificação do módulo e/ou placa da OS. */
export async function updateServiceOrderVehicle(
  id: string,
  data: {
    vehicleModel?: string;
    moduleIdentification?: string | null;
    plate?: string;
    vehicleBrand?: string | null;
    vehicleColor?: string | null;
    vehicleYear?: string | null;
    vehicleEngineInfo?: string | null;
    vehicleChassis?: string | null;
    moduleKind?: string | null;
    moduleVehicleKind?: string | null;
    moduleProductOther?: string | null;
  },
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body: Record<string, unknown> = {};
  if (data.vehicleModel !== undefined) body.vehicleModel = data.vehicleModel.trim();
  if (data.moduleIdentification !== undefined) body.moduleIdentification = data.moduleIdentification === null || data.moduleIdentification === "" ? null : String(data.moduleIdentification).trim();
  if (data.plate !== undefined) body.plate = data.plate.trim().toUpperCase();
  if (data.vehicleBrand !== undefined) {
    body.vehicleBrand =
      data.vehicleBrand == null || String(data.vehicleBrand).trim() === ""
        ? null
        : String(data.vehicleBrand).trim();
  }
  if (data.vehicleColor !== undefined) {
    body.vehicleColor =
      data.vehicleColor == null || String(data.vehicleColor).trim() === ""
        ? null
        : String(data.vehicleColor).trim();
  }
  if (data.vehicleYear !== undefined) {
    body.vehicleYear =
      data.vehicleYear == null || String(data.vehicleYear).trim() === ""
        ? null
        : String(data.vehicleYear).trim();
  }
  if (data.vehicleEngineInfo !== undefined) {
    body.vehicleEngineInfo =
      data.vehicleEngineInfo == null || String(data.vehicleEngineInfo).trim() === ""
        ? null
        : String(data.vehicleEngineInfo).trim();
  }
  if (data.vehicleChassis !== undefined) {
    body.vehicleChassis =
      data.vehicleChassis == null || String(data.vehicleChassis).trim() === ""
        ? null
        : String(data.vehicleChassis).trim();
  }
  if (data.moduleKind !== undefined) {
    body.moduleKind =
      data.moduleKind == null || String(data.moduleKind).trim() === ""
        ? null
        : String(data.moduleKind).trim();
  }
  if (data.moduleVehicleKind !== undefined) {
    body.moduleVehicleKind =
      data.moduleVehicleKind == null || String(data.moduleVehicleKind).trim() === ""
        ? null
        : String(data.moduleVehicleKind).trim();
  }
  if (data.moduleProductOther !== undefined) {
    body.moduleProductOther =
      data.moduleProductOther == null || String(data.moduleProductOther).trim() === ""
        ? null
        : String(data.moduleProductOther).trim();
  }
  const merged = mergeActorIntoBody(body, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(merged),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar veículo/placa (${response.status})`);
  }
  return response.json();
}

/** Altera o tipo do cadastro: veículo (Pátio) ↔ módulo (Laboratório). */
export async function updateServiceOrderType(
  id: string,
  orderType: ServiceOrderType,
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ orderType }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao alterar tipo (${response.status})`);
  }
  return response.json();
}

/** Grava caminho da imagem da assinatura (Storage) e data/hora no servidor. */
export async function updateServiceOrderDiagnosticAuthorization(
  id: string,
  data: { signaturePath: string | null },
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody(
    { diagnosticAuthorizationSignaturePath: data.signaturePath },
    options
  );
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao registrar autorização de diagnóstico (${response.status})`);
  }
  return response.json();
}

/** Atualiza os links de referência exibidos no modal da OS (substitui a lista inteira). */
export async function updateServiceOrderReferenceLinks(
  id: string,
  links: VehicleReferenceLink[],
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ referenceLinks: links }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar links (${response.status})`);
  }
  return response.json();
}

/** Atualiza os vínculos de serviços enviados ao laboratório (substitui a lista inteira). */
export async function updateServiceOrderLabServiceLinks(
  id: string,
  links: LabServiceLink[],
  options?: ServiceOrderUpdateActor
): Promise<ApiServiceOrder> {
  const body = mergeActorIntoBody({ labServiceLinks: links }, options);
  const response = await fetch(`${API_BASE}/service-orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar serviços do laboratório (${response.status})`);
  }
  return response.json();
}

export interface ServiceOrderPhoto {
  url: string;
  name: string;
  path: string;
}

export async function getServiceOrderPhotos(id: string): Promise<ServiceOrderPhoto[]> {
  const response = await fetch(`${API_BASE}/service-orders/${id}/photos`);
  if (!response.ok) return [];
  const rows = (await response.json()) as ServiceOrderPhoto[];
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (p) => p && typeof p.name === "string" && !/AUTORIZACAO_DIAGNOSTICO/i.test(p.name)
  );
}

/** Upload direto ao Storage — limite maior que multipart na Vercel (servidor aceita até 20 MB). */
const UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
/** Alvo de compressão no cliente (fotos de iPhone Pro costumam vir com 10–25 MB). */
const UPLOAD_COMPRESS_TARGET_BYTES = 3 * 1024 * 1024;

const VEHICLE_PHOTOS_STORAGE_BUCKET =
  (import.meta.env.VITE_SUPABASE_VEHICLE_PHOTOS_BUCKET as string | undefined)?.trim() ||
  "vehicle-photos";

async function readServiceOrderPhotoApiError(response: Response, fallback: string): Promise<string> {
  const data = await response.json().catch(() => ({} as { error?: string }));
  if (typeof data.error === "string" && data.error.trim()) {
    const msg = data.error.trim();
    if (/arquivo não enviado/i.test(msg)) {
      return "Não foi possível enviar o arquivo. Atualize o app (feche e abra de novo no iPhone) — a versão antiga não suporta anexos na nuvem.";
    }
    return msg;
  }
  if (response.status === 413) {
    return "Arquivo muito grande para enviar. Tente reduzir o tamanho.";
  }
  return fallback;
}

async function uploadServiceOrderPhotoMultipart(
  id: string,
  uploadBlob: Blob,
  name: string,
  folderOptions?: { folderId?: string; folderSlug?: string }
): Promise<ServiceOrderPhoto> {
  const formData = new FormData();
  // Safari iOS: não usar `new File([blob])` — append Blob + nome evita envio vazio.
  formData.append("file", uploadBlob, name);
  if (folderOptions?.folderId) formData.append("folderId", folderOptions.folderId);
  if (folderOptions?.folderSlug) formData.append("folderSlug", folderOptions.folderSlug);
  const path = `/service-orders/${id}/photos`;
  const url =
    API_BASE.startsWith("/") && typeof window !== "undefined"
      ? new URL(`${API_BASE.replace(/\/$/, "")}${path}`, window.location.origin).href
      : `${API_BASE.replace(/\/$/, "")}${path}`;
  const sameOrigin =
    typeof window !== "undefined" && url.startsWith(`${window.location.origin}/`);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      body: formData,
      cache: "no-store",
      ...(sameOrigin ? ({ mode: "same-origin" } as const) : {}),
    });
  } catch (e) {
    const isNetwork =
      e instanceof TypeError &&
      (String(e.message).includes("fetch") || String(e.message).includes("NetworkError"));
    if (isNetwork) {
      const hasViteBase =
        typeof import.meta.env.VITE_API_BASE === "string" &&
        import.meta.env.VITE_API_BASE.trim() !== "";
      const healthHint =
        typeof window !== "undefined"
          ? ` Abra no navegador: ${window.location.origin}/api/health — se não carregar JSON, a API não está acessível neste endereço.`
          : "";
      throw new Error(
        hasViteBase
          ? `Não foi possível enviar o arquivo (rede ou bloqueio entre domínios). Confira CORS_ALLOWED_ORIGINS na Vercel e se a página HTTPS não chama API em HTTP.${healthHint}`
          : `Não foi possível enviar o arquivo. Verifique Wi‑Fi, VPN e firewall.${healthHint} Se você instalou o app como PWA, abra também pelo Chrome e atualize (Ctrl+F5). Em deploy com domínio próprio, pode ser necessário definir VITE_API_BASE=https://seu-dominio.com/api no build do front.`
      );
    }
    throw e;
  }
  if (!response.ok) {
    throw new Error(await readServiceOrderPhotoApiError(response, `Falha ao enviar foto (${response.status})`));
  }
  return response.json();
}

/** Upload direto ao Storage (contorna limite e falhas de multipart na Vercel). */
async function uploadServiceOrderPhotoDirect(
  id: string,
  uploadBlob: Blob,
  name: string,
  replacePath?: string,
  contentTypeHint?: string,
  folderOptions?: { folderId?: string; folderSlug?: string }
): Promise<ServiceOrderPhoto> {
  let initResponse: Response;
  try {
    initResponse = await fetch(`${API_BASE}/service-orders/${id}/photos/upload-init`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: name,
        fileSize: uploadBlob.size,
        contentType: contentTypeHint || uploadBlob.type || undefined,
        ...(replacePath ? { replacePath } : {}),
      }),
      cache: "no-store",
    });
  } catch (e) {
    const isNetwork =
      e instanceof TypeError &&
      (String(e.message).includes("fetch") || String(e.message).includes("NetworkError"));
    if (isNetwork) {
      throw new Error("Não foi possível conectar à API para enviar o anexo. Verifique a internet.");
    }
    throw e;
  }

  if (initResponse.status === 404 && import.meta.env.DEV) {
    return uploadServiceOrderPhotoMultipart(id, uploadBlob, name, folderOptions);
  }
  if (!initResponse.ok) {
    throw new Error(
      await readServiceOrderPhotoApiError(initResponse, "Falha ao preparar o envio do anexo.")
    );
  }

  const init = (await initResponse.json()) as {
    path?: string;
    token?: string;
    signedUrl?: string;
    contentType?: string;
  };
  if (!init.path || !init.token) {
    throw new Error("Resposta inválida ao preparar o envio do anexo.");
  }

  const contentType = init.contentType || contentTypeHint || uploadBlob.type || undefined;
  // PUT direto na URL assinada evita FormData do cliente Supabase (quebrado no Safari iOS).
  const uploadBody = uploadBlob;

  async function putToSignedUrl(): Promise<void> {
    if (!init.signedUrl) {
      throw new Error(
        "Upload direto indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no build do app."
      );
    }
    const putResponse = await fetch(init.signedUrl, {
      method: "PUT",
      body: uploadBody,
      headers: contentType ? { "Content-Type": contentType } : undefined,
    });
    if (!putResponse.ok) {
      throw new Error(
        `Falha ao enviar ao Storage (${putResponse.status}). Verifique conexão e variáveis VITE_SUPABASE_* no build.`
      );
    }
  }

  if (init.signedUrl) {
    await putToSignedUrl();
  } else {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      throw new Error(
        "Upload direto indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no build do app."
      );
    }
    const { error: uploadError } = await supabase.storage
      .from(VEHICLE_PHOTOS_STORAGE_BUCKET)
      .uploadToSignedUrl(init.path, init.token, uploadBody, { contentType });
    if (uploadError) {
      throw new Error(uploadError.message || "Falha ao enviar arquivo ao Storage.");
    }
  }

  let completeResponse: Response;
  try {
    completeResponse = await fetch(`${API_BASE}/service-orders/${id}/photos/upload-complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: init.path,
        ...(folderOptions?.folderId ? { folderId: folderOptions.folderId } : {}),
        ...(folderOptions?.folderSlug ? { folderSlug: folderOptions.folderSlug } : {}),
      }),
      cache: "no-store",
    });
  } catch (e) {
    const isNetwork =
      e instanceof TypeError &&
      (String(e.message).includes("fetch") || String(e.message).includes("NetworkError"));
    if (isNetwork) {
      throw new Error(
        "Arquivo enviado ao Storage, mas falhou ao confirmar na OS. Atualize a lista de anexos."
      );
    }
    throw e;
  }

  if (!completeResponse.ok) {
    throw new Error(
      await readServiceOrderPhotoApiError(completeResponse, "Falha ao finalizar o envio do anexo.")
    );
  }

  return completeResponse.json();
}

export async function uploadServiceOrderPhoto(
  id: string,
  file: Blob,
  fileName: string,
  options?: { folderId?: string; folderSlug?: string }
): Promise<ServiceOrderPhoto> {
  const { blob, name, contentType } = await prepareServiceOrderUploadPayload(
    file,
    fileName,
    UPLOAD_COMPRESS_TARGET_BYTES
  );
  if (blob.size > UPLOAD_MAX_BYTES) {
    const isImage = isAttachmentImageFile(file, name);
    throw new Error(
      isImage
        ? `Arquivo muito grande (${Math.max(1, Math.round(blob.size / 1024 / 1024))} MB). Limite para envio é ~8 MB. Tente outra imagem ou reduza a resolução.`
        : `Arquivo muito grande (${Math.max(1, Math.round(blob.size / 1024 / 1024))} MB). Limite para envio é ~8 MB.`
    );
  }

  return uploadServiceOrderPhotoDirect(id, blob, name, undefined, contentType, options);
}

export type ServiceOrderPhotoFolder = {
  id: string;
  name: string;
  slug: string | null;
  isSystem: boolean;
  sortOrder: number;
  photoCount: number;
  coverUrls: string[];
  createdAt?: string;
  /** Fotos da pasta (quando a listagem já inclui). */
  photos?: ServiceOrderPhoto[];
};

export type ServiceOrderPhotoFolderDetail = {
  folder: ServiceOrderPhotoFolder;
  photos: ServiceOrderPhoto[];
};

export async function getServiceOrderPhotoFolders(
  serviceOrderId: string
): Promise<ServiceOrderPhotoFolder[]> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/photo-folders`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao carregar pastas de fotos (${response.status})`);
  }
  const data = (await response.json()) as { folders?: ServiceOrderPhotoFolder[] };
  return Array.isArray(data.folders) ? data.folders : [];
}

export async function getServiceOrderPhotoFolderDetail(
  serviceOrderId: string,
  folderId: string
): Promise<ServiceOrderPhotoFolderDetail> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/photo-folders/${folderId}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao abrir pasta (${response.status})`);
  }
  return response.json();
}

export async function createServiceOrderPhotoFolder(
  serviceOrderId: string,
  name: string
): Promise<ServiceOrderPhotoFolder> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/photo-folders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao criar pasta (${response.status})`);
  }
  return response.json();
}

export async function renameServiceOrderPhotoFolder(
  serviceOrderId: string,
  folderId: string,
  name: string
): Promise<ServiceOrderPhotoFolder> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/photo-folders/${folderId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao renomear pasta (${response.status})`);
  }
  return response.json();
}

export async function deleteServiceOrderPhotoFolder(
  serviceOrderId: string,
  folderId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/photo-folders/${folderId}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao excluir pasta (${response.status})`);
  }
}

export async function moveServiceOrderPhotoToFolder(
  serviceOrderId: string,
  path: string,
  folderId: string
): Promise<void> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/photo-items/move`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, folderId }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao mover foto (${response.status})`);
  }
}

export async function renameServiceOrderPhoto(
  serviceOrderId: string,
  path: string,
  newName: string
): Promise<ServiceOrderPhoto> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/photos/rename`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, newName: newName.trim() }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao renomear anexo (${response.status})`);
  }
  return response.json();
}

export async function deleteServiceOrderPhoto(serviceOrderId: string, path: string): Promise<void> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/photos`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir anexo (${response.status})`);
  }
}

export type LabSourcePatioOrder =
  | { found: false }
  | { found: true; id: string; osNumber: number | null; photos: ServiceOrderPhoto[] };

export async function getLabOrderSourcePatio(labOrderId: string): Promise<LabSourcePatioOrder> {
  const response = await fetch(`${API_BASE}/service-orders/${labOrderId}/source-patio`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({} as { error?: string }));
    throw new Error(err.error || `Falha ao localizar a OS do pátio (${response.status})`);
  }
  const data = (await response.json()) as LabSourcePatioOrder;
  if (!data || data.found !== true) return { found: false };
  const photos = Array.isArray(data.photos)
    ? data.photos.filter((p) => p && typeof p.name === "string" && !/AUTORIZACAO_DIAGNOSTICO/i.test(p.name))
    : [];
  return { found: true, id: data.id, osNumber: data.osNumber ?? null, photos };
}

export async function copyServiceOrderPhotosFrom(
  destOrderId: string,
  sourceOrderId: string,
  paths: string[]
): Promise<{ copied: ServiceOrderPhoto[]; failed: { path: string; error: string }[] }> {
  const response = await fetch(`${API_BASE}/service-orders/${destOrderId}/photos/copy-from`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sourceOrderId, paths }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    copied?: ServiceOrderPhoto[];
    failed?: { path: string; error: string }[];
  };
  if (!response.ok) {
    throw new Error(data.error || `Falha ao copiar anexos (${response.status})`);
  }
  return {
    copied: Array.isArray(data.copied) ? data.copied : [],
    failed: Array.isArray(data.failed) ? data.failed : [],
  };
}

/** Substitui o arquivo no Storage (mesmo path) após rotação no cliente. */
export async function rotateServiceOrderPhoto(
  serviceOrderId: string,
  path: string,
  file: Blob,
  fileName: string
): Promise<ServiceOrderPhoto> {
  const { blob, name, contentType } = await prepareServiceOrderUploadPayload(
    file,
    fileName,
    UPLOAD_COMPRESS_TARGET_BYTES
  );
  return uploadServiceOrderPhotoDirect(serviceOrderId, blob, name, path, contentType);
}

// ---------- Comentários do modal do veículo ----------

export interface ServiceOrderCommentView {
  reader_key: string;
  reader_display_name: string;
  viewed_at: string;
}

export interface ServiceOrderCommentReaction {
  id: string;
  reactor_key: string;
  reactor_display_name: string;
  emoji: string;
  created_at: string;
}

export interface ServiceOrderComment {
  id: string;
  author_display_name: string;
  text: string;
  created_at: string;
  author_photo_url?: string | null;
  updated_at?: string | null;
  /** admin | id do system user — mesma chave de reader_key. */
  author_key?: string | null;
  views?: ServiceOrderCommentView[];
  reactions?: ServiceOrderCommentReaction[];
}

export async function getServiceOrderComments(serviceOrderId: string): Promise<ServiceOrderComment[]> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/comments`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar comentários (${response.status})`);
  }
  return response.json();
}

export async function addServiceOrderComment(
  serviceOrderId: string,
  text: string,
  authorDisplayName: string,
  actor?: "admin" | "technician",
  authorUserId?: string | null
): Promise<ServiceOrderComment> {
  const body: {
    text: string;
    authorDisplayName: string;
    actor?: "admin" | "technician";
    authorUserId?: string;
  } = {
    text: text.trim(),
    authorDisplayName: authorDisplayName.trim(),
  };
  if (actor) body.actor = actor;
  if (typeof authorUserId === "string" && authorUserId.trim()) {
    body.authorUserId = authorUserId.trim();
  }
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar comentário (${response.status})`);
  }
  return response.json();
}

export async function deleteServiceOrderComment(
  serviceOrderId: string,
  commentId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/comments/${encodeURIComponent(commentId)}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir comentário (${response.status})`);
  }
}

/** Contagem de comentários não lidos por OS (Pátio / Laboratório). */
export async function getServiceOrderCommentUnreadCounts(
  orderType?: ServiceOrderType
): Promise<{
  counts: Record<string, number>;
  requiresExplicitRead: boolean;
  readerKey: string;
}> {
  const params = new URLSearchParams();
  if (orderType === "vehicle" || orderType === "module") params.set("orderType", orderType);
  const qs = params.toString();
  const response = await fetch(
    `${API_BASE}/service-orders/comment-unread-counts${qs ? `?${qs}` : ""}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar não lidas (${response.status})`);
  }
  const data = (await response.json()) as {
    counts?: Record<string, number>;
    requiresExplicitRead?: boolean;
    readerKey?: string;
  };
  return {
    counts: data.counts && typeof data.counts === "object" ? data.counts : {},
    requiresExplicitRead: data.requiresExplicitRead === true,
    readerKey: typeof data.readerKey === "string" ? data.readerKey : "",
  };
}

/** Marca os comentários da OS como lidos para o usuário atual. */
export async function markServiceOrderCommentsRead(serviceOrderId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE}/service-orders/${encodeURIComponent(serviceOrderId)}/comments/read`,
    { method: "POST" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao marcar comentários como lidos.");
  }
}

/** Marca uma mensagem específica como visualizada. */
export async function markServiceOrderCommentViewed(
  serviceOrderId: string,
  commentId: string
): Promise<ServiceOrderCommentView> {
  const response = await fetch(
    `${API_BASE}/service-orders/${encodeURIComponent(serviceOrderId)}/comments/${encodeURIComponent(commentId)}/view`,
    { method: "POST" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao marcar mensagem como lida.");
  }
  const data = await response.json();
  return data.view as ServiceOrderCommentView;
}

/** Adiciona ou remove reação emoji na mensagem. */
export async function toggleServiceOrderCommentReaction(
  serviceOrderId: string,
  commentId: string,
  emoji: string
): Promise<{ removed: boolean; reaction?: ServiceOrderCommentReaction; emoji: string }> {
  const response = await fetch(
    `${API_BASE}/service-orders/${encodeURIComponent(serviceOrderId)}/comments/${encodeURIComponent(commentId)}/reactions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao reagir à mensagem.");
  }
  return response.json();
}

export async function updateServiceOrderComment(
  serviceOrderId: string,
  commentId: string,
  text: string
): Promise<ServiceOrderComment> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/comments/${encodeURIComponent(commentId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.trim() }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar comentário (${response.status})`);
  }
  return response.json();
}

// ---------- Central de notificações ----------

export type NotificationType =
  | "comment"
  | "stage_change"
  | "lab_sem_conserto"
  | "budget_created"
  | "budget_edited"
  | "budget_items_approved"
  | "vehicle_finalized"
  | "vehicle_scheduled"
  | "vehicle_registered"
  | "complaint_edited"
  | "delivery_date_changed"
  | "rda_management_alert"
  | "rda_productivity_task";

export interface NotificationPayload {
  service_order_id?: string;
  comment_id?: string;
  author_display_name?: string;
  author_photo_url?: string | null;
  text?: string;
  vehicle_plate?: string | null;
  vehicle_model?: string | null;
  customer_name?: string | null;
  status?: string;
  new_status?: string;
  delivery_date?: string | null;
  technician_slug?: string;
  technician_name?: string;
  /** ID do orçamento (hub) — banners / clique. */
  budget_id?: string | null;
  /** Nº cronológico do orçamento na OS (1 = primeiro). */
  budget_number?: number | null;
  /** Identificação do módulo (OS de laboratório). */
  module_identification?: string | null;
  /** Número da OS. */
  os_number?: number | null;
  /** Tipo da OS (vehicle | module). */
  order_type?: string | null;
  /** Contagens de decisão de aprovação (tipo budget_items_approved). */
  approved_items_count?: number | null;
  rejected_items_count?: number | null;
  pending_items_count?: number | null;
  [key: string]: unknown;
}

export interface Notification {
  id: string;
  type: NotificationType;
  payload: NotificationPayload;
  read_at: string | null;
  created_at: string;
  /** Presente quando a API retorna lista completa (`for=all`): admin | technician */
  target_type?: string | null;
  target_slug?: string | null;
}

export async function getNotifications(params?: {
  limit?: number;
  since?: string;
  /** admin = só central; technician = um técnico; all = toda a oficina (assistente) */
  for?: "admin" | "technician" | "all";
  technicianSlug?: string;
}): Promise<Notification[]> {
  const sp = new URLSearchParams();
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.since) sp.set("since", params.since ?? "");
  if (params?.for === "all") {
    sp.set("for", "all");
  } else if (params?.for === "technician" && params?.technicianSlug) {
    sp.set("for", "technician");
    sp.set("slug", params.technicianSlug);
  }
  const q = sp.toString();
  const response = await fetch(`${API_BASE}/notifications${q ? `?${q}` : ""}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao carregar notificações.");
  }
  return response.json();
}

export async function getUnreadNotificationsCount(params?: {
  for?: "admin" | "technician" | "all";
  technicianSlug?: string;
}): Promise<number> {
  const sp = new URLSearchParams();
  if (params?.for === "all") {
    sp.set("for", "all");
  } else if (params?.for === "technician" && params?.technicianSlug) {
    sp.set("for", "technician");
    sp.set("slug", params.technicianSlug);
  }
  const q = sp.toString();
  const response = await fetch(`${API_BASE}/notifications/unread-count${q ? `?${q}` : ""}`);
  if (!response.ok) return 0;
  const data = await response.json();
  return typeof data.count === "number" ? data.count : 0;
}

export async function markNotificationRead(
  id: string,
  params?: { for?: "admin" | "technician" | "all"; technicianSlug?: string }
): Promise<void> {
  const sp = new URLSearchParams();
  if (params?.for === "all") {
    sp.set("for", "all");
  } else if (params?.for === "technician" && params?.technicianSlug) {
    sp.set("for", "technician");
    sp.set("slug", params.technicianSlug);
  }
  const q = sp.toString();
  const response = await fetch(`${API_BASE}/notifications/${id}/read${q ? `?${q}` : ""}`, { method: "PATCH" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao marcar como lida.");
  }
}

export async function markAllNotificationsRead(params?: {
  for?: "admin" | "technician" | "all";
  technicianSlug?: string;
}): Promise<void> {
  const body =
    params?.for === "all"
      ? { for: "all" as const }
      : params?.for === "technician" && params?.technicianSlug
        ? { for: "technician" as const, slug: params.technicianSlug }
        : undefined;
  const response = await fetch(`${API_BASE}/notifications/read-all`, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao marcar todas como lidas.");
  }
}

export async function clearNotifications(params?: {
  for?: "admin" | "technician" | "all";
  technicianSlug?: string;
}): Promise<void> {
  const sp = new URLSearchParams();
  if (params?.for === "all") {
    sp.set("for", "all");
  } else if (params?.for === "technician" && params?.technicianSlug) {
    sp.set("for", "technician");
    sp.set("slug", params.technicianSlug);
  }
  const q = sp.toString();
  const response = await fetch(`${API_BASE}/notifications${q ? `?${q}` : ""}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao limpar notificações.");
  }
}

export async function createNotification(
  type: NotificationType,
  payload: NotificationPayload,
  options?: { targetType?: "admin" | "technician"; targetSlug?: string }
): Promise<Notification> {
  const body: { type: NotificationType; payload: NotificationPayload; targetType?: string; targetSlug?: string | null } = {
    type,
    payload,
  };
  if (options?.targetType === "technician" && options?.targetSlug) {
    body.targetType = "technician";
    body.targetSlug = options.targetSlug;
  }
  const response = await fetch(`${API_BASE}/notifications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao criar notificação.");
  }
  return response.json();
}

/** Lembretes do Pátio (vehicle) / Laboratório (module) — compartilhados na oficina. */
export type WorkshopReminderScopeApi = "vehicle" | "module";

export interface WorkshopReminder {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  createdBy: string;
}

export async function getWorkshopReminders(scope: WorkshopReminderScopeApi): Promise<WorkshopReminder[]> {
  const response = await fetch(`${API_BASE}/workshop-reminders?scope=${encodeURIComponent(scope)}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao carregar lembretes.");
  }
  return response.json();
}

export async function createWorkshopReminder(params: {
  scope: WorkshopReminderScopeApi;
  text: string;
  createdBy: string;
}): Promise<WorkshopReminder> {
  const response = await fetch(`${API_BASE}/workshop-reminders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scope: params.scope,
      text: params.text.trim(),
      createdBy: params.createdBy.trim(),
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao criar lembrete.");
  }
  return response.json();
}

export async function updateWorkshopReminderRemote(
  id: string,
  params: {
    scope: WorkshopReminderScopeApi;
    text?: string;
    done?: boolean;
  }
): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-reminders/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scope: params.scope,
      ...(typeof params.text === "string" ? { text: params.text } : {}),
      ...(typeof params.done === "boolean" ? { done: params.done } : {}),
    }),
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao atualizar lembrete.");
  }
}

export async function deleteWorkshopReminderRemote(id: string, scope: WorkshopReminderScopeApi): Promise<void> {
  const response = await fetch(
    `${API_BASE}/workshop-reminders/${encodeURIComponent(id)}?scope=${encodeURIComponent(scope)}`,
    { method: "DELETE" }
  );
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao excluir lembrete.");
  }
}

// ---------- Suporte / Bugs (chat) ----------

export type SupportMessageAuthorKind = "admin" | "user";

export interface SupportChatMessage {
  id: string;
  body: string;
  authorKind: SupportMessageAuthorKind;
  authorUserId: string | null;
  authorName: string;
  authorColor: string;
  authorPhotoUrl: string | null;
  isStaffReply: boolean;
  createdAt: string;
}

export interface SupportChatMe {
  readerKey: string;
  name: string;
  color: string;
  photoUrl: string | null;
  canDelete: boolean;
  canReply: boolean;
}

export async function getSupportChatMessages(): Promise<{
  messages: SupportChatMessage[];
  me: SupportChatMe;
}> {
  const response = await fetch(`${API_BASE}/support/messages`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar o chat de suporte (${response.status})`);
  }
  return response.json();
}

export async function getSupportUnreadCount(): Promise<number> {
  const response = await fetch(`${API_BASE}/support/unread-count`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao consultar não lidas (${response.status})`);
  }
  const data = await response.json();
  return typeof data?.count === "number" ? data.count : 0;
}

export async function markSupportChatRead(): Promise<void> {
  const response = await fetch(`${API_BASE}/support/read`, { method: "POST" });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao marcar como lido.");
  }
}

export async function postSupportChatMessage(body: string): Promise<SupportChatMessage> {
  const response = await fetch(`${API_BASE}/support/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao enviar mensagem.");
  }
  return response.json();
}

export async function deleteSupportChatMessage(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/support/messages/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao excluir mensagem.");
  }
}

// ---------- Orçamentos ----------

/** Orçamento no formato da API (snake_case). approved = decisão do admin por item. */
interface ApiBudget {
  id: string;
  service_order_id: string;
  card_name: string | null;
  diagnosis: string;
  services: BudgetServiceLine[];
  parts: BudgetPartFields[];
  observations: string;
  created_at: string;
  updated_at?: string | null;
  verified_at?: string | null;
  verified_by_name?: string | null;
}

/** Linha de serviço no orçamento (campos extras para avaliação do lab). */
export type BudgetServiceLine = {
  /** Identificador estável da linha (persistido no JSONB). */
  line_id?: string;
  description: string;
  approved?: boolean;
  labor_hours?: number | null;
  outsourced?: boolean;
  suggested_value?: number | null;
  lab_preset_id?: string | null;
  pre_approved?: boolean;
  source?: string;
  line_observations?: string;
};

/** Orçamento no formato do frontend (SavedBudget). approved = aprovado (true) ou reprovado (false) pelo admin. */
export interface SavedBudgetFromApi {
  id: string;
  createdAt: string;
  /** Última edição (igual a createdAt até a primeira alteração). */
  updatedAt: string;
  serviceOrderId: string;
  cardName: string;
  diagnosis: string;
  services: BudgetServiceLine[];
  parts: BudgetPartFields[];
  observations: string;
  /** Conferência por usuário de acesso total. */
  verifiedAt?: string | null;
  verifiedByName?: string | null;
}

/** Timestamp (ms) da última atividade: criação ou última edição. */
export function budgetLastActivityMs(b: { createdAt: string; updatedAt?: string | null }): number {
  const c = new Date(b.createdAt).getTime();
  const raw = b.updatedAt != null && String(b.updatedAt).trim() !== "" ? String(b.updatedAt) : "";
  const u = raw ? new Date(raw).getTime() : NaN;
  if (!Number.isFinite(c)) return 0;
  if (!Number.isFinite(u)) return c;
  return Math.max(c, u);
}

/** Número do orçamento na OS por ordem de criação (1 = mais antigo). */
export function budgetChronologicalNumber(all: { id: string; createdAt: string }[], budgetId: string): number {
  const sorted = [...all].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const i = sorted.findIndex((x) => x.id === budgetId);
  return i >= 0 ? i + 1 : 1;
}

function mapApiBudgetToSaved(b: ApiBudget): SavedBudgetFromApi {
  const createdAt = b.created_at;
  const updatedRaw = b.updated_at != null && String(b.updated_at).trim() !== "" ? String(b.updated_at) : "";
  const updatedAt = updatedRaw || createdAt;
  return {
    id: b.id,
    createdAt,
    updatedAt,
    serviceOrderId: b.service_order_id,
    cardName: b.card_name ?? "",
    diagnosis: b.diagnosis ?? "",
    services: b.services ?? [],
    parts: b.parts ?? [],
    observations: b.observations ?? "",
    verifiedAt: b.verified_at ?? null,
    verifiedByName: b.verified_by_name ?? null,
  };
}

export function isBudgetVerified(b: { verifiedAt?: string | null }): boolean {
  return b.verifiedAt != null && String(b.verifiedAt).trim() !== "";
}

export async function getServiceOrderBudgets(
  serviceOrderId: string
): Promise<SavedBudgetFromApi[]> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/budgets`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar orçamentos (${response.status})`);
  }
  const data: ApiBudget[] = await response.json();
  return (data ?? []).map(mapApiBudgetToSaved);
}

/** Item do hub “Orçamentos” (Pátio + Laboratório, OS não arquivadas). */
export interface PatioVehicleBudgetAggregateItem {
  budgetId: string;
  serviceOrderId: string;
  createdAt: string;
  updatedAt: string;
  contentSignature: string;
  /** Fingerprint só das decisões approved true/false/pendente por item. */
  approvalFingerprint?: string;
  cardName: string | null;
  diagnosisPreview: string;
  servicesCount: number;
  partsCount: number;
  plate: string | null;
  vehicleModel: string | null;
  vehicleBrand: string | null;
  osNumber: number | null;
  orderStatus: string;
  /** `vehicle` = Pátio · `module` = Laboratório */
  orderType: 'vehicle' | 'module';
  moduleIdentification: string | null;
  customerName: string | null;
  hasApprovedItems: boolean;
  hasExplicitApprovalDecisions: boolean;
  approvedItemsCount: number;
  rejectedItemsCount: number;
  pendingItemsCount: number;
  isVerified: boolean;
  verifiedAt: string | null;
  verifiedByName: string | null;
  /** Último ator conhecido (criação/edição/aprovação) — banners do hub. */
  lastActorName?: string | null;
  lastActorPhotoUrl?: string | null;
  lastActorUserId?: string | null;
  verifiedByPhotoUrl?: string | null;
}

export async function getPatioVehicleBudgetsAggregate(): Promise<PatioVehicleBudgetAggregateItem[]> {
  const response = await fetch(`${API_BASE}/patio-vehicle-budgets-aggregate`, {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar orçamentos (${response.status})`);
  }
  const data = (await response.json()) as { items?: PatioVehicleBudgetAggregateItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function createServiceOrderBudget(
  serviceOrderId: string,
  payload: {
    cardName: string;
    diagnosis: string;
    services: { description: string; labor_hours?: number | null }[];
    parts: { description: string; quantity: string }[];
    observations: string;
  },
  options?: ServiceOrderUpdateActor
): Promise<SavedBudgetFromApi> {
  const body = mergeActorIntoBody({
    cardName: payload.cardName,
    diagnosis: payload.diagnosis,
    services: payload.services,
    parts: payload.parts,
    observations: payload.observations,
  }, options);
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/budgets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar orçamento (${response.status})`);
  }
  const data: ApiBudget = await response.json();
  return mapApiBudgetToSaved(data);
}

export async function updateServiceOrderBudget(
  serviceOrderId: string,
  budgetId: string,
  payload: {
    cardName: string;
    diagnosis: string;
    services: { description: string; approved?: boolean; labor_hours?: number | null }[];
    parts: { description: string; quantity: string; approved?: boolean }[];
    observations: string;
  },
  options?: ServiceOrderUpdateActor
): Promise<SavedBudgetFromApi> {
  const body = mergeActorIntoBody({
    cardName: payload.cardName,
    diagnosis: payload.diagnosis,
    services: payload.services,
    parts: payload.parts,
    observations: payload.observations,
  }, options);
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/budgets/${budgetId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar orçamento (${response.status})`);
  }
  const data: ApiBudget = await response.json();
  return mapApiBudgetToSaved(data);
}

export async function verifyServiceOrderBudget(
  serviceOrderId: string,
  budgetId: string,
  payload: { verifiedByName: string },
  options?: ServiceOrderUpdateActor
): Promise<SavedBudgetFromApi> {
  const body = mergeActorIntoBody(
    { verifiedByName: payload.verifiedByName.trim() },
    options
  );
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/budgets/${budgetId}/verify`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao verificar orçamento (${response.status})`);
  }
  const data: ApiBudget = await response.json();
  return mapApiBudgetToSaved(data);
}

// ---------- Técnicos por serviço (fechamento ao finalizar) ----------

export type ServiceTechnicianClosingLine = {
  id?: string;
  description: string;
  technicianId: string;
  technicianName?: string | null;
  budgetId?: string | null;
};

export type FinalizeStockPartLine = {
  description: string;
  quantity: string;
  workshopPartId?: string | null;
  budgetId?: string | null;
};

export async function getServiceOrderServiceTechnicians(
  serviceOrderId: string
): Promise<{
  lines: ServiceTechnicianClosingLine[];
  approvedServices: { description: string; budgetId?: string | null }[];
  stockParts: FinalizeStockPartLine[];
  approvedStockParts: FinalizeStockPartLine[];
  stockAlreadyApplied: boolean;
}> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/service-technicians`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar técnicos dos serviços (${response.status})`);
  }
  const data = await response.json();
  return {
    lines: (data.lines ?? []).map((l: Record<string, unknown>) => ({
      id: typeof l.id === "string" ? l.id : undefined,
      description: String(l.description ?? ""),
      technicianId: String(l.technicianId ?? l.technician_id ?? ""),
      technicianName:
        typeof l.technicianName === "string"
          ? l.technicianName
          : typeof l.technician_name === "string"
            ? l.technician_name
            : null,
      budgetId:
        typeof l.budgetId === "string"
          ? l.budgetId
          : typeof l.budget_id === "string"
            ? l.budget_id
            : null,
    })),
    approvedServices: (data.approvedServices ?? data.approved_services ?? []).map(
      (s: Record<string, unknown>) => ({
        description: String(s.description ?? ""),
        budgetId:
          typeof s.budgetId === "string"
            ? s.budgetId
            : typeof s.budget_id === "string"
              ? s.budget_id
              : null,
      })
    ),
    stockParts: (data.stockParts ?? data.stock_parts ?? []).map((p: Record<string, unknown>) => ({
      description: String(p.description ?? ""),
      quantity: String(p.quantity ?? "1"),
      workshopPartId:
        typeof p.workshopPartId === "string"
          ? p.workshopPartId
          : typeof p.workshop_part_id === "string"
            ? p.workshop_part_id
            : null,
      budgetId:
        typeof p.budgetId === "string"
          ? p.budgetId
          : typeof p.budget_id === "string"
            ? p.budget_id
            : null,
    })),
    approvedStockParts: (data.approvedStockParts ?? data.approved_stock_parts ?? []).map(
      (p: Record<string, unknown>) => ({
        description: String(p.description ?? ""),
        quantity: String(p.quantity ?? "1"),
        workshopPartId:
          typeof p.workshopPartId === "string"
            ? p.workshopPartId
            : typeof p.workshop_part_id === "string"
              ? p.workshop_part_id
              : null,
        budgetId:
          typeof p.budgetId === "string"
            ? p.budgetId
            : typeof p.budget_id === "string"
              ? p.budget_id
              : null,
      })
    ),
    stockAlreadyApplied: Boolean(data.stockAlreadyApplied ?? data.stock_already_applied),
  };
}

export type TechnicianServiceReportItem = {
  lineId: string;
  description: string;
  technicianId: string;
  technicianName: string;
  budgetId: string | null;
  recordedAt: string;
  serviceOrderId: string;
  osNumber: number | null;
  plate: string | null;
  vehicleBrand: string | null;
  vehicleModel: string | null;
  orderStatus: string;
  archivedAt: string | null;
};

export async function saveServiceOrderLabEvaluation(
  serviceOrderId: string,
  params: {
    services: {
      description: string;
      labPresetId?: string | null;
      outsourced?: boolean;
      preApproved?: boolean;
      suggestedValue?: number | null;
      lineObservations?: string;
    }[];
    parts?: BudgetPartFields[];
    observations?: string;
    evaluatedByName: string;
  }
): Promise<ServiceOrderDetail> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/lab-evaluation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      services: params.services,
      parts: params.parts ?? [],
      observations: params.observations ?? '',
      evaluatedByName: params.evaluatedByName,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao registrar avaliação (${response.status})`);
  }
  return response.json();
}

/** Remove a avaliação técnica e os orçamentos criados automaticamente por ela (serviços rápidos). */
export async function deleteServiceOrderLabEvaluation(
  serviceOrderId: string
): Promise<ServiceOrderDetail> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/lab-evaluation`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir avaliação (${response.status})`);
  }
  return response.json();
}

export async function getTechnicianServicesReport(): Promise<{ items: TechnicianServiceReportItem[] }> {
  const response = await fetch(`${API_BASE}/reports/technician-services`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar serviços por técnico (${response.status})`);
  }
  const data = await response.json();
  const items = Array.isArray(data.items) ? data.items : [];
  return {
    items: items.map((row: Record<string, unknown>) => ({
      lineId: String(row.lineId ?? row.line_id ?? row.id ?? ''),
      description: String(row.description ?? ''),
      technicianId: String(row.technicianId ?? row.technician_id ?? ''),
      technicianName: String(row.technicianName ?? row.technician_name ?? 'Técnico'),
      budgetId:
        typeof row.budgetId === 'string'
          ? row.budgetId
          : typeof row.budget_id === 'string'
            ? row.budget_id
            : null,
      recordedAt: String(row.recordedAt ?? row.recorded_at ?? ''),
      serviceOrderId: String(row.serviceOrderId ?? row.service_order_id ?? ''),
      osNumber:
        typeof row.osNumber === 'number'
          ? row.osNumber
          : typeof row.os_number === 'number'
            ? row.os_number
            : null,
      plate: typeof row.plate === 'string' ? row.plate : null,
      vehicleBrand: typeof row.vehicleBrand === 'string' ? row.vehicleBrand : typeof row.vehicle_brand === 'string' ? row.vehicle_brand : null,
      vehicleModel: typeof row.vehicleModel === 'string' ? row.vehicleModel : typeof row.vehicle_model === 'string' ? row.vehicle_model : null,
      orderStatus: String(row.orderStatus ?? row.order_status ?? ''),
      archivedAt:
        typeof row.archivedAt === 'string'
          ? row.archivedAt
          : typeof row.archived_at === 'string'
            ? row.archived_at
            : null,
    })),
  };
}

export async function deleteTechnicianServiceReportLine(lineId: string): Promise<void> {
  const id = String(lineId || '').trim();
  if (!id) throw new Error('ID do serviço inválido.');
  const response = await fetch(`${API_BASE}/reports/technician-services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir serviço do relatório (${response.status})`);
  }
}

export async function saveServiceOrderServiceTechnicians(
  serviceOrderId: string,
  lines: ServiceTechnicianClosingLine[],
  recordedByName: string,
  stockParts: FinalizeStockPartLine[] = []
): Promise<void> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/service-technicians`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines, recordedByName, stockParts }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar técnicos dos serviços (${response.status})`);
  }
}

export async function deleteServiceOrderBudget(
  serviceOrderId: string,
  budgetId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/budgets/${budgetId}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir orçamento (${response.status})`);
  }
}

// ---------- Serviços da oficina (para orçamentos) ----------

export interface WorkshopService {
  id: string;
  name: string;
  category: string | null;
  labor_hours: number | null;
  sort_order: number;
  created_at: string;
}

export async function getWorkshopServices(): Promise<WorkshopService[]> {
  const response = await fetch(`${API_BASE}/workshop-services`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar serviços (${response.status})`);
  }
  return response.json();
}

export async function createWorkshopService(input: {
  name: string;
  category?: string | null;
  labor_hours?: number | null;
}): Promise<WorkshopService> {
  const response = await fetch(`${API_BASE}/workshop-services`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name.trim(),
      category: input.category?.trim() || null,
      labor_hours: input.labor_hours ?? null,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar serviço (${response.status})`);
  }
  return response.json();
}

export async function updateWorkshopService(
  id: string,
  input: { name: string; category?: string | null; labor_hours?: number | null }
): Promise<WorkshopService> {
  const response = await fetch(`${API_BASE}/workshop-services/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name.trim(),
      category: input.category?.trim() || null,
      labor_hours: input.labor_hours ?? null,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar serviço (${response.status})`);
  }
  return response.json();
}

export async function deleteWorkshopService(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-services/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir serviço (${response.status})`);
  }
}

// ---------- Estoque de peças (para orçamentos) ----------

export type WorkshopPartFiscalExtra = {
  cest?: string;
  cfop?: string;
  icms_cst?: string;
  ipi_cst?: string;
  pis_cst?: string;
  cofins_cst?: string;
  tax_notes?: string;
};

export type WorkshopPartPurchaseStatus = 'pending' | 'ordered' | 'received' | 'cancelled';

export interface WorkshopPartPurchase {
  id: string;
  part_id: string;
  supplier_name: string | null;
  supplier_id?: string | null;
  quantity: number;
  unit_cost: number;
  product_total?: number | null;
  invoice_total?: number | null;
  nfe_number?: string | null;
  expected_date: string | null;
  notes: string | null;
  status: WorkshopPartPurchaseStatus;
  recorded_by_name?: string | null;
  created_at: string;
}

export interface WorkshopPartPhoto {
  id: string;
  part_id: string;
  photo_url: string;
  sort_order: number;
}

/** Máximo de fotos por produto do estoque (capa + galeria). */
export const WORKSHOP_PART_PHOTOS_MAX = 8;

export interface WorkshopPart {
  id: string;
  name: string;
  brand?: string | null;
  unit_price: number;
  stock_qty: number;
  photo_url?: string | null;
  photos?: WorkshopPartPhoto[];
  sort_order: number;
  created_at: string;
  original_code?: string | null;
  numeric_code?: string | null;
  /** Código de barras / EAN (pistola ou câmera). */
  barcode?: string | null;
  location?: string | null;
  /** Barracão: oficina principal ou depósito. */
  storage_site?: 'oficina' | 'deposito' | null;
  description?: string | null;
  model?: string | null;
  content_qty?: number | null;
  content_unit?: string | null;
  characteristics?: string | null;
  application_similar?: string | null;
  notes?: string | null;
  ncm_code?: string | null;
  unit_of_measure?: string;
  min_stock_qty?: number;
  max_stock_qty?: number | null;
  fiscal_origin?: string;
  premium_amount?: number;
  commission_pct?: number;
  default_profit_pct?: number;
  km_limit?: number | null;
  validity_months?: number | null;
  unit_cost?: number;
  fiscal_extra?: WorkshopPartFiscalExtra;
  primary_category_id?: string | null;
  /** IDs das categorias do estoque vinculadas a este produto. */
  category_ids?: string[];
  purchases?: WorkshopPartPurchase[];
}

export type WorkshopPartWriteInput = {
  name: string;
  brand?: string | null;
  unit_price?: number;
  stock_qty?: number;
  original_code?: string | null;
  numeric_code?: string | null;
  barcode?: string | null;
  location?: string | null;
  storage_site?: 'oficina' | 'deposito' | null;
  description?: string | null;
  model?: string | null;
  content_qty?: number | null;
  content_unit?: string | null;
  characteristics?: string | null;
  application_similar?: string | null;
  notes?: string | null;
  ncm_code?: string | null;
  unit_of_measure?: string;
  min_stock_qty?: number;
  max_stock_qty?: number | null;
  fiscal_origin?: string;
  premium_amount?: number;
  commission_pct?: number;
  default_profit_pct?: number;
  km_limit?: number | null;
  validity_months?: number | null;
  unit_cost?: number;
  fiscal_extra?: WorkshopPartFiscalExtra;
  primary_category_id?: string | null;
  photo_url?: string | null;
};

export interface WorkshopPartCategory {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export type { WorkshopPartsAnalyticsResponse } from '../utils/workshopPartsAnalytics';
export type {
  AbsCodeRole,
  AbsComponentScope,
  AbsDisassembleDestination,
  AbsModuleCondition,
  AbsModuleExitReason,
  AbsModuleItemCondition,
  AbsModuleItemState,
  AbsModuleKind,
  AbsModuleMovementType,
  AbsModuleStatus,
  WorkshopAbsDisassembleInput,
  WorkshopAbsDisassembleResult,
  WorkshopAbsDisassemblyDetail,
  WorkshopAbsModule,
  WorkshopAbsModuleApplication,
  WorkshopAbsModuleApplicationInput,
  WorkshopAbsModuleCode,
  WorkshopAbsModuleCodeInput,
  WorkshopAbsModuleDisassembly,
  WorkshopAbsModuleModel,
  WorkshopAbsModuleModelWriteInput,
  WorkshopAbsModuleMovement,
  WorkshopAbsModuleMovementListItem,
  WorkshopAbsModulePhoto,
  WorkshopAbsModuleSearchResult,
  WorkshopAbsModuleWriteInput,
} from '../utils/workshopAbsModules';
import type {
  AbsModuleItemCondition,
  AbsModuleItemState,
  AbsModuleKind,
  AbsModuleMovementType,
  AbsModuleStatus,
  WorkshopAbsDisassembleInput,
  WorkshopAbsDisassembleResult,
  WorkshopAbsDisassemblyDetail,
  WorkshopAbsModule,
  WorkshopAbsModuleModel,
  WorkshopAbsModuleModelWriteInput,
  WorkshopAbsModuleMovement,
  WorkshopAbsModuleMovementListItem,
  WorkshopAbsModuleSearchResult,
  WorkshopAbsModuleWriteInput,
} from '../utils/workshopAbsModules';
import { legacyConditionToItemFields } from '../utils/workshopAbsModules';

export async function getWorkshopPartsAnalytics(
  preset: '7d' | '30d' | '90d' | 'month' | 'year' = '30d'
): Promise<import('../utils/workshopPartsAnalytics').WorkshopPartsAnalyticsResponse> {
  const response = await fetch(`${API_BASE}/workshop-parts/analytics?preset=${encodeURIComponent(preset)}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar gráficos do estoque (${response.status})`);
  }
  return response.json();
}

export type WorkshopPartPendingReservation = {
  workshopPartId: string | null;
  partName: string;
  quantity: number;
  quantityLabel: string;
  budgetId: string;
  budgetCardName: string | null;
  serviceOrderId: string;
  plate: string | null;
  vehicleModel: string | null;
  osNumber: number | null;
  status: string | null;
};

export type WorkshopPartPendingReservationsResponse = {
  items: WorkshopPartPendingReservation[];
  reservedQtyByPartId: Record<string, number>;
};

/**
 * Peças do estoque em orçamentos de veículos ainda abertos.
 * Já desconta o que foi entregue na OS via “produtos do estoque”.
 */
export async function getWorkshopPartPendingReservations(): Promise<WorkshopPartPendingReservationsResponse> {
  const response = await fetch(`${API_BASE}/workshop-parts/pending-reservations`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar reservas do estoque (${response.status})`);
  }
  const data = (await response.json()) as WorkshopPartPendingReservationsResponse;
  return {
    items: Array.isArray(data.items) ? data.items : [],
    reservedQtyByPartId:
      data.reservedQtyByPartId && typeof data.reservedQtyByPartId === 'object'
        ? data.reservedQtyByPartId
        : {},
  };
}

export type WorkshopPartStockOutboundResult = {
  movement: WorkshopPartStockMovement;
  part: Pick<
    WorkshopPart,
    'id' | 'name' | 'stock_qty' | 'unit_price' | 'unit_of_measure' | 'photo_url' | 'barcode'
  >;
};

export type WorkshopPartStockInboundResult = WorkshopPartStockOutboundResult & {
  purchase?: WorkshopPartPurchase;
};

/** Busca produto por código de barras, original ou numérico. */
export async function lookupWorkshopPartByCode(code: string): Promise<WorkshopPart | null> {
  const q = String(code || '').trim();
  if (!q) return null;
  const response = await fetch(
    `${API_BASE}/workshop-parts/lookup?code=${encodeURIComponent(q)}`
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao buscar produto (${response.status})`);
  }
  const data = (await response.json()) as { part?: Record<string, unknown> } & Record<string, unknown>;
  const row = (data.part ?? data) as Record<string, unknown>;
  if (!row?.id) return null;
  return normalizeWorkshopPartRow(row);
}

export async function getWorkshopPartStockMovements(opts?: {
  type?: WorkshopPartStockMovementType;
  limit?: number;
  serviceOrderId?: string;
}): Promise<WorkshopPartStockMovement[]> {
  const params = new URLSearchParams();
  if (opts?.type) params.set('type', opts.type);
  if (opts?.limit) params.set('limit', String(opts.limit));
  if (opts?.serviceOrderId) params.set('service_order_id', opts.serviceOrderId);
  const qs = params.toString();
  const response = await fetch(
    `${API_BASE}/workshop-parts/movements${qs ? `?${qs}` : ''}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar movimentações (${response.status})`);
  }
  const data = (await response.json()) as { items?: WorkshopPartStockMovement[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function createWorkshopPartStockMovement(input: {
  movement_type: WorkshopPartStockMovementType;
  quantity: number;
  part_id?: string;
  code?: string;
  unit_price?: number | null;
  notes?: string | null;
  barcode_scanned?: string | null;
  recorded_by_name?: string | null;
  service_order_id?: string | null;
}): Promise<WorkshopPartStockOutboundResult> {
  const response = await fetch(`${API_BASE}/workshop-parts/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao registrar movimentação (${response.status})`);
  }
  const data = (await response.json()) as WorkshopPartStockOutboundResult;
  return {
    movement: data.movement,
    part: {
      ...data.part,
      stock_qty: Number(data.part?.stock_qty ?? 0),
      unit_price: Number(data.part?.unit_price ?? 0),
    },
  };
}

/** Recebimento de mercadoria (entrada + NF-e + histórico). */
export async function receiveWorkshopPartStock(
  partId: string,
  input: {
    quantity: number;
    unit_cost?: number | null;
    product_total?: number | null;
    invoice_total?: number | null;
    nfe_number?: string | null;
    supplier_id?: string | null;
    supplier_name?: string | null;
    notes?: string | null;
    recorded_by_name?: string | null;
    update_part_cost?: boolean;
  }
): Promise<WorkshopPartStockInboundResult> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/receive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao registrar recebimento (${response.status})`);
  }
  const data = (await response.json()) as WorkshopPartStockInboundResult;
  return {
    movement: data.movement,
    purchase: data.purchase,
    part: {
      ...data.part,
      stock_qty: Number(data.part?.stock_qty ?? 0),
      unit_price: Number(data.part?.unit_price ?? 0),
    },
  };
}

/** Histórico unificado (peças + ABS). */
export async function getEstoqueLedger(opts?: {
  limit?: number;
}): Promise<EstoqueLedgerEntry[]> {
  const params = new URLSearchParams();
  if (opts?.limit) params.set('limit', String(opts.limit));
  const qs = params.toString();
  const response = await fetch(`${API_BASE}/estoque/ledger${qs ? `?${qs}` : ''}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico (${response.status})`);
  }
  const data = (await response.json()) as { items?: EstoqueLedgerEntry[] };
  return Array.isArray(data.items) ? data.items : [];
}

function normalizeSupplierRow(row: Record<string, unknown>): WorkshopSupplier {
  return {
    id: String(row.id),
    workshop_id: row.workshop_id != null ? String(row.workshop_id) : undefined,
    name: String(row.name ?? ''),
    trade_name: (row.trade_name as string) ?? null,
    document: (row.document as string) ?? null,
    email: (row.email as string) ?? null,
    phone: (row.phone as string) ?? null,
    whatsapp: (row.whatsapp as string) ?? null,
    contact_name: (row.contact_name as string) ?? null,
    address_street: (row.address_street as string) ?? null,
    address_number: (row.address_number as string) ?? null,
    address_complement: (row.address_complement as string) ?? null,
    address_neighborhood: (row.address_neighborhood as string) ?? null,
    address_city: (row.address_city as string) ?? null,
    address_state: (row.address_state as string) ?? null,
    address_zip: (row.address_zip as string) ?? null,
    notes: (row.notes as string) ?? null,
    active: row.active !== false,
    created_at: String(row.created_at ?? ''),
    updated_at: row.updated_at != null ? String(row.updated_at) : null,
  };
}

export async function getWorkshopSuppliers(opts?: {
  q?: string;
  activeOnly?: boolean;
}): Promise<WorkshopSupplier[]> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.activeOnly === false) params.set('active', 'all');
  const qs = params.toString();
  const response = await fetch(`${API_BASE}/workshop-suppliers${qs ? `?${qs}` : ''}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar fornecedores (${response.status})`);
  }
  const data = (await response.json()) as { items?: Record<string, unknown>[] };
  return Array.isArray(data.items) ? data.items.map(normalizeSupplierRow) : [];
}

export async function createWorkshopSupplier(
  input: WorkshopSupplierWriteInput
): Promise<WorkshopSupplier> {
  const response = await fetch(`${API_BASE}/workshop-suppliers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar fornecedor (${response.status})`);
  }
  const data = (await response.json()) as Record<string, unknown>;
  return normalizeSupplierRow(data);
}

export async function updateWorkshopSupplier(
  id: string,
  input: Partial<WorkshopSupplierWriteInput>
): Promise<WorkshopSupplier> {
  const response = await fetch(`${API_BASE}/workshop-suppliers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar fornecedor (${response.status})`);
  }
  const data = (await response.json()) as Record<string, unknown>;
  return normalizeSupplierRow(data);
}

export async function deleteWorkshopSupplier(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-suppliers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir fornecedor (${response.status})`);
  }
}

/** Valida senha da Gerência ou senha dedicada de proteção do estoque. */
export async function verifyStockGuardPassword(password: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-parts/verify-stock-guard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Senha incorreta.');
  }
}

/** Cancela uma baixa e devolve a quantidade ao estoque (exige senha). */
export async function cancelWorkshopPartStockMovement(
  movementId: string,
  password: string
): Promise<WorkshopPartStockOutboundResult['part']> {
  const qs = new URLSearchParams({ password });
  const response = await fetch(
    `${API_BASE}/workshop-parts/movements/${encodeURIComponent(movementId)}?${qs.toString()}`,
    {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao cancelar movimentação (${response.status})`);
  }
  const data = (await response.json()) as { part?: WorkshopPartStockOutboundResult['part'] };
  if (!data.part) throw new Error('Resposta inválida ao cancelar movimentação.');
  return {
    ...data.part,
    stock_qty: Number(data.part.stock_qty ?? 0),
    unit_price: Number(data.part.unit_price ?? 0),
  };
}

// ----------------- MÓDULOS ABS (inventário individual + QR) -----------------

function normalizeAbsModuleRow(row: Record<string, unknown>): WorkshopAbsModule {
  const condition = (row.condition as WorkshopAbsModule['condition']) || 'usado';
  const legacy = legacyConditionToItemFields(condition);
  const itemState =
    (row.item_state as AbsModuleItemState | undefined) || legacy.item_state;
  const itemCondition =
    (row.item_condition as AbsModuleItemCondition | undefined) || legacy.item_condition;
  const catalogRaw = row.catalog_model;
  return {
    ...(row as WorkshopAbsModule),
    unit_cost: Number(row.unit_cost ?? 0),
    unit_price: Number(row.unit_price ?? 0),
    manufacturer: (row.manufacturer as string) ?? null,
    original_code: (row.original_code as string) ?? null,
    application: (row.application as string) ?? null,
    model: (row.model as string) ?? null,
    year_label: (row.year_label as string) ?? null,
    supplier: (row.supplier as string) ?? null,
    location: (row.location as string) ?? null,
    notes: (row.notes as string) ?? null,
    damage_description: (row.damage_description as string) ?? null,
    module_kind: (row.module_kind as WorkshopAbsModule['module_kind']) || 'completo',
    condition,
    item_state: itemState,
    item_condition: itemCondition,
    status: (row.status as WorkshopAbsModule['status']) || 'disponivel',
    model_id: row.model_id != null ? String(row.model_id) : null,
    sequence_number:
      row.sequence_number != null && row.sequence_number !== ''
        ? Number(row.sequence_number)
        : null,
    parent_complete_id: row.parent_complete_id != null ? String(row.parent_complete_id) : null,
    public_id: String(row.public_id || '').toUpperCase(),
    id: String(row.id || ''),
    received_at: String(row.received_at || row.created_at || ''),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || row.created_at || ''),
    catalog_model:
      catalogRaw && typeof catalogRaw === 'object'
        ? normalizeAbsModuleModelRow(catalogRaw as Record<string, unknown>)
        : null,
    photos: Array.isArray(row.photos) ? (row.photos as WorkshopAbsModule['photos']) : [],
  };
}

function normalizeAbsModuleModelRow(row: Record<string, unknown>): WorkshopAbsModuleModel {
  const unitsRaw = Array.isArray(row.units) ? row.units : [];
  const units = unitsRaw.map((u) => normalizeAbsModuleRow(u as Record<string, unknown>));
  const available_qty =
    row.available_qty != null
      ? Number(row.available_qty)
      : units.filter((u) => u.status === 'disponivel').length;
  const total_qty = row.total_qty != null ? Number(row.total_qty) : units.length || Number(row.total_qty ?? 0);
  return {
    ...(row as WorkshopAbsModuleModel),
    id: String(row.id || ''),
    manufacturer: (row.manufacturer as string) ?? null,
    family: (row.family as string) ?? null,
    module_kind: (row.module_kind as AbsModuleKind) || 'completo',
    notes: (row.notes as string) ?? null,
    fingerprint: row.fingerprint != null ? String(row.fingerprint) : undefined,
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || row.created_at || ''),
    codes: Array.isArray(row.codes) ? (row.codes as WorkshopAbsModuleModel['codes']) : [],
    applications: Array.isArray(row.applications)
      ? (row.applications as WorkshopAbsModuleModel['applications'])
      : [],
    photos: Array.isArray(row.photos) ? (row.photos as WorkshopAbsModuleModel['photos']) : [],
    available_qty,
    total_qty,
    units,
  };
}

function groupUnitsIntoAbsModels(units: WorkshopAbsModule[]): WorkshopAbsModuleModel[] {
  const byKey = new Map<string, WorkshopAbsModule[]>();
  for (const u of units) {
    const key = u.model_id || `legacy:${u.manufacturer || ''}|${u.original_code || ''}|${u.module_kind}`;
    const list = byKey.get(key) || [];
    list.push(u);
    byKey.set(key, list);
  }
  const models: WorkshopAbsModuleModel[] = [];
  for (const [key, list] of byKey) {
    const head = list[0];
    const id = head.model_id || key;
    models.push({
      id,
      manufacturer: head.manufacturer,
      family: head.model,
      module_kind: head.module_kind,
      notes: null,
      created_at: head.created_at,
      updated_at: head.updated_at,
      codes: head.original_code
        ? [
            {
              id: `${id}-code`,
              model_id: id,
              component_scope: head.module_kind === 'hidraulico' ? 'hidraulico' : head.module_kind === 'eletronico' ? 'eletronico' : 'completo',
              code_role: 'fabricante',
              code_value: head.original_code,
              sort_order: 0,
            },
          ]
        : [],
      applications: head.application
        ? [
            {
              id: `${id}-app`,
              model_id: id,
              component_scope: 'completo',
              vehicle_brand: null,
              vehicle_model: head.application,
              generation: null,
              year_from: null,
              year_to: null,
              engine: null,
              version: null,
              notes: null,
              sort_order: 0,
            },
          ]
        : [],
      available_qty: list.filter((u) => u.status === 'disponivel').length,
      total_qty: list.length,
      units: list.sort((a, b) => (a.sequence_number ?? 0) - (b.sequence_number ?? 0)),
    });
  }
  return models.sort((a, b) =>
    String(a.manufacturer || '').localeCompare(String(b.manufacturer || ''), 'pt-BR')
  );
}

export async function getWorkshopAbsModules(opts?: {
  q?: string;
  status?: AbsModuleStatus | '';
}): Promise<WorkshopAbsModule[]> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.status) params.set('status', opts.status);
  const qs = params.toString();
  const response = await fetch(`${API_BASE}/abs-modules${qs ? `?${qs}` : ''}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar módulos ABS (${response.status})`);
  }
  const data = (await response.json()) as { modules?: Record<string, unknown>[] };
  return Array.isArray(data.modules) ? data.modules.map(normalizeAbsModuleRow) : [];
}

export async function lookupWorkshopAbsModuleByCode(
  code: string
): Promise<{ found: boolean; module: WorkshopAbsModule | null; public_id?: string; error?: string }> {
  const q = String(code || '').trim();
  if (!q) return { found: false, module: null };
  const response = await fetch(
    `${API_BASE}/abs-modules/lookup?code=${encodeURIComponent(q)}`
  );
  const data = (await response.json().catch(() => ({}))) as {
    found?: boolean;
    module?: Record<string, unknown>;
    public_id?: string;
    error?: string;
  };
  if (!response.ok && response.status !== 400) {
    throw new Error(data.error || `Falha ao buscar módulo ABS (${response.status})`);
  }
  if (!data.found || !data.module) {
    return {
      found: false,
      module: null,
      public_id: data.public_id,
      error: data.error,
    };
  }
  return { found: true, module: normalizeAbsModuleRow(data.module), public_id: data.public_id };
}

export async function getWorkshopAbsModule(publicId: string): Promise<WorkshopAbsModule> {
  const response = await fetch(`${API_BASE}/abs-modules/${encodeURIComponent(publicId)}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as { module?: Record<string, unknown> };
  if (!data.module) throw new Error('Módulo ABS não encontrado.');
  return normalizeAbsModuleRow(data.module);
}

export async function getWorkshopAbsModulesAnalytics(
  preset: '7d' | '30d' | '90d' | 'month' | 'year' = '30d'
): Promise<import('../utils/workshopAbsModulesAnalytics').AbsModulesAnalyticsResponse> {
  const response = await fetch(
    `${API_BASE}/abs-modules/analytics?preset=${encodeURIComponent(preset)}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar gráficos dos módulos ABS (${response.status})`);
  }
  return response.json();
}

export async function getWorkshopAbsModuleMovements(
  publicId: string
): Promise<WorkshopAbsModuleMovement[]> {
  const response = await fetch(
    `${API_BASE}/abs-modules/${encodeURIComponent(publicId)}/movements`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico (${response.status})`);
  }
  const data = (await response.json()) as { movements?: WorkshopAbsModuleMovement[] };
  return Array.isArray(data.movements) ? data.movements : [];
}

/** Histórico global de movimentações de todos os módulos ABS. */
export async function getWorkshopAbsModulesAllMovements(opts?: {
  limit?: number;
}): Promise<WorkshopAbsModuleMovementListItem[]> {
  const qs = new URLSearchParams();
  if (opts?.limit != null) qs.set('limit', String(opts.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const response = await fetch(`${API_BASE}/abs-modules/movements${suffix}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico global (${response.status})`);
  }
  const data = (await response.json()) as { movements?: WorkshopAbsModuleMovementListItem[] };
  return Array.isArray(data.movements) ? data.movements : [];
}

/** Histórico de vendas ABS (saídas por venda / desmembramento → venda direta). */
export async function getWorkshopAbsModulesSales(opts?: {
  limit?: number;
}): Promise<WorkshopAbsModuleMovementListItem[]> {
  const qs = new URLSearchParams();
  if (opts?.limit != null) qs.set('limit', String(opts.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const response = await fetch(`${API_BASE}/abs-modules/sales${suffix}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar histórico de vendas (${response.status})`);
  }
  const data = (await response.json()) as { sales?: WorkshopAbsModuleMovementListItem[] };
  return Array.isArray(data.sales) ? data.sales : [];
}

export async function getWorkshopAbsModuleDisassembly(
  publicId: string
): Promise<WorkshopAbsDisassemblyDetail> {
  const pid = String(publicId || '').trim().toUpperCase();
  const response = await fetch(
    `${API_BASE}/abs-modules/${encodeURIComponent(pid)}/disassembly`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar desmembramento (${response.status})`);
  }
  const data = (await response.json()) as {
    disassembly?: WorkshopAbsDisassembleResult['disassembly'];
    source?: Record<string, unknown>;
    remaining?: Record<string, unknown>;
    withdrawn?: Record<string, unknown>;
    movements?: WorkshopAbsDisassemblyDetail['movements'];
  };
  if (!data.disassembly || !data.source || !data.remaining || !data.withdrawn) {
    throw new Error('Resposta inválida do desmembramento.');
  }
  return {
    disassembly: data.disassembly,
    source: normalizeAbsModuleRow(data.source),
    remaining: normalizeAbsModuleRow(data.remaining),
    withdrawn: normalizeAbsModuleRow(data.withdrawn),
    movements: {
      source: Array.isArray(data.movements?.source) ? data.movements!.source : [],
      remaining: Array.isArray(data.movements?.remaining) ? data.movements!.remaining : [],
      withdrawn: Array.isArray(data.movements?.withdrawn) ? data.movements!.withdrawn : [],
    },
  };
}

export async function createWorkshopAbsModule(
  input: WorkshopAbsModuleWriteInput & { recorded_by_name?: string | null }
): Promise<WorkshopAbsModule> {
  const response = await fetch(`${API_BASE}/abs-modules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao cadastrar módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as { module?: Record<string, unknown> };
  if (!data.module) throw new Error('Resposta inválida ao cadastrar módulo ABS.');
  return normalizeAbsModuleRow(data.module);
}

export async function updateWorkshopAbsModule(
  publicId: string,
  input: WorkshopAbsModuleWriteInput
): Promise<WorkshopAbsModule> {
  const response = await fetch(`${API_BASE}/abs-modules/${encodeURIComponent(publicId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as { module?: Record<string, unknown> };
  if (!data.module) throw new Error('Resposta inválida ao atualizar módulo ABS.');
  return normalizeAbsModuleRow(data.module);
}

export async function createWorkshopAbsModuleMovement(input: {
  public_id: string;
  movement_type: AbsModuleMovementType;
  to_location?: string | null;
  reason_type?: string | null;
  reason_ref?: string | null;
  notes?: string | null;
  recorded_by_name?: string | null;
  service_order_id?: string | null;
}): Promise<{ module: WorkshopAbsModule; movement: WorkshopAbsModuleMovement }> {
  const response = await fetch(
    `${API_BASE}/abs-modules/${encodeURIComponent(input.public_id)}/movements`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha na movimentação do módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as {
    module?: Record<string, unknown>;
    movement?: WorkshopAbsModuleMovement;
  };
  if (!data.module || !data.movement) throw new Error('Resposta inválida da movimentação.');
  return { module: normalizeAbsModuleRow(data.module), movement: data.movement };
}

export type WorkshopAbsModuleModelsQuery = {
  q?: string;
  kind?: AbsModuleKind | '';
  module_kind?: AbsModuleKind | '';
  manufacturer?: string;
  item_state?: AbsModuleItemState | '';
  item_condition?: AbsModuleItemCondition | '';
  status?: AbsModuleStatus | '';
};

/** Lista modelos técnicos ABS (com fallback agrupando unidades se a rota ainda não existir). */
export async function getWorkshopAbsModuleModels(
  opts?: WorkshopAbsModuleModelsQuery
): Promise<WorkshopAbsModuleModel[]> {
  const kind = opts?.kind || opts?.module_kind || '';
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (kind) params.set('kind', kind);
  if (opts?.manufacturer) params.set('manufacturer', opts.manufacturer);
  if (opts?.item_state) params.set('item_state', opts.item_state);
  if (opts?.item_condition) params.set('item_condition', opts.item_condition);
  if (opts?.status) params.set('status', opts.status);
  const qs = params.toString();
  const response = await fetch(`${API_BASE}/abs-module-models${qs ? `?${qs}` : ''}`);
  if (response.status === 404) {
    const units = await getWorkshopAbsModules({ q: opts?.q, status: opts?.status || '' });
    let models = groupUnitsIntoAbsModels(units);
    if (kind) {
      models = models.filter((m) => m.module_kind === kind);
    }
    if (opts?.manufacturer) {
      const needle = opts.manufacturer.trim().toLowerCase();
      models = models.filter((m) => String(m.manufacturer || '').toLowerCase().includes(needle));
    }
    if (opts?.item_state || opts?.item_condition || opts?.status) {
      models = models
        .map((m) => ({
          ...m,
          units: (m.units || []).filter((u) => {
            if (opts.item_state && u.item_state !== opts.item_state) return false;
            if (opts.item_condition && u.item_condition !== opts.item_condition) return false;
            if (opts.status && u.status !== opts.status) return false;
            return true;
          }),
        }))
        .filter((m) => (m.units || []).length > 0)
        .map((m) => ({
          ...m,
          available_qty: (m.units || []).filter((u) => u.status === 'disponivel').length,
          total_qty: (m.units || []).length,
        }));
    }
    return models;
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar modelos ABS (${response.status})`);
  }
  const data = (await response.json()) as { models?: Record<string, unknown>[] };
  return Array.isArray(data.models) ? data.models.map(normalizeAbsModuleModelRow) : [];
}

export async function getWorkshopAbsModuleModel(modelId: string): Promise<WorkshopAbsModuleModel> {
  const id = String(modelId || '').trim();
  if (!id) throw new Error('ID do modelo ausente.');
  const response = await fetch(`${API_BASE}/abs-module-models/${encodeURIComponent(id)}`);
  if (response.status === 404) {
    const units = await getWorkshopAbsModules();
    const models = groupUnitsIntoAbsModels(units);
    const found = models.find((m) => m.id === id);
    if (!found) throw new Error('Modelo ABS não encontrado.');
    return found;
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao carregar modelo ABS (${response.status})`);
  }
  const data = (await response.json()) as { model?: Record<string, unknown> };
  if (!data.model) throw new Error('Modelo ABS não encontrado.');
  return normalizeAbsModuleModelRow(data.model);
}

export async function createWorkshopAbsModuleModel(
  input: WorkshopAbsModuleModelWriteInput
): Promise<WorkshopAbsModuleModel> {
  const response = await fetch(`${API_BASE}/abs-module-models`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar modelo ABS (${response.status})`);
  }
  const data = (await response.json()) as { model?: Record<string, unknown> };
  if (!data.model) throw new Error('Resposta inválida ao criar modelo ABS.');
  return normalizeAbsModuleModelRow(data.model);
}

export async function updateWorkshopAbsModuleModel(
  id: string,
  input: WorkshopAbsModuleModelWriteInput
): Promise<WorkshopAbsModuleModel> {
  const response = await fetch(`${API_BASE}/abs-module-models/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar modelo ABS (${response.status})`);
  }
  const data = (await response.json()) as { model?: Record<string, unknown> };
  if (!data.model) throw new Error('Resposta inválida ao atualizar modelo ABS.');
  return normalizeAbsModuleModelRow(data.model);
}
/** Busca unidades disponíveis (e via desmembramento) por código/aplicação. */
export async function searchWorkshopAbsModules(q: string): Promise<WorkshopAbsModuleSearchResult> {
  const query = String(q || '').trim();
  const response = await fetch(
    `${API_BASE}/abs-modules/search?q=${encodeURIComponent(query)}`
  );
  if (response.status === 404) {
    const availableUnits = query
      ? await getWorkshopAbsModules({ q: query, status: 'disponivel' })
      : [];
    return { query, availableUnits, availableViaDisassembly: [] };
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha na busca ABS (${response.status})`);
  }
  const data = (await response.json()) as {
    query?: string;
    availableUnits?: Record<string, unknown>[];
    availableViaDisassembly?: Record<string, unknown>[];
  };
  return {
    query: data.query || query,
    availableUnits: Array.isArray(data.availableUnits)
      ? data.availableUnits.map(normalizeAbsModuleRow)
      : [],
    availableViaDisassembly: Array.isArray(data.availableViaDisassembly)
      ? data.availableViaDisassembly.map(normalizeAbsModuleRow)
      : [],
  };
}

export const ABS_MODULE_PHOTOS_MAX = 8;

/** Envia foto da unidade ABS (multipart). */
export async function uploadWorkshopAbsModulePhoto(
  publicId: string,
  file: Blob,
  fileName?: string
): Promise<WorkshopAbsModule> {
  const pid = String(publicId || '').trim().toUpperCase();
  const formData = new FormData();
  formData.append('file', file, fileName ?? 'abs-module.jpg');
  const response = await fetch(`${API_BASE}/abs-modules/${encodeURIComponent(pid)}/photo`, {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar foto do módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as { module?: Record<string, unknown> };
  if (!data.module) throw new Error('Resposta inválida ao enviar foto.');
  return normalizeAbsModuleRow(data.module);
}

/** Remove foto da unidade ABS. */
export async function deleteWorkshopAbsModulePhoto(
  publicId: string,
  photoId: string
): Promise<WorkshopAbsModule> {
  const pid = String(publicId || '').trim().toUpperCase();
  const response = await fetch(
    `${API_BASE}/abs-modules/${encodeURIComponent(pid)}/photos/${encodeURIComponent(photoId)}`,
    { method: 'DELETE' }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir foto do módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as { module?: Record<string, unknown> };
  if (!data.module) throw new Error('Resposta inválida ao excluir foto.');
  return normalizeAbsModuleRow(data.module);
}

/** Exclui uma unidade física ABS (public_id). Exige senha do admin / proteção do estoque. */
export async function deleteWorkshopAbsModule(
  publicId: string,
  password: string
): Promise<void> {
  const pid = String(publicId || '').trim().toUpperCase();
  const pwd = String(password || '').trim();
  if (!pwd) throw new Error('Informe a senha do administrador para excluir.');
  const response = await fetch(`${API_BASE}/abs-modules/${encodeURIComponent(pid)}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Password': pwd,
    },
    body: JSON.stringify({ password: pwd, adminPassword: pwd }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir módulo ABS (${response.status})`);
  }
}

/** Exclui modelo técnico. Com force=true remove também as unidades. Exige senha do admin. */
export async function deleteWorkshopAbsModuleModel(
  modelId: string,
  opts?: { force?: boolean; password?: string }
): Promise<{ deletedUnits: number }> {
  const id = String(modelId || '').trim();
  const pwd = String(opts?.password || '').trim();
  if (!pwd) throw new Error('Informe a senha do administrador para excluir.');
  const qs = new URLSearchParams();
  if (opts?.force) qs.set('force', '1');
  qs.set('password', pwd);
  const q = qs.toString();
  const response = await fetch(
    `${API_BASE}/abs-module-models/${encodeURIComponent(id)}${q ? `?${q}` : ''}`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Password': pwd,
      },
      body: JSON.stringify({ password: pwd, adminPassword: pwd, force: opts?.force ? true : undefined }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir modelo ABS (${response.status})`);
  }
  const data = (await response.json()) as { deletedUnits?: number };
  return { deletedUnits: Number(data.deletedUnits ?? 0) };
}

export async function disassembleWorkshopAbsModule(
  publicId: string,
  input: WorkshopAbsDisassembleInput & { recorded_by_name?: string | null }
): Promise<WorkshopAbsDisassembleResult> {
  const pid = String(publicId || '').trim().toUpperCase();
  const response = await fetch(`${API_BASE}/abs-modules/${encodeURIComponent(pid)}/disassemble`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao desmembrar módulo ABS (${response.status})`);
  }
  const data = (await response.json()) as {
    source?: Record<string, unknown>;
    remaining?: Record<string, unknown>;
    withdrawn?: Record<string, unknown>;
    disassembly?: WorkshopAbsDisassembleResult['disassembly'];
  };
  if (!data.source || !data.remaining || !data.withdrawn || !data.disassembly) {
    throw new Error('Resposta inválida do desmembramento.');
  }
  return {
    source: normalizeAbsModuleRow(data.source),
    remaining: normalizeAbsModuleRow(data.remaining),
    withdrawn: normalizeAbsModuleRow(data.withdrawn),
    disassembly: data.disassembly,
  };
}

export async function getWorkshopParts(): Promise<WorkshopPart[]> {
  const response = await fetch(`${API_BASE}/workshop-parts`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar peças (${response.status})`);
  }
  const list = (await response.json()) as Record<string, unknown>[];
  return list.map((p) => normalizeWorkshopPartRow(p));
}

function normalizeWorkshopPartRow(row: Record<string, unknown>): WorkshopPart {
  const fiscal = row.fiscal_extra;
  return {
    ...(row as unknown as WorkshopPart),
    unit_price: Number(row.unit_price ?? 0),
    stock_qty: Number(row.stock_qty ?? 0),
    min_stock_qty: Number(row.min_stock_qty ?? 0),
    max_stock_qty: row.max_stock_qty != null ? Number(row.max_stock_qty) : null,
    premium_amount: Number(row.premium_amount ?? 0),
    commission_pct: Number(row.commission_pct ?? 0),
    default_profit_pct: Number(row.default_profit_pct ?? 0),
    unit_cost: Number(row.unit_cost ?? 0),
    km_limit: row.km_limit != null ? Number(row.km_limit) : null,
    validity_months: row.validity_months != null ? Number(row.validity_months) : null,
    storage_site: row.storage_site === 'deposito' ? 'deposito' : 'oficina',
    content_qty: row.content_qty != null && row.content_qty !== '' ? Number(row.content_qty) : null,
    fiscal_extra:
      fiscal && typeof fiscal === 'object' && !Array.isArray(fiscal)
        ? (fiscal as WorkshopPartFiscalExtra)
        : {},
    category_ids: Array.isArray(row.category_ids) ? (row.category_ids as string[]) : [],
    photos: Array.isArray(row.photos) ? (row.photos as WorkshopPartPhoto[]) : undefined,
    purchases: Array.isArray(row.purchases) ? (row.purchases as WorkshopPartPurchase[]) : undefined,
  };
}

export async function getWorkshopPartPhotos(partId: string): Promise<WorkshopPartPhoto[]> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/photos`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar fotos (${response.status})`);
  }
  return response.json();
}

export async function deleteWorkshopPartPhoto(partId: string, photoId: string): Promise<WorkshopPart> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/photos/${photoId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir foto (${response.status})`);
  }
  const row = await response.json();
  return normalizeWorkshopPartRow(row as Record<string, unknown>);
}

export async function createWorkshopPart(input: WorkshopPartWriteInput): Promise<WorkshopPart> {
  const response = await fetch(`${API_BASE}/workshop-parts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar peça (${response.status})`);
  }
  const row = await response.json();
  return normalizeWorkshopPartRow(row as Record<string, unknown>);
}

export async function updateWorkshopPart(
  id: string,
  input: Partial<WorkshopPartWriteInput>
): Promise<WorkshopPart> {
  const response = await fetch(`${API_BASE}/workshop-parts/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar peça (${response.status})`);
  }
  const row = await response.json();
  return normalizeWorkshopPartRow(row as Record<string, unknown>);
}

export async function getWorkshopPartPurchases(partId: string): Promise<WorkshopPartPurchase[]> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/purchases`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar compras (${response.status})`);
  }
  return response.json();
}

/** Contexto da OS do laboratório vinculada ao produto (para ficha impressa). */
export type WorkshopPartLabContext = {
  service_order_id?: string;
  os_number?: number | null;
  issue_description?: string | null;
  customer_name?: string | null;
  vehicle_model?: string | null;
  vehicle_brand?: string | null;
  module_identification?: string | null;
  module_kind?: string | null;
  module_vehicle_kind?: string | null;
  module_product_other?: string | null;
  plate?: string | null;
  mileage_km?: string | null;
  vehicle_year?: string | null;
  vehicle_engine_info?: string | null;
  status?: string | null;
};

export async function getWorkshopPartLabContext(
  partId: string
): Promise<{ context: WorkshopPartLabContext | null }> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/lab-context`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao buscar OS do laboratório (${response.status})`);
  }
  return response.json();
}

export async function createWorkshopPartPurchase(
  partId: string,
  input: {
    supplier_name?: string | null;
    quantity?: number;
    unit_cost?: number;
    expected_date?: string | null;
    notes?: string | null;
    status?: WorkshopPartPurchaseStatus;
  }
): Promise<WorkshopPartPurchase> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/purchases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao adicionar compra (${response.status})`);
  }
  return response.json();
}

export async function updateWorkshopPartPurchase(
  partId: string,
  purchaseId: string,
  input: {
    supplier_name?: string | null;
    quantity?: number;
    unit_cost?: number;
    expected_date?: string | null;
    notes?: string | null;
    status?: WorkshopPartPurchaseStatus;
  }
): Promise<WorkshopPartPurchase> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/purchases/${purchaseId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar compra (${response.status})`);
  }
  return response.json();
}

export async function deleteWorkshopPartPurchase(partId: string, purchaseId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/purchases/${purchaseId}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir compra (${response.status})`);
  }
}

export async function deleteWorkshopPart(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-parts/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir peça (${response.status})`);
  }
}

/** Adiciona ou substitui foto. A primeira (sort_order 0) vira capa (`photo_url`). */
export async function uploadWorkshopPartPhoto(
  partId: string,
  file: Blob,
  fileName?: string,
  options?: { replacePhotoId?: string }
): Promise<WorkshopPart> {
  const formData = new FormData();
  formData.append("file", file, fileName ?? "part.jpg");
  if (options?.replacePhotoId) {
    formData.append("replace_photo_id", options.replacePhotoId);
  }
  const replaceQs = options?.replacePhotoId
    ? `?replace_photo_id=${encodeURIComponent(options.replacePhotoId)}`
    : "";
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/photo${replaceQs}`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar foto da peça (${response.status})`);
  }
  const row = await response.json();
  return normalizeWorkshopPartRow(row as Record<string, unknown>);
}

export async function getWorkshopPartCategories(): Promise<WorkshopPartCategory[]> {
  const response = await fetch(`${API_BASE}/workshop-part-categories`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar categorias (${response.status})`);
  }
  return response.json();
}

export async function createWorkshopPartCategory(input: {
  name: string;
  sort_order?: number;
}): Promise<WorkshopPartCategory> {
  const response = await fetch(`${API_BASE}/workshop-part-categories`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name.trim(),
      sort_order: input.sort_order ?? 0,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar categoria (${response.status})`);
  }
  return response.json();
}

export async function updateWorkshopPartCategory(
  id: string,
  input: { name?: string; sort_order?: number }
): Promise<WorkshopPartCategory> {
  const body: Record<string, unknown> = {};
  if (input.name !== undefined) body.name = input.name.trim();
  if (input.sort_order !== undefined) body.sort_order = input.sort_order;
  const response = await fetch(`${API_BASE}/workshop-part-categories/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar categoria (${response.status})`);
  }
  return response.json();
}

export async function deleteWorkshopPartCategory(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-part-categories/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir categoria (${response.status})`);
  }
}

export async function setWorkshopPartCategories(
  partId: string,
  categoryIds: string[]
): Promise<WorkshopPart> {
  const response = await fetch(`${API_BASE}/workshop-parts/${partId}/categories`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ categoryIds }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao salvar categorias do produto (${response.status})`);
  }
  const row = await response.json();
  return normalizeWorkshopPartRow(row as Record<string, unknown>);
}

// ---------- Técnicos da oficina (atribuição nos cards) ----------

export interface WorkshopTechnician {
  id: string;
  slug: string;
  name: string;
  color_style: string | null;
  sort_order: number;
  photo_url: string | null;
  created_at: string;
}

export async function getWorkshopTechnicians(): Promise<WorkshopTechnician[]> {
  const response = await fetch(`${API_BASE}/workshop-technicians`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar técnicos (${response.status})`);
  }
  return response.json();
}

export async function createWorkshopTechnician(
  slug: string,
  name: string,
  colorStyle?: string | null
): Promise<WorkshopTechnician> {
  const response = await fetch(`${API_BASE}/workshop-technicians`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slug: slug.trim().toLowerCase().replace(/\s+/g, "_"),
      name: name.trim(),
      color_style: colorStyle?.trim() || null,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao criar técnico (${response.status})`);
  }
  return response.json();
}

export async function updateWorkshopTechnician(
  id: string,
  updates: { slug?: string; name?: string; color_style?: string | null }
): Promise<WorkshopTechnician> {
  const body: Record<string, string | null> = {};
  if (updates.slug !== undefined) body.slug = updates.slug.trim().toLowerCase().replace(/\s+/g, "_");
  if (updates.name !== undefined) body.name = updates.name.trim();
  if (updates.color_style !== undefined) body.color_style = updates.color_style?.trim() || null;
  const response = await fetch(`${API_BASE}/workshop-technicians/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao atualizar técnico (${response.status})`);
  }
  return response.json();
}

/** Envia a foto do técnico (arquivo ou captura da câmera). */
export async function uploadWorkshopTechnicianPhoto(
  technicianId: string,
  file: Blob,
  fileName?: string
): Promise<WorkshopTechnician> {
  const formData = new FormData();
  formData.append("file", file, fileName ?? "photo.jpg");
  const response = await fetch(`${API_BASE}/workshop-technicians/${technicianId}/photo`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar foto (${response.status})`);
  }
  return response.json();
}

export async function deleteWorkshopTechnician(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop-technicians/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao excluir técnico (${response.status})`);
  }
}

/** Envia a foto do perfil do administrador. */
export async function uploadWorkshopAdminPhoto(file: Blob, fileName?: string): Promise<{ adminPhotoUrl: string }> {
  const formData = new FormData();
  formData.append("file", file, fileName ?? "photo.jpg");
  const response = await fetch(`${API_BASE}/workshop-admin/photo`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar foto do admin (${response.status})`);
  }
  return response.json();
}

/** Envia foto ilustrativa de um tipo de peça do laboratório. */
export async function uploadLabProductKindPhoto(
  kindId: string,
  file: Blob,
  fileName?: string
): Promise<{
  photoUrl: string;
  labProductKinds: { id: string; label: string; photoUrl?: string | null }[];
}> {
  const formData = new FormData();
  formData.append("file", file, fileName ?? "photo.jpg");
  const response = await fetch(
    `${API_BASE}/lab-product-kinds/${encodeURIComponent(kindId)}/photo`,
    {
      method: "POST",
      body: formData,
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao enviar foto do tipo (${response.status})`);
  }
  return response.json();
}

// ---------- Autenticação ----------

export type { EmployeePermissions as SystemUserPermissions, ServerAccessSnapshot } from "../utils/employeeAccess";
export {
  effectiveAccessOrcamentos,
  effectivePatioApproveBudgetItems,
  normalizePermissionsForAdminSave,
  materializePermissionsForEdit,
  patchEmployeePermission,
  asPermissionRecord,
} from "../utils/employeeAccess";

export type AuthRole = "admin" | "user";

export interface AuthSession {
  role: AuthRole;
  userId?: string;
  username?: string;
  displayName?: string;
  photoUrl?: string | null;
  profileToken?: string;
  /** Token de sessão (HMAC) enviado como Authorization: Bearer em toda chamada à API. */
  token?: string;
  isTechnician?: boolean;
  accentColor?: string | null;
  permissions?: SystemUserPermissions;
}

export async function login(username: string, password: string): Promise<AuthSession> {
  const deviceId = getOrCreateDeviceId();
  const deviceInfo = await collectDeviceClientInfo();
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ username: username.trim(), password, deviceId, deviceInfo }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Usuário ou senha incorretos.");
  }
  const data = await response.json();
  if (data.role === "admin") return { role: "admin", token: data.token };
  return {
    role: "user",
    userId: data.userId,
    username: data.username,
    displayName: data.displayName || data.username,
    photoUrl: data.photoUrl ?? null,
    profileToken: data.profileToken ?? undefined,
    token: data.token,
    isTechnician: data.isTechnician ?? false,
    accentColor: data.accentColor ?? null,
    permissions: asPermissionRecord(data.permissions),
  };
}

/**
 * SEC-03.3 — permissões atuais do funcionário autenticado (fonte: banco).
 * Não aceita corpo; id vem só da sessão. Falha de rede deve ser tratada pelo
 * chamador sem “restaurar” privilégios inventados.
 * Erros HTTP lançam `{ kind: "http", status, message }`; rede `{ kind: "network", message }`.
 */
export async function fetchMyAccess(): Promise<ServerAccessSnapshot> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/auth/my-access`);
  } catch (err) {
    throw {
      kind: "network" as const,
      message: err instanceof Error ? err.message : "Falha de rede ao sincronizar permissões.",
    };
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw {
      kind: "http" as const,
      status: response.status,
      message: (err as { error?: string }).error || `Falha ao sincronizar permissões (${response.status})`,
    };
  }
  const data = await response.json();
  return {
    permissions: asPermissionRecord(data.permissions),
    isTechnician: data.isTechnician === true,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
  };
}

export type ConnectedDeviceSession = {
  id: string;
  deviceId: string;
  role: string;
  userId: string | null;
  username: string | null;
  displayName: string;
  userAgent: string | null;
  platform: string | null;
  osName: string | null;
  deviceModel: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastSeenAt: string;
  online: boolean;
  isCurrent: boolean;
};

export type BlockedDevice = {
  id: string;
  deviceId: string;
  label: string | null;
  userAgent: string | null;
  platform: string | null;
  osName: string | null;
  deviceModel: string | null;
  blockedAt: string;
  reason: string | null;
};

export type ConnectedDevicesResponse = {
  sessions: ConnectedDeviceSession[];
  blocked: BlockedDevice[];
  canManage: boolean;
  currentSessionId: string | null;
  currentDeviceId: string | null;
  onlineThresholdMs: number;
};

export type SecurityEventRecord = {
  id: string;
  occurredAt: string;
  eventType: string;
  outcome: string;
  actorUserId: string | null;
  sessionId: string | null;
  deviceId: string | null;
  origin: string | null;
  clientRef: string | null;
  metadata?: {
    area?: string;
    reason?: string;
    changedKeys?: string[];
    permissionKeys?: string[];
    targetUserId?: string;
    revokedCount?: number;
  };
};

export type SecurityEventsPage = {
  events: SecurityEventRecord[];
  nextCursor: string | null;
};

export type SecurityEventsSummary = {
  truncated: boolean;
  totals: { success: number; denied: number; error: number };
  byType: Array<{ eventType: string; outcome: string; count: number }>;
};

export type SecurityEventsQuery = {
  from?: string;
  to?: string;
  eventType?: string;
  outcome?: string;
  actorUserId?: string;
  limit?: number;
  cursor?: string | null;
};

function securityEventsQuery(query: SecurityEventsQuery): string {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.eventType) params.set("eventType", query.eventType);
  if (query.outcome) params.set("outcome", query.outcome);
  if (query.actorUserId) params.set("actorUserId", query.actorUserId);
  if (query.limit) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export async function getSecurityEvents(query: SecurityEventsQuery): Promise<SecurityEventsPage> {
  const response = await fetch(`${API_BASE}/security-events${securityEventsQuery(query)}`);
  await throwIfNotOk(response, "Falha ao ler o histórico de segurança");
  return response.json();
}

export async function getSecurityEventsSummary(query: SecurityEventsQuery): Promise<SecurityEventsSummary> {
  const response = await fetch(`${API_BASE}/security-events/summary${securityEventsQuery(query)}`);
  await throwIfNotOk(response, "Falha ao ler o resumo de segurança");
  return response.json();
}

export type SecurityAlertUpdate = {
  occurredAt: string;
  fromStatus: string | null;
  toStatus: string;
  actorUserId: string | null;
  actorRole: string;
};

export type SecurityAlertRecord = {
  id: string;
  ruleId: string;
  severity: string;
  status: string;
  title: string;
  explanation: string;
  occurrenceCount: number;
  conditionActive: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  evidence: Record<string, string | number | boolean>;
  updates: SecurityAlertUpdate[];
};

export type SecurityAlertsPage = {
  alerts: SecurityAlertRecord[];
  pending: number;
  truncated: boolean;
  evaluated: boolean;
  limitations: string[];
};

export async function evaluateSecurityAlerts(): Promise<SecurityAlertsPage> {
  const response = await fetch(`${API_BASE}/security-alerts/evaluate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  await throwIfNotOk(response, "Falha ao ler os alertas de segurança");
  return response.json();
}

export async function setSecurityAlertStatus(id: string, status: "seen" | "resolved"): Promise<{ alert: SecurityAlertRecord | null }> {
  const response = await fetch(`${API_BASE}/security-alerts/${encodeURIComponent(id)}/state`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status }),
  });
  await throwIfNotOk(response, "Falha ao atualizar o alerta");
  return response.json();
}

export async function getConnectedDevices(): Promise<ConnectedDevicesResponse> {
  const response = await fetch(`${API_BASE}/auth/devices`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Falha ao listar dispositivos (${response.status})`);
  }
  return response.json();
}

export async function sendDeviceHeartbeat(): Promise<void> {
  try {
    const deviceInfo = await collectDeviceClientInfo();
    await fetch(`${API_BASE}/auth/device-heartbeat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(deviceInfo),
    });
  } catch {
    /* ignore */
  }
}

export async function revokeDeviceSession(sessionId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/auth/devices/${encodeURIComponent(sessionId)}/revoke`, {
    method: "POST",
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao deslogar o dispositivo.");
  }
}

export async function blockDevice(params: {
  deviceId?: string;
  sessionId?: string;
  reason?: string;
  label?: string;
}): Promise<void> {
  const response = await fetch(`${API_BASE}/auth/devices/block`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao bloquear o dispositivo.");
  }
}

export async function unblockDevice(deviceId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/auth/devices/block/${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao desbloquear o dispositivo.");
  }
}

export async function logoutCurrentSession(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, { method: "POST" }).catch(() => undefined);
}

export interface SystemUser {
  id: string;
  username: string;
  display_name: string | null;
  permissions: SystemUserPermissions;
  is_technician?: boolean;
  job_title?: string | null;
  created_at: string;
  updated_at: string;
}

/** Usuário do sistema marcado como técnico (para atribuição nos cards). */
export interface SystemUserTechnician {
  id: string;
  username: string;
  display_name: string | null;
  job_title: string | null;
  accent_color?: string | null;
  photo_url?: string | null;
}

export async function getSystemUsers(adminPassword: string): Promise<SystemUser[]> {
  const response = await fetch(`${API_BASE}/system-users`, {
    headers: { "X-Admin-Password": adminPassword },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao listar usuários.");
  }
  return response.json();
}

export async function getSystemUserTechnicians(): Promise<SystemUserTechnician[]> {
  const response = await fetch(`${API_BASE}/system-users/technicians`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao listar técnicos.");
  }
  return response.json();
}

/** Todos os usuários do sistema (nome para selects — ex.: Radar de Qualidade). */
export interface SystemUserDirectoryEntry {
  id: string;
  username: string;
  display_name: string | null;
  job_title: string | null;
}

export async function getSystemUsersDirectory(): Promise<SystemUserDirectoryEntry[]> {
  const response = await fetch(`${API_BASE}/system-users/directory`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao listar usuários do sistema.");
  }
  return response.json();
}

export async function createSystemUser(
  adminPassword: string,
  data: {
    username: string;
    password: string;
    displayName?: string;
    permissions: SystemUserPermissions;
    isTechnician?: boolean;
    jobTitle?: string | null;
  }
): Promise<SystemUser> {
  const response = await fetch(`${API_BASE}/system-users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      adminPassword,
      username: data.username.trim(),
      password: data.password,
      displayName: data.displayName?.trim() || null,
      permissions: normalizePermissionsForAdminSave(data.permissions),
      isTechnician: data.isTechnician ?? false,
      jobTitle: data.jobTitle?.trim() || null,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao criar usuário.");
  }
  return response.json();
}

export async function updateSystemUser(
  id: string,
  adminPassword: string,
  data: {
    password?: string;
    displayName?: string;
    permissions: SystemUserPermissions;
    /** `merge` = patch (atalho aprovação); padrão `replace` = formulário completo. */
    permissionsMode?: "replace" | "merge";
    isTechnician?: boolean;
    jobTitle?: string | null;
  }
): Promise<SystemUser & { passwordUpdated?: boolean }> {
  const mode = data.permissionsMode ?? "replace";
  // Só envia campos explicitamente informados — atalho de aprovação não regrava nome/função.
  const body: Record<string, unknown> = {
    adminPassword,
    permissions: normalizePermissionsForAdminSave(data.permissions, { mode }),
    permissionsMode: mode,
  };
  if (data.password !== undefined) body.password = data.password;
  if (data.displayName !== undefined) body.displayName = data.displayName.trim() || null;
  if (data.isTechnician !== undefined) body.isTechnician = data.isTechnician;
  if (data.jobTitle !== undefined) body.jobTitle = data.jobTitle?.trim() || null;
  const response = await fetch(`${API_BASE}/system-users/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao atualizar usuário.");
  }
  return response.json();
}

export async function deleteSystemUser(id: string, adminPassword: string): Promise<void> {
  const response = await fetch(`${API_BASE}/system-users/${id}`, {
    method: "DELETE",
    headers: { "X-Admin-Password": adminPassword },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao excluir usuário.");
  }
}

// ---------- Meu perfil (usuário do sistema, não-admin) ----------

export interface MyProfile {
  username: string;
  displayName: string;
  photoUrl: string | null;
  accentColor?: string | null;
}

export async function getMyProfile(): Promise<MyProfile> {
  const response = await fetch(`${API_BASE}/auth/my-profile`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Não foi possível ler o perfil.");
  }
  const data = await response.json();
  return {
    username: data.username,
    displayName: data.displayName ?? data.username,
    photoUrl: data.photoUrl ?? null,
    accentColor: data.accentColor ?? null,
  };
}

export async function updateMyProfile(
  data: { displayName?: string; accentColor?: string | null }
): Promise<MyProfile> {
  const body: Record<string, unknown> = {};
  if (data.displayName !== undefined) body.displayName = data.displayName.trim();
  if (data.accentColor !== undefined) body.accentColor = data.accentColor?.trim() || null;
  const response = await fetch(`${API_BASE}/auth/my-profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao atualizar perfil.");
  }
  const res = await response.json();
  return {
    username: res.username,
    displayName: res.displayName ?? res.username,
    photoUrl: res.photoUrl ?? null,
    accentColor: res.accentColor ?? null,
  };
}

export async function changeMyPassword(
  username: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const response = await fetch(`${API_BASE}/auth/change-my-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: username.trim(),
      currentPassword,
      newPassword,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Falha ao alterar senha.");
  }
  if (data.passwordUpdated !== true) {
    throw new Error("A senha não foi alterada.");
  }
}

export async function uploadMyProfilePhoto(
  file: Blob,
  fileName?: string
): Promise<{ photoUrl: string }> {
  const form = new FormData();
  form.append("file", file, fileName || "photo.jpg");
  const response = await fetch(`${API_BASE}/auth/my-profile/photo`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao enviar foto.");
  }
  const data = await response.json().catch(() => ({}));
  const photoUrl = typeof data.photoUrl === "string" ? data.photoUrl.trim() : "";
  if (!photoUrl) {
    throw new Error("O servidor não devolveu a URL da foto.");
  }
  return { photoUrl };
}

// ---------- Configurações da oficina (acesso pátio) ----------

/** Aparência global (JSON no banco); formato em `utils/appAppearance`. */
export type WorkshopAppAppearance = Record<string, unknown>;

export interface WorkshopSettings {
  patioLoginEnabled: boolean;
  /** Indica se há PIN salvo. O valor nunca volta na API. */
  patioPinConfigured: boolean;
  technicianAccessReception: boolean;
  technicianAccessAgenda: boolean;
  technicianAccessPatio: boolean;
  adminDisplayName?: string;
  adminPhotoUrl?: string | null;
  /** Indica se há senha de exclusão salva. O valor nunca volta na API. */
  vehicleDeletePasswordConfigured: boolean;
  /** True se existe senha dedicada de proteção do estoque (além da Gerência). */
  stockGuardPasswordConfigured?: boolean;
  /** Configuração visual da oficina (cor de destaque, wallpapers); null se nunca salvo. */
  appAppearance?: WorkshopAppAppearance | null;
  /** Tipos de produto do laboratório configuráveis (id + rótulo + foto opcional). */
  labProductKinds?: { id: string; label: string; photoUrl?: string | null }[];
  /** Serviços rápidos da avaliação técnica (módulos ABS). */
  labQuickServices?: {
    id: string;
    label: string;
    color: string;
    sortOrder: number;
    absOnly: boolean;
    allowPreApproval?: boolean;
  }[];
  /**
   * Layouts do editor de etiquetas (lab_os / estoque / chave / pecas_os / abs_modulo).
   * null = ainda não sincronizado no servidor.
   */
  labelTemplates?: Record<string, unknown> | null;
  /** Nível de correção do botão Melhorar (diagnóstico etc.): light | balanced | strong. */
  aiImproveTextLevel?: "light" | "balanced" | "strong";
  /** Presente só na resposta do PUT que gravou a senha da Gerência. O valor não volta. */
  adminPasswordUpdated?: boolean;
}

export async function getWorkshopSettings(): Promise<WorkshopSettings> {
  const response = await fetch(`${API_BASE}/workshop-settings`);
  await throwIfNotOk(response, "Falha ao carregar configurações");
  return response.json();
}

export async function updateWorkshopSettings(
  updates: Partial<WorkshopSettings> & {
    adminPassword?: string;
    patioPin?: string;
    adminDisplayName?: string;
    adminPhotoUrl?: string | null;
    vehicleDeletePassword?: string;
    stockGuardPassword?: string;
    appAppearance?: WorkshopAppAppearance | null;
    labProductKinds?: { id: string; label: string; photoUrl?: string | null }[];
    labQuickServices?: {
      id: string;
      label: string;
      color: string;
      sortOrder: number;
      absOnly: boolean;
      allowPreApproval?: boolean;
    }[];
    labelTemplates?: Record<string, unknown> | null;
    aiImproveTextLevel?: "light" | "balanced" | "strong";
  }
): Promise<WorkshopSettings> {
  const response = await fetch(`${API_BASE}/workshop-settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  await throwIfNotOk(response, "Falha ao salvar configurações");
  return response.json();
}

export interface WorkshopUserOption {
  id: string;
  username: string;
  displayName: string;
  fullAccess?: boolean;
}

export interface SystemNotificationsSubscriberRow {
  systemUserId: string;
  notificationTypes: string[];
  displayName: string;
}

export interface SystemNotificationsConfig {
  adminNotificationTypes: string[];
  subscribers: SystemNotificationsSubscriberRow[];
  availableUsers: WorkshopUserOption[];
  /** Usuários com acesso total (para o modal imediato de comentários). */
  fullAccessUsers: WorkshopUserOption[];
  /** IDs de usuários full_access que também recebem o modal de chat ao vivo. */
  commentPopupRecipientIds: string[];
}

export async function getSystemNotificationsConfig(): Promise<SystemNotificationsConfig> {
  const response = await fetch(`${API_BASE}/workshop/system-notifications`);
  await throwIfNotOk(response, "Falha ao carregar notificações do sistema");
  const data = (await response.json()) as SystemNotificationsConfig;
  return {
    adminNotificationTypes: data.adminNotificationTypes ?? [],
    subscribers: data.subscribers ?? [],
    availableUsers: data.availableUsers ?? [],
    fullAccessUsers: data.fullAccessUsers ?? [],
    commentPopupRecipientIds: data.commentPopupRecipientIds ?? [],
  };
}

export async function saveSystemNotificationsConfig(body: {
  adminPassword?: string;
  adminNotificationTypes: string[];
  subscribers: { systemUserId: string; notificationTypes: string[] }[];
  commentPopupRecipientIds?: string[];
}): Promise<void> {
  const response = await fetch(`${API_BASE}/workshop/system-notifications`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await throwIfNotOk(response, "Falha ao salvar notificações do sistema");
}

/**
 * Arquiva a OS (status CANCELLED).
 * Aceita a senha do administrador ou a senha configurada em Alterar senhas (excluir veículos).
 */
export async function deleteServiceOrderWithPassword(serviceOrderId: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE}/service-orders/${serviceOrderId}/delete-with-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: String(password).trim() }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao excluir ordem de serviço.");
  }
}

/** Atalho: excluir OS com senha do administrador (mesmo endpoint que deleteServiceOrderWithPassword). */
export async function deleteServiceOrderWithAdminPassword(
  serviceOrderId: string,
  adminPassword: string
): Promise<void> {
  return deleteServiceOrderWithPassword(serviceOrderId, adminPassword);
}

/**
 * Exclui permanentemente uma OS já arquivada (CANCELLED).
 * Exige a senha da Gerência (não aceita a senha de “excluir veículos”).
 */
export async function purgeArchivedServiceOrderWithPassword(
  serviceOrderId: string,
  password: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/service-orders/${serviceOrderId}/purge-archived-with-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: String(password).trim() }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao excluir permanentemente a ordem de serviço.");
  }
}

/** --- TV do pátio (playlist) --- */
export type TvSlideType = "notice" | "image" | "video" | "goal" | "alert";

/** Encaixe da imagem/vídeo na área da TV (object-fit). */
export type TvMediaObjectFit = "cover" | "contain" | "fill";

export function normalizeTvMediaObjectFit(v: unknown): TvMediaObjectFit {
  const s = String(v ?? "").toLowerCase();
  if (s === "contain" || s === "fill" || s === "cover") return s;
  return "cover";
}

export interface TvSlide {
  id: string;
  slideType: TvSlideType;
  title: string;
  body: string;
  mediaUrl: string | null;
  /** Vários vídeos no mesmo slot: a TV alterna a cada vez que esta página aparece na rotação. */
  mediaPlaylist?: string[];
  durationSeconds: number;
  sortOrder: number;
  isActive?: boolean;
  goalCurrent: number | null;
  goalTarget: number | null;
  goalLabel: string | null;
  /** Bip ao exibir este slide na TV. */
  playSound?: boolean;
  /** Só para tipo goal: true = R$, false = %. */
  goalShowValues?: boolean;
  /** Fixa este slide na TV imediatamente até desligar (só um por oficina). */
  pinImmediate?: boolean;
  /** Para imagem/vídeo: preencher toda a área (sem bordas). */
  mediaFullscreen?: boolean;
  /** Para imagem/vídeo: como encaixar na área (cover / contain / fill). */
  mediaObjectFit?: TvMediaObjectFit;
  /** Alinhamento do título e do texto na TV. */
  textAlign?: "left" | "center" | "right" | "justify";
  /** Tamanho do título em px na TV (a tela reduz se não couber). */
  titleFontSize?: number;
  /** Tamanho do texto em px na TV (a tela reduz se não couber). */
  bodyFontSize?: number;
}

export interface TvWeeklyGoal {
  label: string;
  currentAmount: number;
  targetAmount: number;
  /** Se false, a barra de meta não aparece na TV (páginas de veículos). Default true. */
  showWeeklyBar?: boolean;
}

/** Painel TV: pátio (veículos) ou laboratório (módulos). */
export type TvScope = "patio" | "laboratorio";

function tvScopeQuery(scope: TvScope): string {
  return `scope=${encodeURIComponent(scope)}`;
}

export type { TvVideoLayoutMode, TvVideoSettings } from "../utils/tvVideoSettings";
export { DEFAULT_TV_VIDEO_SETTINGS, normalizeTvVideoSettings } from "../utils/tvVideoSettings";

export async function getTvManage(scope: TvScope = "patio"): Promise<{
  slides: TvSlide[];
  weeklyGoal: TvWeeklyGoal | null;
  chimeSchedule: TvChimeScheduleConfig;
  videoSettings: TvVideoSettings;
}> {
  const response = await fetch(`${API_BASE}/tv/manage?${tvScopeQuery(scope)}`, { cache: 'no-store' });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar dados da TV.");
  }
  const d = (await response.json()) as {
    slides: TvSlide[];
    weeklyGoal: TvWeeklyGoal | null;
    chimeSchedule?: unknown;
    videoSettings?: unknown;
  };
  return {
    slides: d.slides ?? [],
    weeklyGoal: d.weeklyGoal ?? null,
    chimeSchedule: normalizeTvChimeConfig(d.chimeSchedule ?? null),
    videoSettings: normalizeTvVideoSettings(d.videoSettings ?? null),
  };
}

export async function putTvVideoSettings(
  layoutMode: TvVideoLayoutMode,
  scope: TvScope = "patio"
): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/video-settings?${tvScopeQuery(scope)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ layoutMode }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar configuração de vídeos.");
  }
}

export async function putTvWeeklyGoal(
  data: {
    label: string;
    currentAmount: number;
    targetAmount: number;
    showWeeklyBar?: boolean;
  },
  scope: TvScope = "patio"
): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/weekly-goal`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      label: data.label,
      currentAmount: data.currentAmount,
      targetAmount: data.targetAmount,
      showWeeklyBar: data.showWeeklyBar !== false,
      tvScope: scope,
    }),
  });
  const err = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((err as { error?: string }).error || "Falha ao salvar meta.");
  }
}

/** Playlist pública da TV (slides + meta semanal sem senha). Inclui `chimeSchedule` para o painel reproduzir avisos por horário. */
export async function getTvPlaylist(scope: TvScope = "patio"): Promise<{
  slides: unknown[];
  weeklyGoal: TvWeeklyGoal | null;
  chimeSchedule: TvChimeScheduleConfig;
}> {
  const response = await fetch(`${API_BASE}/tv/playlist?${tvScopeQuery(scope)}`);
  const d = (await response.json().catch(() => ({}))) as {
    slides?: unknown[];
    weeklyGoal?: TvWeeklyGoal | null;
    chimeSchedule?: unknown;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(d.error || "Falha ao carregar playlist da TV.");
  }
  return {
    slides: d.slides ?? [],
    weeklyGoal: d.weeklyGoal ?? null,
    chimeSchedule: normalizeTvChimeConfig(d.chimeSchedule ?? null),
  };
}

export async function putTvChimeSchedule(
  config: TvChimeScheduleConfig,
  scope: TvScope = "patio"
): Promise<TvChimeScheduleConfig> {
  const response = await fetch(`${API_BASE}/tv/chime-schedule`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config, tvScope: scope }),
  });
  const err = (await response.json().catch(() => ({}))) as {
    chimeSchedule?: unknown;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(err.error || "Falha ao salvar horários da TV.");
  }
  if (err.chimeSchedule !== undefined && err.chimeSchedule !== null) {
    return normalizeTvChimeConfig(err.chimeSchedule);
  }
  return normalizeTvChimeConfig(config);
}

export async function deleteTvWeeklyGoal(scope: TvScope = "patio"): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/weekly-goal?${tvScopeQuery(scope)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tvScope: scope }),
  });
  const err = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((err as { error?: string }).error || "Falha ao remover meta.");
  }
}

export async function createTvSlide(
  slide: Omit<TvSlide, "id"> & { isActive?: boolean },
  scope: TvScope = "patio"
): Promise<string> {
  const response = await fetch(`${API_BASE}/tv/slides`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slide, tvScope: scope }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || "Falha ao criar slide.");
  }
  return (data as { id?: string }).id ?? "";
}

export async function updateTvSlide(id: string, slide: Partial<Omit<TvSlide, "id">>): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/slides/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slide }),
  });
  const err = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((err as { error?: string }).error || "Falha ao atualizar slide.");
  }
}

export async function deleteTvSlide(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/slides/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao excluir slide.");
  }
}

/** Vídeos curtos enviados à nuvem (máx. 50 MB). */
export const TV_SHORT_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const TV_SHORT_VIDEO_MAX_MB = 50;

const TV_PATIO_STORAGE_BUCKET =
  (import.meta.env.VITE_SUPABASE_TV_PATIO_BUCKET as string | undefined)?.trim() || "tv-patio";

async function readTvApiError(response: Response, fallback: string): Promise<string> {
  const data = await response.json().catch(() => ({} as { error?: string }));
  if (typeof data.error === "string" && data.error.trim()) return data.error.trim();
  if (response.status === 413) {
    return "Arquivo muito grande para enviar pelo servidor. Tente novamente após atualizar o app.";
  }
  if (response.status === 401) return "Sessão expirada. Faça login novamente.";
  if (response.status >= 500) return "Erro no servidor ao enviar o arquivo. Tente de novo em instantes.";
  return fallback;
}

export interface TvMediaItem {
  id: string;
  tvScope: TvScope;
  mediaType: "video" | "image";
  title: string | null;
  fileName: string;
  mediaUrl: string;
  sizeBytes: number;
  createdAt: string;
}

export function formatTvMediaSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Upload de imagem ou vídeo para o Storage da TV (direto ao Supabase, sem limite da Vercel). */
export async function uploadTvPatioMedia(
  file: File,
  scope: TvScope = "patio"
): Promise<{ url: string; mediaId?: string }> {
  const fileName = file.name || (isTvVideoFile(file) ? "video.mp4" : "imagem.jpg");
  const scopeQs = tvScopeQuery(scope);

  let initResponse: Response;
  try {
    initResponse = await fetch(`${API_BASE}/tv/media/upload-init?${scopeQs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName,
        fileSize: file.size,
        contentType: file.type || undefined,
      }),
      cache: "no-store",
    });
  } catch (e) {
    const isNetwork =
      e instanceof TypeError &&
      (String(e.message).includes("fetch") || String(e.message).includes("NetworkError"));
    if (isNetwork) {
      throw new Error(
        "Não foi possível conectar à API. Verifique a internet e se /api/health responde."
      );
    }
    throw e;
  }

  if (!initResponse.ok) {
    throw new Error(await readTvApiError(initResponse, "Falha ao preparar o upload."));
  }

  const init = (await initResponse.json()) as {
    path?: string;
    token?: string;
    signedUrl?: string;
    mime?: string;
    mediaType?: "video" | "image";
  };
  if (!init.path || !init.token) {
    throw new Error("Resposta inválida ao preparar o upload.");
  }

  const supabase = getSupabaseBrowser();
  if (supabase) {
    const { error: uploadError } = await supabase.storage
      .from(TV_PATIO_STORAGE_BUCKET)
      .uploadToSignedUrl(init.path, init.token, file, {
        contentType: init.mime || file.type || undefined,
      });
    if (uploadError) {
      throw new Error(uploadError.message || "Falha ao enviar arquivo ao Storage.");
    }
  } else if (init.signedUrl) {
    const putResponse = await fetch(init.signedUrl, {
      method: "PUT",
      body: file,
      headers: init.mime ? { "Content-Type": init.mime } : undefined,
    });
    if (!putResponse.ok) {
      throw new Error(
        `Falha ao enviar ao Storage (${putResponse.status}). Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no build.`
      );
    }
  } else {
    throw new Error(
      "Upload direto indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no build do app."
    );
  }

  let completeResponse: Response;
  try {
    completeResponse = await fetch(`${API_BASE}/tv/media/upload-complete?${scopeQs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storagePath: init.path,
        fileName,
        fileSize: file.size,
        mime: init.mime || file.type || "",
        mediaType: init.mediaType,
      }),
      cache: "no-store",
    });
  } catch (e) {
    const isNetwork =
      e instanceof TypeError &&
      (String(e.message).includes("fetch") || String(e.message).includes("NetworkError"));
    if (isNetwork) {
      throw new Error("Arquivo enviado ao Storage, mas falhou ao registrar na biblioteca. Tente recarregar.");
    }
    throw e;
  }

  if (!completeResponse.ok) {
    throw new Error(await readTvApiError(completeResponse, "Falha ao finalizar o upload."));
  }

  const result = (await completeResponse.json()) as { url?: string; mediaId?: string };
  if (!result.url) {
    throw new Error("Upload concluído mas o servidor não retornou a URL do arquivo.");
  }
  return { url: result.url, mediaId: result.mediaId };
}

export async function listTvMedia(scope: TvScope = "patio"): Promise<TvMediaItem[]> {
  const response = await fetch(`${API_BASE}/tv/media?${tvScopeQuery(scope)}`, { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || "Falha ao carregar biblioteca de mídia.");
  }
  return Array.isArray((data as { items?: TvMediaItem[] }).items)
    ? ((data as { items: TvMediaItem[] }).items ?? [])
    : [];
}

export async function deleteTvMedia(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/tv/media/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao excluir mídia.");
  }
}


// ----------------- RDA: sessões de tempo do mecânico -----------------

export type RdaWorkSessionStatus = "running" | "paused" | "finished" | "cancelled";

export type RdaWorkPauseReason = {
  id: string;
  label: string;
  requiresNote: boolean;
  sortOrder: number;
};

export type RdaWorkTimeKind = "execution" | "diagnostic";

export type RdaWorkSession = {
  id: string;
  serviceOrderId: string;
  technicianUserId: string;
  budgetId: string | null;
  budgetServiceDescription: string | null;
  budgetServiceLineId?: string | null;
  /** execution = Em serviço; diagnostic = Avaliação técnica. */
  timeKind?: RdaWorkTimeKind;
  orderType?: "vehicle" | "module" | null;
  status: RdaWorkSessionStatus;
  startedAt: string;
  endedAt: string | null;
  segmentStartedAt: string | null;
  productiveMs: number;
  pausedMs: number;
  liveProductiveMs: number;
  livePausedMs: number;
  currentPauseReasonId: string | null;
  currentPauseNote: string | null;
  currentPauseStartedAt: string | null;
  serverNow: string;
};

export type RdaWorkOsServiceOption = {
  lineId: string;
  budgetId: string | null;
  description: string;
  laborHours?: number | null;
  approved?: boolean | null;
};

export type RdaWorkPerformanceTechnicianRow = {
  technicianUserId: string;
  displayName: string;
  sessionCount: number;
  finishedCount: number;
  liveProductiveMs: number;
  livePausedMs: number;
  pauseByReason: { reasonId: string; label: string; pausedMs: number }[];
  serviceDurations: {
    description: string;
    lineId?: string | null;
    productiveMs: number;
    sessions: number;
  }[];
  productiveByDay?: { day: string; productiveMs: number }[];
};

async function readRdaWorkError(response: Response, fallback: string): Promise<string> {
  const err = await response.json().catch(() => ({}));
  return (err as { error?: string }).error || fallback;
}

export async function getRdaWorkPauseReasons(): Promise<RdaWorkPauseReason[]> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/pause-reasons`);
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao carregar motivos de pausa."));
  return response.json();
}

export async function getMyActiveRdaWorkSession(): Promise<RdaWorkSession | null> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/mine/active`);
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao consultar sessão ativa."));
  const data = await response.json();
  return (data?.session as RdaWorkSession | null) ?? null;
}

export async function listRdaWorkSessions(params: {
  serviceOrderId?: string;
  technicianUserId?: string;
  from?: string;
  to?: string;
  includeEvents?: boolean;
}): Promise<{ sessions: RdaWorkSession[]; events: unknown[] }> {
  const q = new URLSearchParams();
  if (params.serviceOrderId) q.set("serviceOrderId", params.serviceOrderId);
  if (params.technicianUserId) q.set("technicianUserId", params.technicianUserId);
  if (params.from) q.set("from", params.from);
  if (params.to) q.set("to", params.to);
  if (params.includeEvents) q.set("includeEvents", "1");
  const response = await fetch(`${API_BASE}/rda/work-sessions?${q.toString()}`);
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao listar sessões."));
  return response.json();
}

export async function listRdaWorkOsServices(serviceOrderId: string): Promise<{
  serviceOrderId: string;
  orderType: string;
  services: RdaWorkOsServiceOption[];
  generalOption: RdaWorkOsServiceOption;
}> {
  const q = new URLSearchParams({ serviceOrderId });
  const response = await fetch(`${API_BASE}/rda/work-sessions/os-services?${q.toString()}`);
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao listar serviços da OS."));
  return response.json();
}

export async function startRdaWorkSession(input: {
  serviceOrderId: string;
  budgetId?: string | null;
  budgetServiceDescription?: string | null;
  budgetServiceLineId?: string | null;
  clientMutationId: string;
}): Promise<{ session: RdaWorkSession; alreadyActive?: boolean; idempotent?: boolean }> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      serviceOrderId: input.serviceOrderId,
      budgetId: input.budgetId ?? undefined,
      budgetServiceDescription: input.budgetServiceDescription ?? undefined,
      budgetServiceLineId: input.budgetServiceLineId ?? undefined,
      clientMutationId: input.clientMutationId,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error((data as { error?: string }).error || "Falha ao iniciar sessão.") as Error & {
      code?: string;
      activeSession?: RdaWorkSession;
      status?: number;
    };
    err.code = (data as { code?: string }).code;
    err.activeSession = (data as { activeSession?: RdaWorkSession }).activeSession;
    err.status = response.status;
    throw err;
  }
  return data as { session: RdaWorkSession; alreadyActive?: boolean; idempotent?: boolean };
}

export async function correctRdaWorkSession(input: {
  sessionId: string;
  productiveMs: number;
  pausedMs: number;
  reason: string;
  clientMutationId: string;
}): Promise<{ session: RdaWorkSession | null; idempotent?: boolean }> {
  const response = await fetch(
    `${API_BASE}/rda/work-sessions/${encodeURIComponent(input.sessionId)}/correct`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productiveMs: input.productiveMs,
        pausedMs: input.pausedMs,
        reason: input.reason,
        clientMutationId: input.clientMutationId,
      }),
    }
  );
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao corrigir sessão."));
  return response.json();
}

export async function pauseRdaWorkSession(input: {
  sessionId: string;
  reasonId: string;
  note?: string;
  clientMutationId: string;
}): Promise<{ session: RdaWorkSession }> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/${encodeURIComponent(input.sessionId)}/pause`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reasonId: input.reasonId,
      note: input.note,
      clientMutationId: input.clientMutationId,
    }),
  });
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao pausar."));
  return response.json();
}

export async function resumeRdaWorkSession(input: {
  sessionId: string;
  clientMutationId: string;
}): Promise<{ session: RdaWorkSession }> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/${encodeURIComponent(input.sessionId)}/resume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientMutationId: input.clientMutationId }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error((data as { error?: string }).error || "Falha ao retomar.") as Error & {
      code?: string;
    };
    err.code = (data as { code?: string }).code;
    throw err;
  }
  return data as { session: RdaWorkSession };
}

export async function finishRdaWorkSession(input: {
  sessionId: string;
  clientMutationId: string;
}): Promise<{ session: RdaWorkSession }> {
  const response = await fetch(`${API_BASE}/rda/work-sessions/${encodeURIComponent(input.sessionId)}/finish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientMutationId: input.clientMutationId }),
  });
  if (!response.ok) throw new Error(await readRdaWorkError(response, "Falha ao finalizar."));
  return response.json();
}

export async function getRdaWorkPerformanceSummary(params: {
  from?: string;
  to?: string;
  orderType?: "vehicle" | "module" | "all";
}): Promise<{
  from: string | null;
  to: string | null;
  orderType?: string;
  timeZone?: string;
  serverNow: string;
  technicians: RdaWorkPerformanceTechnicianRow[];
  code?: string;
  error?: string;
}> {
  const q = new URLSearchParams();
  if (params.from) q.set("from", params.from);
  if (params.to) q.set("to", params.to);
  if (params.orderType && params.orderType !== "all") q.set("orderType", params.orderType);
  const response = await fetch(`${API_BASE}/rda/work-sessions/performance-summary?${q.toString()}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 503) {
      return {
        from: params.from ?? null,
        to: params.to ?? null,
        serverNow: new Date().toISOString(),
        technicians: [],
        code: (data as { code?: string }).code,
        error: (data as { error?: string }).error,
      };
    }
    throw new Error((data as { error?: string }).error || "Falha ao carregar desempenho.");
  }
  return data as {
    from: string | null;
    to: string | null;
    serverNow: string;
    technicians: RdaWorkPerformanceTechnicianRow[];
  };
}

// ---------- RDA avaliações gerenciais ----------

export type RdaEvalRequestStatus = "pending" | "deferred" | "evaluated" | "dismissed";

export type RdaEvalScores = {
  technicalQuality: number;
  organization: number;
  procedures: number;
  autonomy: number;
  communication: number;
};

export type RdaEvaluation = {
  id: string;
  requestId: string;
  workSessionId: string;
  technicianUserId: string;
  evaluatorUserId: string | null;
  evaluatorIsAdmin: boolean;
  evaluatorDisplayName: string;
  scores: RdaEvalScores;
  positives: string;
  improvements: string;
  generalNotes: string;
  createdAt: string;
  updatedAt: string;
};

export type RdaEvalRequest = {
  id: string;
  workSessionId: string;
  serviceOrderId: string;
  technicianUserId: string;
  technicianDisplayName?: string;
  budgetId: string | null;
  serviceDescription: string | null;
  productiveMs: number;
  pausedMs: number;
  sessionStartedAt: string;
  sessionEndedAt: string;
  status: RdaEvalRequestStatus;
  deferredUntil: string | null;
  deferredNote: string | null;
  deferredAt: string | null;
  dismissedReason: string | null;
  dismissedAt: string | null;
  evaluatedAt: string | null;
  createdAt: string;
  evaluation: RdaEvaluation | null;
};

export type RdaEvalSummary = {
  pending: number;
  deferred: number;
  evaluated: number;
  dismissed: number;
  averageScores: RdaEvalScores | null;
  evaluatedCount: number;
  code?: string;
  error?: string;
};

async function readRdaEvalError(response: Response, fallback: string): Promise<string> {
  const err = await response.json().catch(() => ({}));
  return (err as { error?: string }).error || fallback;
}

export async function getRdaEvalSummary(params?: {
  from?: string;
  to?: string;
}): Promise<RdaEvalSummary> {
  const q = new URLSearchParams();
  if (params?.from) q.set("from", params.from);
  if (params?.to) q.set("to", params.to);
  const response = await fetch(`${API_BASE}/rda/evaluations/summary?${q.toString()}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 503) {
      return {
        pending: 0,
        deferred: 0,
        evaluated: 0,
        dismissed: 0,
        averageScores: null,
        evaluatedCount: 0,
        code: (data as { code?: string }).code,
        error: (data as { error?: string }).error,
      };
    }
    throw new Error((data as { error?: string }).error || "Falha ao carregar resumo de avaliações.");
  }
  return data as RdaEvalSummary;
}

export async function listRdaEvalRequests(params?: {
  status?: RdaEvalRequestStatus | "";
  technicianUserId?: string;
  from?: string;
  to?: string;
}): Promise<{ requests: RdaEvalRequest[] }> {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.technicianUserId) q.set("technicianUserId", params.technicianUserId);
  if (params?.from) q.set("from", params.from);
  if (params?.to) q.set("to", params.to);
  const response = await fetch(`${API_BASE}/rda/evaluations/requests?${q.toString()}`);
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao listar avaliações."));
  return response.json();
}

export async function getRdaEvalRequest(
  id: string
): Promise<{ request: RdaEvalRequest; audit: unknown[] }> {
  const response = await fetch(
    `${API_BASE}/rda/evaluations/requests/${encodeURIComponent(id)}`
  );
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao carregar solicitação."));
  return response.json();
}

export async function getRdaEvalTechnicianHistory(userId: string): Promise<{
  technicianUserId: string;
  technicianDisplayName: string | null;
  requests: RdaEvalRequest[];
  averageScores: RdaEvalScores | null;
  evaluatedCount: number;
}> {
  const response = await fetch(
    `${API_BASE}/rda/evaluations/technician/${encodeURIComponent(userId)}`
  );
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao carregar histórico."));
  return response.json();
}

export async function deferRdaEvalRequest(input: {
  requestId: string;
  note?: string;
  until?: string | null;
  clientMutationId: string;
}): Promise<{ request: RdaEvalRequest }> {
  const response = await fetch(
    `${API_BASE}/rda/evaluations/requests/${encodeURIComponent(input.requestId)}/defer`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        note: input.note,
        until: input.until ?? undefined,
        clientMutationId: input.clientMutationId,
      }),
    }
  );
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao adiar."));
  return response.json();
}

export async function dismissRdaEvalRequest(input: {
  requestId: string;
  reason?: string;
  clientMutationId: string;
}): Promise<{ request: RdaEvalRequest }> {
  const response = await fetch(
    `${API_BASE}/rda/evaluations/requests/${encodeURIComponent(input.requestId)}/dismiss`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: input.reason,
        clientMutationId: input.clientMutationId,
      }),
    }
  );
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao dispensar."));
  return response.json();
}

export async function submitRdaEvaluation(input: {
  requestId: string;
  scores: RdaEvalScores;
  positives?: string;
  improvements?: string;
  generalNotes?: string;
  clientMutationId: string;
}): Promise<{ request: RdaEvalRequest; evaluation: RdaEvaluation }> {
  const response = await fetch(
    `${API_BASE}/rda/evaluations/requests/${encodeURIComponent(input.requestId)}/evaluate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scores: input.scores,
        positives: input.positives,
        improvements: input.improvements,
        generalNotes: input.generalNotes,
        clientMutationId: input.clientMutationId,
      }),
    }
  );
  if (!response.ok) throw new Error(await readRdaEvalError(response, "Falha ao salvar avaliação."));
  return response.json();
}

// ---------- RDA Intelligence (chat / insights / gestão) ----------

export type RdaStatusDto = {
  phase: number;
  operational: boolean;
  feature: {
    enabled: boolean;
    source: string;
    settingExplicit?: boolean;
    envWouldEnable?: boolean;
  };
  provider: { id: string; configured: boolean; callsAllowed: boolean };
  usage?: {
    totalTokens: number;
    requestCount: number;
    dailyTokenLimit: number;
  } | null;
};

export async function getRdaStatus(): Promise<RdaStatusDto> {
  const response = await fetch(`${API_BASE}/rda/status`);
  if (!response.ok) throw new Error("Falha ao ler status do RDA.");
  return response.json();
}

export async function setRdaIntelligenceEnabled(enabled: boolean): Promise<RdaStatusDto["feature"]> {
  const response = await fetch(`${API_BASE}/rda/settings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar flag RDA.");
  }
  const data = await response.json();
  return data.feature;
}

export type RdaPendingChatAction = {
  id: string;
  toolId: string;
  params: Record<string, unknown>;
  summary: string;
  expiresAt: string;
  conversationId: string;
  actorUserId: string | null;
};

export async function postRdaChat(input: {
  message: string;
  conversationId?: string | null;
  contextServiceOrderId?: string | null;
  /** Executa ações pendentes pelos IDs (params já validados no servidor). */
  confirmActionIds?: string[];
}): Promise<{
  conversationId: string;
  assistantMessage: string;
  proposedActions: unknown[];
  pendingActions?: RdaPendingChatAction[];
  usage?: { totalTokens: number };
  toolTrace: Array<{ toolId: string; ok: boolean; summary: string }>;
}> {
  const response = await fetch(`${API_BASE}/rda/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha no chat RDA.");
  }
  return response.json();
}

export async function runRdaManagementScan(): Promise<{
  alertsCreated: number;
  alerts: Array<{ alertKey: string; title: string; severity: string }>;
}> {
  const response = await fetch(`${API_BASE}/rda/management/scan`, { method: "POST" });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha na varredura RDA.");
  }
  return response.json();
}

export type RdaKnowledgeListItem = {
  id: string;
  knowledgeKey: string;
  title: string;
  category: string;
  visibility: string;
  lifecycle: string;
  currentVersion: number;
  approvedVersion: number;
  pendingVersion: number | null;
  approvedAt: string | null;
  retiredAt: string | null;
  updatedAt: string;
  createdAt: string;
  approvedContent?: string | null;
  pendingContent?: string | null;
};

async function rdaKnowledgeJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha na Memória do RDA.");
  }
  return response.json() as Promise<T>;
}

export async function fetchRdaKnowledgeMeta(): Promise<{
  categories: string[];
  lifecycles: string[];
  visibilities: string[];
  canManage: boolean;
  canPropose: boolean;
}> {
  const response = await fetch(`${API_BASE}/rda/knowledge/meta`);
  return rdaKnowledgeJson(response);
}

export async function fetchRdaKnowledgeList(input?: {
  lifecycle?: string;
  category?: string;
  q?: string;
  includeContent?: boolean;
}): Promise<{ items: RdaKnowledgeListItem[] }> {
  const q = new URLSearchParams();
  if (input?.lifecycle) q.set("lifecycle", input.lifecycle);
  if (input?.category) q.set("category", input.category);
  if (input?.q) q.set("q", input.q);
  if (input?.includeContent) q.set("includeContent", "1");
  const response = await fetch(`${API_BASE}/rda/knowledge?${q.toString()}`);
  return rdaKnowledgeJson(response);
}

export async function fetchRdaKnowledgeDetail(id: string): Promise<{
  item: RdaKnowledgeListItem;
  versions: Array<{
    id: string;
    version_number: number;
    content: string;
    change_reason: string | null;
    created_at: string;
  }>;
  audit: unknown[];
}> {
  const response = await fetch(`${API_BASE}/rda/knowledge/${encodeURIComponent(id)}`);
  return rdaKnowledgeJson(response);
}

export async function proposeRdaKnowledge(input: {
  title: string;
  content: string;
  knowledgeKey?: string;
  category?: string;
  visibility?: string;
  changeReason?: string;
  submitForApproval?: boolean;
  expectedUpdatedAt?: string | null;
  provenance?: Record<string, unknown>;
}): Promise<{ ok: boolean; item: RdaKnowledgeListItem | null }> {
  const response = await fetch(`${API_BASE}/rda/knowledge/propose`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return rdaKnowledgeJson(response);
}

export async function approveRdaKnowledge(
  id: string,
  input?: { reason?: string; expectedUpdatedAt?: string }
): Promise<{ ok: boolean; item: RdaKnowledgeListItem | null }> {
  const response = await fetch(`${API_BASE}/rda/knowledge/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input || {}),
  });
  return rdaKnowledgeJson(response);
}

export async function rejectRdaKnowledgePending(
  id: string,
  input?: { reason?: string; expectedUpdatedAt?: string }
): Promise<{ ok: boolean; item: RdaKnowledgeListItem | null }> {
  const response = await fetch(
    `${API_BASE}/rda/knowledge/${encodeURIComponent(id)}/reject-pending`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input || {}),
    }
  );
  return rdaKnowledgeJson(response);
}

export async function retireRdaKnowledge(
  id: string,
  input?: { reason?: string; expectedUpdatedAt?: string }
): Promise<{ ok: boolean; item: RdaKnowledgeListItem | null }> {
  const response = await fetch(`${API_BASE}/rda/knowledge/${encodeURIComponent(id)}/retire`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input || {}),
  });
  return rdaKnowledgeJson(response);
}

export async function restoreRdaKnowledge(
  id: string,
  input?: { fromVersion?: number | null; reason?: string; expectedUpdatedAt?: string }
): Promise<{ ok: boolean; item: RdaKnowledgeListItem | null }> {
  const response = await fetch(`${API_BASE}/rda/knowledge/${encodeURIComponent(id)}/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input || {}),
  });
  return rdaKnowledgeJson(response);
}

export async function purgeRdaKnowledge(
  id: string,
  input: { confirmKey: string; reason: string; expectedUpdatedAt?: string }
): Promise<{ ok: boolean; purged?: boolean }> {
  const response = await fetch(`${API_BASE}/rda/knowledge/${encodeURIComponent(id)}/purge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return rdaKnowledgeJson(response);
}

export type RdaOperationalDashboard = {
  ok: boolean;
  disclaimer: string;
  period: { from: string; to: string };
  completeness?: {
    complete: boolean;
    truncated: boolean;
    finishedFetched?: number;
    finishedLimit?: number;
    openFetched?: number;
    openLimit?: number;
    note: string | null;
  };
  overview: {
    period: { from: string; to: string };
    diagnosticMs: number;
    executionMs: number;
    pausedMs: number;
    totalPointedMs: number;
    finishedSessions: number;
    openSessions: number;
    cancelledSessions: number;
    servicesFinishedCount: number;
    confidenceNote: string;
    reconciliationNote?: string;
    finished?: {
      diagnosticProductiveMs: number;
      executionProductiveMs: number;
      productiveMs: number;
      pausedMs: number;
      totalPointedMs: number;
      sessions: number;
    };
    open?: {
      diagnosticProductiveMs: number;
      executionProductiveMs: number;
      productiveMs: number;
      pausedMs: number;
      totalPointedMs: number;
      sessions: number;
    };
  };
  formatted: {
    diagnostic: string;
    execution: string;
    paused: string;
    totalPointed: string;
    openProductive?: string;
    openPaused?: string;
    openTotalPointed?: string;
  };
  services: Array<{
    serviceKey: string;
    serviceLabel: string;
    timeKind?: string;
    distribution: {
      sampleCount: number;
      medianMs: number | null;
      p25Ms: number | null;
      p75Ms: number | null;
      confidence: string;
      note: string;
    };
  }>;
  diagnostics: RdaOperationalDashboard["services"];
  executions: RdaOperationalDashboard["services"];
  pauses: Array<{
    reasonId: string;
    label: string;
    pauseEventCount: number;
    pausedMs: number | null;
    estimatedPausedMs?: number | null;
    openPauseCount?: number;
    durationNote?: string;
  }>;
  technicians: Array<{
    technicianUserId: string;
    displayName: string;
    diagnosticFormatted: string;
    executionFormatted: string;
    pausedFormatted: string;
    finishedSessions: number;
    openSessions: number;
  }>;
  patterns: Array<{
    id: string;
    kind: string;
    title: string;
    summary: string;
    sampleCount: number;
    confidence: string;
    proposedKnowledge: {
      title: string;
      content: string;
      category: string;
      knowledgeKeyHint: string;
    };
  }>;
};

export async function fetchRdaOperationalDashboard(input?: {
  days?: number;
  from?: string;
  to?: string;
  service?: string;
  technicianUserId?: string;
}): Promise<RdaOperationalDashboard> {
  const qs = new URLSearchParams();
  if (input?.days != null) qs.set("days", String(input.days));
  if (input?.from) qs.set("from", input.from);
  if (input?.to) qs.set("to", input.to);
  if (input?.service) qs.set("service", input.service);
  if (input?.technicianUserId) qs.set("technicianUserId", input.technicianUserId);
  const response = await fetch(`${API_BASE}/rda/operational/dashboard?${qs.toString()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error || "Falha ao carregar Inteligência Operacional."
    );
  }
  return response.json();
}

export type RdaPatioIntelDashboard = {
  ok?: boolean;
  disclaimer: string;
  summary: {
    totalActive: number;
    byStatus: Record<string, number>;
    bottleneckCount: number;
    priorityCount: number;
    riskCount: number;
    attentionCount: number;
    unknownStageTimeCount?: number;
    note: string;
  };
  attention: Array<{
    orderId: string;
    plate: string | null;
    osNumber: number | null;
    status: string;
    statusLabel: string;
    kind: string;
    summary: string;
    hoursInStage: number | null;
    stageTimeLabel?: string;
  }>;
  bottlenecks: Array<{
    kind: string;
    title: string;
    status: string;
    count: number;
    thresholdHours: number;
    evidence: string;
  }>;
  priorities: Array<{
    orderId: string;
    plate: string | null;
    osNumber: number | null;
    status: string;
    statusLabel: string;
    score: number;
    reasons: string[];
    hoursInStage: number | null;
    stageTimeLabel?: string;
    hoursToDelivery: number | null;
    technician: string | null;
  }>;
  risks: Array<{
    orderId: string;
    plate: string | null;
    osNumber: number | null;
    status: string;
    statusLabel: string;
    deliveryDate: string;
    hoursToDelivery: number;
    risk: string;
    reasons: string[];
  }>;
  productiveContext?: {
    available: boolean;
    sampleCount: number;
    confidence: string;
    medianProductiveHours: number | null;
    note: string;
  };
  knowledgeHints?: Array<{ knowledgeKey: string; title: string; excerpt: string }>;
  proposedKnowledgeDrafts?: Array<{
    title: string;
    content: string;
    knowledgeKeyHint: string;
    category: string;
  }>;
};

export async function fetchRdaPatioIntelDashboard(): Promise<RdaPatioIntelDashboard> {
  const response = await fetch(`${API_BASE}/rda/patio-intel/dashboard`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error || "Falha ao carregar Gestão Inteligente do Pátio."
    );
  }
  return response.json();
}

export type RdaLabEstoqueIntelDashboard = {
  ok?: boolean;
  disclaimer: string;
  scopes: { lab: boolean; stock: boolean };
  summary: {
    labActive: number;
    labByStatus: Record<string, number>;
    labBottleneckCount: number;
    labAttentionCount: number;
    labUnknownStageTimeCount: number;
    benchOccupied: number;
    benchFree: number;
    readyForPickup: number;
    note: string;
  };
  labAttention: Array<{
    orderId: string;
    osNumber: number | null;
    moduleIdentification: string | null;
    status: string;
    statusLabel: string;
    kind: string;
    summary: string;
    benchSlot: number | null;
    stageTimeLabel: string;
  }>;
  labBottlenecks: Array<{
    kind: string;
    title: string;
    status: string;
    count: number;
    thresholdHours: number;
    evidence: string;
  }>;
  bench: {
    totalSlots: number;
    occupied: number;
    free: number;
    queuedEstimate: number;
    slots: Array<{
      slot: number;
      occupied: boolean;
      orderId: string | null;
      osNumber: number | null;
      moduleIdentification: string | null;
      status: string | null;
      statusLabel: string | null;
    }>;
  } | null;
  stockSummary: {
    absAvailable: number;
    absReserved: number;
    absOut: number;
    absDisassembled: number;
    absByKind: Record<string, number>;
    partsSkus: number;
    partsLowStock: number;
    partsOutOfStock: number;
    note: string;
  } | null;
  lowStockParts: Array<{
    id: string;
    name: string;
    quantity: number;
    minQuantity: number | null;
    location: string | null;
  }>;
  knowledgeHints?: Array<{ knowledgeKey: string; title: string; excerpt: string }>;
  proposedKnowledgeDrafts?: Array<{
    title: string;
    content: string;
    knowledgeKeyHint: string;
    category: string;
  }>;
};

export async function fetchRdaLabEstoqueIntelDashboard(): Promise<RdaLabEstoqueIntelDashboard> {
  const response = await fetch(`${API_BASE}/rda/lab-estoque-intel/dashboard`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error ||
        "Falha ao carregar Inteligência do Laboratório e Estoque."
    );
  }
  return response.json();
}

export type RdaProactiveAlert = {
  id: string;
  alertKey: string;
  category: "patio" | "laboratorio" | "estoque" | "produtividade";
  severity: "info" | "warning" | "critical";
  status: "active" | "acknowledged" | "resolved" | "dismissed";
  title: string;
  body: string;
  recommendation: string;
  evidence: string;
  refType: string | null;
  refId: string | null;
  payload: Record<string, unknown>;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  dismissedAt: string | null;
};

export type RdaProactiveDashboard = {
  ok?: boolean;
  disclaimer: string;
  summary: {
    active: number;
    critical: number;
    acknowledged: number;
    byCategory: Record<string, number>;
  };
  activeAlerts: RdaProactiveAlert[];
  criticalAlerts: RdaProactiveAlert[];
  recommendations: Array<{
    alertId: string;
    title: string;
    recommendation: string;
    severity: RdaProactiveAlert["severity"];
    category: RdaProactiveAlert["category"];
  }>;
  history: RdaProactiveAlert[];
  config: {
    enabled: boolean;
    intervalMinutes: number;
    reopenAfterHours: number;
    notifyOnCreate: boolean;
  };
  canConfigure: boolean;
  knowledgeHints?: Array<{ knowledgeKey: string; title: string; excerpt: string }>;
  proposedKnowledgeDrafts?: Array<{
    title: string;
    content: string;
    knowledgeKeyHint: string;
    category: string;
  }>;
};

export async function fetchRdaProactiveDashboard(): Promise<RdaProactiveDashboard> {
  const response = await fetch(`${API_BASE}/rda/proactive/dashboard`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      (err as { error?: string }).error || "Falha ao carregar Monitoramento Proativo."
    );
  }
  return response.json();
}

export type RdaProactiveSummary = {
  ok?: boolean;
  summary: {
    active: number;
    critical: number;
    acknowledged: number;
  };
  criticalAlerts: RdaProactiveAlert[];
  activeAlerts: RdaProactiveAlert[];
  recommendations: Array<{
    alertId: string;
    title: string;
    recommendation: string;
    severity: RdaProactiveAlert["severity"];
    category: RdaProactiveAlert["category"];
  }>;
};

export async function fetchRdaProactiveSummary(): Promise<RdaProactiveSummary> {
  const response = await fetch(`${API_BASE}/rda/proactive/summary`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const statusHint = response.status === 403 ? "403" : "";
    throw new Error(
      (err as { error?: string }).error ||
        statusHint ||
        "Falha ao carregar resumo do Monitoramento Proativo."
    );
  }
  return response.json();
}

export async function transitionRdaProactiveAlert(
  alertId: string,
  status: RdaProactiveAlert["status"],
  note?: string
): Promise<RdaProactiveAlert> {
  const response = await fetch(
    `${API_BASE}/rda/proactive/alerts/${encodeURIComponent(alertId)}/transition`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, note }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao atualizar alerta.");
  }
  const data = (await response.json()) as { alert: RdaProactiveAlert };
  return data.alert;
}

export async function runRdaProactiveScan(): Promise<{
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  alertsCreated: number;
  alertsUpdated?: number;
  alertsReopened?: number;
  alerts: Array<{ alertKey: string; title: string; severity: string; category: string }>;
}> {
  const response = await fetch(`${API_BASE}/rda/proactive/scan`, { method: "POST" });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha na varredura proativa.");
  }
  return response.json();
}

export async function saveRdaProactiveConfig(config: {
  enabled: boolean;
  intervalMinutes: number;
  reopenAfterHours: number;
  notifyOnCreate: boolean;
}): Promise<RdaProactiveDashboard["config"]> {
  const response = await fetch(`${API_BASE}/rda/proactive/config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao salvar configuração.");
  }
  const data = (await response.json()) as { config: RdaProactiveDashboard["config"] };
  return data.config;
}

// ---------- RDA Fase 6 — Produtividade ----------

export type RdaProductivityTaskPriority = "low" | "normal" | "high" | "urgent";
export type RdaProductivityTaskStatus = "pending" | "in_progress" | "done" | "cancelled";

export type RdaProductivityTask = {
  id: string;
  title: string;
  description: string;
  priority: RdaProductivityTaskPriority;
  status: RdaProductivityTaskStatus;
  requesterUserId: string | null;
  requesterName: string | null;
  assigneeUserId: string | null;
  assigneeName: string | null;
  dueAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  refType: "service_order" | "vehicle" | "module" | null;
  refId: string | null;
  refLabel: string | null;
  notes: string;
  createdByUserId: string | null;
  createdByName: string | null;
  updatedByUserId: string | null;
  updatedByName: string | null;
  clientRequestId: string | null;
  createdAt: string;
  updatedAt: string;
  overdue: boolean;
};

export type RdaProductivitySummary = {
  openCount: number;
  overdueCount: number;
  dueSoonCount: number;
  doneLast7d: number;
  byAssignee: Array<{
    assigneeUserId: string | null;
    assigneeName: string | null;
    openCount: number;
    overdueCount: number;
  }>;
  topOverdue: RdaProductivityTask[];
};

export type RdaProductivityPerson = {
  id: string;
  displayName: string;
  username: string | null;
  jobTitle: string | null;
  isTechnician: boolean;
};

export async function fetchRdaProductivityTasks(params?: {
  status?: string;
  assigneeUserId?: string;
  priority?: string;
  overdueOnly?: boolean;
  q?: string;
  limit?: number;
}): Promise<RdaProductivityTask[]> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.assigneeUserId) qs.set("assigneeUserId", params.assigneeUserId);
  if (params?.priority) qs.set("priority", params.priority);
  if (params?.overdueOnly) qs.set("overdueOnly", "1");
  if (params?.q) qs.set("q", params.q);
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  const response = await fetch(`${API_BASE}/rda/productivity/tasks${q ? `?${q}` : ""}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao listar tarefas.");
  }
  const data = (await response.json()) as { tasks?: RdaProductivityTask[] };
  return data.tasks || [];
}

export async function fetchRdaProductivityTask(
  id: string
): Promise<{ task: RdaProductivityTask; events: unknown[] }> {
  const response = await fetch(`${API_BASE}/rda/productivity/tasks/${encodeURIComponent(id)}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao carregar tarefa.");
  }
  return response.json();
}

export async function createRdaProductivityTask(payload: {
  title: string;
  description?: string;
  priority?: RdaProductivityTaskPriority;
  assigneeUserId?: string | null;
  assigneeName?: string | null;
  dueAt?: string | null;
  notes?: string;
  clientRequestId?: string | null;
}): Promise<RdaProductivityTask> {
  const response = await fetch(`${API_BASE}/rda/productivity/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao criar tarefa.");
  }
  const data = (await response.json()) as { task: RdaProductivityTask };
  return data.task;
}

export async function updateRdaProductivityTask(
  id: string,
  patch: {
    title?: string;
    description?: string;
    priority?: RdaProductivityTaskPriority;
    status?: RdaProductivityTaskStatus;
    assigneeUserId?: string | null;
    assigneeName?: string | null;
    dueAt?: string | null;
    notes?: string;
  }
): Promise<RdaProductivityTask> {
  const response = await fetch(`${API_BASE}/rda/productivity/tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao atualizar tarefa.");
  }
  const data = (await response.json()) as { task: RdaProductivityTask };
  return data.task;
}

export async function fetchRdaProductivitySummary(): Promise<{
  summary: RdaProductivitySummary;
  canManage: boolean;
}> {
  const response = await fetch(`${API_BASE}/rda/productivity/summary`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha no resumo de produtividade.");
  }
  return response.json();
}

export async function fetchRdaProductivityPeople(q?: string): Promise<RdaProductivityPerson[]> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  const response = await fetch(`${API_BASE}/rda/productivity/people${qs}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Falha ao listar pessoas.");
  }
  const data = (await response.json()) as { people?: RdaProductivityPerson[] };
  return data.people || [];
}
