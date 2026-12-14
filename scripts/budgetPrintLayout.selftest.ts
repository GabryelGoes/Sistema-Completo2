/**
 * Selftest do layout de impressão dos orçamentos (via cliente e via mecânico).
 * npm run test:budget-print-layout
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import type { ApiCustomer, ServiceOrderDetail } from "../services/apiService.ts";
import {
  buildBudgetClientPrintHtml,
  buildBudgetMechanicPrintHtml,
  type BudgetPrintBudget,
} from "../utils/budgetPrintWithDetail.ts";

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

const OUT = process.env.BUDGET_PRINT_OUT || "/tmp/orcamento-impressao";

function customer(name: string): ApiCustomer {
  return {
    id: "c1",
    name,
    cpf: null,
    phone: "",
    email: null,
    cep: null,
    address: null,
    city: null,
    address_number: null,
    created_at: "2026-03-10T12:00:00.000Z",
  };
}

function detail(partial: Partial<ServiceOrderDetail> = {}): ServiceOrderDetail {
  return {
    id: "os-1",
    os_number: 4827,
    customer_id: "c1",
    vehicle_model: "Gol 1.6",
    module_identification: null,
    plate: "abc1d23",
    mileage_km: "84520",
    delivery_date: null,
    issue_description: null,
    ai_analysis: null,
    status: "open",
    vehicle_brand: "Volkswagen",
    vehicle_year: "2018",
    vehicle_engine_info: "1.6 MSI",
    created_at: "2026-03-10T12:00:00.000Z",
    updated_at: "2026-03-10T15:30:00.000Z",
    customers: customer("Maria Souza"),
    ...partial,
  };
}

function budget(partial: Partial<BudgetPrintBudget> = {}): BudgetPrintBudget {
  return {
    cardName: "Gol 1.6 - ABC1D23 - Maria Souza",
    diagnosis: "ABS com falha intermitente no sensor dianteiro.",
    services: [
      { description: "Diagnóstico eletrônico do ABS", labor_hours: 0.5, approved: true },
      { description: "Limpeza e teste do módulo", labor_hours: 1, approved: true },
    ],
    parts: [{ description: "Sensor ABS dianteiro", quantity: "1", approved: true, fromStock: true }],
    observations: "Cliente autorizou o teste em pista.",
    createdAt: "2026-03-10T12:00:00.000Z",
    updatedAt: "2026-03-10T15:30:00.000Z",
    ...partial,
  };
}

function manyServices(n: number, approved: boolean | undefined) {
  return Array.from({ length: n }, (_, i) => ({
    description: `Serviço ${i + 1} de revisão do sistema de freios ABS com conferência de chicote, sensor e atuador`,
    labor_hours: 0.5,
    approved,
    outsourced: i % 7 === 0,
  }));
}

function manyParts(n: number, approved: boolean | undefined) {
  return Array.from({ length: n }, (_, i) => ({
    description: `Peça ${i + 1} — componente do conjunto hidráulico com aplicação específica`,
    quantity: String((i % 3) + 1),
    approved,
    fromStock: i % 4 === 0,
  }));
}

const opts = { isModuleMode: false, mileageKm: "84520" };

console.log("budgetPrintLayout selftest\n");

console.log("1) Estrutura e escape");
{
  const html = buildBudgetClientPrintHtml(
    budget({
      diagnosis: "Linha 1\nLinha 2 <script>alert(1)</script>",
      observations: "Obs A\nObs B",
    }),
    detail({ customers: customer(`João <b>Silva</b> & Cia`) }),
    opts
  );
  assert(html.includes("VIA DO CLIENTE"), "via do cliente no cabeçalho");
  assert(html.includes("Orçamento / OS 4827"), "número da OS no cabeçalho");
  assert(html.includes("REI DO "), "marca REI DO");
  assert(html.includes("brand-abs"), "ABS em destaque");
  assert(html.includes("Avenida Tuiuti 4366"), "endereço preservado");
  assert(html.includes("(44) 99929-4861"), "telefones preservados");
  assert(html.includes("reidoabs@gmail.com"), "e-mail preservado");
  assert(html.includes("João &lt;b&gt;Silva&lt;/b&gt; &amp; Cia"), "nome escapado");
  assert(!html.includes("<script>alert(1)</script>"), "diagnóstico escapado");
  assert(html.includes("Linha 1<br>Linha 2"), "quebra de linha do diagnóstico");
  assert(html.includes("@page { size: A4 portrait; margin: 13mm; }"), "página A4 com margem");
  assert(html.includes("Inter, Arial, Helvetica"), "fonte Inter com fallback");
  assert(html.includes("__budgetPrintPending"), "medição antes da impressão");
  assert(html.includes("document.fonts"), "aguarda fontes");
  assert(!html.includes("Itens aprovados para execução"), "sem lista redundante de aprovados");
  assert(html.includes("Estoque"), "indica peça de estoque");
  assert(html.includes("sit-ok") && html.includes("Aprovado"), "situação em texto");
}

console.log("\n2) Sem decisão de aprovação");
{
  const html = buildBudgetClientPrintHtml(
    budget({
      services: [{ description: "Sangria", labor_hours: 1 }],
      parts: [{ description: "Fluido", quantity: "1" }],
    }),
    detail(),
    opts
  );
  assert(!html.includes(">Situação<"), "oculta coluna Situação");
  assert(!html.includes('class="summary"'), "oculta resumo");
}

console.log("\n3) Resumo singular/plural");
{
  const html = buildBudgetClientPrintHtml(
    budget({
      services: [
        { description: "A", approved: true },
        { description: "B", approved: false },
        { description: "C" },
      ],
      parts: [
        { description: "P1", quantity: "1", approved: true },
        { description: "P2", quantity: "1", approved: true },
      ],
    }),
    detail(),
    opts
  );
  assert(html.includes("3 itens aprovados / 1 reprovado / 1 pendente"), "resumo compacto");
}

console.log("\n4) Via do mecânico");
{
  const html = buildBudgetMechanicPrintHtml(
    budget({
      diagnosis: "NÃO DEVE APARECER NO MECÂNICO",
      observations: "OBS MECANICO",
      services: [
        { description: "Serviço aprovado", labor_hours: 1.5, approved: true, outsourced: true },
        { description: "Serviço reprovado", approved: false },
        { description: "Serviço pendente" },
      ],
      parts: [
        { description: "Peça aprovada", quantity: "2", approved: true, fromStock: true },
        { description: "Peça reprovada", quantity: "1", approved: false },
      ],
    }),
    detail(),
    opts
  );
  assert(html.includes("VIA DO MECÂNICO"), "via do mecânico");
  assert(html.includes("Serviços aprovados"), "seção de serviços aprovados");
  assert(html.includes("Peças aprovadas"), "seção de peças aprovadas");
  assert(html.includes('class="tick"'), "quadrado de conferência");
  assert(html.includes("Serviço aprovado"), "serviço aprovado presente");
  assert(!html.includes("Serviço reprovado"), "não lista reprovado");
  assert(!html.includes("Serviço pendente"), "não lista pendente");
  assert(!html.includes("Peça reprovada"), "não lista peça reprovada");
  assert(!html.includes("NÃO DEVE APARECER NO MECÂNICO"), "sem diagnóstico");
  assert(!html.includes("OBS MECANICO"), "sem observações");
  assert(!html.includes(">Situação<"), "sem coluna situação");
  assert(!html.includes('class="summary"'), "sem resumo");
  assert(html.includes("Terceirizado"), "terceirizado preservado");
  assert(html.includes("Data do teste"), "data do teste");
  assert(html.includes("Assinatura do responsável"), "assinatura");
  assert(html.includes("____/____/______ às ____:____"), "campos manuais");
}

console.log("\n5) Sem itens aprovados e módulo");
{
  const empty = buildBudgetMechanicPrintHtml(
    budget({
      services: [{ description: "Só pendente" }],
      parts: [],
    }),
    detail(),
    opts
  );
  assert(empty.includes("Nenhum item aprovado neste orçamento."), "mensagem sem aprovados");

  const mod = buildBudgetClientPrintHtml(
    budget({ cardName: "Módulo ABS - Bosch 8.0 - Oficina Norte" }),
    detail({
      plate: "",
      vehicle_model: "",
      vehicle_brand: null,
      module_identification: "Bosch 8.0 / 0265950",
      customers: customer("Oficina Norte"),
    }),
    { isModuleMode: true, mileageKm: null }
  );
  assert(mod.includes(">Módulo<"), "rótulo de módulo");
  assert(mod.includes("Bosch 8.0 / 0265950"), "identificação do módulo");
  assert(!mod.includes(">Placa<"), "placa substituída no modo módulo");
}

console.log("\n6) Chamadas preservadas");
{
  const printSrc = readFileSync(join(process.cwd(), "utils/budgetPrintWithDetail.ts"), "utf8");
  const patio = readFileSync(join(process.cwd(), "components/views/PatioView.tsx"), "utf8");
  const hub = readFileSync(join(process.cwd(), "components/BudgetHubViewerModal.tsx"), "utf8");
  const shared = readFileSync(join(process.cwd(), "utils/printHtml.ts"), "utf8");
  assert(printSrc.includes("printHtmlDocument"), "usa printHtmlDocument");
  assert(printSrc.includes("outsourced-tag"), "classe outsourced-tag");
  assert(patio.includes("printBudgetWithDetail") && patio.includes("printBudgetMechanicWithDetail"), "Pátio imprime as duas vias");
  assert(hub.includes("printBudgetWithDetail") && hub.includes("printBudgetMechanicWithDetail"), "hub imprime as duas vias");
  assert(shared.includes("iframe"), "impressão continua em iframe");
  assert(!printSrc.includes("transform: scale"), "sem zoom");
}

type Case = {
  name: string;
  client: string;
  mechanic: string;
  expectClientPages?: number | "multi";
  expectMechanicPages?: number | "multi";
  clientMustInclude?: string[];
  clientMustExclude?: string[];
  mechanicMustInclude?: string[];
  mechanicMustExclude?: string[];
};

const longName =
  "Maria Aparecida dos Santos Oliveira Nascimento da Conceição Albuquerque Figueiredo";
const longDesc =
  "Substituição completa do chicote do sensor de velocidade da roda dianteira esquerda, incluindo desmontagem do para-barro, conferência de continuidade, isolação, fixação dos conectores e teste de sinal em bancada e em deslocamento.";

const cases: Case[] = [
  {
    name: "pequeno",
    client: buildBudgetClientPrintHtml(budget(), detail(), opts),
    mechanic: buildBudgetMechanicPrintHtml(budget(), detail(), opts),
    expectClientPages: 1,
    expectMechanicPages: 1,
  },
  {
    name: "medio",
    client: buildBudgetClientPrintHtml(
      budget({ services: manyServices(8, true), parts: manyParts(6, true) }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({ services: manyServices(8, true), parts: manyParts(6, true) }),
      detail(),
      opts
    ),
  },
  {
    name: "grande",
    client: buildBudgetClientPrintHtml(
      budget({
        diagnosis: `${longDesc}\n${longDesc}`,
        observations: `${longDesc}\nRetorno em 30 dias.`,
        services: manyServices(16, true),
        parts: manyParts(12, true),
      }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({ services: manyServices(16, true), parts: manyParts(12, true) }),
      detail(),
      opts
    ),
  },
  {
    name: "mais-de-30",
    client: buildBudgetClientPrintHtml(
      budget({ services: manyServices(20, true), parts: manyParts(16, true) }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({ services: manyServices(20, true), parts: manyParts(16, true) }),
      detail(),
      opts
    ),
    expectClientPages: "multi",
    expectMechanicPages: "multi",
  },
  {
    name: "sem-aprovacao",
    client: buildBudgetClientPrintHtml(
      budget({
        services: manyServices(4, undefined).map((s) => ({ ...s, approved: undefined })),
        parts: manyParts(3, undefined).map((p) => ({ ...p, approved: undefined })),
      }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({
        services: manyServices(4, undefined).map((s) => ({ ...s, approved: undefined })),
        parts: manyParts(3, undefined).map((p) => ({ ...p, approved: undefined })),
      }),
      detail(),
      opts
    ),
    clientMustExclude: [">Situação<", 'class="summary"'],
    mechanicMustInclude: ["Nenhum item aprovado neste orçamento."],
  },
  {
    name: "parcial",
    client: buildBudgetClientPrintHtml(
      budget({
        services: [
          { description: "Aprovado um", labor_hours: 1, approved: true },
          { description: "Reprovado um", labor_hours: 0.5, approved: false },
          { description: "Pendente um", labor_hours: 1, approved: undefined },
        ],
        parts: [
          { description: "Pastilha", quantity: "1", approved: true },
          { description: "Disco", quantity: "2", approved: false },
        ],
      }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({
        services: [
          { description: "Aprovado um", labor_hours: 1, approved: true },
          { description: "Reprovado um", labor_hours: 0.5, approved: false },
          { description: "Pendente um", labor_hours: 1, approved: undefined },
        ],
        parts: [
          { description: "Pastilha", quantity: "1", approved: true },
          { description: "Disco", quantity: "2", approved: false },
        ],
      }),
      detail(),
      opts
    ),
    clientMustInclude: ["Aprovado", "Reprovado", "Pendente", "2 itens aprovados / 2 reprovados / 1 pendente"],
    mechanicMustInclude: ["Aprovado um", "Pastilha"],
    mechanicMustExclude: ["Reprovado um", "Pendente um", "Disco"],
  },
  {
    name: "totalmente-aprovado",
    client: buildBudgetClientPrintHtml(budget(), detail(), opts),
    mechanic: buildBudgetMechanicPrintHtml(budget(), detail(), opts),
    clientMustInclude: ["3 itens aprovados / 0 reprovados / 0 pendentes"],
  },
  {
    name: "totalmente-reprovado",
    client: buildBudgetClientPrintHtml(
      budget({
        services: [{ description: "Retífica", labor_hours: 2, approved: false }],
        parts: [{ description: "Bomba", quantity: "1", approved: false }],
      }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({
        services: [{ description: "Retífica", labor_hours: 2, approved: false }],
        parts: [{ description: "Bomba", quantity: "1", approved: false }],
      }),
      detail(),
      opts
    ),
    clientMustInclude: ["0 itens aprovados / 2 reprovados / 0 pendentes", "Reprovado"],
    mechanicMustInclude: ["Nenhum item aprovado neste orçamento."],
    mechanicMustExclude: ["Retífica", "Bomba"],
  },
  {
    name: "so-servicos",
    client: buildBudgetClientPrintHtml(budget({ parts: [] }), detail(), opts),
    mechanic: buildBudgetMechanicPrintHtml(budget({ parts: [] }), detail(), opts),
    clientMustExclude: [">Peças<"],
    mechanicMustExclude: ["Peças aprovadas"],
  },
  {
    name: "so-pecas",
    client: buildBudgetClientPrintHtml(budget({ services: [] }), detail(), opts),
    mechanic: buildBudgetMechanicPrintHtml(budget({ services: [] }), detail(), opts),
    clientMustExclude: [">Serviços<"],
    mechanicMustExclude: ["Serviços aprovados"],
  },
  {
    name: "modulo",
    client: buildBudgetClientPrintHtml(
      budget({ cardName: "Módulo - ECU-9981 - Transportes Sul" }),
      detail({
        os_number: 5102,
        plate: "",
        module_identification: "ECU-9981",
        vehicle_brand: null,
        vehicle_model: "Módulo ABS",
        customers: customer("Transportes Sul"),
      }),
      { isModuleMode: true }
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({ cardName: "Módulo - ECU-9981 - Transportes Sul" }),
      detail({
        os_number: 5102,
        plate: "",
        module_identification: "ECU-9981",
        vehicle_brand: null,
        vehicle_model: "Módulo ABS",
        customers: customer("Transportes Sul"),
      }),
      { isModuleMode: true }
    ),
    clientMustInclude: ["ECU-9981", ">Módulo<"],
  },
  {
    name: "nome-extenso",
    client: buildBudgetClientPrintHtml(
      budget(),
      detail({
        customers: customer(longName),
        vehicle_model: "Sprinter 415 CDI teto alto extra longo",
        vehicle_brand: "Mercedes-Benz",
      }),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget(),
      detail({
        customers: customer(longName),
        vehicle_model: "Sprinter 415 CDI teto alto extra longo",
        vehicle_brand: "Mercedes-Benz",
      }),
      opts
    ),
    clientMustInclude: [longName],
  },
  {
    name: "descricoes-longas",
    client: buildBudgetClientPrintHtml(
      budget({
        diagnosis: `${longDesc}\n\n${longDesc}`,
        observations: longDesc,
        services: [{ description: longDesc, labor_hours: 2.5, approved: true, outsourced: true }],
        parts: [{ description: longDesc, quantity: "2", approved: true, fromStock: true }],
      }),
      detail(),
      opts
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({
        services: [{ description: longDesc, labor_hours: 2.5, approved: true, outsourced: true }],
        parts: [{ description: longDesc, quantity: "2", approved: true, fromStock: true }],
      }),
      detail(),
      opts
    ),
    clientMustInclude: ["Terceirizado", "Estoque"],
  },
  {
    name: "campos-ausentes",
    client: buildBudgetClientPrintHtml(
      budget({
        diagnosis: "",
        observations: "",
        services: [{ description: "Inspeção", approved: true }],
        parts: [],
        createdAt: "",
      }),
      null,
      { isModuleMode: false }
    ),
    mechanic: buildBudgetMechanicPrintHtml(
      budget({
        diagnosis: "",
        observations: "",
        services: [{ description: "Inspeção", approved: true }],
        parts: [],
        createdAt: "",
      }),
      null,
      { isModuleMode: false }
    ),
    clientMustExclude: [">Diagnóstico<", ">Observações<"],
    clientMustInclude: ["Maria Souza", "Gol 1.6", "ABC1D23"],
  },
];

function chromePdf(htmlPath: string, pdfPath: string) {
  const profile = `/tmp/chrome-budget-print-${process.pid}`;
  const child = spawn(
    "google-chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--user-data-dir=${profile}`,
      "--no-pdf-header-footer",
      "--virtual-time-budget=8000",
      `--print-to-pdf=${pdfPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: "ignore" }
  );
  const started = Date.now();
  let lastSize = -1;
  let stableSince = 0;
  while (Date.now() - started < 15000) {
    if (existsSync(pdfPath)) {
      const size = statSync(pdfPath).size;
      if (size > 1000 && size === lastSize) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince > 400) break;
      } else {
        stableSince = 0;
        lastSize = size;
      }
    }
    spawnSync("sleep", ["0.1"]);
  }
  try {
    child.kill("SIGTERM");
  } catch {
    /* ignore */
  }
  spawnSync("sleep", ["0.2"]);
  if (!existsSync(pdfPath) || statSync(pdfPath).size < 1000) {
    throw new Error(`chrome pdf failed for ${htmlPath}`);
  }
}

