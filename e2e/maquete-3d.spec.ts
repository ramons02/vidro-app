import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { CASOS } from "../src/tests/projeto3d/casos";
import { conferirSemRolagemHorizontal } from "./apoio";
import { simularPublico, TOKEN } from "./apoio-projeto3d";

/**
 * HU-33: uma captura de conferência por família. As capturas ficam em `test-results`; com MAQUETE_PNG_DIR definida,
 * também são copiadas para essa pasta como "Maquete 3D - <modelo>.png" (imagens de exemplo).
 */
function guardar(origem: string, nome: string) {
  const pasta = process.env.MAQUETE_PNG_DIR;
  if (!pasta) return;
  mkdirSync(pasta, { recursive: true });
  copyFileSync(origem, join(pasta, `Maquete 3D - ${nome}.png`));
}

async function abrir(page: import("@playwright/test").Page, item: unknown) {
  await simularPublico(page, { itens: [item] });
  await page.goto(`/3d/${TOKEN}`);
  await expect(page.locator("[data-sem-webgl]")).toHaveCount(0);
  await expect(page.locator('[data-cena="peca"] canvas')).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ferragens e perfis" })).toBeVisible();
  await page.waitForTimeout(700);
}

for (const c of CASOS) {
  test(`maquete pronta: ${c.titulo}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 820, height: 900 });
    await abrir(page, c.item);
    const arquivo = info.outputPath(`${c.titulo}.png`);
    await page.locator('[data-cena="peca"]').screenshot({ path: arquivo });
    await info.attach(c.titulo, { path: arquivo, contentType: "image/png" });
    guardar(arquivo, c.titulo);
    expect((await page.locator('[data-cena="peca"] canvas').boundingBox())!.width).toBeGreaterThan(200);
    // A lista traz ferragens do modelo e nenhum valor.
    const lista = page.locator("[data-lista-ferragens]");
    await expect(lista.getByRole("table")).toBeVisible();
    expect(await lista.innerText()).not.toMatch(/R\$|preço|custo/i);
  });
}

for (const largura of [320, 390, 820]) {
  test(`janela de 2 folhas em ${largura} px: sem rolagem horizontal, com lista e visão afastada`, async ({ page }, info) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await abrir(page, CASOS[0].item);
    await conferirSemRolagemHorizontal(page);
    const botao = page.getByRole("button", { name: "Afastar as peças" });
    await botao.click();
    await expect(botao).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    const arquivo = info.outputPath(`afastada-${largura}.png`);
    await page.locator('[data-cena="peca"]').screenshot({ path: arquivo });
    await info.attach(`afastada ${largura}`, { path: arquivo, contentType: "image/png" });
    if (largura === 820) guardar(arquivo, "Janela 2 folhas (afastada)");
    await conferirSemRolagemHorizontal(page);
  });
}
