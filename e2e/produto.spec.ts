import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { abrirNovoOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

/** HU-36 (T022): passo a passo do item, com a maquete acompanhando cada escolha. FR-001, FR-006, FR-010, SC-002. */
for (const largura of [320, 390, 820]) {
  test(`janela de correr com maquete em ${largura} px`, async ({ page }, info) => {
    await page.setViewportSize({ width: largura, height: 900 });
    const api = await simularOrcamentos(page);
    await entrar(page);
    await abrirNovoOrcamento(page);
    await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
    await page.getByLabel("Descrição da obra").fill("Janela da sala");
    await page.getByRole("button", { name: "Criar orçamento" }).click();

    await expect(page.getByText("Escolha o produto do item 1 para sincronizar.")).toBeVisible();
    await page.getByLabel("Produto").selectOption("JANELA");
    await page.getByLabel("Modelo").selectOption("janela-correr");
    const maquete = page.locator("[data-maquete-item='janela-correr']");
    await expect(maquete.locator("canvas")).toBeVisible();
    await expect(maquete).toContainText("Medidas ilustrativas");

    await page.getByLabel("Largura (cm)").fill("240");
    await page.getByLabel("Altura (cm)").fill("110");
    await expect(maquete).not.toContainText("Medidas ilustrativas");
    for (const folhas of ["2", "3", "6", "4"]) {
      await page.getByLabel("Folhas").selectOption(folhas);
      await expect(maquete.locator("canvas")).toBeVisible();
      await info.attach(`janela-${folhas}-folhas-${largura}`, { body: await maquete.screenshot(), contentType: "image/png" });
      await maquete.screenshot({ path: info.outputPath(`janela-${folhas}-folhas.png`) });
    }
    await page.getByLabel("Cor das ferragens").selectOption("PRETO");
    await conferirSemRolagemHorizontal(page);

    // O app salva a cada pausa: a escolha final chega pelo primeiro envio ou pelas alterações seguintes.
    await expect
      .poll(() => [...api.posts, ...api.puts].at(-1)?.itens[0])
      .toMatchObject({ produto: "JANELA", modeloPeca: "janela-correr", folhas: 4, corFerragem: "PRETO" });
    expect(api.posts).toHaveLength(1);
    await expect(page.getByText("Escolha o produto do item 1 para sincronizar.")).toHaveCount(0);
  });
}

test("sem o 3D baixado e sem conexão, o passo a passo segue com o texto das escolhas", async ({ page, context }) => {
  await simularOrcamentos(page);
  await entrar(page);
  await abrirNovoOrcamento(page);
  await context.setOffline(true);
  await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
  await page.getByLabel("Descrição da obra").fill("Box");
  await page.getByRole("button", { name: "Criar orçamento" }).click();

  await page.getByLabel("Produto").selectOption("BOX");
  await page.getByLabel("Modelo").selectOption("box-canto");
  await expect(page.locator("[data-maquete-item='box-canto'] [data-sem-3d]")).toHaveText("Box de canto, 3 folhas, ferragens cromadas");
  await expect(page.getByLabel("Largura (cm)")).toBeVisible();
});
