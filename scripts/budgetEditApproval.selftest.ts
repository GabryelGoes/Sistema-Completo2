/**
 * Selftest: edição de orçamento só mantém aprovação em item inalterado.
 * npm run test:budget-edit-approval
 */
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  budgetItemsUnchangedInOrder,
  retainBudgetApprovalsAfterEdit,
} from "../utils/budgetEditApproval.js";

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    passed += 1;
    console.log(`  OK  ${msg}`);
  } else {
    failed += 1;
    console.error(`  FAIL ${msg}`);
  }
}

const prevServices = [
  {
    line_id: "svc-a",
    description: "Troca de pastilha",
    labor_hours: 1.5,
    outsourced: false,
    suggested_value: 180,
    approved: true,
  },
  {
    line_id: "svc-b",
    description: "Sangria",
    labor_hours: 0.5,
    outsourced: true,
    approved: false,
  },
];

const prevParts = [
  {
    description: "Pastilha",
    quantity: "2",
    fromStock: true,
    workshopPartId: "peca-1",
    approved: true,
  },
  { description: "Fluido", quantity: "1", approved: false },
];

console.log("budgetEditApproval selftest\n");

console.log("1) Item inalterado mantém a decisão");
{
  const kept = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: prevServices.map((item) => ({ ...item, approved: true })),
      parts: prevParts.map((item) => ({ ...item })),
    }
  );
  assert(kept.services[0]?.approved === true, "serviço aprovado inalterado continua aprovado");
  assert(kept.services[1]?.approved === false, "serviço reprovado inalterado continua reprovado");
  assert(kept.parts[0]?.approved === true, "peça aprovada inalterada continua aprovada");
  assert(kept.parts[1]?.approved === false, "peça reprovada inalterada continua reprovada");
}

console.log("\n2) Campo alterado volta a pendente");
{
  const edited = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: [
        { ...prevServices[0], description: "Troca de pastilha dianteira", approved: true },
        { ...prevServices[1], labor_hours: 1, approved: false },
      ],
      parts: [
        { ...prevParts[0], quantity: "4", approved: true },
        { ...prevParts[1], description: "Fluido DOT 4", approved: false },
      ],
    }
  );
  assert(!("approved" in (edited.services[0] ?? {})), "descrição do serviço limpa aprovação");
  assert(!("approved" in (edited.services[1] ?? {})), "tempo do serviço limpa reprovação");
  assert(!("approved" in (edited.parts[0] ?? {})), "quantidade da peça limpa aprovação");
  assert(!("approved" in (edited.parts[1] ?? {})), "descrição da peça limpa reprovação");
}

console.log("\n3) Preço, terceirizado e estoque");
{
  const edited = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: [
        { ...prevServices[0], suggested_value: 220, approved: true },
        { ...prevServices[1], outsourced: false, approved: false },
      ],
      parts: [
        { ...prevParts[0], fromStock: false, workshopPartId: undefined, approved: true },
        { ...prevParts[1] },
      ],
    }
  );
  assert(!("approved" in (edited.services[0] ?? {})), "preço do serviço limpa aprovação");
  assert(!("approved" in (edited.services[1] ?? {})), "terceirizado limpa reprovação");
  assert(!("approved" in (edited.parts[0] ?? {})), "saída do estoque limpa aprovação");
  assert(edited.parts[1]?.approved === false, "peça não alterada mantém reprovação");
}

console.log("\n4) Linha nova, removida e reordenada");
{
  const mixed = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: [
        { description: "Serviço novo", labor_hours: 1, approved: true },
        { ...prevServices[1] },
        { ...prevServices[0] },
      ],
      parts: [{ ...prevParts[0] }],
    }
  );
  assert(!("approved" in (mixed.services[0] ?? {})), "serviço novo fica pendente");
  assert(mixed.services[1]?.approved === false, "reordenar mantém reprovação da linha intacta");
  assert(mixed.services[2]?.approved === true, "reordenar mantém aprovação da linha intacta");
  assert(mixed.parts.length === 1 && mixed.parts[0]?.approved === true, "peça removida sai da lista");
}

