import { expect, test } from "@playwright/test";
import { LARGURAS, SITE_COM_CONTATOS, SITE_SEM_CONTATOS, semRolagemHorizontal } from "./apoio-site";

for (const [rotulo, base] of [
  ["com contatos longos", SITE_COM_CONTATOS],
  ["sem contatos", SITE_SEM_CONTATOS],
] as const) {
  for (const largura of LARGURAS) {
    test(`site sem rolagem horizontal em ${largura}px, ${rotulo} (CA-4, SC-002)`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto(`${base}/`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const m = await semRolagemHorizontal(page);
      expect(m.documento).toBeLessThanOrEqual(m.janela);
      expect(m.corpo).toBeLessThanOrEqual(m.janela);
    });
  }
}

test("em 320px o cabeçalho tem duas linhas: marca e Entrar em cima, menu embaixo (FR-019)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  const marca = await page.getByRole("banner").getByRole("link", { name: /Arte Vidros/ }).boundingBox();
  const entrar = await page.getByRole("banner").getByRole("link", { name: "Entrar" }).boundingBox();
  const menu = await page.getByRole("navigation", { name: "Principal" }).boundingBox();
  expect(marca && entrar && menu).toBeTruthy();
  expect(Math.abs(marca!.y - entrar!.y)).toBeLessThan(30);
  expect(menu!.y).toBeGreaterThan(marca!.y + marca!.height - 2);
  for (const nome of ["Serviços", "Como atendemos", "Esquadrias"]) {
    await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: nome })).toBeVisible();
  }
});
