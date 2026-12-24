import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk, simularInicioVazio, simularSessao } from "./apoio";

type Estado = { consultas: string[]; excel: string[]; falhaExcel: boolean };

const linha = (materialId: number, nome: string, unidade: string, n: number, e: number, preco: number, cadastrado = true) => {
  const comprar = Math.max(n - e, 0);
  return { materialId, nome, unidade, necessario: n, emEstoque: e, aComprar: comprar, precoUnitario: preco, subtotal: comprar * preco, cadastrado };
};

function lista(abater: boolean) {
  const e = abater ? 2 : 0;
  const alum = [linha(21, "Perfil marco Suprema 25 (6 m)", "barra", 5, e, 180.0), linha(22, "Perfil travessa Suprema 25 (6 m) com nome bem comprido para testar a quebra de linha", "barra", 2, 0, 175.5)];
  const vidro = [linha(30, "Vidro incolor 8 mm", "m²", 7.5, 0, 150.0)];
  const sem = [linha(0, "Perfil sem cadastro", "barra", 1, 0, 0, false)];
  const total = (ls: ReturnType<typeof linha>[]) => ls.reduce((s, l) => s + l.subtotal, 0);
  return {
    orcamentoId: 144,
    numero: "0144",
    abaterEstoque: abater,
    grupos: [
      { fornecedorId: 3, fornecedorNome: "Fornecedor Exemplo de Alumínio", itens: alum, total: total(alum) },
      { fornecedorId: 4, fornecedorNome: "Vidraçaria Exemplo", itens: vidro, total: total(vidro) },
      { fornecedorId: null, fornecedorNome: "Sem fornecedor", itens: sem, total: 0 },
    ],
    totalGeral: total(alum) + total(vidro),
    avisos: ["1 material sem fornecedor.", ...(abater ? ["Estoque não é reservado entre orçamentos."] : [])],
  };
}

async function simular(page: Page, s: Estado) {
  await simularSessao(page);
  await simularInicioVazio(page);
  await page.route("**/api/orcamentos?**", (rota) =>
    rota.fulfill(
      respostaOk("Orçamentos listados.", {
        itens: [
          { id: 144, idLocal: "a", numero: 144, numeroFormatado: "#0144", clienteNome: "Cliente Sigiloso", descricao: "x", valorTotal: "100.00", status: "APROVADO", enviadoEm: null, decididoEm: null, assinado: false, atualizadoEm: "2026-12-23T10:00:00-03:00" },
        ],
        pagina: 0,
        tamanho: 100,
        total: 1,
      }),
    ),
  );
  await page.route("**/api/lista-compras/**", async (rota) => {
    const url = new URL(rota.request().url());
    const abater = url.searchParams.get("abaterEstoque") !== "false";
    if (url.pathname.endsWith("/excel")) {
      s.excel.push(url.search);
      if (s.falhaExcel) return rota.fulfill(respostaErro(500, "Não foi possível gerar o arquivo. Tente novamente."));
      return rota.fulfill({
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="lista-compras-orcamento-0144.xlsx"',
          "Cache-Control": "no-store",
        },
        body: Buffer.from("PK-falso"),
      });
    }
    s.consultas.push(url.search);
    return rota.fulfill(respostaOk("Lista de compras gerada.", lista(abater)));
  });
}

const abrir = (page: Page) => entrarEAbrirModulo(page, /Lista de compras/, "Lista de compras");

test("escolhe o orçamento aprovado e vê grupos, quantidades, subtotais e totais (CA-1 a CA-4)", async ({ page }) => {
  const s: Estado = { consultas: [], excel: [], falhaExcel: false };
  await simular(page, s);
  await abrir(page);
  await expect(page.getByLabel("Orçamento aprovado").locator("option")).toHaveText(["Escolha o orçamento", "#0144"]);
  await expect(page.getByText("Cliente Sigiloso")).toHaveCount(0);
  await page.getByLabel("Orçamento aprovado").selectOption("144");
  const alum = page.getByRole("region", { name: "Fornecedor Exemplo de Alumínio" });
  await expect(alum).toContainText("Necessário: 5 barra");
  await expect(alum).toContainText("Em estoque: 2 barra");
  await expect(alum).toContainText("A comprar: 3 barra");
  await expect(alum).toContainText("Subtotal: R$ 540,00");
  await expect(alum).toContainText("Total do fornecedor: R$ 891,00");
  await expect(page.getByRole("region", { name: "Vidraçaria Exemplo" })).toContainText("A comprar: 7,50 m²");
  await expect(page.getByText("Total geral: R$ 2.016,00")).toBeVisible();
  const sem = page.getByRole("region", { name: "Sem fornecedor" });
  await expect(sem).toContainText("Material não cadastrado");
  await expect(page.getByRole("status", { name: "Avisos" })).toContainText("1 material sem fornecedor.");
  await expect(page.getByRole("status", { name: "Avisos" })).toContainText("Estoque não é reservado entre orçamentos.");

  await page.getByLabel("Abater do estoque").uncheck();
  await expect(page.getByText("Total geral: R$ 2.376,00")).toBeVisible();
  await expect(alum).not.toContainText("Em estoque");
  await expect(alum).toContainText("Quantidade: 5 barra");
  expect(s.consultas.at(-1)).toBe("?abaterEstoque=false");
});

test("exporta para Excel e baixa o arquivo (CA-5)", async ({ page }) => {
  const s: Estado = { consultas: [], excel: [], falhaExcel: false };
  await simular(page, s);
  await abrir(page);
  await page.getByLabel("Orçamento aprovado").selectOption("144");
  await expect(page.getByText("Total geral: R$ 2.016,00")).toBeVisible();
  const baixa = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar para Excel" }).click();
  expect((await baixa).suggestedFilename()).toBe("lista-compras-orcamento-0144.xlsx");
  expect(s.excel).toEqual(["?abaterEstoque=true"]);
});

test("falha ao gerar o arquivo mostra a mensagem e mantém a lista (CA-5)", async ({ page }) => {
  const s: Estado = { consultas: [], excel: [], falhaExcel: true };
  await simular(page, s);
  await abrir(page);
  await page.getByLabel("Orçamento aprovado").selectOption("144");
  await expect(page.getByText("Total geral: R$ 2.016,00")).toBeVisible();
  await page.getByRole("button", { name: "Exportar para Excel" }).click();
  await expect(page.locator(".erro")).toContainText("Não foi possível gerar o arquivo. Tente novamente.");
  await expect(page.getByText("Total geral: R$ 2.016,00")).toBeVisible();
});

for (const largura of [320, 390, 820]) {
  test(`sem rolagem horizontal em ${largura} px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simular(page, { consultas: [], excel: [], falhaExcel: false });
    await abrir(page);
    await page.getByLabel("Orçamento aprovado").selectOption("144");
    await expect(page.getByText("Total geral: R$ 2.016,00")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Abater do estoque").uncheck();
    await expect(page.getByText("Total geral: R$ 2.376,00")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });
}