console.log("\n5) Metadado omitido no envio não conta como edição");
{
  const reduced = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: [
        { description: "Troca de pastilha", labor_hours: 1.5, outsourced: false, approved: true },
        { description: "Sangria", labor_hours: 0.5, outsourced: true, approved: false },
      ],
      parts: [
        { description: "Pastilha", quantity: "2", fromStock: true, workshopPartId: "peca-1" },
        { description: "Fluido", quantity: "1" },
      ],
    }
  );
  assert(reduced.services[0]?.approved === true, "envio sem preço/line_id mantém aprovação");
  assert(reduced.services[1]?.approved === false, "envio reduzido mantém reprovação");
  assert(
    budgetItemsUnchangedInOrder(prevServices, prevParts, reduced.services, reduced.parts),
    "conteúdo reduzido equivalente continua na mesma ordem"
  );
}

console.log("\n6) line_id editado não herda aprovação");
{
  const edited = retainBudgetApprovalsAfterEdit(
    { services: prevServices, parts: prevParts },
    {
      services: [{ ...prevServices[0], labor_hours: 3, approved: true }, { ...prevServices[1] }],
      parts: prevParts,
    }
  );
  assert(!("approved" in (edited.services[0] ?? {})), "mesma line_id com tempo novo fica pendente");
  assert(edited.services[1]?.approved === false, "outra linha intacta permanece");
}

type Row = Record<string, unknown>;

function matchesFilter(row: Row, key: string, raw: string): boolean {
  const value = row[key];
  const text = value == null ? "" : String(value);
  if (raw.startsWith("eq.")) return text === raw.slice(3);
  if (raw === "is.null") return value == null || text === "";
  return false;
}

async function startMock(tables: Record<string, Row[]>): Promise<{ server: http.Server; url: string }> {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const table = decodeURIComponent(url.pathname.replace(/^\/rest\/v1\//, "").replace(/\/$/, ""));
      if (table.startsWith("rpc/")) {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ code: "PGRST202", message: "function does not exist" }));
        return;
      }
      if (!tables[table]) tables[table] = [];
      const select = url.searchParams.get("select") || "";
      const skip = new Set(["select", "on_conflict", "columns", "limit", "order", "offset"]);
      const filters: Array<[string, string]> = [];
      url.searchParams.forEach((value, key) => {
        if (!skip.has(key)) filters.push([key, value]);
      });
      const matches = (row: Row) => filters.every(([key, raw]) => matchesFilter(row, key, raw));
      const project = (row: Row): Row => {
        if (!select || select === "*") return { ...row };
        const out: Row = {};
        for (const col of select.split(",").map((item) => item.trim())) {
          if (!col || col.includes("(")) continue;
          out[col] = row[col] ?? null;
        }
        return out;
      };
      const wantsObject = String(req.headers.accept || "").includes("application/vnd.pgrst.object+json");
      if (req.method === "GET" || req.method === "HEAD") {
        const rows = tables[table].filter(matches).map(project);
        if (wantsObject) {
          if (rows.length !== 1) {
            res.writeHead(406, { "content-type": "application/json" });
            res.end(JSON.stringify({ code: "PGRST116", message: "JSON object requested" }));
            return;
          }
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify(rows[0]));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(rows));
        return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = raw ? (JSON.parse(raw) as Row) : {};
      if (req.method === "POST") {
        const incoming = (Array.isArray(body) ? body : [body]) as Row[];
        const stored = incoming.map((row) => {
          const created = { id: crypto.randomUUID(), ...row };
          tables[table].push(created);
          return project(created);
        });
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify(wantsObject ? stored[0] ?? {} : stored));
        return;
      }
      if (req.method === "PATCH") {
        const found = tables[table].filter(matches);
        for (const row of found) Object.assign(row, body);
        const projected = found.map(project);
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(wantsObject ? projected[0] ?? {} : projected));
        return;
      }
      res.writeHead(405).end();
    } catch {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ message: "mock" }));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

