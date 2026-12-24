import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaOk, simularInicioVazio, simularSessao } from "./apoio";

const MARIA = { id: 1, nome: "Maria Exemplo", telefoneMascarado: "(31) *****-1010", emailMascarado: "m****@exemplo.com.br", cidade: "Belo Horizonte", ativo: true, idLocal: null, tipoDocumento: "CPF" };
const COMPLETA = { ...MARIA, telefone: "31988221010", email: "maria@exemplo.com.br", endereco: "Rua Exemplo", documentoMascarado: "***.***.789-09", numero: "10", bairro: "Centro", uf: "MG", cep: "30110000" };

type Chamada = { metodo: string; caminho: string; busca: string; corpo: string };

/** API falsa de clientes e privacidade, que registra o que o app envia (para provar que o termo não vai na URL). */
async function simular(page: Page) {
  const chamadas: Chamada[] = [];
  await simularSessao(page);
  await simularInicioVazio(page);
  await page.route("**/api/clientes**", (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    chamadas.push({ metodo: req.method(), caminho: url.pathname, busca: url.search, corpo: req.postData() ?? "" });
    if (url.pathname === "/api/clientes/busca") {
      const termo = String(JSON.parse(req.postData() ?? "{}").termo ?? "").toLowerCase();
      return rota.fulfill(respostaOk("Clientes encontrados.", "maria".includes(termo) || termo === "31988221010" ? [MARIA] : []));
    }
    if (url.pathname === "/api/clientes/1/documento") return rota.fulfill(respostaOk("Documento.", { documento: "12345678909" }));
    if (url.pathname === "/api/clientes/1/historico") return rota.fulfill(respostaOk("Histórico.", []));
    if (url.pathname === "/api/clientes/1/dados-do-titular") {
      return rota.fulfill(respostaOk("Dados do titular.", { cadastro: { id: 1 }, orcamentos: [{ id: 10, data: "2026-12-01", valor: "1500.00", situacao: "APROVADO" }], agendamentos: [], contratos: [], recibos: [], lancamentos: [] }));
    }
    if (url.pathname === "/api/clientes/1") return rota.fulfill(respostaOk("Cliente.", COMPLETA));
    return rota.fulfill(respostaOk("Clientes.", [MARIA]));
  });
  await page.route("**/api/privacidade/**", (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    if (caminho.endsWith("/situacao")) {
      return rota.fulfill(respostaOk("Situação.", { idChave: "k7", valoresPorChave: { k7: 1520 }, fase: "VERIFICADO", pendentesMigracao: 0, solicitacoesAbertas: 1 }));
    }
    return rota.fulfill(respostaOk("Pedidos.", [{ id: 1, tipo: "ACESSO", titularTipo: "CLIENTE", titularId: 1, recebidaEm: "2026-12-20", diasRestantes: 11 }]));
  });
  return chamadas;
}

