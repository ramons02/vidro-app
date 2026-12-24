import { expect, test } from "@playwright/test";
import { SITE_COM_CONTATOS, SITE_SEM_CONTATOS } from "./apoio-site";

for (const base of [SITE_SEM_CONTATOS, SITE_COM_CONTATOS]) {
  test(`o site não define cookies nem chama /api ou terceiros (${base.slice(-4)}) (FR-016, SC-007)`, async ({ page, context }) => {
    const pedidos: string[] = [];
    page.on("request", (r) => pedidos.push(r.url()));
    const resposta = await page.goto(`${base}/`);
    await page.waitForLoadState("networkidle");
    expect(resposta!.headers()["set-cookie"]).toBeUndefined();
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe("");
    const origem = new URL(base).origin;
    for (const u of pedidos) {
      const url = new URL(u);
      if (url.protocol === "data:" || url.protocol === "blob:") continue;
      expect(url.origin, u).toBe(origem);
      expect(url.pathname.startsWith("/api"), u).toBe(false);
    }
  });
}

test("cabeçalhos de segurança na raiz (FR-016)", async ({ request }) => {
  const r = await request.get(`${SITE_SEM_CONTATOS}/`);
  const h = r.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-frame-options"]).toBe("DENY");
});

test("metadados: título, descrição e Open Graph com a logo (FR-014)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  await expect(page).toHaveTitle("Arte Vidros | Tudo em vidros em um só lugar");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Vidraçaria e esquadrias de alumínio: box, portas, janelas, sacadas, guarda-corpos e espelhos, da medição à instalação.",
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "pt_BR");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /logo/);
});

test("o site não é coberto pelo service worker nem expõe rotas do sistema (HU-22)", async ({ request }) => {
  const sw = await (await request.get(`${SITE_SEM_CONTATOS}/sw.js`)).text();
  expect(sw).not.toMatch(/"\/"\s*[,\]]/);
  const html = await (await request.get(`${SITE_SEM_CONTATOS}/`)).text();
  expect(html).not.toContain("/sistema/clientes");
  expect(html).not.toContain("/sistema/financeiro");
});
