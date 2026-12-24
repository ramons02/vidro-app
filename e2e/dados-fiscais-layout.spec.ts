import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaOk, simularInicioVazio, simularSessao } from "./apoio";

const CLIENTE = {
  id: 1,
  nome: "Maria Exemplo",
  telefone: "31988221010",
  email: null,
  endereco: "Rua Exemplo",
  cidade: "Belo Horizonte",
  ativo: true,
  idLocal: null,
  tipoDocumento: "CNPJ",
};
const COMPLETO = { ...CLIENTE, documentoMascarado: "**.***.***/01DE-35", numero: "100", bairro: "Centro", uf: "MG", cep: "30110000" };

for (const largura of [320, 390, 820]) {
  test(`dados da vidraçaria sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    await simularInicioVazio(page);
    await page.route("**/api/vidracaria", (rota) => rota.fulfill(respostaOk("Dados da vidraçaria.", null)));
    await entrarEAbrirModulo(page, /Dados da vidraçaria/, "Dados da vidraçaria");
    await expect(page.getByLabel("CNPJ")).toBeVisible();
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Informe um CNPJ válido.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });

  test(`cliente com documento e endereço sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    await simularInicioVazio(page);
    await page.route("**/api/clientes**", (rota) => {
      const url = new URL(rota.request().url());
      if (url.pathname === "/api/clientes/1") return rota.fulfill(respostaOk("Cliente.", COMPLETO));
      if (url.pathname === "/api/clientes/1/documento") return rota.fulfill(respostaOk("Documento.", { documento: "12ABC34501DE35" }));
      if (url.pathname === "/api/clientes/1/historico") return rota.fulfill(respostaOk("Histórico.", []));
      return rota.fulfill(respostaOk("Clientes.", [CLIENTE]));
    });
    await entrarEAbrirModulo(page, /^Clientes/, "Clientes");
    await page.getByText("Maria Exemplo").first().click();
    await expect(page.getByText("CNPJ **.***.***/01DE-35")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Editar" }).click();
    await expect(page.getByLabel("CPF ou CNPJ")).toHaveValue("12ABC34501DE35");
    await conferirSemRolagemHorizontal(page);
  });
}
