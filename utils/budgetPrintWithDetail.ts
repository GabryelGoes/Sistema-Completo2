import { budgetLastActivityMs, type ServiceOrderDetail } from "../services/apiService";
import { budgetHasExplicitApprovalDecisions } from "./budgetItemDisplay";
import { formatLaborLabel } from "./workshopLaborFormat";
import { parsePatioCardTitle } from "./patioCardTitle";
import { printHtmlDocument } from "./printHtml";

/** Dados mínimos do orçamento para impressão (compatível com SavedBudget do Pátio). */
export type BudgetPrintBudget = {
  cardName: string;
  diagnosis: string;
  services: {
    description: string;
    approved?: boolean;
    labor_hours?: number | null;
    outsourced?: boolean;
  }[];
  parts: { description: string; quantity: string; approved?: boolean; fromStock?: boolean }[];
  observations: string;
  createdAt: string;
  updatedAt?: string | null;
};

type BudgetPrintOpts = { isModuleMode: boolean; mileageKm?: string | null };

type BudgetPrintContext = {
  customerName: string;
  vehicleName: string;
  plateOrModule: string;
  plateLabel: string;
  year: string;
  engine: string;
  osNumber: string;
  mileage: string;
  entryLabel: string;
  emissionLabel: string;
  cardName: string;
};

function esc(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");
}

function dash(value: string | null | undefined): string {
  const text = String(value ?? "").trim();
  return text || "—";
}

function formatDateTimeBr(iso: string | null | undefined): { date: string; time: string } {
  const raw = String(iso ?? "").trim();
  if (!raw) return { date: "—", time: "—" };
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return { date: "—", time: "—" };
  return {
    date: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }),
    time: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
  };
}

function vehicleLabel(brand: string, model: string): string {
  const b = brand === "—" ? "" : brand;
  const m = model === "—" ? "" : model;
  if (b && m) {
    if (m.toLocaleLowerCase("pt-BR").startsWith(b.toLocaleLowerCase("pt-BR"))) return m;
    return `${b} ${m}`;
  }
  return b || m || "—";
}

function laborCell(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(Number(hours))) return "—";
  return formatLaborLabel(Number(hours));
}

function itemStatus(approved: boolean | undefined): { label: string; cls: string } {
  if (approved === true) return { label: "Aprovado", cls: "sit-ok" };
  if (approved === false) return { label: "Reprovado", cls: "sit-no" };
  return { label: "Pendente", cls: "sit-wait" };
}

