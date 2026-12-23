import { expect, test, type Page } from "@playwright/test";
import {
  conferirSemRolagemHorizontal,
  entrarEAbrirModulo,
  respostaErro,
  respostaOk,
  simularSessao,
} from "./apoio";

type Mat = {
  id: number;
  nome: string;
  categoria: string;
  unidade: string;
  preco: string;
  precoAtualizadoEm: string;
  ativo: boolean;
  emUso: boolean;
};

type Estado = { materiais: Mat[]; proximoId: number; corpos: unknown[] };

function novoEstado(): Estado {
  const m = (id: number, nome: string, categoria: string, unidade: string, preco: string, extra: Partial<Mat> = {}): Mat => ({
    id,
    nome,
    categoria,
    unidade,
    preco,
    precoAtualizadoEm: "2026-12-23T10:00:00-03:00",
    ativo: true,
    emUso: false,
    ...extra,
  });
  return {
    proximoId: 10,
    corpos: [],
    materiais: [
      m(1, "Vidro temperado incolor 8mm", "VIDRO", "M2", "380.00"),
      m(2, "Roldana para box", "FERRAGEM", "UN", "28.00"),
      m(3, "Perfil U 6m", "PERFIL", "BARRA", "1234.56", { emUso: true }),
      m(4, "Kit antigo", "ACESSORIO", "KIT", "9.90", { ativo: false }),
    ],
  };
}

async function simularMateriais(page: Page, e: Estado) {
  await simularSessao(page);
  await page.route("**/api/materiais**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const caminho = url.pathname;
    if (req.method() === "GET" && caminho === "/api/materiais") {
      const todos = url.searchParams.get("incluirInativos") === "true";
      return rota.fulfill(respostaOk("Materiais listados.", e.materiais.filter((m) => todos || m.ativo)));
    }
    if (req.method() === "POST" && caminho === "/api/materiais") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (e.materiais.some((m) => m.nome.toLowerCase() === String(b.nome).toLowerCase())) {
        return rota.fulfill(respostaErro(422, "Já existe um material com esse nome, talvez inativo."));
      }
      const novo: Mat = { ...b, id: e.proximoId++, precoAtualizadoEm: new Date().toISOString(), ativo: true, emUso: false };
      e.materiais.push(novo);
      return rota.fulfill(respostaOk("Material cadastrado.", novo, 201));
    }
    const m = caminho.match(/^\/api\/materiais\/(\d+)(?:\/(inativar|reativar))?$/);
    const mat = m && e.materiais.find((x) => x.id === Number(m[1]));
    if (!m || !mat) return rota.fulfill(respostaErro(404, "Material não encontrado."));
    if (req.method() === "PUT") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      Object.assign(mat, b);
      return rota.fulfill(respostaOk("Material atualizado.", mat));
    }
    if (req.method() === "POST") {
      mat.ativo = m[2] === "reativar";
      return rota.fulfill(respostaOk(mat.ativo ? "Material reativado." : "Material inativado.", mat));
    }
    if (req.method() === "DELETE") {
      if (mat.emUso) {
        return rota.fulfill(
          respostaErro(409, "Este material está em uso e não pode ser removido. Você pode inativá-lo.", [], { podeInativar: true }),
        );
      }
      e.materiais = e.materiais.filter((x) => x.id !== mat.id);
      return rota.fulfill(respostaOk("Material removido.", null));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}

const abrir = (page: Page) => entrarEAbrirModulo(page, /Materiais/, "Materiais");
const linha = (page: Page, nome: string) => page.locator("li.row", { hasText: nome });

test("lista, busca sem acento, filtro e Mostrar inativos (CA-1)", async ({ page }) => {
  await simularMateriais(page, novoEstado());
  await abrir(page);
  await expect(page.locator("li.row")).toHaveCount(3);
  await expect(linha(page, "Perfil U 6m")).toContainText("R$ 1.234,56");
  await expect(linha(page, "Roldana")).toContainText("Unidade: un");
  await page.getByRole("searchbox").fill("TEMPERADO");
  await expect(page.locator("li.row")).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await page.getByLabel("Filtrar por categoria").selectOption("FERRAGEM");
  await expect(page.locator("li.row")).toHaveCount(1);
  await page.getByLabel("Filtrar por categoria").selectOption("");
  await page.getByLabel("Mostrar inativos").check();
  await expect(linha(page, "Kit antigo")).toContainText("Inativo");
});

test("cadastra com vírgula decimal, recusa ponto e altera o preço (CA-2, CA-3, CA-6)", async ({ page }) => {
  const estado = novoEstado();
  await simularMateriais(page, estado);
  await abrir(page);
  await page.getByRole("button", { name: "+ Novo material" }).click();
  await page.getByLabel("Nome").fill("Fechadura de embutir");
  await page.getByLabel("Categoria", { exact: true }).selectOption("FERRAGEM");
  await page.getByLabel("Unidade", { exact: true }).selectOption("UN");
  await page.getByLabel(/Preço/).fill("12.5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o preço com vírgula e até 2 casas decimais.")).toBeVisible();
  await page.getByLabel(/Preço/).fill("1.234,5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(linha(page, "Fechadura de embutir")).toContainText("R$ 1.234,50");
  expect(estado.corpos[0]).toMatchObject({ preco: "1234.50", categoria: "FERRAGEM", unidade: "UN" });

  await linha(page, "Fechadura de embutir").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel(/Preço/).fill("1.300");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(linha(page, "Fechadura de embutir")).toContainText("R$ 1.300,00");
});

test("remover em uso oferece inativar; sem uso remove (CA-5)", async ({ page }) => {
  const estado = novoEstado();
  await simularMateriais(page, estado);
  await abrir(page);
  await linha(page, "Perfil U 6m").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText(/está em uso e não pode ser removido/)).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: "Inativar" }).click();
  await expect(linha(page, "Perfil U 6m")).toHaveCount(0);
  expect(estado.materiais.find((m) => m.id === 3)?.ativo).toBe(false);

  await linha(page, "Roldana").getByRole("button", { name: /Abrir/ }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(linha(page, "Roldana")).toHaveCount(0);
});

test("sem conexão avisa para alterar materiais", async ({ page, context }) => {
  await simularMateriais(page, novoEstado());
  await abrir(page);
  await linha(page, "Roldana").getByRole("button", { name: /Abrir/ }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Inativar" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para alterar materiais.").first()).toBeVisible();
  await context.setOffline(false);
});

for (const largura of [320, 390, 820]) {
  test(`materiais sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const estado = novoEstado();
    estado.materiais[0].nome = "Vidro temperado incolor com um nome bastante comprido para testar a quebra";
    estado.materiais[0].preco = "999999.99";
    await simularMateriais(page, estado);
    await abrir(page);
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/materiais-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "+ Novo material" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/materiais-form-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: /Abrir Vidro/ }).click();
    await conferirSemRolagemHorizontal(page);
  });
}
