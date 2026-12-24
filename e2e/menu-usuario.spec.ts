import { expect, test } from "@playwright/test";
import { simularInicioVazio, simularSessao } from "./apoio";

test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

test("menu da conta fecha ao tocar fora e com Escape (390 px)", async ({ page }) => {
  await simularSessao(page);
  await simularInicioVazio(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  const ava = page.getByRole("button", { name: "Conta" });
  await ava.tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menu").getByText("Administrador").tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.mouse.click(200, 600);
  await expect(page.getByRole("menu")).toBeHidden();
  await ava.tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(ava).toBeFocused();
});
