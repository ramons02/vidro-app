import { test } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { abrirNovoOrcamento, criarOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

for (const largura of [320, 390, 820]) {
  test(`item de esquadria sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularOrcamentos(page);
    await entrar(page);
    await abrirNovoOrcamento(page);
    await criarOrcamento(page);
    await page.getByLabel("Produto").selectOption("JANELA");
    await page.getByLabel("Tipo do item").selectOption({ label: "Esquadria de alumínio" });
    await page.getByLabel("Largura (cm)").fill("1000");
    await page.getByLabel("Altura (cm)").fill("1000");
    await page.getByLabel("Quantidade").fill("999");
    await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
    await page.getByLabel("Item 1").getByText("Marco superior/inferior").waitFor();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Cor", { exact: true }).selectOption({ label: "Natural anodizado" });
    await page.getByLabel("Linha do perfil").selectOption({ label: "Gold 30" });
    await conferirSemRolagemHorizontal(page);
  });
}