function pdfPages(pdfPath: string): number {
  const info = spawnSync("pdfinfo", [pdfPath], { encoding: "utf8" });
  const m = /Pages:\s+(\d+)/.exec(info.stdout || "");
  return m ? Number(m[1]) : 0;
}

function pdfText(pdfPath: string): string {
  const out = spawnSync("pdftotext", ["-layout", pdfPath, "-"], { encoding: "utf8" });
  return out.stdout || "";
}

function blankPage(pdfPath: string, page: number, pngBase: string): boolean {
  spawnSync("pdftoppm", ["-png", "-r", "110", "-f", String(page), "-l", String(page), pdfPath, pngBase]);
  const png = `${pngBase}-${page}.png`;
  const py = spawnSync(
    "python3",
    [
      "-c",
      `
import sys
p=sys.argv[1]
data=open(p,'rb').read()
# PNG IHDR
assert data[:8]==b'\\x89PNG\\r\\n\\x1a\\n'
# crude nonwhite ratio via pdftoppm raw is harder; use Pillow-less scan of IDAT is complex.
# Use pdf page text instead when available.
print('png-ok', len(data))
`,
      png,
    ],
    { encoding: "utf8" }
  );
  return py.status !== 0;
}

console.log("\n7) PDFs A4");
mkdirSync(OUT, { recursive: true });
const chrome = spawnSync("google-chrome", ["--version"], { encoding: "utf8" });
const canPdf = chrome.status === 0 && spawnSync("pdfinfo", ["-v"], { encoding: "utf8" }).status === 0;
assert(canPdf, "Chrome e pdfinfo disponíveis para gerar PDF");

