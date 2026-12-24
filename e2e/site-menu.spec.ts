import { expect, test } from "@playwright/test";
import { SITE_SEM_CONTATOS } from "./apoio-site";

const ancoras = [
  ["Serviços", "#servicos"],
  ["Como atendemos", "#como"],
  ["Esquadrias", "#esquadria"],
] as const;

for (const [nome, id] of ancoras) {
  test(`menu ${nome} rola até a seção sem recarregar (CA-1)`, async ({ page }) => {
    await page.goto(`${SITE_SEM_CONTATOS}/`);
    await page.evaluate(() => ((window as unknown as { marca: number }).marca = 1));
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: nome }).click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
    await expect(page.locator(id)).toBeInViewport();
    // A seção não fica escondida atrás do cabeçalho fixo.
    const topoSecao = await page.locator(id).evaluate((e) => e.getBoundingClientRect().top);
    const alturaCab = await page.getByRole("banner").evaluate((e) => e.getBoundingClientRect().height);
    expect(topoSecao).toBeGreaterThanOrEqual(alturaCab - 2);
    expect(await page.evaluate(() => (window as unknown as { marca: number }).marca)).toBe(1);
  });
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const [nome, id] of ancoras) {
    test(`âncora ${nome} funciona por link comum (CA-1)`, async ({ page }) => {
      await page.goto(`${SITE_SEM_CONTATOS}/`);
      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: nome }).click();
      await expect(page).toHaveURL(new RegExp(`${id}$`));
      await expect(page.locator(id)).toBeInViewport();
    });
  }
});
