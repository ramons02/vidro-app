import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaOk, simularInicioVazio, simularSessao } from "./apoio";

test.setTimeout(90_000);

const fat = (extra: Record<string, unknown> = {}) => ({
  ano: 2026,
  faturamento: "1250000.00",
  limite: "81000.00",
  limiteAnual: "81000.00",
  mesesProporcionais: null,
  percentual: "1543.2",
  restante: "0.00",
  excedente: "1169000.00",
  aviso: "ULTRAPASSADO",
  limiteHerdadoDe: null,
  vigenciaInicio: "2026-01-01",
  ...extra,
});

const vendas = [
  { id: 1, data: "2026-07-01", valor: "1200.50", descricao: "Box de banheiro com descricao bastante comprida para testar a quebra de linha em telas pequenas" },
  { id: 2, data: "2026-03-10", valor: "300.00", descricao: "Espelho" },
];

async function simular(page: Page, dados = fat()) {
  await simularSessao(page);
  await simularInicioVazio(page);
  await page.route("**/api/faturamento**", (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    if (caminho.endsWith("/configuracao")) return rota.fulfill(respostaOk("Configuração do MEI.", { dataAbertura: null }));
    if (caminho.endsWith("/vendas-externas")) return rota.fulfill(respostaOk("Vendas externas.", vendas));
    return rota.fulfill(respostaOk("Faturamento do ano.", dados));
  });
}

for (const largura of [320, 390, 820]) {
  test(`faturamento em ${largura} px: cartão no Início e página sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simular(page);
    await page.goto("/sistema");
    await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
    await page.getByLabel("Senha", { exact: true }).fill("segredo123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText("Limite do MEI ultrapassado. Fale com a contadora.")).toBeVisible();
    await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
    await expect(page.getByText("Limite vigente desde 01/01/2026.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    const valor = page.locator(".fat-valor b").first();
    const m = await valor.evaluate((e) => ({ largura: e.scrollWidth, cliente: e.clientWidth }));
    expect(m.largura).toBeLessThanOrEqual(m.cliente);

    await page.getByRole("link", { name: /Ver faturamento/ }).click();
    await expect(page.getByRole("heading", { name: "Faturamento do MEI", level: 2 })).toBeVisible();
    await expect(page.getByText("Espelho")).toBeVisible();
    await expect(page.getByText("Acompanhamento interno. A apuração oficial é da contadora.").first()).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    const alvos = await page.evaluate(() => [...document.querySelectorAll(".fat-pagina .fat-acao, .fat-pagina .btn")].map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(alvos.length).toBeGreaterThanOrEqual(5);
    for (const h of alvos) expect(h).toBeGreaterThanOrEqual(44);
  });
}

test("faturamento: o item do menu Mais abre a página e a exclusão pede confirmação", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simular(page, fat({ aviso: "NENHUM", percentual: "10.0", faturamento: "8100.00", restante: "72900.00", excedente: "0.00" }));
  await entrarEAbrirModulo(page, /Faturamento do MEI/, "Faturamento do MEI");
  const linha = page.locator("li.row", { hasText: "Espelho" });
  await linha.getByRole("button", { name: /Excluir/ }).click();
  await expect(linha.getByRole("button", { name: "Confirmar exclusão" })).toBeVisible();
  await linha.getByRole("button", { name: "Cancelar" }).click();
  await expect(linha.getByRole("button", { name: "Confirmar exclusão" })).toHaveCount(0);
  await conferirSemRolagemHorizontal(page);
});

test("faturamento offline: o Início mostra o último valor com a data", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simular(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olá, Ana", level: 2 })).toBeVisible();
  await page.getByRole("link", { name: "Mais" }).click();
  await expect(page.getByRole("heading", { name: "Mais", exact: true, level: 2 })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: "Início" }).first().click();
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
  await expect(page.getByText(/Atualizado em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/).first()).toBeVisible();
  await conferirSemRolagemHorizontal(page);
});