async function runApiChecks() {
  console.log("\n7) PUT da API ignora flag antiga em item editado");
  const workshop = "11111111-1111-4111-8111-111111111111";
  const orderId = "33333333-3333-4333-8333-333333333331";
  const budgetId = "b-edit-approval";
  const stamp = "2026-11-15T12:00:00.000Z";
  const tables: Record<string, Row[]> = {
    workshop_settings: [],
    service_orders: [
      {
        id: orderId,
        workshop_id: workshop,
        status: "AGUARDANDO_APROVACAO",
        plate: "ABC1D23",
        vehicle_model: "Gol",
        assigned_technician: null,
        order_type: "vehicle",
        customers: { name: "Cliente" },
      },
    ],
    budgets: [
      {
        id: budgetId,
        workshop_id: workshop,
        service_order_id: orderId,
        card_name: "Cartão ABS",
        diagnosis: "Diagnóstico",
        observations: "Obs",
        services: [
          { description: "Troca de pastilha", labor_hours: 1.5, outsourced: false, approved: true },
          { description: "Sangria", labor_hours: 0.5, outsourced: false, approved: true },
        ],
        parts: [{ description: "Pastilha", quantity: "2", approved: true }],
        created_at: stamp,
        updated_at: stamp,
        verified_at: null,
        verified_by_name: null,
      },
    ],
    notifications: [],
    workshop_device_sessions: [],
    workshop_system_users: [],
    workshop_parts: [],
  };
  const mock = await startMock(tables);
  process.env.SUPABASE_URL = mock.url;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "homolog-service-role-ficticio";
  process.env.WORKSHOP_ID = workshop;
  process.env.SESSION_SECRET = "homolog-session-budget-edit-approval";
  process.env.HOMOLOGATION_MODE = "true";
  process.env.ADMIN_PASSWORD = "admin-ficticio-edit-approval";
  process.env.NODE_ENV = "development";
  process.env.RDA_INTELLIGENCE_ENABLED = "false";

  const { createApiApp } = await import("../apiApp.ts");
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const login = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-device-id": "aparelho-edit-approval" },
      body: JSON.stringify({
        username: "Gerência",
        password: "admin-ficticio-edit-approval",
        deviceId: "aparelho-edit-approval",
      }),
    });
    const loginJson = (await login.json().catch(() => ({}))) as { token?: string };
    assert(login.status === 200 && typeof loginJson.token === "string", "login da Gerência no mock");

    const put = await fetch(`${base}/api/service-orders/${orderId}/budgets/${budgetId}`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${loginJson.token}`,
        "x-device-id": "aparelho-edit-approval",
      },
      body: JSON.stringify({
        cardName: "Cartão ABS",
        diagnosis: "Diagnóstico",
        observations: "Obs",
        services: [
          { description: "Troca de pastilha", labor_hours: 1.5, outsourced: false, approved: true },
          { description: "Sangria completa", labor_hours: 0.5, outsourced: false, approved: true },
        ],
        parts: [
          { description: "Pastilha", quantity: "2", approved: true },
          { description: "Fluido", quantity: "1", approved: true },
        ],
      }),
    });
    const saved = tables.budgets[0];
    const services = (saved.services as Row[]) ?? [];
    const parts = (saved.parts as Row[]) ?? [];
    assert(put.status === 200, `PUT de edição responde 200 (${put.status})`);
    assert(services[0]?.approved === true, "serviço inalterado continua aprovado no banco");
    assert(!("approved" in (services[1] ?? {})), "serviço editado perde aprovação mesmo com flag reenviada");
    assert(parts[0]?.approved === true, "peça inalterada continua aprovada no banco");
    assert(!("approved" in (parts[1] ?? {})), "peça nova não nasce aprovada");

    const approve = await fetch(`${base}/api/service-orders/${orderId}/budgets/${budgetId}`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${loginJson.token}`,
        "x-device-id": "aparelho-edit-approval",
      },
      body: JSON.stringify({
        cardName: "Cartão ABS",
        diagnosis: "Diagnóstico",
        observations: "Obs",
        services: [
          { description: "Troca de pastilha", labor_hours: 1.5, outsourced: false, approved: false },
          { description: "Sangria completa", labor_hours: 0.5, outsourced: false, approved: true },
        ],
        parts: [
          { description: "Pastilha", quantity: "2", approved: true },
          { description: "Fluido", quantity: "1", approved: false },
        ],
      }),
    });
    const after = tables.budgets[0];
    const afterServices = (after.services as Row[]) ?? [];
    assert(approve.status === 200, `PUT só de aprovação responde 200 (${approve.status})`);
    assert(afterServices[0]?.approved === false, "aprovação posterior ainda grava a flag");
    assert(afterServices[1]?.approved === true, "item antes pendente pode ser aprovado depois");
  } finally {
    server.close();
    mock.server.close();
  }
}

await runApiChecks();

console.log(`\n${passed} ok, ${failed} falhas`);
if (failed > 0) process.exit(1);
