import { expect, test } from "@playwright/test";
import { escolherProduto, abrirNovoOrcamento, criarOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

test("monta e edita o orçamento sem conexão e sincroniza ao religar, sem duplicar (CA-5, CA-6)", async ({ page, context }) => {
  const api = await simularOrcamentos(page);
  await entrar(page);
  await abrirNovoOrcamento(page);

  await context.setOffline(true);
  await criarOrcamento(page);
  await expect(page.getByText("Sem número")).toBeVisible();
  await expect(page.getByText("Aguardando sincronização")).toBeVisible();
  await expect(page.getByText("Rascunho", { exact: true })).toBeVisible();

  await page.getByLabel("Largura (cm)").fill("120");
  await page.getByLabel("Altura (cm)").fill("190");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  const resumo = page.getByLabel("Resumo do orçamento");
  await expect(resumo).toContainText("R$ 866,40");
  await expect(resumo).toContainText("R$ 996,36");
  await page.getByRole("button", { name: "+ Adicionar item" }).click();
  await escolherProduto(page, 1);
  await page.getByLabel("Largura (cm)").nth(1).fill("100");
  await page.getByLabel("Altura (cm)").nth(1).fill("100");
  await page.getByLabel("Quantidade").nth(1).fill("3");
  await page.getByLabel("Vidro", { exact: true }).nth(1).selectOption({ label: "Espelho 4mm" });
  await expect(resumo).toContainText("R$ 2.216,40");
  await expect(resumo).toContainText("R$ 2.548,86");
  await page.waitForTimeout(900);
  expect(api.posts).toHaveLength(0);

  await context.setOffline(false);
  await expect(page.getByText("#0001")).toBeVisible();
  await expect(page.getByText("Aguardando sincronização")).toHaveCount(0);
  expect(api.posts).toHaveLength(1);
  expect(api.posts[0].itens).toHaveLength(2);
  expect(api.criados.size).toBe(1);
  await expect(resumo).toContainText("R$ 2.548,86");

  // Editar depois de sincronizado reenvia por PUT sobre a versão atual, sem criar outro orçamento.
  await page.getByLabel("Instalação (%)").fill("10");
  await expect(resumo).toContainText("Instalação (10%)");
  await expect.poll(() => api.puts.length).toBe(1);
  expect(api.puts[0].versao).toBe(1);
  expect(api.criados.size).toBe(1);
  await expect(resumo).toContainText("R$ 2.438,04");
});

test("a escolha da calculadora chega ao orçamento com o item preenchido (HU-10)", async ({ page }) => {
  await simularOrcamentos(page);
  await entrar(page);
  await page.goto("/sistema/orcamentos/novo?largura=120.0&altura=190.0&quantidade=3&material=2");
  await expect(page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
  await criarOrcamento(page);
  await expect(page.getByLabel("Largura (cm)")).toHaveValue("120,0");
  await expect(page.getByLabel("Quantidade")).toHaveValue("3");
  await expect(page.getByLabel("Vidro", { exact: true })).toHaveValue("2");
  await expect(page.getByLabel("Resumo do orçamento")).toContainText("R$ 2.599,20");
});
