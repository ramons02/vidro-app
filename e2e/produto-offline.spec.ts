import { expect, test } from "@playwright/test";
import { simularInicioVazio } from "./apoio";
import { criarServidor } from "./apoio-sincronizacao";

/** HU-36 (T017): com o 3D guardado pelo service worker, a maquete acompanha as escolhas sem conexão. FR-010. */
test.use({ serviceWorkers: "allow" });
test.beforeEach(({ page }) => simularInicioVazio(page));

test("passo a passo com maquete sem conexão", async ({ page, context }) => {
  const servidor = criarServidor();
  await servidor.instalar(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await expect.poll(() => servidor.estado.bases).toBeGreaterThan(0);

  // Com conexão, abrir um orçamento basta para o 3D ficar guardado, mesmo antes de escolher o produto.
  await page.goto("/sistema/orcamentos/novo");
  await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
  await page.getByLabel("Descrição da obra").fill("Janela da sala");
  await page.getByRole("button", { name: "Criar orçamento" }).click();
  await expect(page.getByLabel("Produto")).toBeVisible();
  // A tela do orçamento e o 3D ficam guardados.
  await page.reload();
  await expect(page.getByLabel("Produto")).toBeVisible();
  await page.waitForTimeout(3000);

  await context.setOffline(true);
  await page.reload();
  await page.getByLabel("Produto").selectOption("JANELA");
  await page.getByLabel("Modelo").selectOption("janela-correr");
  await expect(page.locator("[data-maquete-item='janela-correr'] canvas")).toBeVisible();
});
