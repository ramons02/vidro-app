import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { abrirProposta } from "./apoio-proposta";
import { simularProjeto3d, PNG_8X6 } from "./apoio-projeto3d";
import type { simularOrcamentos } from "./apoio-orcamento";

/** A API falsa de orçamentos só trata gravações; a tela de posicionamento também lê o orçamento. */
async function simularLeituraOrcamento(page: Page, api: Awaited<ReturnType<typeof simularOrcamentos>>) {
  await page.route(/\/api\/orcamentos\/\d+$/, (r) => {
    if (r.request().method() !== "GET") return r.fallback();
    const o = [...api.criados.values()][0];
    return r.fulfill({ status: 200, json: { sucesso: true, mensagem: "Orçamento encontrado.", dados: o, erros: [] } });
  });
}

for (const largura of [320, 390, 820]) {
  test.describe(`projeto 3D no sistema em ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    test("proposta mostra o QR Code, desativa e gera novo link", async ({ page }) => {
      await abrirProposta(page);
      const bloco = page.getByRole("region", { name: "Veja em 3D" });
      await expect(bloco.getByRole("img", { name: "QR Code: Veja em 3D" })).toBeVisible();
      await conferirSemRolagemHorizontal(page);
      await bloco.getByRole("button", { name: "Desativar link 3D" }).click();
      await bloco.getByRole("button", { name: "Confirmar desativação" }).click();
      await expect(bloco.getByText("Link 3D desativado.")).toBeVisible();
      await expect(bloco.getByText("O link 3D está desativado.")).toBeVisible();
      await expect(bloco.getByText(/QR Code dos PDFs já enviados/)).toBeVisible();
      await conferirSemRolagemHorizontal(page);
      await bloco.getByRole("button", { name: "Gerar novo link" }).click();
      await expect(bloco.getByText("Novo link 3D criado.")).toBeVisible();
      await expect(bloco.getByRole("img", { name: "QR Code: Veja em 3D" })).toBeVisible();
    });

    test("anexa a foto, posiciona a peça e salva", async ({ page }) => {
      const { api: orcamentos } = await abrirProposta(page);
      const api = await simularProjeto3d(page, "VIGENTE");
      await simularLeituraOrcamento(page, orcamentos);
      await page.getByRole("link", { name: "Foto do local e posição da peça" }).click();
      await expect(page.getByText("A foto aparece para quem tiver o link. Evite pessoas e documentos.")).toBeVisible();
      await conferirSemRolagemHorizontal(page);

      await page.getByLabel("Foto do local").setInputFiles({ name: "local.png", mimeType: "image/png", buffer: PNG_8X6 });
      await expect(page.getByText("Foto salva.")).toBeVisible();
      expect(api.puts.filter((p) => p.caminho.endsWith("/foto"))).toHaveLength(1);
      const area = page.locator("[data-ambiente-foto]");
      await expect(area).toBeVisible();
      await conferirSemRolagemHorizontal(page);

      await area.scrollIntoViewIfNeeded();
      const caixa = (await area.boundingBox())!;
      await page.mouse.move(caixa.x + caixa.width * 0.5, caixa.y + caixa.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(caixa.x + caixa.width * 0.25, caixa.y + caixa.height * 0.75, { steps: 4 });
      await page.mouse.up();
      await page.getByLabel("Rotação").fill("10");
      await page.getByRole("button", { name: "Salvar posição" }).click();
      await expect(page.getByText("Posição salva.")).toBeVisible();
      const salvo = api.posicao as { itemId: number; x: number; y: number; rotacao: number };
      expect(Math.abs(salvo.x - 0.25)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(salvo.y - 0.75)).toBeLessThanOrEqual(0.02);
      expect(salvo.rotacao).toBe(10);
      await conferirSemRolagemHorizontal(page);
    });

    test("recusa foto de tipo inválido no aparelho", async ({ page }) => {
      const { api: orcamentos } = await abrirProposta(page);
      const api = await simularProjeto3d(page, "VIGENTE");
      await simularLeituraOrcamento(page, orcamentos);
      await page.getByRole("link", { name: "Foto do local e posição da peça" }).click();
      await page.getByLabel("Foto do local").setInputFiles({ name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
      await expect(page.getByText("Envie uma foto JPG ou PNG de até 2 MB.")).toBeVisible();
      expect(api.puts).toHaveLength(0);
    });
  });
}
