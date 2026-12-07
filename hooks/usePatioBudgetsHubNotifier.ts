import { useCallback, useEffect, useRef, useState } from "react";
import type { TabId } from "../components/TabBar";
import { getPatioVehicleBudgetsAggregate, type PatioVehicleBudgetAggregateItem } from "../services/apiService";
import { playBudgetCreatedOrEditedSound } from "../utils/notificationSound";
import {
  isSelfAuthoredBanner,
  type SessionNotifyIdentity,
} from "../utils/notificationSelfFilter";

type SnapshotRow = { id: string; sig: string; approvalFp: string; verifiedAt: string };

function stableAggregateKey(
  items: Pick<
    PatioVehicleBudgetAggregateItem,
    "budgetId" | "contentSignature" | "verifiedAt" | "approvalFingerprint"
  >[]
): string {
  return JSON.stringify(
    [...items]
      .map((i) => ({
        id: i.budgetId,
        sig: i.contentSignature,
        approvalFp: i.approvalFingerprint ? String(i.approvalFingerprint) : "",
        verifiedAt: i.verifiedAt ? String(i.verifiedAt) : "",
      }))
      .sort((a, b) => a.id.localeCompare(b.id))
  );
}

export type PatioBudgetHubEvent = {
  kind: "created" | "edited" | "verified" | "approved";
  item: PatioVehicleBudgetAggregateItem;
  /** Nº cronológico do orçamento nesta OS (1 = primeiro). */
  budgetNumber: number;
};

