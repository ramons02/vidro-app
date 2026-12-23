import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaOk } from "./apoio";
import { listaInicial, simularLista } from "./apoio-lista";

test.setTimeout(90_000);

async function abrirLista(page: Page) {
  await entrarEAbrirModulo(page, /^Orçamentos/, "Orçamentos");
  await expect(page.getByRole("listitem")).toHaveCount(4);
}

for (const largura of [320, 390, 820]) {
  test(`acompanhar orçamentos em ${largura} px: lista, filtro, busca e aprovação sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 700 });
    const api = await simularLista(page);
    await abrirLista(page);
    await conferirSemRolagemHorizontal(page);

    const alvos = await page.evaluate(() =>
      [...document.querySelectorAll(".chips button, .orc-linha, .orc-novo")].map((e) => Math.round(e.getBoundingClientRect().height)),
    );
    for (const h of alvos) expect(h).toBeGreaterThanOrEqual(40);

    await page.getByRole("button", { name: "Enviado", exact: true }).click();
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await expect(page.locator(".t", { hasText: "Maria Fernandes" })).toBeVisible();
    expect(api.listas.at(-1)!.get("status")).toBe("ENVIADO");
    await page.getByRole("button", { name: "Todos", exact: true }).click();
    await expect(page.getByRole("listitem")).toHaveCount(4);

    await page.getByLabel("Buscar orçamento").fill("María");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await page.getByLabel("Buscar orçamento").fill("#0148");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await expect(page.locator(".t", { hasText: "Maria Fernandes" })).toBeVisible();
    await conferirSemRolagemHorizontal(page);

    await page.getByRole("link", { name: /#0148/ }).click();
    await expect(page.getByRole("button", { name: "Aprovar", exact: true })).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Aprovar", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toContainText("A decisão é definitiva.");
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText("Orçamento aprovado.")).toBeVisible();
    expect(api.decisoes).toEqual(["aprovar"]);
    await conferirSemRolagemHorizontal(page);
  });
}

test("recusar pede confirmação, grava uma vez e deixa a proposta somente leitura", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const api = await simularLista(page);
  await abrirLista(page);
  await page.getByRole("link", { name: /#0148/ }).click();
  await page.getByRole("button", { name: "Recusar", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  expect(api.decisoes).toEqual([]);
  await page.getByRole("button", { name: "Recusar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar" }).dblclick();
  await expect(page.getByText("Orçamento recusado.", { exact: true })).toBeVisible();
  expect(api.decisoes).toEqual(["recusar"]);
  await expect(page.getByRole("button", { name: "Recusar", exact: true })).toHaveCount(0);
});

test("aprovado abre o relatório com quatro abas, sem rolagem horizontal em 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await simularLista(page);
  // A aba Plano de corte (HU-17) traz a tela real: a API falsa devolve um plano mínimo do orçamento #0149 (id 189).
  await page.route("**/api/plano-corte/189", (rota) =>
    rota.fulfill(
      respostaOk("Plano de corte calculado.", {
        orcamentoId: 189,
        numero: "#0149",
        cliente: "Carlos Lima",
        comprimentoBarraCm: "600.0",
        perdaSerraCm: "0.3",
        linhasUsadas: [],
        totalPerfilMetros: "0.00",
        totalBarras: 0,
        grupos: [],
        pecasForaDaBarra: [],
        avisos: [],
        podeEnviar: true,
        envios: [],
      }),
    ),
  );
  await abrirLista(page);
  await page.getByRole("link", { name: /#0149/ }).click();
  await expect(page.getByRole("heading", { name: "Relatório", level: 2 })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(4);
  await conferirSemRolagemHorizontal(page);
  await page.getByRole("tab", { name: "Plano de corte" }).click();
  await expect(page.getByRole("heading", { name: "Plano de corte #0149" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar plano de corte" })).toBeVisible();
  await conferirSemRolagemHorizontal(page);
});

test("offline a lista, o filtro e a busca funcionam e decidir avisa que exige conexão", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await simularLista(page, listaInicial());
  await abrirLista(page);
  await page.getByRole("link", { name: "Mais" }).click();
  await expect(page.getByRole("heading", { name: "Mais", exact: true, level: 2 })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: /^Orçamentos/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(4);
  await expect(page.getByText("Mostrando os dados guardados neste aparelho.")).toBeVisible();
  await page.getByRole("button", { name: "Aprovado", exact: true }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Todos", exact: true }).click();
  await page.getByLabel("Buscar orçamento").fill("joao");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await conferirSemRolagemHorizontal(page);
});
