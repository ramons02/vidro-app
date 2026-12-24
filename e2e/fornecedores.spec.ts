import { expect, test, type Page } from "@playwright/test";
import {
  conferirSemRolagemHorizontal,
  entrarEAbrirModulo,
  respostaErro,
  respostaOk,
  simularSessao,
} from "./apoio";

type Forn = {
  id: number;
  nome: string;
  telefone: string | null;
  whatsapp: string | null;
  telefoneFormatado: string | null;
  whatsappFormatado: string | null;
  categorias: string[];
  descricao: string | null;
  prazoMedioDias: number;
  ativo: boolean;
  emUso: boolean;
  dataHoraCriacao: string;
};
type Mat = { id: number; nome: string; categoria: string; unidade: string; preco: string; precoAtualizadoEm: string; ativo: boolean; emUso: boolean; fornecedorId?: number | null; fornecedorNome?: string | null; fornecedorAtivo?: boolean | null };
type Estado = { fornecedores: Forn[]; materiais: Mat[]; proximoId: number; corpos: unknown[]; corposMaterial: unknown[] };

const f = (id: number, nome: string, extra: Partial<Forn> = {}): Forn => ({
  id, nome, telefone: "3133334444", whatsapp: "31900000000", telefoneFormatado: "(31) 3333-4444", whatsappFormatado: "(31) 90000-0000",
  categorias: ["VIDRO"], descricao: "Têmpera e lapidação", prazoMedioDias: 5, ativo: true, emUso: false, dataHoraCriacao: "2026-12-23T10:00:00-03:00", ...extra,
});

function novoEstado(): Estado {
  return {
    proximoId: 10,
    corpos: [],
    corposMaterial: [],
    fornecedores: [
      f(1, "Vidros Exemplo Têmpera", { emUso: true }),
      f(2, "Ferragens Exemplo", { categorias: ["FERRAGEM", "ACESSORIO"], descricao: null, prazoMedioDias: 3, whatsapp: null, whatsappFormatado: null }),
      f(3, "Antigo Alumínio", { categorias: ["ALUMINIO"], ativo: false }),
    ],
    materiais: [
      { id: 2, nome: "Roldana para box", categoria: "FERRAGEM", unidade: "UN", preco: "28.00", precoAtualizadoEm: "2026-12-23T10:00:00-03:00", ativo: true, emUso: false, fornecedorId: null, fornecedorNome: null, fornecedorAtivo: null },
    ],
  };
}

async function simular(page: Page, e: Estado) {
  await simularSessao(page);
  await page.route("**/api/materiais**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    if (req.method() === "GET") return rota.fulfill(respostaOk("Materiais listados.", e.materiais));
    const m = caminho.match(/^\/api\/materiais\/(\d+)$/);
    const mat = m && e.materiais.find((x) => x.id === Number(m[1]));
    if (req.method() === "PUT" && mat) {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corposMaterial.push(b);
      const forn = e.fornecedores.find((x) => x.id === b.fornecedorId);
      Object.assign(mat, b, { fornecedorId: forn?.id ?? null, fornecedorNome: forn?.nome ?? null, fornecedorAtivo: forn ? forn.ativo : null });
      return rota.fulfill(respostaOk("Material atualizado.", mat));
    }
    return rota.fulfill(respostaErro(404, "Material não encontrado."));
  });
  await page.route("**/api/fornecedores**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    if (req.method() === "GET" && url.pathname === "/api/fornecedores") {
      const todos = url.searchParams.get("incluirInativos") === "true";
      return rota.fulfill(respostaOk("Fornecedores listados.", e.fornecedores.filter((x) => todos || x.ativo)));
    }
    if (req.method() === "POST" && url.pathname === "/api/fornecedores") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (e.fornecedores.some((x) => x.nome.toLowerCase() === String(b.nome).toLowerCase())) {
        return rota.fulfill(respostaErro(422, "Já existe um fornecedor com este nome."));
      }
      const novo = f(e.proximoId++, b.nome, { ...b, telefone: b.telefone || null, whatsapp: b.whatsapp || null, telefoneFormatado: null, whatsappFormatado: null });
      e.fornecedores.push(novo);
      return rota.fulfill(respostaOk("Fornecedor cadastrado.", novo, 201));
    }
    const m = url.pathname.match(/^\/api\/fornecedores\/(\d+)(?:\/(inativar|reativar))?$/);
    const forn = m && e.fornecedores.find((x) => x.id === Number(m[1]));
    if (!m || !forn) return rota.fulfill(respostaErro(404, "Fornecedor não encontrado."));
    if (req.method() === "PUT") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      Object.assign(forn, b);
      return rota.fulfill(respostaOk("Fornecedor atualizado.", forn));
    }
    if (req.method() === "PATCH") {
      forn.ativo = m[2] === "reativar";
      return rota.fulfill(respostaOk(forn.ativo ? "Fornecedor reativado." : "Fornecedor inativado.", forn));
    }
    if (req.method() === "DELETE") {
      if (forn.emUso) {
        return rota.fulfill(respostaErro(409, "Fornecedor em uso. Deseja inativá-lo?", [], { podeInativar: true, usos: 3 }));
      }
      e.fornecedores = e.fornecedores.filter((x) => x.id !== forn.id);
      return rota.fulfill(respostaOk("Fornecedor removido.", null));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}

