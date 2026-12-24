import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SITE_COM_CONTATOS, SITE_SEM_CONTATOS } from "./apoio-site";

const axeFonte = readFileSync(require.resolve("axe-core/axe.min.js"), "utf-8");

type Violacao = { id: string; impact: string | null; nodes: { target: unknown[] }[] };

async function violacoesGraves(page: import("@playwright/test").Page) {
  await page.addScriptTag({ content: axeFonte });
  const v = (await page.evaluate(async () => {
    // @ts-expect-error axe é injetado na página
    const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return r.violations;
  })) as Violacao[];
  return v.filter((x) => x.impact === "critical" || x.impact === "serious");
}

for (const [rotulo, base] of [
  ["sem contatos", SITE_SEM_CONTATOS],
  ["com contatos", SITE_COM_CONTATOS],
] as const) {
  for (const largura of [390, 1280]) {
    test(`sem violação crítica ou séria no axe, ${rotulo}, ${largura}px (SC-003)`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto(`${base}/`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await violacoesGraves(page)).toEqual([]);
    });
  }
}

test("marcos semânticos, idioma e títulos em ordem (FR-015)", async ({ page }) => {
  await page.goto(`${SITE_COM_CONTATOS}/`);
  expect(await page.locator("html").getAttribute("lang")).toBe("pt-BR");
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveCount(1);
  const niveis = await page.locator("h1, h2, h3").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  for (let i = 1; i < niveis.length; i++) expect(niveis[i] - niveis[i - 1]).toBeLessThanOrEqual(1);
});

test("Ir para o conteúdo é o primeiro foco e leva ao principal (FR-015)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  await page.keyboard.press("Tab");
  const link = page.getByRole("link", { name: "Ir para o conteúdo" });
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#conteudo$/);
});

test("foco visível em links e botões (FR-015)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    const contorno = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      const c = getComputedStyle(e);
      return { estilo: c.outlineStyle, largura: parseFloat(c.outlineWidth), sombra: c.boxShadow };
    });
    expect(contorno.estilo !== "none" && contorno.largura > 0 || contorno.sombra !== "none").toBe(true);
  }
});

test("alvos de toque de ao menos 44px no cabeçalho e nos botões (FR-015)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${SITE_COM_CONTATOS}/`);
  const alvos = page.locator("header a, main .s-btn, #contato a, #equipe a");
  const n = await alvos.count();
  expect(n).toBeGreaterThan(5);
  for (let i = 0; i < n; i++) {
    const caixa = await alvos.nth(i).boundingBox();
    expect(caixa!.height, await alvos.nth(i).innerText()).toBeGreaterThanOrEqual(43.5);
  }
});
