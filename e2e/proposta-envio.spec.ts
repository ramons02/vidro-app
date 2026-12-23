import { expect, test } from "@playwright/test";
import { abrirProposta, URL_WHATSAPP } from "./apoio-proposta";

test("ver a proposta, tentar enviar sem conexão, enviar e reenviar (CA-1, CA-3, CA-4, CA-5, FR-010)", async ({ page, context }) => {
  const { proposta } = await abrirProposta(page);
  const folha = page.getByLabel("Proposta", { exact: true });
  await expect(folha).toContainText("Cliente: Maria Fernandes");
  await expect(folha).toContainText("Vidro Temperado incolor 8mm");
  await expect(folha).toContainText("TotalR$ 996,36");
  await expect(folha.locator("img")).toBeVisible();

  await context.setOffline(true);
  await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
  await expect(page.getByText("O envio exige conexão. O orçamento continua como Rascunho.")).toBeVisible();
  expect(proposta.envios).toBe(0);
  await context.setOffline(false);

  const [aba] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("button", { name: "Enviar por WhatsApp" }).click(),
  ]);
  await expect.poll(() => aba.url()).toBe(URL_WHATSAPP);
  await expect(page.locator(".pill:visible", { hasText: "Enviado" })).toBeVisible();
  await expect(folha).toContainText("válida até 07/01/2027");
  expect(proposta.envios).toBe(1);

  await page.getByRole("link", { name: "Voltar ao orçamento" }).click();
  await expect(page.locator(".pill:visible", { hasText: "Enviado" })).toBeVisible();
});

test("Gerar PDF busca o arquivo autenticado", async ({ page, context }) => {
  const { proposta } = await abrirProposta(page);
  await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Gerar PDF" }).click()]);
  await expect.poll(() => proposta.pdfs).toBe(1);
});