for (const largura of [320, 390, 820]) {
  test(`clientes mascarados, busca por POST e Mostrar documento em ${largura} px (FR-006, FR-007, FR-024)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const chamadas = await simular(page);
    await entrarEAbrirModulo(page, /^Clientes/, "Clientes");
    await expect(page.locator("li.row")).toContainText("(31) *****-1010");
    await expect(page.locator("li.row").getByRole("link")).toHaveCount(0);
    await conferirSemRolagemHorizontal(page);

    await page.getByRole("searchbox").fill("31988221010");
    await expect(page.locator("li.row")).toHaveCount(1);
    expect(chamadas.some((c) => c.metodo === "POST" && c.caminho === "/api/clientes/busca" && c.corpo.includes("31988221010"))).toBe(true);
    expect(chamadas.every((c) => !c.busca.includes("31988221010") && !c.caminho.includes("31988221010"))).toBe(true);

    await page.getByRole("button", { name: /Abrir Maria/ }).click();
    const detalhe = page.locator("section.detalhe");
    await expect(detalhe).toContainText("***.***.789-09");
    await expect(detalhe).not.toContainText("123.456.789-09");
    await detalhe.getByRole("button", { name: "Mostrar" }).click();
    await expect(detalhe).toContainText("123.456.789-09");
    await conferirSemRolagemHorizontal(page);
    await detalhe.getByRole("button", { name: "Ocultar" }).click();
    await expect(detalhe).not.toContainText("123.456.789-09");
  });

  test(`Mais, Privacidade: situação, pedidos e relatório em ${largura} px (FR-018, FR-021, FR-024)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simular(page);
    await entrarEAbrirModulo(page, /Privacidade/, "Privacidade");
    const situacao = page.getByRole("region", { name: "Situação da proteção dos dados" });
    await expect(situacao).toContainText("k7");
    await expect(page.getByRole("region", { name: "Pedidos em aberto" })).toContainText("11 dias restantes");
    await conferirSemRolagemHorizontal(page);

    await page.getByLabel("Buscar titular").fill("maria");
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    await page.getByRole("button", { name: "Selecionar Maria Exemplo" }).click();
    await page.getByRole("button", { name: "Gerar relatório de acesso" }).click();
    await expect(page.getByRole("region", { name: "Relatório de acesso" })).toContainText("Orçamentos: 1");
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Eliminar dados do titular" }).click();
    await expect(page.getByRole("button", { name: "Eliminar", exact: true })).toBeDisabled();
    await conferirSemRolagemHorizontal(page);
  });
}

test("sair com pendência offline avisa a quantidade e, ao confirmar, apaga tudo do aparelho (FR-017, SC-006)", async ({ page, context }) => {
  await simular(page);
  await page.route("**/api/sincronizacao/**", (rota) => rota.fulfill({ status: 503, json: {} }));
  await entrarEAbrirModulo(page, /^Clientes/, "Clientes");
  await expect(page.locator("li.row")).toHaveCount(1);
  await context.setOffline(true);
  await page.getByRole("button", { name: "+ Novo cliente" }).click();
  await page.getByLabel("Nome").fill("SENTINELA Cliente Offline");
  await page.getByLabel("Telefone", { exact: true }).fill("31955554444");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("SENTINELA Cliente Offline")).toBeVisible();

  // Nada em claro no IndexedDB, nem no localStorage, enquanto o app está em uso.
  const cru = await page.evaluate(async () => {
    const abrir = (n: string) => new Promise<IDBDatabase>((ok, er) => { const r = indexedDB.open(n); r.onsuccess = () => ok(r.result); r.onerror = () => er(r.error); });
    const texto: string[] = [];
    for (const nome of ["vidro-offline"]) {
      const b = await abrir(nome);
      for (const a of Array.from(b.objectStoreNames)) {
        const itens = await new Promise<unknown[]>((ok) => { const q = b.transaction(a).objectStore(a).getAll(); q.onsuccess = () => ok(q.result); });
        texto.push(a, JSON.stringify(itens, (_k, v) => (v instanceof ArrayBuffer ? new TextDecoder("latin1").decode(v) : ArrayBuffer.isView(v) ? new TextDecoder("latin1").decode(v as Uint8Array) : v)));
      }
      b.close();
    }
    return texto.join("\n") + JSON.stringify({ ...localStorage });
  });
  expect(cru).not.toContain("SENTINELA");
  expect(cru).not.toContain("31955554444");
  expect(cru).not.toContain("ana@exemplo.com.br");

  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByText(/Há 1 rascunho ainda não sincronizado|Há 1 /)).toBeVisible();
  await page.getByRole("button", { name: "Sair mesmo assim" }).click();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();

  const depois = await page.evaluate(async () => {
    const bancos = (await indexedDB.databases?.()) ?? [];
    const chave = bancos.some((b) => b.name === "vidro-chave");
    return { chave, ls: JSON.stringify({ ...localStorage }) };
  });
  expect(depois.chave).toBe(false);
  expect(depois.ls).not.toContain("SENTINELA");
  expect(depois.ls).not.toContain("av_perfil");
});
