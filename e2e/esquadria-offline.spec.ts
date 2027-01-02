import { expect, test } from "@playwright/test";
import { abrirNovoOrcamento, criarOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

test("monta a esquadria sem conexão com os dados guardados e sincroniza ao religar (FR-014)", async ({ page, context }) => {
  const api = await simularOrcamentos(page);
  await entrar(page);
  await abrirNovoOrcamento(page);
  await criarOrcamento(page);
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await page.getByLabel("Largura (cm)").fill("200");
  await page.getByLabel("Altura (cm)").fill("120");
  // Com conexão, as tipologias, linhas e cores ficam guardadas no aparelho.
  await expect(page.getByText("#0001")).toBeVisible();
  await expect(page.getByLabel("Tipo do item")).toBeEnabled();

  await context.setOffline(true);
  await page.getByLabel("Produto").selectOption("JANELA");
  await page.getByLabel("Tipo do item").selectOption({ label: "Esquadria de alumínio" });
  await expect(page.getByLabel("Tipologia")).toHaveValue("7");
  await expect(page.getByLabel("Linha do perfil")).toHaveValue("2");
  await expect(page.getByLabel("Cor", { exact: true })).toHaveValue("1");

  const item = page.getByLabel("Item 1");
  await expect(item.getByText("Marco superior/inferior")).toBeVisible();
  await expect(item).toContainText("53,0 cm");
  await expect(item).toContainText("116,0 cm");
  await expect(item).toContainText("19,92 m");
  await expect(item).toContainText("Vidro R$ 912,00");
  await expect(item).toContainText("Perfil R$ 756,96");
  await expect(page.getByLabel("Resumo do orçamento")).toContainText("R$ 1.668,96");
  await expect(page.getByText("Aguardando sincronização")).toBeVisible();

  // Trocar a linha recalcula na hora, sem rede.
  await page.getByLabel("Linha do perfil").selectOption({ label: "Gold 30" });
  await expect(item).toContainText("53,5 cm");
  await expect(item).toContainText("R$ 1.947,84");
  await page.getByLabel("Linha do perfil").selectOption({ label: "Suprema 25" });
  await expect(item).toContainText("R$ 1.668,96");
  await page.waitForTimeout(900);
  expect(api.puts).toHaveLength(0);

  await context.setOffline(false);
  await expect.poll(() => api.puts.length).toBe(1);
  expect(api.puts[0].itens[0]).toMatchObject({ tipo: "ESQUADRIA", esquadria: { tipologiaId: 7, linhaId: 2, corId: 1 } });
  expect(api.criados.size).toBe(1);
  await expect(page.getByText("Aguardando sincronização")).toHaveCount(0);
  await expect(page.getByLabel("Resumo do orçamento")).toContainText("R$ 1.668,96");
});

test("a tipologia de alumínio da biblioteca chega ao orçamento como esquadria (HU-08)", async ({ page }) => {
  await simularOrcamentos(page);
  await entrar(page);
  await page.goto("/sistema/orcamentos/novo?tipologia=7");
  await expect(page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
  await criarOrcamento(page);
  await expect(page.getByLabel("Tipologia")).toHaveValue("7");
  await expect(page.getByLabel("Tipo do item")).toHaveValue("ESQUADRIA");
});
