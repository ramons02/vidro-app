import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal, respostaOk } from "./apoio";
import { abrirNovoOrcamento, CLIENTES, entrar, simularOrcamentos } from "./apoio-orcamento";

const COM_TIPO = [
  { ...CLIENTES[0], tipoDocumento: "CNPJ" },
  { ...CLIENTES[1], tipoDocumento: "CPF" },
  CLIENTES[2],
];

for (const largura of [320, 390, 820]) {
  test(`solicitação de nota fiscal sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularOrcamentos(page);
    await page.route("**/api/clientes**", (r) => r.fulfill(respostaOk("Clientes listados.", COM_TIPO)));
    await entrar(page);
    await abrirNovoOrcamento(page);
    const campo = page.getByLabel("Solicitar nota fiscal");
    await expect(campo).not.toBeChecked();
    await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
    await expect(campo).toBeChecked();
    await expect(campo).toBeDisabled();
    await expect(page.getByText("Para clientes PJ (CNPJ), a emissão de nota fiscal é obrigatória para MEI.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Cliente").selectOption({ label: "Carlos Lima" });
    await expect(campo).toBeEnabled();
    await campo.uncheck();
    await expect(page.getByText("Confirme com a contadora se esta venda pode ficar sem nota individual.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });
}