export function usePatioBudgetsHubNotifier(opts: {
  enabled: boolean;
  activeTab: TabId;
  pollMs?: number;
  /** Identidade da sessão — omite som/badge/eventos das próprias alterações. */
  sessionIdentity?: SessionNotifyIdentity | null;
  /** Chamado quando detecta orçamento novo/editado/verificado/aprovado (após o baseline inicial). */
  onBudgetEvents?: (events: PatioBudgetHubEvent[]) => void;
}) {
  const { enabled, activeTab, pollMs = 60000, sessionIdentity = null, onBudgetEvents } = opts;
  const [badgeCount, setBadgeCount] = useState(0);
  const snapshotRef = useRef<string | null>(null);
  /** Orçamentos que geraram notificação na Home — consumidos pelo hub ao focar a aba (aro âmbar até abrir no pátio). */
  const pendingHubBudgetMetaRef = useRef<Map<string, "created" | "edited">>(new Map());
  const onBudgetEventsRef = useRef(onBudgetEvents);
  onBudgetEventsRef.current = onBudgetEvents;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const sessionIdentityRef = useRef(sessionIdentity);
  sessionIdentityRef.current = sessionIdentity;

  const pollFn = useCallback(async () => {
    if (!enabled) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    try {
      const items = await getPatioVehicleBudgetsAggregate();
      const compact: SnapshotRow[] = items.map((i) => ({
        id: i.budgetId,
        sig: i.contentSignature,
        approvalFp: i.approvalFingerprint ? String(i.approvalFingerprint) : "",
        verifiedAt: i.verifiedAt ? String(i.verifiedAt) : "",
      }));
      const stable = stableAggregateKey(items);
      if (snapshotRef.current === null) {
        snapshotRef.current = stable;
        return;
      }
      if (snapshotRef.current === stable) return;
      const prevRows = JSON.parse(snapshotRef.current) as SnapshotRow[];
      const prevMap = new Map(prevRows.map((x) => [x.id, x]));
      const bySo = new Map<string, PatioVehicleBudgetAggregateItem[]>();
      for (const it of items) {
        const list = bySo.get(it.serviceOrderId) ?? [];
        list.push(it);
        bySo.set(it.serviceOrderId, list);
      }
      const events: PatioBudgetHubEvent[] = [];
      for (const row of compact) {
        const o = prevMap.get(row.id);
        const item = items.find((i) => i.budgetId === row.id);
        if (!item) continue;
        const soBudgets = [...(bySo.get(item.serviceOrderId) ?? [])].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const budgetNumber = Math.max(1, soBudgets.findIndex((b) => b.budgetId === item.budgetId) + 1);
        if (o === undefined) {
          pendingHubBudgetMetaRef.current.set(row.id, "created");
          events.push({ kind: "created", item, budgetNumber });
        } else if (!o.verifiedAt && row.verifiedAt) {
          // Verificação: prioriza sobre “editado”/“aprovado” no mesmo ciclo.
          events.push({ kind: "verified", item, budgetNumber });
          if (o.sig !== row.sig) {
            pendingHubBudgetMetaRef.current.set(row.id, "edited");
          }
        } else if (o.sig !== row.sig) {
          pendingHubBudgetMetaRef.current.set(row.id, "edited");
          events.push({ kind: "edited", item, budgetNumber });
        } else if (o.approvalFp !== row.approvalFp) {
          events.push({ kind: "approved", item, budgetNumber });
        }
      }
      snapshotRef.current = stable;
      const identity = sessionIdentityRef.current;
      const externalEvents = events.filter((ev) => {
        const authorName =
          ev.kind === "verified" ? ev.item.verifiedByName : ev.item.lastActorName ?? null;
        // Verificação: só o nome do verificador (lastActorUserId pode ser de outro editor).
        const authorUserId = ev.kind === "verified" ? null : ev.item.lastActorUserId ?? null;
        return !isSelfAuthoredBanner(authorName, authorUserId, identity);
      });
      // Não contar / não tocar som para eventos do próprio usuário.
      for (const ev of events) {
        if (externalEvents.includes(ev)) continue;
        if (ev.kind === "created" || ev.kind === "edited") {
          pendingHubBudgetMetaRef.current.delete(ev.item.budgetId);
        }
      }
      const n = externalEvents.length;
      if (n > 0) {
        if (activeTabRef.current !== "orcamentos") {
          playBudgetCreatedOrEditedSound();
        }
        setBadgeCount((c) => Math.min(999, c + n));
        onBudgetEventsRef.current?.(externalEvents);
      }
    } catch {
      // falha de rede — próximo poll
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    void pollFn();
    const id = setInterval(() => void pollFn(), pollMs);
    const onEvt = () => void pollFn();
    window.addEventListener("rda-patio-budgets-changed", onEvt);
    return () => {
      clearInterval(id);
      window.removeEventListener("rda-patio-budgets-changed", onEvt);
    };
  }, [enabled, pollFn, pollMs]);

  const ingestBaselineFromItems = useCallback(
    (
      items: Pick<
        PatioVehicleBudgetAggregateItem,
        "budgetId" | "contentSignature" | "verifiedAt" | "approvalFingerprint"
      >[]
    ) => {
      snapshotRef.current = stableAggregateKey(items);
    },
    []
  );

  /** Só zera o contador — mantém `snapshotRef` para não “perder” o baseline num poll antes do load do hub (evita não notificar novos orçamentos). */
  const clearBadge = useCallback(() => {
    setBadgeCount(0);
  }, []);

  /** Chamado pelo hub com a aba Orçamentos visível — esvazia a fila e devolve os ids para o aro âmbar. */
  const consumePendingHubBudgetHighlights = useCallback((): { budgetId: string; kind: "created" | "edited" }[] => {
    const out: { budgetId: string; kind: "created" | "edited" }[] = [];
    pendingHubBudgetMetaRef.current.forEach((kind, budgetId) => {
      out.push({ budgetId, kind });
    });
    pendingHubBudgetMetaRef.current.clear();
    return out;
  }, []);

  return {
    badgeCount,
    clearBadge,
    ingestBaselineFromItems,
    refreshAggregateNow: pollFn,
    consumePendingHubBudgetHighlights,
  };
}
