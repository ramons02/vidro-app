import { expect, test, type Page } from "@playwright/test";
import {
  conferirSemRolagemHorizontal,
  entrarEAbrirModulo,
  respostaErro,
  respostaOk,
  simularInicioVazio,
  simularSessao,
} from "./apoio";

type Item = {
  id: number; materialId: number; nome: string; unidade: string; fornecedorNome: string | null;
  quantidade: number; quantidadeMinima: number; baixo: boolean; ativo: boolean;
};
type Mov = { id: number; tipo: string; quantidade: number; saldoApos: number; dataMovimento: string; observacao: string | null; criadoEm: string };
type Estado = { itens: Item[]; movs: Record<number, Mov[]>; corpos: unknown[]; proximoId: number };

const item = (id: number, nome: string, unidade: string, quantidade: number, minima: number, extra: Partial<Item> = {}): Item => ({
  id, materialId: id + 100, nome, unidade, fornecedorNome: null, quantidade, quantidadeMinima: minima,
  baixo: minima > 0 && quantidade <= minima, ativo: true, ...extra,
});

function novoEstado(): Estado {
  return {
    proximoId: 10,
    corpos: [],
    itens: [
      item(1, "Perfil travessa Suprema 25 (6 m)", "barra", 4, 6, { fornecedorNome: "Fornecedor Exemplo" }),
      item(2, "Vidro incolor 8 mm", "m²", 12.5, 5),
      item(3, "Silicone neutro", "un", 3, 0),
    ],
    movs: { 1: [{ id: 1, tipo: "ENTRADA", quantidade: 4, saldoApos: 4, dataMovimento: "2026-12-20", observacao: "Compra exemplo", criadoEm: "2026-12-20T10:00:00-03:00" }] },
  };
}

const recalcular = (i: Item) => { i.baixo = i.quantidadeMinima > 0 && i.quantidade <= i.quantidadeMinima; };

async function simular(page: Page, e: Estado) {
  await simularSessao(page);
  await simularInicioVazio(page);
  await page.route("**/api/materiais**", (rota) =>
    rota.fulfill(
      respostaOk("Materiais listados.", [
        { id: 500, nome: "Roldana nova", categoria: "FERRAGEM", unidade: "UN", preco: "28.00", precoAtualizadoEm: null, ativo: true, emUso: false },
        { id: 101, nome: "Já no estoque", categoria: "PERFIL", unidade: "BARRA", preco: "10.00", precoAtualizadoEm: null, ativo: true, emUso: false },
      ]),
    ),
  );
  await page.route("**/api/estoque**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const caminho = url.pathname;
    if (req.method() === "GET" && caminho === "/api/estoque") {
      return rota.fulfill(respostaOk("Estoque listado.", e.itens.filter((x) => url.searchParams.get("inativos") === "true" || x.ativo)));
    }
    if (req.method() === "POST" && caminho === "/api/estoque") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (e.itens.some((x) => x.materialId === b.materialId)) return rota.fulfill(respostaErro(409, "Este material já está no estoque."));
      const novo = item(e.proximoId++, "Roldana nova", "un", 0, b.quantidadeMinima, { materialId: b.materialId });
      e.itens.push(novo);
      return rota.fulfill(respostaOk("Item adicionado ao estoque.", novo, 201));
    }
    const m = caminho.match(/^\/api\/estoque\/(\d+)(\/movimentos|\/toggle-status)?$/);
    const it = m && e.itens.find((x) => x.id === Number(m[1]));
    if (!m || !it) return rota.fulfill(respostaErro(404, "Item de estoque não encontrado."));
    if (m[2] === "/toggle-status") {
      it.ativo = !it.ativo;
      return rota.fulfill(respostaOk("ok", null));
    }
    if (m[2] === "/movimentos" && req.method() === "GET") {
      return rota.fulfill(respostaOk("Histórico do item.", e.movs[it.id] ?? []));
    }
    if (m[2] === "/movimentos" && req.method() === "POST") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (b.tipo === "SAIDA" && b.quantidade > it.quantidade) {
        return rota.fulfill(respostaErro(422, `Saída maior que o estoque. Disponível: ${it.quantidade} ${it.unidade}.`));
      }
      it.quantidade += b.tipo === "ENTRADA" ? b.quantidade : -b.quantidade;
      recalcular(it);
      (e.movs[it.id] ??= []).unshift({ id: e.proximoId++, tipo: b.tipo, quantidade: b.quantidade, saldoApos: it.quantidade, dataMovimento: b.dataMovimento, observacao: b.observacao || null, criadoEm: "2026-12-23T10:00:00-03:00" });
      return rota.fulfill(respostaOk("Movimento registrado.", it, 201));
    }
    if (req.method() === "PUT") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      it.quantidadeMinima = b.quantidadeMinima;
      recalcular(it);
      return rota.fulfill(respostaOk("Item atualizado.", it));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}

