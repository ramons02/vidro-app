import { escolherProduto } from "./apoio-orcamento";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { criarServidor } from "./apoio-sincronizacao";

async function entrar(page: Page) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
}

async function aparelho(browser: Browser, servidor: ReturnType<typeof criarServidor>, largura = 390) {
  const context = await browser.newContext({ viewport: { width: largura, height: 800 } });
  const page = await context.newPage();
  await servidor.instalar(page);
  await entrar(page);
  return { context, page };
}

/** Aparelho B cria o orçamento, os dois o têm, B edita offline e A edita online em seguida. */
async function prepararConflito(browser: Browser, servidor: ReturnType<typeof criarServidor>, larguraB = 390) {
  const b = await aparelho(browser, servidor, larguraB);
  await b.page.goto("/sistema/orcamentos/novo");
  await expect(b.page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
  await b.page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
  await b.page.getByLabel("Descrição da obra").fill("Obra original");
  await b.page.getByRole("button", { name: "Criar orçamento" }).click();
  await escolherProduto(b.page);
  await b.page.getByLabel("Largura (cm)").fill("120");
  await b.page.getByLabel("Altura (cm)").fill("190");
  await b.page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await expect(b.page.getByText("#0001")).toBeVisible();
  await expect(b.page.getByText("Aguardando sincronização")).toHaveCount(0);

  const a = await aparelho(browser, servidor);
  await expect.poll(() => servidor.estado.bases).toBeGreaterThan(1);
  const url = b.page.url();
  await expect(async () => {
    await a.page.goto(url);
    await expect(a.page.getByLabel("Descrição da obra")).toHaveValue("Obra original", { timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  return { a, b };
}

test("edição offline mais antiga perde o conflito: versão descartada fica guardada com Ver minha versão e Dispensar (FR-013, FR-014)", async ({ browser }) => {
  const servidor = criarServidor();
  const { a, b } = await prepararConflito(browser, servidor);

  await b.context.setOffline(true);
  await b.page.getByLabel("Descrição da obra").fill("Obra editada no aparelho B");
  await expect(b.page.getByText("Aguardando sincronização")).toBeVisible();
  await b.page.waitForTimeout(900);

  await a.page.getByLabel("Descrição da obra").fill("Obra editada no aparelho A");
  await expect.poll(() => servidor.estado.puts.length).toBe(1);

  await b.context.setOffline(false);
  const aviso = b.page.getByText(/foi mantida a alteração mais recente/);
  await expect(aviso).toBeVisible({ timeout: 40_000 });
  await expect(b.page.getByLabel("Descrição da obra")).toHaveValue("Obra editada no aparelho A");
  await conferirSemRolagemHorizontal(b.page);

  await b.page.getByRole("button", { name: "Ver minha versão" }).click();
  await expect(b.page.getByRole("dialog", { name: "Minha versão" })).toContainText("Obra editada no aparelho B");
  await b.page.getByRole("button", { name: "Fechar" }).click();
  await b.page.getByRole("button", { name: "Dispensar" }).click();
  await expect(aviso).toHaveCount(0);
  await a.context.close();
  await b.context.close();
});

test("edição offline mais recente vence e o aparelho é avisado (FR-013)", async ({ browser }) => {
  const servidor = criarServidor();
  const { a, b } = await prepararConflito(browser, servidor);

  await a.page.getByLabel("Descrição da obra").fill("Obra editada no aparelho A");
  await expect.poll(() => servidor.estado.puts.length).toBe(1);
  await b.context.setOffline(true);
  await b.page.waitForTimeout(1200);
  await b.page.getByLabel("Descrição da obra").fill("Obra editada no aparelho B");
  await b.page.waitForTimeout(900);
  await b.context.setOffline(false);
  await expect(b.page.getByText("Esta alteração substituiu uma mais antiga feita em outro aparelho.")).toBeVisible({ timeout: 40_000 });
  await expect(b.page.getByLabel("Descrição da obra")).toHaveValue("Obra editada no aparelho B");
  await expect(b.page.getByRole("button", { name: "Ver minha versão" })).toHaveCount(0);
  await a.context.close();
  await b.context.close();
});