function countPhrase(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

function approvalSummaryText(
  approved: number,
  rejected: number,
  pending: number
): string {
  return `${countPhrase(approved, "item aprovado", "itens aprovados")} / ${countPhrase(rejected, "reprovado", "reprovados")} / ${countPhrase(pending, "pendente", "pendentes")}`;
}

function resolveContext(
  budget: BudgetPrintBudget,
  detail: ServiceOrderDetail | null,
  opts: BudgetPrintOpts
): BudgetPrintContext {
  const titleParts = parsePatioCardTitle(budget.cardName || "");
  const customerName = dash(detail?.customers?.name || titleParts.customer);
  const model = dash(detail?.vehicle_model || titleParts.vehicle);
  const brand = dash(detail?.vehicle_brand);
  const plateOrModule = opts.isModuleMode
    ? dash(detail?.module_identification || titleParts.plateOrModule)
    : dash(detail?.plate || titleParts.plateOrModule).toUpperCase();
  const entry = formatDateTimeBr(budget.createdAt);
  const activityMs = budgetLastActivityMs(budget);
  const emission = activityMs > 0 ? formatDateTimeBr(new Date(activityMs).toISOString()) : { date: "—", time: "—" };
  return {
    customerName,
    vehicleName: vehicleLabel(brand, model),
    plateOrModule,
    plateLabel: opts.isModuleMode ? "Módulo" : "Placa",
    year: dash(detail?.vehicle_year),
    engine: dash(detail?.vehicle_engine_info),
    osNumber: detail?.os_number != null ? String(detail.os_number) : "—",
    mileage: dash(opts.mileageKm || detail?.mileage_km),
    entryLabel: entry.date === "—" ? "—" : `${entry.date} às ${entry.time}`,
    emissionLabel: emission.date === "—" ? "—" : `${emission.date} · ${emission.time}`,
    cardName: budget.cardName || "",
  };
}

const BUDGET_PRINT_CSS = `
  @page { size: A4 portrait; margin: 13mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    background: #FFFFFF;
    color: #15273B;
    color-scheme: light;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    font-family: Inter, Arial, Helvetica, sans-serif;
    font-size: 10pt;
    line-height: 1.35;
    font-weight: 400;
  }
  .sheet { width: 184mm; max-width: 184mm; }
  .mast {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8mm;
  }
  .brand-name {
    font-size: 21pt;
    font-weight: 700;
    letter-spacing: 0.01em;
    line-height: 1.05;
  }
  .brand-rei { color: #15273B; }
  .brand-abs { color: #145783; }
  .brand-sub {
    margin-top: 0.6mm;
    font-size: 8.5pt;
    color: #465A6C;
    font-weight: 500;
  }
  .via-block { text-align: right; padding-top: 0.4mm; }
  .via-kicker {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #145783;
  }
  .via-os {
    margin-top: 0.8mm;
    font-size: 12.5pt;
    font-weight: 700;
    color: #15273B;
    line-height: 1.15;
  }
  .rule {
    border: 0;
    border-top: 1px solid #15273B;
    margin: 2.4mm 0 2.2mm;
  }
  .contact {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8mm;
    font-size: 8pt;
    line-height: 1.35;
    color: #465A6C;
  }
  .contact-right { text-align: right; white-space: nowrap; }
  .ident {
    margin-top: 3mm;
    padding-bottom: 2.2mm;
    border-bottom: 1px solid #C9D4DC;
  }
  .ident-row {
    display: grid;
    gap: 1.4mm 5mm;
  }
  .ident-row + .ident-row { margin-top: 2mm; }
  .ident-3 { grid-template-columns: 1.35fr 1.45fr 0.85fr; }
  .ident-4 { grid-template-columns: 1.35fr 0.9fr 1.15fr 0.7fr; }
  .lab {
    display: block;
    font-size: 7.4pt;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #465A6C;
    margin-bottom: 0.3mm;
  }
  .val {
    display: block;
    font-size: 10pt;
    font-weight: 600;
    color: #15273B;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .val-strong { font-weight: 700; }
  .sec {
    margin: 3.4mm 0 1.4mm;
    font-size: 11pt;
    font-weight: 700;
    color: #145783;
    line-height: 1.2;
    break-after: avoid;
    page-break-after: avoid;
  }
  .prose {
    font-size: 10pt;
    color: #15273B;
    line-height: 1.38;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  table.items {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  table.items th,
  table.items td {
    text-align: left;
    vertical-align: top;
    border: 0;
    border-bottom: 0.2mm solid #C9D4DC;
    font-weight: 500;
  }
  table.items th {
    font-size: 7.4pt;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #465A6C;
    border-bottom-color: #15273B;
  }
  table.items thead { display: table-header-group; }
  table.items tfoot { display: table-footer-group; }
  table.items tr { break-inside: avoid; page-break-inside: avoid; }
  table.items tr.allow-split { break-inside: auto; page-break-inside: auto; }
  .col-time, .col-qty, .col-sit { text-align: right; }
  .col-time { width: 22mm; }
  .col-qty { width: 18mm; }
  .col-sit { width: 24mm; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .desc { overflow-wrap: anywhere; word-break: break-word; }
  .outsourced-tag, .stock-tag {
    color: #465A6C;
    font-weight: 600;
    font-size: 8pt;
    letter-spacing: 0.02em;
  }
  .sit-ok { font-weight: 700; color: #15273B; }
  .sit-no, .sit-wait { font-weight: 500; color: #465A6C; }
  .summary {
    margin-top: 2.4mm;
    font-size: 9.5pt;
    font-weight: 600;
    color: #15273B;
  }
  .empty-note {
    margin-top: 3mm;
    font-size: 10pt;
    color: #15273B;
  }
  .tick {
    display: inline-block;
    width: 3.5mm;
    height: 3.5mm;
    border: 0.35mm solid #15273B;
    margin: 0.3mm 2mm 0 0;
    vertical-align: top;
    background: #FFFFFF;
  }
  .sign {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 8mm;
    margin-top: 6mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .sign-label {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #465A6C;
    margin-bottom: 1.6mm;
  }
  .sign-line {
    font-size: 10pt;
    color: #15273B;
    letter-spacing: 0.02em;
  }
  .sign-rule {
    margin-top: 7mm;
    border-top: 0.3mm solid #15273B;
    height: 0;
  }
  .doc-foot {
    display: flex;
    justify-content: space-between;
    gap: 6mm;
    margin-top: 4mm;
    padding-top: 1.6mm;
    border-top: 0.25mm solid #C9D4DC;
    font-size: 7.6pt;
    color: #465A6C;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  /* Repete com o thead e identifica a OS quando a tabela continua na página seguinte. */
  tr.cont-row { display: table-row; }
  .cont {
    display: table-cell;
    font-size: 7.4pt;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: #465A6C;
    text-transform: none;
    text-align: left;
    border-bottom: 0;
    padding-top: 0;
    padding-bottom: 0.5mm;
    white-space: nowrap;
  }
  table.items th.cont { overflow: visible; }
  html.density-2 .ident { margin-top: 2.2mm; padding-bottom: 1.6mm; }
  html.density-2 .ident-row + .ident-row { margin-top: 1.4mm; }
  html.density-2 .sec { margin: 2.4mm 0 1mm; }
  html.density-2 .rule { margin: 1.8mm 0 1.6mm; }
  html.density-2 table.items th,
  html.density-2 table.items td { padding-top: 0.7mm; padding-bottom: 0.7mm; }
  html.density-2 .summary { margin-top: 1.6mm; }
  html.density-2 .sign { margin-top: 3.4mm; }
  html.density-2 .sign-rule { margin-top: 5.5mm; }
  html.density-2 .doc-foot { margin-top: 2.6mm; padding-top: 1.2mm; }
  html.density-2 body, html.density-2 .prose, html.density-2 .val { line-height: 1.28; }
  html.density-3 body { font-size: 9pt; line-height: 1.26; }
  html.density-3 .brand-name { font-size: 17.5pt; }
  html.density-3 .via-os { font-size: 11pt; }
  html.density-3 .sec { font-size: 10pt; margin: 2mm 0 0.8mm; }
  html.density-3 .prose, html.density-3 .val, html.density-3 .sign-line { font-size: 9pt; }
  html.density-2 .ident-row + .ident-row { margin-top: 1.8mm; }
  html.density-3 .ident { margin-top: 1.8mm; padding-bottom: 1.6mm; }
  html.density-3 .ident-row + .ident-row { margin-top: 1.8mm; }
  html.density-3 .rule { margin: 1.5mm 0 1.3mm; }
  html.density-3 table.items th,
  html.density-3 table.items td { padding-top: 0.55mm; padding-bottom: 0.55mm; }
  html.density-3 .summary { margin-top: 1.3mm; font-size: 9pt; }
  html.density-3 .sign { margin-top: 2.8mm; }
  html.density-3 .sign-rule { margin-top: 5mm; }
  html.density-3 .doc-foot { margin-top: 2.2mm; }
  html.density-3 .empty-note { font-size: 9pt; }
  table.items th, table.items td { padding: 1.15mm 1.2mm 1.15mm 0; }
  table.items th:last-child, table.items td:last-child { padding-right: 0; }
  @media print {
    html, body { background: #FFFFFF !important; color: #15273B !important; }
    body { padding: 0; }
    .sheet { width: auto; max-width: none; }
  }
  @media screen {
    body { padding: 0; }
  }
`;

const BUDGET_PRINT_SCRIPT = `
(function () {
  window.__budgetPrintPending = true;
  function mm(n) {
    var probe = document.createElement("div");
    probe.style.cssText = "position:absolute;left:-9999px;top:0;width:1mm;height:" + n + "mm;";
    document.body.appendChild(probe);
    var px = probe.getBoundingClientRect().height;
    probe.remove();
    return px;
  }
  function usableHeight() {
    return mm(297 - 26);
  }
  function sheetHeight() {
    var sheet = document.querySelector(".sheet");
    if (!sheet) return document.documentElement.scrollHeight;
    return sheet.getBoundingClientRect().height;
  }
  function markLongRows() {
    var limit = usableHeight() - mm(18);
    var rows = document.querySelectorAll("table.items tbody tr");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.getBoundingClientRect().height > limit) row.classList.add("allow-split");
      else row.classList.remove("allow-split");
    }
  }
  function applyDensity() {
    var levels = ["density-1", "density-2", "density-3"];
    var maxH = usableHeight();
    var chosen = "density-3";
    for (var i = 0; i < levels.length; i++) {
      document.documentElement.className = levels[i];
      if (sheetHeight() <= maxH + 1) {
        chosen = levels[i];
        break;
      }
    }
    document.documentElement.className = chosen;
    markLongRows();
    var multi = sheetHeight() > maxH + 1;
    document.documentElement.setAttribute("data-budget-pages", multi ? "multi" : "1");
    document.documentElement.setAttribute("data-budget-density", chosen);
    window.__budgetPrintPending = false;
  }
  function run() {
    applyDensity();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : null;
    if (!fonts) return;
    fonts.then(function () {
      window.__budgetPrintPending = true;
      applyDensity();
    }).catch(function () {
      applyDensity();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
`;

function headerHtml(via: "cliente" | "mecanico", ctx: BudgetPrintContext): string {
  const viaLabel = via === "cliente" ? "VIA DO CLIENTE" : "VIA DO MECÂNICO";
  return `
    <header class="mast">
      <div>
        <div class="brand-name"><span class="brand-rei">REI DO </span><span class="brand-abs">ABS</span></div>
        <div class="brand-sub">Especialista em freios ABS</div>
      </div>
      <div class="via-block">
        <div class="via-kicker">${viaLabel}</div>
        <div class="via-os">Orçamento / OS ${esc(ctx.osNumber)}</div>
      </div>
    </header>
    <hr class="rule">
    <div class="contact">
      <div>
        <div>Avenida Tuiuti 4366, Conjunto João de Barro Itaparica - Maringá</div>
        <div>(44) 99929-4861 / (44) 3040-3931</div>
        <div>reidoabs@gmail.com</div>
      </div>
      <div class="contact-right">
        <div class="lab">Emissão</div>
        <div>${esc(ctx.emissionLabel)}</div>
      </div>
    </div>`;
}

function identHtml(ctx: BudgetPrintContext): string {
  return `
    <section class="ident">
      <div class="ident-row ident-3">
        <div><span class="lab">Cliente</span><span class="val val-strong">${esc(ctx.customerName)}</span></div>
        <div><span class="lab">Veículo</span><span class="val val-strong">${esc(ctx.vehicleName)}</span></div>
        <div><span class="lab">${esc(ctx.plateLabel)}</span><span class="val val-strong">${esc(ctx.plateOrModule)}</span></div>
      </div>
      <div class="ident-row ident-4">
        <div><span class="lab">Entrada</span><span class="val">${esc(ctx.entryLabel)}</span></div>
        <div><span class="lab">Quilometragem</span><span class="val">${esc(ctx.mileage)}</span></div>
        <div><span class="lab">Motor</span><span class="val">${esc(ctx.engine)}</span></div>
        <div><span class="lab">Ano</span><span class="val">${esc(ctx.year)}</span></div>
      </div>
    </section>`;
}

function footerHtml(via: "cliente" | "mecanico", ctx: BudgetPrintContext): string {
  const viaText = via === "cliente" ? "Via do cliente" : "Via do mecânico";
  return `
    <footer class="doc-foot">
      <div>REI DO ABS / OS ${esc(ctx.osNumber)} · ${esc(ctx.plateOrModule)}</div>
      <div>${esc(viaText)}</div>
    </footer>`;
}

function continuationHead(
  ctx: BudgetPrintContext,
  columns: string,
  widths: string[]
): string {
  const cols = widths.map((w) => (w ? `<col style="width:${w}">` : "<col>")).join("");
  const rest = Array.from({ length: Math.max(0, widths.length - 1) }, () => `<th class="cont"></th>`).join("");
  return `<colgroup>${cols}</colgroup>
  <thead>
    <tr class="cont-row"><th class="cont">REI DO ABS · OS ${esc(ctx.osNumber)} · ${esc(ctx.plateOrModule)}</th>${rest}</tr>
    <tr>${columns}</tr>
  </thead>`;
}

function wrapDocument(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR" class="density-1">
<head>
  <meta charset="UTF-8">
  <title>${esc(title)}</title>
  <style>${BUDGET_PRINT_CSS}</style>
  <script>window.__budgetPrintPending = true;</script>
</head>
<body>
  <div class="sheet">${body}</div>
  <script>${BUDGET_PRINT_SCRIPT}</script>
</body>
</html>`;
}

function serviceDescriptionHtml(description: string, outsourced?: boolean): string {
  const tag = outsourced ? `<span class="outsourced-tag">Terceirizado</span> ` : "";
  return `${tag}${esc(description)}`;
}

function partDescriptionHtml(description: string, fromStock?: boolean): string {
  const tag = fromStock ? `<span class="stock-tag">Estoque</span> ` : "";
  return `${tag}${esc(description)}`;
}

export function buildBudgetClientPrintHtml(
  budget: BudgetPrintBudget,
  detail: ServiceOrderDetail | null,
  opts: BudgetPrintOpts
): string {
  const ctx = resolveContext(budget, detail, opts);
  const hasApprovalDecision = budgetHasExplicitApprovalDecisions(budget.services, budget.parts);
  const approved =
    budget.services.filter((s) => s.approved === true).length +
    budget.parts.filter((p) => p.approved === true).length;
  const rejected =
    budget.services.filter((s) => s.approved === false).length +
    budget.parts.filter((p) => p.approved === false).length;
  const pending =
    budget.services.filter((s) => s.approved !== true && s.approved !== false).length +
    budget.parts.filter((p) => p.approved !== true && p.approved !== false).length;

  const diagnosis = String(budget.diagnosis ?? "").trim();
  const observations = String(budget.observations ?? "").trim();

  const serviceCols = hasApprovalDecision
    ? `<th>Serviços</th><th class="col-time">Tempo</th><th class="col-sit">Situação</th>`
    : `<th>Serviços</th><th class="col-time">Tempo</th>`;
  const partCols = hasApprovalDecision
    ? `<th>Peças</th><th class="col-qty">Qtd.</th><th class="col-sit">Situação</th>`
    : `<th>Peças</th><th class="col-qty">Qtd.</th>`;

  const servicesHtml =
    budget.services.length > 0
      ? `<h2 class="sec">Serviços</h2>
        <table class="items">
          ${continuationHead(ctx, serviceCols, hasApprovalDecision ? ["", "22mm", "28mm"] : ["", "22mm"])}
          <tbody>
            ${budget.services
              .map((s) => {
                const status = itemStatus(s.approved);
                const sit = hasApprovalDecision
                  ? `<td class="num ${status.cls}">${esc(status.label)}</td>`
                  : "";
                return `<tr><td class="desc">${serviceDescriptionHtml(s.description, s.outsourced)}</td><td class="num">${esc(laborCell(s.labor_hours))}</td>${sit}</tr>`;
              })
              .join("")}
          </tbody>
        </table>`
      : "";

  const partsHtml =
    budget.parts.length > 0
      ? `<h2 class="sec">Peças</h2>
        <table class="items">
          ${continuationHead(ctx, partCols, hasApprovalDecision ? ["", "18mm", "28mm"] : ["", "18mm"])}
          <tbody>
            ${budget.parts
              .map((p) => {
                const status = itemStatus(p.approved);
                const sit = hasApprovalDecision
                  ? `<td class="num ${status.cls}">${esc(status.label)}</td>`
                  : "";
                return `<tr><td class="desc">${partDescriptionHtml(p.description, p.fromStock)}</td><td class="num">${esc(p.quantity || "—")}</td>${sit}</tr>`;
              })
              .join("")}
          </tbody>
        </table>`
      : "";

  const body = `
    ${headerHtml("cliente", ctx)}
    ${identHtml(ctx)}
    ${diagnosis ? `<h2 class="sec">Diagnóstico</h2><div class="prose">${esc(diagnosis)}</div>` : ""}
    ${servicesHtml}
    ${partsHtml}
    ${
      hasApprovalDecision
        ? `<p class="summary">${esc(approvalSummaryText(approved, rejected, pending))}</p>`
        : ""
    }
    ${observations ? `<h2 class="sec">Observações</h2><div class="prose">${esc(observations)}</div>` : ""}
    ${footerHtml("cliente", ctx)}
  `;

  return wrapDocument(`Orçamento - ${ctx.cardName}`, body);
}

export function buildBudgetMechanicPrintHtml(
  budget: BudgetPrintBudget,
  detail: ServiceOrderDetail | null,
  opts: BudgetPrintOpts
): string {
  const ctx = resolveContext(budget, detail, opts);
  const approvedServices = budget.services.filter((s) => s.approved === true);
  const approvedParts = budget.parts.filter((p) => p.approved === true);

  const servicesHtml =
    approvedServices.length > 0
      ? `<h2 class="sec">Serviços aprovados</h2>
        <table class="items">
          ${continuationHead(ctx, `<th>Descrição</th><th class="col-time">Tempo</th>`, ["", "22mm"])}
          <tbody>
            ${approvedServices
              .map(
                (s) =>
                  `<tr><td class="desc"><span class="tick" aria-hidden="true"></span>${serviceDescriptionHtml(s.description, s.outsourced)}</td><td class="num">${esc(laborCell(s.labor_hours))}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : "";

  const partsHtml =
    approvedParts.length > 0
      ? `<h2 class="sec">Peças aprovadas</h2>
        <table class="items">
          ${continuationHead(ctx, `<th>Descrição</th><th class="col-qty">Qtd.</th>`, ["", "18mm"])}
          <tbody>
            ${approvedParts
              .map(
                (p) =>
                  `<tr><td class="desc"><span class="tick" aria-hidden="true"></span>${partDescriptionHtml(p.description, p.fromStock)}</td><td class="num">${esc(p.quantity || "—")}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : "";

  const emptyHtml =
    approvedServices.length === 0 && approvedParts.length === 0
      ? `<p class="empty-note">Nenhum item aprovado neste orçamento.</p>`
      : "";

  const body = `
    ${headerHtml("mecanico", ctx)}
    ${identHtml(ctx)}
    ${servicesHtml}
    ${partsHtml}
    ${emptyHtml}
    <section class="sign">
      <div>
        <div class="sign-label">Data do teste</div>
        <div class="sign-line">____/____/______ às ____:____</div>
      </div>
      <div>
        <div class="sign-label">Assinatura do responsável</div>
        <div class="sign-rule"></div>
      </div>
    </section>
    ${footerHtml("mecanico", ctx)}
  `;

  return wrapDocument(`Via mecânico - ${ctx.cardName}`, body);
}

export function printBudgetWithDetail(
  budget: BudgetPrintBudget,
  detail: ServiceOrderDetail | null,
  opts: BudgetPrintOpts
): void {
  printHtmlDocument(buildBudgetClientPrintHtml(budget, detail, opts));
}

export function printBudgetMechanicWithDetail(
  budget: BudgetPrintBudget,
  detail: ServiceOrderDetail | null,
  opts: BudgetPrintOpts
): void {
  printHtmlDocument(buildBudgetMechanicPrintHtml(budget, detail, opts));
}
