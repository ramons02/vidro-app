import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, respostaOk, simularSessao } from "./apoio";

test.setTimeout(90_000);

const resumo = (extra: Record<string, unknown> = {}) => ({
  usuarioNome: "Ana Souza",
  mesReferencia: "2026-12",
  indicadores: { aprovadoNoMes: "1250000.00", orcamentosAbertos: 9, aReceber: "11200.00", obrasEmAndamento: 4 },
  ultimosOrcamentos: [
    { id: 48, numeroFormatado: "#0148", clienteNome: "Maria Exemplo da Silva Sauro de Nomes Muito Compridos Ltda", descricao: "Box de banheiro com descricao bastante comprida para testar o corte em uma linha so", status: "APROVADO", valorTotal: "1850.00" },
    { id: 47, numeroFormatado: "#0147", clienteNome: "Carlos Lima", descricao: "Janela de correr", status: "ENVIADO", valorTotal: "920.50" },
    { id: 46, numeroFormatado: "#0146", clienteNome: "Ana Paula", descricao: "Porta", status: "RASCUNHO", valorTotal: "0.00" },
    { id: 45, numeroFormatado: "#0145", clienteNome: "Rui Alves", descricao: "Espelho", status: "RECUSADO", valorTotal: "300.00" },
  ],
  proximosCompromissos: [
    { id: 5, tipo: "MEDICAO", clienteNome: "Maria Exemplo da Silva Sauro de Nomes Muito Compridos Ltda", dataHora: new Date(Date.now() + 3_600_000).toISOString() },
    { id: 6, tipo: "INSTALACAO", clienteNome: "Carlos Lima", dataHora: new Date(Date.now() + 5 * 86_400_000).toISOString() },
  ],
  geradoEm: new Date().toISOString(),
  ...extra,
});

async function simularInicio(page: Page, dados = resumo()) {
  const estado = { chamadas: 0 };
  await simularSessao(page);
  await page.route("**/api/inicio", async (rota) => {
    estado.chamadas++;
    return rota.fulfill(respostaOk("Resumo carregado.", dados));
  });
  return estado;
}

async function entrar(page: Page) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana", level: 2 })).toBeVisible();
}

for (const largura of [320, 390, 820]) {
  test(`início em ${largura} px: resumo, colunas e navegação sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularInicio(page);
    await entrar(page);
    await expect(page.getByText("Aprovado no mês")).toBeVisible();
    await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
    await expect(page.getByText("R$ 11.200,00")).toBeVisible();
    await expect(page.getByText("#0148")).toBeVisible();
    await expect(page.getByText("Hoje, ").first()).toBeVisible();
    await conferirSemRolagemHorizontal(page);

    // valor alto cabe no cartão sem cortar
    const kpi = page.locator(".kpi", { hasText: "Aprovado no mês" });
    const caixaKpi = await kpi.boundingBox();
    const caixaValor = await kpi.locator("b").evaluate((e) => ({ largura: e.scrollWidth, cliente: e.clientWidth }));
    expect(caixaValor.largura).toBeLessThanOrEqual(caixaValor.cliente);
    expect(caixaKpi!.x + caixaKpi!.width).toBeLessThanOrEqual(largura);

    // alvos de toque de 44 px
    const alvos = await page.evaluate(() =>
      [...document.querySelectorAll(".ini-atalho, .fab-orcamento, .ini-cartoes .orc-linha")].map((e) => Math.round(e.getBoundingClientRect().height)),
    );
    expect(alvos.length).toBeGreaterThanOrEqual(6);
    for (const h of alvos) expect(h).toBeGreaterThanOrEqual(44);

    // texto longo em uma linha
    const trunca = await page.locator(".ini-cartoes .trunca").first().evaluate((e) => getComputedStyle(e).textOverflow);
    expect(trunca).toBe("ellipsis");

    const cartoes = page.locator(".ini-cartoes > .card");
    await expect(cartoes).toHaveCount(2);
    const a = (await cartoes.nth(0).boundingBox())!;
    const b = (await cartoes.nth(1).boundingBox())!;
    if (largura < 768) {
      expect(Math.abs(a.x - b.x)).toBeLessThan(2);
      expect(b.y).toBeGreaterThan(a.y);
    } else {
      expect(b.x).toBeGreaterThan(a.x + a.width - 2);
      expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    }

    // navegação: inferior no celular, lateral no tablet
    const tabbar = page.locator("nav.tabbar");
    const lateral = page.locator("nav.side");
    if (largura < 700) {
      await expect(tabbar).toBeVisible();
      await expect(lateral).toBeHidden();
    } else {
      await expect(lateral).toBeVisible();
      await expect(tabbar).toBeHidden();
    }
    await expect(page.getByRole("link", { name: "Novo orçamento" })).toBeVisible();
  });
}

test("início: atalhos, botão + e toque em orçamento levam às telas certas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularInicio(page);
  await entrar(page);
  await expect(page.getByRole("link", { name: "Calculadora" }).first()).toHaveAttribute("href", "/sistema/calculadora");
  await expect(page.getByRole("link", { name: "Cliente", exact: true })).toHaveAttribute("href", "/sistema/clientes");
  await expect(page.getByRole("link", { name: "Agenda", exact: true })).toHaveAttribute("href", "/sistema/agenda");
  await expect(page.getByRole("link", { name: "Orçamento", exact: true })).toHaveAttribute("href", "/sistema/orcamentos/novo");
  await page.getByRole("link", { name: "Novo orçamento" }).click();
  await expect(page.getByRole("heading", { name: "Novo orçamento", level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Novo orçamento" })).toHaveCount(0);
});

test("início: ao voltar o foco o resumo é consultado de novo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const api = await simularInicio(page);
  await entrar(page);
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
  const antes = api.chamadas;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => api.chamadas).toBeGreaterThan(antes);
});

test("início: falha mostra mensagem e Tentar de novo, mantendo os atalhos", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularSessao(page);
  let n = 0;
  await page.route("**/api/inicio", async (rota) =>
    ++n === 1
      ? rota.fulfill({ status: 500, json: { sucesso: false, mensagem: "Não foi possível carregar o resumo.", dados: null, erros: [] } })
      : rota.fulfill(respostaOk("Resumo carregado.", resumo())),
  );
  await entrar(page);
  await expect(page.getByText("Não foi possível carregar o resumo. Tente novamente.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Calculadora" }).first()).toBeVisible();
  await conferirSemRolagemHorizontal(page);
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
});

test("início offline: último resumo com Atualizado em", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularInicio(page);
  await entrar(page);
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
  await page.getByRole("link", { name: "Mais" }).click();
  await expect(page.getByRole("heading", { name: "Mais", exact: true, level: 2 })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("link", { name: "Início" }).first().click();
  await expect(page.getByText("R$ 1.250.000,00")).toBeVisible();
  await expect(page.getByText(/Atualizado em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/)).toBeVisible();
  await page.getByRole("button", { name: "Agenda" }).click();
  await expect(page.getByText("Esta ação precisa de conexão.").first()).toBeVisible();
  await conferirSemRolagemHorizontal(page);
});
