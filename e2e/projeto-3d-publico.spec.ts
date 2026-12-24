import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { simularPublico, TOKEN } from "./apoio-projeto3d";

for (const largura of [320, 390, 820]) {
  test.describe(`página pública do 3D em ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: 800 } });

    test("abre sem login, mostra o modelo e não rola na horizontal", async ({ page }) => {
      const pedidos = await simularPublico(page);
      const autenticacao: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes("/api/auth/")) autenticacao.push(r.url());
      });
      await page.goto(`/3d/${TOKEN}`);
      await expect(page.getByRole("heading", { name: "Projeto em 3D", level: 1 })).toBeVisible();
      await expect(page.getByText("Ilustração gerada a partir das medidas do orçamento. Cores e acabamentos podem variar.")).toBeVisible();
      await expect(page.getByRole("img", { name: "Arte Vidros" })).toBeVisible();
      // O modelo é montado no aparelho: o canvas aparece, ou o aviso de aparelho sem 3D.
      await expect(page.locator("canvas, [data-sem-webgl]").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Ver no ambiente" })).toHaveCount(0);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await conferirSemRolagemHorizontal(page);
      expect(autenticacao).toEqual([]);
      for (const p of pedidos) expect(Object.keys(p.cabecalhos)).not.toContain("authorization");
    });

    test("seletor de itens e Reiniciar vista", async ({ page }) => {
      await simularPublico(page);
      await page.goto(`/3d/${TOKEN}`);
      const seletor = page.getByLabel("Item", { exact: true });
      await expect(seletor.locator("option")).toHaveText(["Item 1 de 2", "Item 2 de 2"]);
      await seletor.selectOption({ label: "Item 2 de 2" });
      await expect(page.getByText("Vidro Espelho 4mm").first()).toBeVisible();
      await page.getByRole("button", { name: "Reiniciar vista" }).click();
      await conferirSemRolagemHorizontal(page);
    });

    test("Ver no ambiente mostra a foto com a peça na posição salva, com diferença de até 1%", async ({ page }) => {
      await simularPublico(page, { ambiente: true });
      await page.goto(`/3d/${TOKEN}`);
      await page.getByRole("button", { name: "Ver no ambiente" }).click();
      const foto = page.locator("[data-ambiente-foto] img");
      const marcador = page.locator("[data-marcador-peca]");
      await expect(foto).toBeVisible();
      await expect(page.getByRole("button", { name: "Ver só a peça" })).toBeVisible();
      const f = (await foto.boundingBox())!;
      const m = (await marcador.boundingBox())!;
      expect(f.width).toBeLessThanOrEqual(largura);
      expect(Math.abs((m.x + m.width / 2 - f.x) / f.width - 0.4)).toBeLessThanOrEqual(0.01);
      expect(Math.abs((m.y + m.height / 2 - f.y) / f.height - 0.55)).toBeLessThanOrEqual(0.01);
      expect(Math.abs(m.width / f.width - 0.3)).toBeLessThanOrEqual(0.01);
      await conferirSemRolagemHorizontal(page);
      await page.getByRole("button", { name: "Ver só a peça" }).click();
      await expect(page.getByRole("button", { name: "Ver no ambiente" })).toBeVisible();
    });

    test("link inválido mostra a mensagem exata", async ({ page }) => {
      await simularPublico(page, { invalido: true });
      await page.goto(`/3d/${TOKEN}`);
      await expect(page.getByText("Link inválido ou expirado.")).toBeVisible();
      await conferirSemRolagemHorizontal(page);
    });
  });
}

test("sem conexão avisa que a visualização exige conexão", async ({ page }) => {
  await page.route("**/api/publico/projeto-3d/**", (r) => r.abort("internetdisconnected"));
  await page.goto(`/3d/${TOKEN}`);
  await expect(page.getByText("Sem conexão. A visualização 3D exige conexão.")).toBeVisible();
});

test("token mal formado mostra link inválido sem chamar o servidor", async ({ page }) => {
  const pedidos = await simularPublico(page);
  await page.goto("/3d/curto");
  await expect(page.getByText("Link inválido ou expirado.")).toBeVisible();
  expect(pedidos).toHaveLength(0);
});

test("a rota pública responde com noindex, no-store e no-referrer", async ({ request }) => {
  const r = await request.get(`/3d/${TOKEN}`);
  expect(r.headers()["x-robots-tag"]).toContain("noindex");
  expect(r.headers()["cache-control"]).toContain("no-store");
  expect(r.headers()["referrer-policy"]).toBe("no-referrer");
});