async function abrirSecao(page: Page) {
  await entrarEAbrirModulo(page, /Materiais/, "Materiais");
  await page.getByRole("tab", { name: "Fornecedores" }).click();
}
const linha = (page: Page, nome: string) => page.locator("li.row", { hasText: nome });

test("lista ativos, filtro de inativos e WhatsApp só no detalhe (CA-1, HU-32)", async ({ page }) => {
  await simular(page, novoEstado());
  await abrirSecao(page);
  await expect(page.locator("li.row")).toHaveCount(2);
  await expect(linha(page, "Vidros Exemplo")).toContainText("Prazo: 5 dias");
  await expect(linha(page, "Ferragens Exemplo")).toContainText("Ferragem, Acessório");
  await expect(page.getByRole("link", { name: /no WhatsApp/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Abrir Vidros/ }).click();
  await expect(page.getByRole("link", { name: "Chamar Vidros Exemplo Têmpera no WhatsApp" })).toHaveAttribute("href", "https://wa.me/5531900000000");
  await page.getByRole("button", { name: "Fechar" }).click();
  await page.getByLabel("Mostrar inativos").check();
  await expect(linha(page, "Antigo Alumínio")).toContainText("Inativo");
});

test("cadastra com máscara, valida e edita (CA-2)", async ({ page }) => {
  const e = novoEstado();
  await simular(page, e);
  await abrirSecao(page);
  await page.getByRole("button", { name: "Novo fornecedor" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o nome do fornecedor.")).toBeVisible();
  await expect(page.getByText("Informe um telefone ou WhatsApp.")).toBeVisible();
  await page.getByLabel("Nome", { exact: true }).fill("Alumínios Exemplo");
  await page.getByLabel("Telefone", { exact: true }).fill("31 3333 5555");
  await expect(page.getByLabel("Telefone", { exact: true })).toHaveValue("(31) 3333-5555");
  await page.getByLabel("Alumínio", { exact: true }).check();
  await page.getByLabel(/Prazo/).fill("366");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o prazo em dias, de 0 a 365.")).toBeVisible();
  await page.getByLabel(/Prazo/).fill("7");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(linha(page, "Alumínios Exemplo")).toContainText("Prazo: 7 dias");
  expect(e.corpos[0]).toMatchObject({ telefone: "3133335555", whatsapp: "", categorias: ["ALUMINIO"], prazoMedioDias: 7 });

  await linha(page, "Alumínios Exemplo").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel(/Prazo/).fill("9");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Prazo médio")).toBeVisible();
  await expect(linha(page, "Alumínios Exemplo")).toContainText("Prazo: 9 dias");
});

test("vincula e desfaz o fornecedor no material (CA-3)", async ({ page }) => {
  const e = novoEstado();
  await simular(page, e);
  await entrarEAbrirModulo(page, /Materiais/, "Materiais");
  await page.getByRole("button", { name: /Abrir Roldana/ }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  const select = page.getByLabel("Fornecedor", { exact: true });
  await expect(select.locator("option")).toHaveText(["Sem fornecedor", "Ferragens Exemplo", "Vidros Exemplo Têmpera"]);
  await select.selectOption({ label: "Ferragens Exemplo" });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Ferragens Exemplo")).toBeVisible();
  expect(e.corposMaterial[0]).toMatchObject({ fornecedorId: 2 });
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Fornecedor", { exact: true }).selectOption({ label: "Sem fornecedor" });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Sem fornecedor")).toBeVisible();
  expect(e.corposMaterial[1]).toMatchObject({ fornecedorId: null });
});

test("remover em uso oferece inativar; reativar; remover sem uso (CA-4)", async ({ page }) => {
  const e = novoEstado();
  await simular(page, e);
  await abrirSecao(page);
  await linha(page, "Vidros Exemplo").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText("Fornecedor em uso. Deseja inativá-lo?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancelar" })).toBeVisible();
  await page.getByRole("button", { name: "Inativar" }).click();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(linha(page, "Vidros Exemplo")).toHaveCount(0);
  expect(e.fornecedores.find((x) => x.id === 1)?.ativo).toBe(false);

  await page.getByLabel("Mostrar inativos").check();
  await linha(page, "Vidros Exemplo").getByRole("button", { name: "Reativar" }).click();
  await page.getByLabel("Mostrar inativos").uncheck();
  await expect(linha(page, "Vidros Exemplo")).toHaveCount(1);

  await linha(page, "Ferragens Exemplo").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(linha(page, "Ferragens Exemplo")).toHaveCount(0);
});

for (const largura of [320, 390, 820]) {
  test(`fornecedores sem rolagem horizontal em ${largura}px (FR-013)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const e = novoEstado();
    e.fornecedores[0].nome = "Vidros Exemplo Têmpera e Lapidação com um nome bastante comprido para testar a quebra";
    e.fornecedores[0].descricao = "Descrição longa de duzentos caracteres ".repeat(4).trim();
    await simular(page, e);
    await abrirSecao(page);
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/fornecedores-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Novo fornecedor" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/fornecedores-form-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: /Abrir Vidros/ }).click();
    await conferirSemRolagemHorizontal(page);
  });
}
