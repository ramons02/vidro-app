import { expect, test } from "@playwright/test";
import { simularSessao } from "./apoio";
import { SITE_SEM_CONTATOS } from "./apoio-site";

test.beforeEach(({ page }) => simularSessao(page));

test("Entrar do topo abre o login com um toque (CA-3, SC-005)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  await page.getByRole("banner").getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/sistema$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("Entrar da área da equipe abre o login e Voltar ao site volta a / (CA-3)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  await page.locator("#equipe").getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/sistema$/);
  await page.getByRole("link", { name: /Voltar ao site/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tudo em vidros em um só lugar");
});

test("rota inexistente mostra o 404 em português com Voltar ao site (FR-021)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/nao-existe-esta-pagina`);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await page.getByRole("link", { name: "Voltar ao site" }).click();
  await expect(page).toHaveURL(/\/$/);
});