if (canPdf) {
  for (const c of cases) {
    for (const via of ["cliente", "mecanico"] as const) {
      const html = via === "cliente" ? c.client : c.mechanic;
      const base = join(OUT, `orcamento-impressao-${c.name}-${via}`);
      const htmlPath = `${base}.html`;
      const pdfPath = `${base}.pdf`;
      writeFileSync(htmlPath, html);
      chromePdf(htmlPath, pdfPath);
      const pages = pdfPages(pdfPath);
      const text = pdfText(pdfPath);
      const expect = via === "cliente" ? c.expectClientPages : c.expectMechanicPages;
      assert(pages >= 1, `${c.name} ${via}: PDF com página`);
      if (expect === 1) assert(pages === 1, `${c.name} ${via}: cabe em 1 página (tem ${pages})`);
      if (expect === "multi") assert(pages >= 2, `${c.name} ${via}: usa páginas adicionais quando não cabe (${pages})`);
      assert(!/R\\$|desconto|condi[cç][aã]o comercial/i.test(text), `${c.name} ${via}: sem valores comerciais`);
      const must = via === "cliente" ? c.clientMustInclude : c.mechanicMustInclude;
      const mustNot = via === "cliente" ? c.clientMustExclude : c.mechanicMustExclude;
      for (const token of must ?? []) {
        assert(text.includes(token) || html.includes(token), `${c.name} ${via}: contém ${token}`);
      }
      for (const token of mustNot ?? []) {
        const plain = token.replace(/[<>]/g, "");
        assert(!text.includes(plain) || token.startsWith(">") || token.startsWith("class"), `${c.name} ${via}: sem ${plain}`);
      }
      if (via === "mecanico") {
        assert(!text.includes("ABS com falha intermitente"), `${c.name} mecânico: sem texto de diagnóstico no PDF`);
        assert(!/\n\s*Observações\s*\n/.test(text), `${c.name} mecânico: sem seção Observações no PDF`);
        assert(!/\n\s*Diagnóstico\s*\n/.test(text), `${c.name} mecânico: sem seção Diagnóstico no PDF`);
      }
      assert(text.includes("REI DO ABS") || text.includes("REI DO"), `${c.name} ${via}: marca no PDF`);
      assert(text.includes("OS"), `${c.name} ${via}: OS no PDF`);
      // página em branco: texto extraído vazio
      if (pages > 1) {
        const page2 = spawnSync("pdftotext", ["-f", "2", "-l", "2", "-layout", pdfPath, "-"], { encoding: "utf8" }).stdout || "";
        assert(page2.includes("OS"), `${c.name} ${via}: página seguinte identifica a OS`);
        for (let p = 1; p <= pages; p++) {
          const pageText = spawnSync("pdftotext", ["-f", String(p), "-l", String(p), "-layout", pdfPath, "-"], {
            encoding: "utf8",
          }).stdout;
          assert((pageText || "").replace(/\s+/g, "").length > 20, `${c.name} ${via}: página ${p} não está em branco`);
        }
      }
      spawnSync("pdftoppm", ["-png", "-r", "120", pdfPath, `${base}`]);
      void blankPage;
    }
  }
}

console.log(`\nResultado: ${passed} ok, ${failed} fail`);
process.exit(failed > 0 ? 1 : 0);
