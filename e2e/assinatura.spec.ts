import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { abrirProposta } from "./apoio-proposta";

/** Deixa o orçamento Enviado e a área de assinatura visível. */
async function prepararAssinatura(page: Page) {
  const ctx = await abrirProposta(page);
  await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
  await page.getByRole("button", { name: "Reenviar por WhatsApp" }).waitFor();
  const area = page.getByLabel("Área de assinatura");
  await area.scrollIntoViewIfNeeded();
  return { ...ctx, area };
}

async function medidas(page: Page) {
  return page.evaluate(() => {
    const c = document.querySelector("canvas")!.getBoundingClientRect();
    const botoes = [...document.querySelectorAll(".assinatura-acoes .btn")].map((b) => b.getBoundingClientRect().height);
    return { largura: c.width, altura: c.height, botoes, rolagemY: window.scrollY };
  });
}

test.setTimeout(90_000);

for (const largura of [320, 390, 820]) {
  test(`assinatura com mouse em ${largura} px: campo utilizável, sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 640 });
    const { area, proposta } = await prepararAssinatura(page);
    await conferirSemRolagemHorizontal(page);
    const m = await medidas(page);
    expect(m.largura).toBeGreaterThanOrEqual(280);
    expect(m.altura).toBeGreaterThanOrEqual(120);
    for (const h of m.botoes) expect(h).toBeGreaterThanOrEqual(44);

    await expect(page.getByRole("button", { name: "Assinar" })).toBeDisabled();
    const caixa = (await area.boundingBox())!;
    await page.mouse.move(caixa.x + 20, caixa.y + 20);
    await page.mouse.down();
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 8 });
    await page.mouse.move(caixa.x + caixa.width - 20, caixa.y + 30, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Assinar" })).toBeEnabled();
    await page.getByRole("button", { name: "Limpar" }).click();
    await expect(page.getByRole("button", { name: "Assinar" })).toBeDisabled();

    await area.scrollIntoViewIfNeeded();
    const c2 = (await area.boundingBox())!;
    await page.mouse.move(c2.x + 20, c2.y + 20);
    await page.mouse.down();
    await page.mouse.move(c2.x + c2.width - 20, c2.y + c2.height - 20, { steps: 8 });
    await page.mouse.up();
    const t0 = Date.now();
    await page.getByRole("button", { name: "Assinar" }).click();
    await expect(page.getByText("Assinado eletronicamente em 23/12/2026 10:20")).toBeVisible();
    console.log(`registro em ${Date.now() - t0} ms em ${largura} px`);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(proposta.assinaturas).toBe(1);
    await expect(page.getByRole("button", { name: "Marcar como Aprovado" })).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });
}

for (const largura of [320, 390, 820]) {
  test.describe(`toque em ${largura} px`, () => {
    test.use({ hasTouch: true });
    test(`o traço com o dedo não rola a página em ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 480 });
      const { area } = await prepararAssinatura(page);
      const antes = await medidas(page);
      const caixa = (await area.boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      const ponto = (x: number, y: number) => [{ x, y, id: 1 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: ponto(caixa.x + 20, caixa.y + 20) });
      // Arrasto vertical longo: sem touch-action none a página rolaria.
      for (let i = 1; i <= 10; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: ponto(caixa.x + 20 + i * 10, caixa.y + 20 + (i * (caixa.height - 40)) / 10) });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const depois = await medidas(page);
      expect(depois.rolagemY).toBe(antes.rolagemY);
      await expect(page.getByRole("button", { name: "Assinar" })).toBeEnabled();
      await conferirSemRolagemHorizontal(page);
    });
  });
}

test("Rascunho mostra o campo desabilitado com o aviso", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await abrirProposta(page);
  await expect(page.getByText("Envie a proposta para colher a assinatura.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Assinar" })).toBeDisabled();
});
