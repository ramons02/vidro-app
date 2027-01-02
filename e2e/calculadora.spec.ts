import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, EU, respostaOk, simularInicioVazio, simularSessao } from "./apoio";

test.beforeEach(({ page }) => simularInicioVazio(page));

const AGORA = "2026-12-23T10:00:00-03:00";
const mat = (id: number, nome: string, preco: string, extra: Record<string, unknown> = {}) => ({
  id,
  nome,
  categoria: "VIDRO",
  unidade: "M2",
  preco,
  precoAtualizadoEm: AGORA,
  ativo: true,
  emUso: false,
  ...extra,
});

async function simular(page: Page, materiais: unknown[]) {
  await simularSessao(page);
  await page.route("**/api/materiais**", (rota) => rota.fulfill(respostaOk("Materiais listados.", materiais)));
}

async function entrar(page: Page) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill(EU.email);
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.getByRole("link", { name: "Calculadora" }).first().click();
  await expect(page.getByRole("heading", { name: "Calculadora", level: 2 })).toBeVisible();
  await expect(page.getByRole("option", { name: "Temperado incolor 8mm" })).toHaveCount(1);
}

const MATERIAIS = [mat(1, "Comum incolor 4mm", "150.00"), mat(2, "Temperado incolor 8mm", "380.00"), mat(3, "Espelho 4mm", "450.00")];

test("calcula 120 por 190, troca o vidro, e usa no orçamento (CA-1 a CA-3)", async ({ page }) => {
  await simular(page, MATERIAIS);
  await entrar(page);
  await expect(page.getByText("Preencha as medidas para ver o resultado.")).toBeVisible();
  await page.getByLabel("Largura (cm)").fill("120");
  await page.getByLabel("Altura (cm)").fill("190");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await expect(page.locator(".total")).toContainText("2,28 m²");
  await expect(page.locator(".total")).toContainText("R$ 866,40");
  await page.getByLabel("Qtd").fill("3");
  await expect(page.locator(".total")).toContainText("R$ 2.599,20");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Comum incolor 4mm" });
  await expect(page.locator(".total")).toContainText("R$ 150,00");
  await page.getByLabel("Qtd").fill("1");
  await page.getByRole("button", { name: "Usar no orçamento" }).click();
  await page.waitForURL("**/sistema/orcamentos/novo?largura=120.0&altura=190.0&quantidade=1&material=1");
});

test("funciona sem conexão e Usar no orçamento sem conexão (CA-4)", async ({ page, context }) => {
  await simular(page, MATERIAIS);
  await entrar(page);
  await context.setOffline(true);
  await page.getByLabel("Largura (cm)").fill("123,4");
  await page.getByLabel("Altura (cm)").fill("56,7");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Espelho 4mm" });
  await expect(page.locator(".total")).toContainText("0,70 m²");
  await expect(page.locator(".total")).toContainText("R$ 314,87");
  await expect(page.getByText(/Sem conexão\. Usando os preços de \d{2}\/\d{2}\/\d{4}\./)).toBeVisible();
  // A tela de novo orçamento (HU-11) abre na hora, sem conexão, com o item vindo da calculadora.
  await page.getByRole("button", { name: "Usar no orçamento" }).click();
  await page.waitForURL("**/sistema/orcamentos/novo?largura=123.4&altura=56.7&quantidade=1&material=3");
  await expect(page.getByRole("heading", { name: "Novo orçamento", level: 2 })).toBeVisible();
  await context.setOffline(false);
});

test("sem vidro cadastrado mostra o aviso com atalho para Materiais", async ({ page }) => {
  await simular(page, []);
  await simularSessao(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill(EU.email);
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("link", { name: "Calculadora" }).first().click();
  await expect(page.getByText(/Nenhum tipo de vidro cadastrado\. Cadastre em/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Usar no orçamento" })).toBeDisabled();
});

for (const largura of [320, 390, 820]) {
  test(`calculadora sem rolagem horizontal em ${largura}px, inclusive com resultado grande (FR-015)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simular(page, [mat(1, "Vidro com um nome bem comprido para testar a quebra de linha 12mm", "1000.00")]);
    await page.goto("/sistema");
    await page.getByLabel("E-mail", { exact: true }).fill(EU.email);
    await page.getByLabel("Senha", { exact: true }).fill("segredo123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByRole("link", { name: "Calculadora" }).first().click();
    await expect(page.getByRole("heading", { name: "Calculadora", level: 2 })).toBeVisible();
    await page.getByLabel("Largura (cm)").fill("1000");
    await page.getByLabel("Altura (cm)").fill("1000");
    await page.getByLabel("Qtd").fill("999");
    await expect(page.locator(".total")).toContainText("R$ 99.900.000,00");
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/calculadora-${largura}.png`, fullPage: true });
  });
}