const abrir = (page: Page) => entrarEAbrirModulo(page, /Estoque/, "Estoque");
const linha = (page: Page, nome: string) => page.locator("li.row", { hasText: nome });

test("lista, marca Baixo e aviso do topo (CA-1 e CA-3)", async ({ page }) => {
  await simular(page, novoEstado());
  await abrir(page);
  await expect(page.locator("li.row")).toHaveCount(3);
  await expect(linha(page, "Perfil travessa")).toContainText("4 barra");
  await expect(linha(page, "Perfil travessa")).toContainText("Mínimo: 6 barra");
  await expect(linha(page, "Perfil travessa")).toContainText("Baixo");
  await expect(linha(page, "Vidro incolor")).toContainText("12,5 m²");
  await expect(linha(page, "Vidro incolor")).not.toContainText("Baixo");
  await expect(linha(page, "Silicone")).not.toContainText("Baixo");
  await expect(page.getByText("Atenção: 1 item abaixo do estoque mínimo")).toBeVisible();
  await page.getByLabel("Somente itens baixos").check();
  await expect(page.locator("li.row")).toHaveCount(1);
});

test("adiciona item, registra entrada e saída, recusa saída maior e vê o histórico (CA-2 e CA-4)", async ({ page }) => {
  const e = novoEstado();
  await simular(page, e);
  await abrir(page);

  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByLabel("Material").selectOption({ label: "Roldana nova (un)" });
  await page.getByLabel("Estoque mínimo").fill("2");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(linha(page, "Roldana nova")).toContainText("0 un");

  await page.getByRole("button", { name: "Abrir Vidro incolor 8 mm" }).click();
  await page.getByRole("button", { name: "Registrar movimento" }).click();
  await page.getByLabel("Quantidade").fill("2,5");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(linha(page, "Vidro incolor")).toContainText("15 m²");
  expect(e.corpos.at(-1)).toMatchObject({ tipo: "ENTRADA", quantidade: 2.5 });

  await page.getByRole("button", { name: "Abrir Silicone neutro" }).click();
  await page.getByRole("button", { name: "Registrar movimento" }).click();
  await page.getByLabel("Saída").check();
  await page.getByLabel("Quantidade").fill("5");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.locator(".erro")).toContainText("Saída maior que o estoque. Disponível: 3 un.");
  await page.getByLabel("Quantidade").fill("2");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(linha(page, "Silicone")).toContainText("1 un");

  await page.getByRole("button", { name: "Abrir Silicone neutro" }).click();
  await page.getByRole("button", { name: "Histórico" }).click();
  const mov = page.getByRole("region", { name: "Histórico do item" }).locator("li");
  await expect(mov.first()).toContainText("Saída");
  await expect(mov.first()).toContainText("Saldo: 1 un");
});

test("fração em unidade inteira é recusada e o mínimo muda o aviso", async ({ page }) => {
  await simular(page, novoEstado());
  await abrir(page);
  await page.getByRole("button", { name: "Abrir Silicone neutro" }).click();
  await page.getByRole("button", { name: "Registrar movimento" }).click();
  await page.getByLabel("Quantidade").fill("1,5");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("Esta unidade aceita apenas quantidades inteiras.")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Mínimo e situação" }).click();
  await page.getByLabel("Estoque mínimo").fill("5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Atenção: 2 itens abaixo do estoque mínimo")).toBeVisible();
});

test("inativa o item e ele sai da lista e do aviso; reativa pelo filtro (FR-009)", async ({ page }) => {
  await simular(page, novoEstado());
  await abrir(page);
  await page.getByRole("button", { name: "Abrir Perfil travessa Suprema 25 (6 m)" }).click();
  await page.getByRole("button", { name: "Mínimo e situação" }).click();
  await page.getByRole("button", { name: "Inativar item" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText("Perfil travessa")).toHaveCount(0);
  await expect(page.getByText(/abaixo do estoque mínimo/)).toHaveCount(0);
  await page.getByLabel("Mostrar inativos").check();
  await expect(linha(page, "Perfil travessa")).toContainText("Inativo");
  await page.getByRole("button", { name: "Abrir Perfil travessa Suprema 25 (6 m)" }).click();
  await page.getByRole("button", { name: "Mínimo e situação" }).click();
  await page.getByRole("button", { name: "Reativar item" }).click();
  await page.getByLabel("Mostrar inativos").uncheck();
  await expect(linha(page, "Perfil travessa")).toBeVisible();
});

for (const largura of [320, 390, 820]) {
  test(`sem rolagem horizontal em ${largura} px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simular(page, novoEstado());
    await abrir(page);
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Abrir Perfil travessa Suprema 25 (6 m)" }).click();
    await page.getByRole("button", { name: "Registrar movimento" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Histórico" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("button", { name: "Mínimo e situação" }).click();
    await conferirSemRolagemHorizontal(page);
  });
}
