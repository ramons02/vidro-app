import { expect, test } from "@playwright/test";
import { SITE_COM_CONTATOS, TERMOS_PROIBIDOS } from "./apoio-site";

test("texto renderizado sem termos proibidos, emoji, travessão ou dois hifens (FR-009, FR-017, SC-004)", async ({ page }) => {
  await page.goto(`${SITE_COM_CONTATOS}/`);
  const texto = (await page.locator("body").innerText()).toLowerCase();
  for (const termo of TERMOS_PROIBIDOS) expect(texto, termo).not.toContain(termo);
  expect(texto).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{FE0F}]/u);
  expect(texto).not.toMatch(/[\u2013\u2014]/);
  expect(texto).not.toContain("--");
  expect(texto).toContain("tudo em vidros em um só lugar");
});

test("o ano do rodapé é o ano corrente (FR-018)", async ({ page }) => {
  await page.goto(`${SITE_COM_CONTATOS}/`);
  await expect(page.getByRole("contentinfo")).toContainText(`© ${new Date().getFullYear()} Arte Vidros`);
});
