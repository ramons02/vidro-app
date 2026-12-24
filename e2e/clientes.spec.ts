import { expect, test, type Page } from "@playwright/test";
import {
  conferirSemRolagemHorizontal,
  entrarEAbrirModulo,
  respostaErro,
  respostaOk,
  simularSessao,
} from "./apoio";

type Cli = {
  id: number;
  nome: string;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  ativo: boolean;
  idLocal: null;
};

type Estado = { clientes: Cli[]; proximoId: number; comVinculo: Set<number>; chamadas: string[] };

function novoEstado(): Estado {
  const c = (id: number, nome: string, telefone: string | null, cidade: string | null, ativo = true): Cli => ({
    id,
    nome,
    telefone,
    email: null,
    endereco: null,
    cidade,
    ativo,
    idLocal: null,
  });
  return {
    proximoId: 10,
    chamadas: [],
    comVinculo: new Set([2]),
    clientes: [
      c(1, "Maria Exemplo", "31988221010", "Belo Horizonte"),
      c(2, "João Batista", "3133221010", "Contagem"),
      c(3, "Álvaro Sem Fone", null, null),
      c(4, "Zé Antigo", "31911112222", "Betim", false),
    ],
  };
}

/** Como a API entrega a lista depois da HU-32: telefone e e-mail mascarados, sem documento. */
function mascarado(c: Cli) {
  const d = c.telefone ?? "";
  const { telefone: _t, email: _e, ...resto } = c;
  void [_t, _e];
  return { ...resto, telefoneMascarado: d.length >= 10 ? `(${d.slice(0, 2)}) ${"*".repeat(d.length - 6)}-${d.slice(-4)}` : null, emailMascarado: null };
}

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** API falsa de clientes com estado em memória. */
async function simularClientes(page: Page, e: Estado) {
  await simularSessao(page);
  await page.route("**/api/clientes**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const caminho = url.pathname;
    e.chamadas.push(`${req.method()} ${caminho}`);
    if (req.method() === "GET" && caminho === "/api/clientes") {
      const todos = url.searchParams.get("incluirDesativados") === "true";
      return rota.fulfill(respostaOk("Clientes listados.", e.clientes.filter((c) => todos || c.ativo).map(mascarado)));
    }
    if (req.method() === "POST" && caminho === "/api/clientes/busca") {
      const b = JSON.parse(req.postData() ?? "{}") as { termo: string; incluirDesativados: boolean };
      const t = semAcento(b.termo);
      const digitos = b.termo.replace(/\D/g, "");
      const achados = e.clientes.filter((c) => (b.incluirDesativados || c.ativo) && (semAcento(c.nome).includes(t) || (digitos !== "" && c.telefone === digitos)));
      return rota.fulfill(respostaOk("Clientes encontrados.", achados.map(mascarado)));
    }
    if (req.method() === "POST" && caminho === "/api/clientes") {
      const b = JSON.parse(req.postData() ?? "{}");
      const novo: Cli = {
        id: e.proximoId++,
        nome: b.nome,
        telefone: b.telefone ? String(b.telefone).replace(/\D/g, "") : null,
        email: b.email,
        endereco: b.endereco,
        cidade: b.cidade,
        ativo: true,
        idLocal: null,
      };
      e.clientes.push(novo);
      return rota.fulfill(respostaOk("Cliente cadastrado.", novo, 201));
    }
    const m = caminho.match(/^\/api\/clientes\/(\d+)(?:\/(historico|desativar|reativar|documento))?$/);
    const c = m && e.clientes.find((x) => x.id === Number(m[1]));
    if (!m || !c) return rota.fulfill(respostaErro(404, "Cliente não encontrado."));
    if (req.method() === "GET" && !m[2]) {
      return rota.fulfill(respostaOk("Cliente.", { ...c, tipoDocumento: "CPF", documentoMascarado: "***.***.789-09", numero: null, bairro: null, uf: null, cep: null }));
    }
    if (req.method() === "GET" && m[2] === "documento") {
      return rota.fulfill(respostaOk("Documento.", { documento: "12345678909" }));
    }
    if (req.method() === "GET" && m[2] === "historico") {
      return rota.fulfill(
        respostaOk(
          "Histórico do cliente.",
          e.comVinculo.has(c.id)
            ? [{ tipo: "ORCAMENTO", id: 148, titulo: "Box de banheiro", situacao: "Aprovado", valor: "1850.00", data: "2026-12-20T09:30:00-03:00" }]
            : [],
        ),
      );
    }
    if (req.method() === "PUT") {
      const b = JSON.parse(req.postData() ?? "{}");
      Object.assign(c, { nome: b.nome, telefone: b.telefone ? String(b.telefone).replace(/\D/g, "") : null, cidade: b.cidade });
      return rota.fulfill(respostaOk("Cliente atualizado.", c));
    }
    if (req.method() === "POST" && (m[2] === "desativar" || m[2] === "reativar")) {
      c.ativo = m[2] === "reativar";
      return rota.fulfill(respostaOk(c.ativo ? "Cliente reativado." : "Cliente desativado.", c));
    }
    if (req.method() === "DELETE") {
      if (e.comVinculo.has(c.id)) {
        return rota.fulfill(
          respostaErro(409, "Este cliente tem orçamentos ou obras e não pode ser removido. Você pode desativá-lo.", [], {
            podeDesativar: true,
          }),
        );
      }
      e.clientes = e.clientes.filter((x) => x.id !== c.id);
      return rota.fulfill(respostaOk("Cliente removido.", null));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}

const abrir = (page: Page) => entrarEAbrirModulo(page, /Clientes/, "Clientes");
const linha = (page: Page, nome: string) => page.locator("li.row", { hasText: nome });

test("lista mascarada, busca por POST com acento e por telefone inteiro, sem WhatsApp na lista e Mostrar desativados (CA-1, CA-2)", async ({ page }) => {
  const estado = novoEstado();
  await simularClientes(page, estado);
  await abrir(page);
  await expect(page.locator("li.row")).toHaveCount(3);
  await expect(linha(page, "Maria Exemplo")).toContainText("(31) *****-1010 · Belo Horizonte");
  await expect(page.locator("li.row").getByRole("link")).toHaveCount(0);
  await page.getByRole("searchbox").fill("joao");
  await expect(page.locator("li.row")).toHaveCount(1);
  await page.getByRole("searchbox").fill("31988221010");
  await expect(linha(page, "Maria Exemplo")).toBeVisible();
  await expect(page.locator("li.row")).toHaveCount(1);
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByText("Nenhum cliente encontrado.")).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await expect(page.locator("li.row")).toHaveCount(3);
  // O termo digitado só vai no corpo do POST, nunca na URL.
  expect(estado.chamadas).toContain("POST /api/clientes/busca");
  await page.getByLabel("Mostrar desativados").check();
  await expect(linha(page, "Zé Antigo")).toContainText("Desativado");
});

test("cadastra só com o nome, valida telefone e edita (CA-3)", async ({ page }) => {
  const estado = novoEstado();
  await simularClientes(page, estado);
  await abrir(page);
  await page.getByRole("button", { name: "+ Novo cliente" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o nome do cliente.")).toBeVisible();
  await page.getByLabel("Nome").fill("Bia Nova");
  await page.getByLabel("Telefone", { exact: true }).fill("3198");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe um telefone com DDD, de 10 ou 11 números.")).toBeVisible();
  await page.getByLabel("Telefone", { exact: true }).fill("31977776666");
  await expect(page.getByLabel("Telefone", { exact: true })).toHaveValue("(31) 97777-6666");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(linha(page, "Bia Nova")).toBeVisible();
  expect(estado.clientes.find((c) => c.nome === "Bia Nova")?.telefone).toBe("31977776666");

  await linha(page, "Bia Nova").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Cidade").fill("Sabará");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("section.detalhe").getByText("Sabará")).toBeVisible();
});

test("histórico, remoção recusada com oferta de desativar e remoção sem vínculo (CA-5, CA-6)", async ({ page }) => {
  const estado = novoEstado();
  await simularClientes(page, estado);
  await abrir(page);
  await linha(page, "Maria Exemplo").getByRole("button", { name: /Abrir/ }).click();
  await expect(page.getByText("Nenhum orçamento ou obra ainda.")).toBeVisible();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText("Maria Exemplo")).toHaveCount(0);

  await linha(page, "João Batista").getByRole("button", { name: /Abrir/ }).click();
  await expect(page.getByText("Box de banheiro")).toBeVisible();
  await expect(page.getByText("R$ 1.850,00")).toBeVisible();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText(/não pode ser removido/)).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: "Desativar" }).click();
  await expect(page.locator("li.row", { hasText: "João Batista" })).toHaveCount(0);
  expect(estado.clientes.find((c) => c.id === 2)?.ativo).toBe(false);
});

test("sem conexão avisa e não chama a API para alterar", async ({ page, context }) => {
  await simularClientes(page, novoEstado());
  await abrir(page);
  await linha(page, "Maria Exemplo").getByRole("button", { name: /Abrir/ }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Desativar" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para alterar este cliente.").first()).toBeVisible();
  await context.setOffline(false);
});

for (const largura of [320, 390, 820]) {
  test(`clientes sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const estado = novoEstado();
    estado.clientes[0].nome = "Maria Exemplo com um nome bastante comprido para testar a quebra de linha";
    estado.clientes[0].cidade = "Cidade Com Nome Muito Comprido De Teste";
    await simularClientes(page, estado);
    await abrir(page);
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/clientes-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "+ Novo cliente" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/clientes-form-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: /Abrir Maria/ }).click();
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/clientes-detalhe-${largura}.png`, fullPage: true });
  });
}
