/**
 * Ao salvar a edição de um orçamento, a decisão de aprovação só permanece
 * no item cuja linha de conteúdo não mudou em relação ao estado anterior.
 * Item editado ou novo volta a pendente (sem `approved`). Item removido sai da lista.
 *
 * Campos de serviço: description, labor_hours, outsourced, suggested_value,
 * lab_preset_id, pre_approved, source, line_observations.
 * Campos de peça: description, quantity, fromStock, workshopPartId.
 * `line_id` identifica a linha; não é conteúdo. `approved` não entra na comparação.
 * Campo omitido no envio usa o valor já gravado (o formulário do Pátio não reenvia metadados).
 */

import { readBudgetServiceLineId } from "./budgetServiceLineId.js";

export type BudgetApprovalItem = Record<string, unknown>;

function asRecord(value: unknown): BudgetApprovalItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as BudgetApprovalItem;
}

function asText(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function asOptionalNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function hasOwn(record: BudgetApprovalItem, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function pick(next: BudgetApprovalItem, prev: BudgetApprovalItem | null, key: string): unknown {
  if (hasOwn(next, key)) return next[key];
  if (prev && hasOwn(prev, key)) return prev[key];
  return undefined;
}

function serviceSignature(next: BudgetApprovalItem, prev: BudgetApprovalItem | null): string {
  return JSON.stringify({
    description: asText(pick(next, prev, "description")),
    labor_hours: asOptionalNumber(pick(next, prev, "labor_hours")),
    outsourced: pick(next, prev, "outsourced") === true,
    suggested_value: asOptionalNumber(pick(next, prev, "suggested_value")),
    lab_preset_id: asText(pick(next, prev, "lab_preset_id")) || null,
    pre_approved: pick(next, prev, "pre_approved") === true,
    source: asText(pick(next, prev, "source")) || null,
    line_observations: asText(pick(next, prev, "line_observations")) || null,
  });
}

function partSignature(next: BudgetApprovalItem, prev: BudgetApprovalItem | null): string {
  const fromStock = pick(next, prev, "fromStock") === true;
  return JSON.stringify({
    description: asText(pick(next, prev, "description")),
    quantity: asText(pick(next, prev, "quantity")),
    fromStock,
    workshopPartId: fromStock ? asText(pick(next, prev, "workshopPartId")) || null : null,
  });
}

function signaturesEqual(
  prev: BudgetApprovalItem,
  next: BudgetApprovalItem,
  kind: "service" | "part"
): boolean {
  if (kind === "service") return serviceSignature(prev, null) === serviceSignature(next, prev);
  return partSignature(prev, null) === partSignature(next, prev);
}

function readDecision(item: BudgetApprovalItem): boolean | undefined {
  if (item.approved === true) return true;
  if (item.approved === false) return false;
  return undefined;
}

function withDecision(item: BudgetApprovalItem, decision: boolean | undefined): BudgetApprovalItem {
  const next = { ...item };
  if (decision === true) next.approved = true;
  else if (decision === false) next.approved = false;
  else delete next.approved;
  return next;
}

function retainList(
  previous: unknown,
  incoming: unknown,
  kind: "service" | "part"
): BudgetApprovalItem[] {
  const prevItems = (Array.isArray(previous) ? previous : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  const nextItems = (Array.isArray(incoming) ? incoming : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  const used = new Set<number>();

  return nextItems.map((nextItem) => {
    let matchIndex = -1;
    if (kind === "service") {
      const lineId = readBudgetServiceLineId(nextItem);
      if (lineId) {
        matchIndex = prevItems.findIndex(
          (prevItem, index) => !used.has(index) && readBudgetServiceLineId(prevItem) === lineId
        );
      }
    }
    if (matchIndex < 0) {
      matchIndex = prevItems.findIndex(
        (prevItem, index) => !used.has(index) && signaturesEqual(prevItem, nextItem, kind)
      );
    }
    if (matchIndex < 0) return withDecision(nextItem, undefined);

    used.add(matchIndex);
    const prevItem = prevItems[matchIndex];
    if (!signaturesEqual(prevItem, nextItem, kind)) return withDecision(nextItem, undefined);
    return withDecision(nextItem, readDecision(prevItem));
  });
}

/** Mesma ordem e mesmo conteúdo de itens: a gravação pode ser só de flags `approved`. */
export function budgetItemsUnchangedInOrder(
  previousServices: unknown,
  previousParts: unknown,
  nextServices: unknown,
  nextParts: unknown
): boolean {
  const prevServices = (Array.isArray(previousServices) ? previousServices : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  const nextServicesList = (Array.isArray(nextServices) ? nextServices : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  const prevParts = (Array.isArray(previousParts) ? previousParts : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  const nextPartsList = (Array.isArray(nextParts) ? nextParts : [])
    .map(asRecord)
    .filter((item): item is BudgetApprovalItem => item != null);
  if (prevServices.length !== nextServicesList.length || prevParts.length !== nextPartsList.length) {
    return false;
  }
  return (
    prevServices.every((prevItem, index) => signaturesEqual(prevItem, nextServicesList[index], "service")) &&
    prevParts.every((prevItem, index) => signaturesEqual(prevItem, nextPartsList[index], "part"))
  );
}

/**
 * Recalcula `approved` a partir do orçamento anterior.
 * Não usar quando a gravação é só aprovação (itens iguais na mesma ordem).
 */
export function retainBudgetApprovalsAfterEdit(
  previous: { services?: unknown; parts?: unknown } | null | undefined,
  incoming: { services?: unknown; parts?: unknown }
): { services: BudgetApprovalItem[]; parts: BudgetApprovalItem[] } {
  return {
    services: retainList(previous?.services, incoming.services, "service"),
    parts: retainList(previous?.parts, incoming.parts, "part"),
  };
}
