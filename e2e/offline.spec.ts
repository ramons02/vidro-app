import { escolherProduto } from "./apoio-orcamento";
import { expect, test } from "@playwright/test";
import { conferirSemRolagemHorizontal, simularInicioVazio } from "./apoio";
import { criarServidor } from "./apoio-sincronizacao";

// Service worker ligado só nestes testes: os demais rodam sem ele, como antes.
test.use({ serviceWorkers: "allow" });
test.beforeEach(({ page }) => simularInicioVazio(page));

async function aguardarPronto(page: import("@playwright/test").Page, servidor: ReturnType<typeof criarServidor>) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => servidor.estado.bases).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  // Dá tempo de o service worker guardar as telas e os arquivos do app.
  await page.waitForTimeout(3000);
}

test("entrar, ficar offline, abrir, usar calculadora, consultar cliente, criar rascunho e sincronizar ao voltar (CA-1 a CA-6)", async ({ page, context }) => {
  const servidor = criarServidor();
  await servidor.instalar(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await aguardarPronto(page, servidor);

  // CA-1: fecha e abre o app sem conexão, com o perfil guardado.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await expect(page.getByText("Sem conexão", { exact: true })).toBeVisible();
  await conferirSemRolagemHorizontal(page);

  // CA-2: calculadora offline com os mesmos resultados.
  await page.getByRole("link", { name: "Calc." }).first().click();
  await page.getByLabel("Largura (cm)").fill("120");
  await page.getByLabel("Altura (cm)").fill("190");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await expect(page.getByText("Valor do vidro").locator("xpath=ancestor::*[contains(@class,'total')][1]")).toContainText("R$ 866,40");

  // CA-2: consulta de clientes somente leitura.
  await page.getByRole("link", { name: "Mais" }).first().click();
  await page.getByRole("link", { name: /Clientes/ }).click();
  await expect(page.getByText("Maria Fernandes")).toBeVisible();

  // CA-2, CA-3: rascunho criado offline, sem número e com a marca.
  await page.goto("/sistema/orcamentos/novo");
  await expect(page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
  await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
  await page.getByLabel("Descrição da obra").fill("Box de banheiro");
  await page.getByRole("button", { name: "Criar orçamento" }).click();
  await escolherProduto(page);
  await expect(page.getByText("Sem número")).toBeVisible();
  await expect(page.getByText("Aguardando sincronização")).toBeVisible();
  await page.getByLabel("Largura (cm)").fill("120");
  await page.getByLabel("Altura (cm)").fill("190");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await expect(page.getByLabel("Resumo do orçamento")).toContainText("R$ 996,36");
  await page.waitForTimeout(900);
  expect(servidor.estado.lotes).toHaveLength(0);

  // CA-4, CA-6: ao voltar a conexão, envia sem duplicar, recebe o número oficial e a marca some.
  await context.setOffline(false);
  await expect(page.getByText("#0001")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText("Aguardando sincronização")).toHaveCount(0);
  await expect(page.getByText("Sem conexão", { exact: true })).toHaveCount(0);
  expect(servidor.estado.orcamentos.size).toBe(1);
});

test("sem perfil guardado, abrir sem conexão pede conexão para entrar pela primeira vez (CA-1)", async ({ page, context }) => {
  const servidor = criarServidor();
  await servidor.instalar(page);
  await page.goto("/sistema");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForTimeout(3000);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Conecte-se para entrar pela primeira vez.")).toBeVisible();
});

for (const largura of [320, 390, 820]) {
  test(`aviso Sem conexão e marca Aguardando sincronização sem rolagem horizontal em ${largura} px`, async ({ page, context }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const servidor = criarServidor();
    await servidor.instalar(page);
    await page.goto("/sistema");
    await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
    await page.getByLabel("Senha", { exact: true }).fill("segredo123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
    await expect.poll(() => servidor.estado.bases).toBeGreaterThan(0);
    await page.goto("/sistema/orcamentos/novo");
    await expect(page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
    await context.setOffline(true);
    await expect(page.getByText("Sem conexão", { exact: true })).toBeVisible();
    await page.getByLabel("Cliente").selectOption({ label: "Maria Fernandes" });
    await page.getByLabel("Descrição da obra").fill("Box de banheiro com espelho e porta de correr para a suíte principal da casa");
    await page.getByRole("button", { name: "Criar orçamento" }).click();
    await escolherProduto(page);
    await expect(page.getByText("Aguardando sincronização")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    const alvo = await page.getByText("Sem conexão", { exact: true }).boundingBox();
    expect(alvo!.height).toBeGreaterThanOrEqual(40);
  });
}

test("cliente cadastrado sem conexão fica pendente, é usado no orçamento e vira oficial ao sincronizar (FR-026)", async ({ page, context }) => {
  const servidor = criarServidor();
  await servidor.instalar(page);
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await expect.poll(() => servidor.estado.bases).toBeGreaterThan(0);
  await page.goto("/sistema/clientes");
  await expect(page.getByText("Maria Fernandes")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("button", { name: "+ Novo cliente" }).click();
  await page.getByLabel("Nome").fill("Cliente Novo Offline");
  await page.getByRole("button", { name: "Salvar" }).click();
  const linha = page.getByText("Cliente Novo Offline").locator("xpath=ancestor::li[1]");
  await expect(linha).toContainText("Aguardando sincronização");
  await conferirSemRolagemHorizontal(page);
  await context.setOffline(false);
  await expect.poll(() => servidor.estado.clientes.some((c) => c.nome === "Cliente Novo Offline")).toBe(true);
  await expect(linha).not.toContainText("Aguardando sincronização", { timeout: 40_000 });
});
