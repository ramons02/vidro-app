import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo } from "./apoio";
import { AMOSTRA, lin, simularTipologias, tip, type EstadoTip } from "./apoio-tipologias";

const abrir = (page: Parameters<typeof entrarEAbrirModulo>[0]) => entrarEAbrirModulo(page, /Tipologias/, "Tipologias");
const estadoPadrao = (): EstadoTip => ({
  tipologias: AMOSTRA.map((t) => ({ ...t })),
  linhas: [lin(1, "Suprema 25"), lin(2, "Antiga 20", "30.00", "2.0", "3.0", false)],
  proximoId: 100,
  corpos: [],
  chamadasLista: 0,
});

test("abre a biblioteca, filtra, vê as linhas e usa em vidro e em alumínio (CA-1 a CA-4)", async ({ page }) => {
  const e = estadoPadrao();
  await simularTipologias(page, e);
  await abrir(page);
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByRole("article", { name: "Box frontal" })).toContainText("Vidro temperado");

  const chamadas = e.chamadasLista;
  await page.getByRole("button", { name: "Vidro comum" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: "Alumínio" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
  const painel = page.getByRole("region", { name: "Linhas de alumínio" });
  await expect(painel).toContainText("Suprema 25");
  await expect(painel).toContainText("R$ 38,00 por metro");
  await expect(painel).not.toContainText("Antiga 20");
  expect(e.chamadasLista).toBe(chamadas);

  await page.getByRole("article", { name: "Janela 2 folhas" }).getByRole("button", { name: "Usar" }).click();
  await page.waitForURL("**/sistema/orcamentos/novo?tipologia=9");
});

test("Usar em vidro leva o id da tipologia", async ({ page }) => {
  await simularTipologias(page, estadoPadrao());
  await abrir(page);
  await page.getByRole("article", { name: "Espelho lapidado" }).getByRole("button", { name: "Usar" }).click();
  await page.waitForURL("**/sistema/orcamentos/novo?tipologia=7");
});

test("Minhas vazio orienta e o botão leva ao cadastro (CA-5)", async ({ page }) => {
  await simularTipologias(page, estadoPadrao());
  await abrir(page);
  await page.getByRole("button", { name: "Minhas" }).click();
  await expect(page.getByText('Você ainda não cadastrou tipologias. Toque em "+ Nova tipologia".')).toBeVisible();
  await expect(page.getByRole("link", { name: "+ Nova tipologia" })).toHaveAttribute("href", "/sistema/tipologias/nova");
});

test("linhas ausentes no filtro Alumínio mostram o aviso e o atalho", async ({ page }) => {
  const e = estadoPadrao();
  e.linhas = [];
  await simularTipologias(page, e);
  await abrir(page);
  await page.getByRole("button", { name: "Alumínio" }).click();
  await expect(page.getByText("Nenhuma linha de alumínio cadastrada.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Configurar linhas" })).toBeVisible();
});

test("sem conexão a biblioteca vem do aparelho", async ({ page, context }) => {
  await simularTipologias(page, estadoPadrao());
  await abrir(page);
  await expect(page.getByRole("article")).toHaveCount(12);
  await context.setOffline(true);
  await page.getByRole("link", { name: "Mais" }).click();
  await page.getByRole("link", { name: /Tipologias/ }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByText("Sem conexão. Usando a biblioteca guardada neste aparelho.")).toBeVisible();
  await context.setOffline(false);
});

for (const largura of [320, 390, 820]) {
  test(`biblioteca sem rolagem horizontal em ${largura}px (FR-012)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const e = estadoPadrao();
    e.tipologias.unshift(tip(50, "Janela veneziana com um nome muito comprido para testar a quebra de linha", { propria: true }));
    await simularTipologias(page, e);
    await abrir(page);
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/tipologias-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Alumínio" }).click();
    await conferirSemRolagemHorizontal(page);
  });
}
