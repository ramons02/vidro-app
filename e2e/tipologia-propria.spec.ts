import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo } from "./apoio";
import { AMOSTRA, lin, simularTipologias, type EstadoTip } from "./apoio-tipologias";

const abrir = (page: Parameters<typeof entrarEAbrirModulo>[0]) => entrarEAbrirModulo(page, /Tipologias/, "Tipologias");
const estadoPadrao = (): EstadoTip => ({
  tipologias: AMOSTRA.map((t) => ({ ...t })),
  linhas: [lin(1, "Suprema 25"), lin(2, "Gold 30", "40.00", "2.5", "3.5"), lin(3, "Antiga 20", "30.00", "2.0", "3.0", false)],
  proximoId: 100,
  corpos: [],
  chamadasLista: 0,
});

test("cadastra tipologia de alumínio, vê a etiqueta Minha e exclui (CA-1 a CA-7)", async ({ page }) => {
  const e = estadoPadrao();
  await simularTipologias(page, e);
  await abrir(page);
  await page.getByRole("link", { name: "+ Nova tipologia" }).click();
  await expect(page.getByRole("heading", { name: "Nova tipologia", level: 2 })).toBeVisible();

  await page.getByRole("button", { name: "Salvar tipologia" }).click();
  await expect(page.getByText("Informe o nome da tipologia.")).toBeVisible();

  await page.getByLabel("Nome", { exact: true }).fill("Janela 2 folhas");
  await page.getByRole("button", { name: "Salvar tipologia" }).click();
  await expect(page.getByText("Já existe uma tipologia com esse nome.")).toBeVisible();

  await page.getByLabel("Nome", { exact: true }).fill("Janela veneziana 3 folhas");
  await page.getByLabel("Nº de folhas").fill("3");
  await expect(page.getByLabel("Linha do perfil")).toHaveValue("2");
  await expect(page.getByLabel("Trespasse entre folhas (cm)")).toHaveValue("2,5");
  await page.getByLabel("Desconto na altura da folha (cm)").fill("4,5");
  await expect(page.getByRole("row", { name: /Folha montante/ })).toContainText("115,5 cm");
  await expect(page.getByRole("row", { name: /Folha travessa/ })).toContainText("69,2 cm");
  await page.getByLabel("Marco com meia esquadria (corte 45°)").uncheck();
  await expect(page.getByRole("row", { name: /Marco lateral/ })).toContainText("90° / 90°");
  await page.getByRole("button", { name: "Salvar tipologia" }).click();

  await expect(page.getByText("Tipologia cadastrada.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Minhas" })).toHaveAttribute("aria-pressed", "true");
  const cartao = page.getByRole("article", { name: "Janela veneziana 3 folhas" });
  await expect(cartao).toContainText("Minha");
  expect(e.corpos.at(-1)).toEqual({
    nome: "Janela veneziana 3 folhas",
    categoria: "ALUMINIO",
    folhas: 3,
    modelo: "JANELA",
    linhaAluminioId: 2,
    trespasseCm: "2.5",
    descontoAlturaCm: "4.5",
    meiaEsquadria: false,
  });

  await cartao.getByRole("button", { name: "Excluir Janela veneziana 3 folhas" }).click();
  await expect(page.getByText("Esta tipologia sairá da biblioteca. Orçamentos já feitos não mudam.")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(cartao).toHaveCount(0);
  await expect(page.getByText('Você ainda não cadastrou tipologias. Toque em "+ Nova tipologia".')).toBeVisible();
});

test("cadastra tipologia de vidro sem campos de alumínio", async ({ page }) => {
  const e = estadoPadrao();
  await simularTipologias(page, e);
  await abrir(page);
  await page.getByRole("link", { name: "+ Nova tipologia" }).click();
  await expect(page.getByRole("heading", { name: "Nova tipologia", level: 2 })).toBeVisible();
  await page.getByRole("form", { name: "Nova tipologia" }).getByLabel("Categoria").selectOption("VIDRO_TEMPERADO");
  await expect(page.getByLabel("Linha do perfil")).toHaveCount(0);
  await page.getByLabel("Nome", { exact: true }).fill("Box meu");
  await page.getByLabel("Modelo do desenho").selectOption("BOX");
  await page.getByRole("button", { name: "Salvar tipologia" }).click();
  await expect(page.getByRole("article", { name: "Box meu" })).toContainText("Minha");
  expect(e.corpos.at(-1)).toEqual({ nome: "Box meu", categoria: "VIDRO_TEMPERADO", folhas: 2, modelo: "BOX" });
});

test("sem linha ativa, Alumínio avisa e Salvar fica desabilitado", async ({ page }) => {
  const e = estadoPadrao();
  e.linhas = [];
  await simularTipologias(page, e);
  await abrir(page);
  await page.getByRole("link", { name: "+ Nova tipologia" }).click();
  await expect(page.getByText(/Cadastre uma linha de alumínio antes de criar esta tipologia\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar tipologia" })).toBeDisabled();
});

for (const largura of [320, 390, 820]) {
  test(`formulário sem rolagem horizontal em ${largura}px (FR-018)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularTipologias(page, estadoPadrao());
    await abrir(page);
    await page.getByRole("link", { name: "+ Nova tipologia" }).click();
    await expect(page.getByRole("heading", { name: "Nova tipologia", level: 2 })).toBeVisible();
    await page.getByLabel("Nome", { exact: true }).fill("Janela veneziana com um nome muito comprido para testar a quebra de linha");
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/tipologia-form-${largura}.png`, fullPage: true });
  });
}
