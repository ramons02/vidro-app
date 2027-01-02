import { test } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { escolherProduto, abrirNovoOrcamento, criarOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

for (const largura of [320, 390, 820]) {
  test(`orçamento sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularOrcamentos(page);
    await entrar(page);
    await abrirNovoOrcamento(page);
    await conferirSemRolagemHorizontal(page);
    await criarOrcamento(page, "Maria Fernandes", "Box de banheiro com espelho e porta de correr para a suíte principal da casa");
    await page.getByLabel("Largura (cm)").fill("120,5");
    await page.getByLabel("Altura (cm)").fill("190");
    await page.getByRole("button", { name: "+ Adicionar item" }).click();
    await page.getByRole("button", { name: "+ Adicionar item" }).click();
    await escolherProduto(page, 1);
    await escolherProduto(page, 2);
    await page.getByLabel("Largura (cm)").nth(1).fill("1000");
    await page.getByLabel("Altura (cm)").nth(1).fill("1000");
    await page.getByLabel("Quantidade").nth(1).fill("999");
    await page.getByLabel("Vidro", { exact: true }).nth(1).selectOption({ label: "Temperado incolor 8mm" });
    await conferirSemRolagemHorizontal(page);
  });
}
