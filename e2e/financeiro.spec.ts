import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk, simularSessao } from "./apoio";

test.setTimeout(90_000);

type Lanc = {
  id: number;
  orcamentoId: number;
  tipo: "RECEITA" | "DESPESA";
  situacao: "PREVISTO" | "REALIZADO";
  dataLancamento: string | null;
  vencimento: string | null;
  valor: string;
  descricao: string | null;
  ativo: boolean;
};

const OBRAS = [
  { orcamentoId: 144, numero: "#0144", cliente: "Ana Paula Lima", descricao: "Janela 4 folhas", valorTotal: "3150.00", situacao: "EM_ANDAMENTO" },
  { orcamentoId: 147, numero: "#0147", cliente: "Construtora Alfa", descricao: "Sacada", valorTotal: "12400.00", situacao: "CONCLUIDA" },
  { orcamentoId: 145, numero: "#0145", cliente: "Padaria Central", descricao: "Porta de vidro temperado", valorTotal: "2300.00", situacao: "EM_ANDAMENTO" },
];

const centavos = (v: string) => Number(v.replace(".", ""));
const texto = (c: number) => `${c < 0 ? "-" : ""}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, "0")}`;

/** API falsa do financeiro: os lançamentos vivem no estado e os totais são recalculados a cada chamada, como no servidor. */
async function simularFinanceiro(page: Page, extra: { atraso?: number } = {}) {
  const lancs: Lanc[] = [
    { id: 1, orcamentoId: 147, tipo: "RECEITA", situacao: "REALIZADO", dataLancamento: "2026-12-02", vencimento: null, valor: "12400.00", descricao: null, ativo: true },
    { id: 2, orcamentoId: 147, tipo: "DESPESA", situacao: "REALIZADO", dataLancamento: "2026-12-03", vencimento: null, valor: "7100.00", descricao: null, ativo: true },
    { id: 3, orcamentoId: 145, tipo: "RECEITA", situacao: "REALIZADO", dataLancamento: "2026-12-04", vencimento: null, valor: "2300.00", descricao: null, ativo: true },
    { id: 4, orcamentoId: 145, tipo: "DESPESA", situacao: "REALIZADO", dataLancamento: "2026-12-05", vencimento: null, valor: "2450.00", descricao: null, ativo: true },
  ];
  const estado = { lancs, posts: [] as unknown[], puts: [] as unknown[], deletes: 0, proximoId: 10 };
  const ativos = () => lancs.filter((l) => l.ativo);
  const dto = (l: Lanc) => ({ id: l.id, orcamentoId: l.orcamentoId, tipo: l.tipo, situacao: l.situacao, dataLancamento: l.dataLancamento, vencimento: l.vencimento, valor: l.valor, descricao: l.descricao, avisos: [] });

  function resumo() {
    const real = ativos().filter((l) => l.situacao === "REALIZADO");
    const rec = real.filter((l) => l.tipo === "RECEITA").reduce((s, l) => s + centavos(l.valor), 0);
    const des = real.filter((l) => l.tipo === "DESPESA").reduce((s, l) => s + centavos(l.valor), 0);
    const por = OBRAS.map((o) => {
      const r = real.filter((l) => l.orcamentoId === o.orcamentoId && l.tipo === "RECEITA").reduce((s, l) => s + centavos(l.valor), 0);
      const c = real.filter((l) => l.orcamentoId === o.orcamentoId && l.tipo === "DESPESA").reduce((s, l) => s + centavos(l.valor), 0);
      return { o, r, c };
    }).filter((x) => x.r + x.c > 0);
    const saldo = OBRAS.map((o) => {
      const r = real.filter((l) => l.orcamentoId === o.orcamentoId && l.tipo === "RECEITA").reduce((s, l) => s + centavos(l.valor), 0);
      const venc = ativos().filter((l) => l.orcamentoId === o.orcamentoId && l.situacao === "PREVISTO").map((l) => l.vencimento!).sort()[0] ?? null;
      return { o, r, s: Math.max(0, centavos(o.valorTotal) - r), venc };
    }).filter((x) => x.s > 0);
    return {
      periodo: { de: "2026-12-01", ate: "2026-12-31" },
      receitas: texto(rec),
      despesas: texto(des),
      lucro: texto(rec - des),
      margemPercentual: rec === 0 ? null : (Math.round(((rec - des) * 1000) / rec) / 10).toFixed(1),
      receitaMensal: [["2026-07", "4000.00"], ["2026-08", "5500.00"], ["2026-09", "4800.00"], ["2026-10", "7000.00"], ["2026-11", "0.00"], ["2026-12", texto(rec)]].map(([mes, receita]) => ({ mes, receita })),
      lucroPorObra: por.map(({ o, r, c }) => ({ orcamentoId: o.orcamentoId, numero: o.numero, cliente: o.cliente, descricao: o.descricao, receita: texto(r), custo: texto(c), lucro: texto(r - c), prejuizo: r - c < 0 })),
      saldoPendente: saldo.map(({ o, r, s, venc }) => ({ orcamentoId: o.orcamentoId, numero: o.numero, cliente: o.cliente, descricao: o.descricao, valorObra: o.valorTotal, recebido: texto(r), saldo: texto(s), proximoVencimento: venc, vencido: venc !== null && venc < "2026-12-23" })),
    };
  }

  function detalhe(id: number) {
    const obra = OBRAS.find((o) => o.orcamentoId === id)!;
    const l = ativos().filter((x) => x.orcamentoId === id);
    const real = l.filter((x) => x.situacao === "REALIZADO");
    const r = real.filter((x) => x.tipo === "RECEITA").reduce((s, x) => s + centavos(x.valor), 0);
    const c = real.filter((x) => x.tipo === "DESPESA").reduce((s, x) => s + centavos(x.valor), 0);
    return { obra, totais: { receita: texto(r), custo: texto(c), lucro: texto(r - c), recebido: texto(r), saldo: texto(Math.max(0, centavos(obra.valorTotal) - r)) }, lancamentos: l.map(dto) };
  }

  await page.route("**/api/financeiro/**", async (rota) => {
    if (extra.atraso) await new Promise((r) => setTimeout(r, extra.atraso));
    const p = new URL(rota.request().url()).pathname;
    if (p.endsWith("/resumo")) return rota.fulfill(respostaOk("Resumo financeiro calculado.", resumo()));
    if (p.endsWith("/obras")) return rota.fulfill(respostaOk("Obras listadas.", OBRAS));
    const m = /\/obras\/(\d+)$/.exec(p);
    if (m) return rota.fulfill(respostaOk("Obra carregada.", detalhe(Number(m[1]))));
    return rota.fulfill(respostaErro(404, "sem rota"));
  });

  await page.route("**/api/lancamentos**", async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname.replace("/api/lancamentos", "");
    if (p === "" && req.method() === "POST") {
      const c = req.postDataJSON();
      estado.posts.push(c);
      const l: Lanc = { id: estado.proximoId++, orcamentoId: c.orcamentoId, tipo: c.tipo, situacao: c.situacao, dataLancamento: c.dataLancamento, vencimento: c.vencimento, valor: c.valor, descricao: c.descricao, ativo: true };
      lancs.push(l);
      return rota.fulfill(respostaOk("Lançamento salvo.", dto(l), 201));
    }
    if (p === "/parcelas-padrao" && req.method() === "POST") {
      const c = req.postDataJSON();
      estado.posts.push(c);
      const obra = OBRAS.find((o) => o.orcamentoId === c.orcamentoId)!;
      if (ativos().some((l) => l.orcamentoId === c.orcamentoId && l.tipo === "RECEITA")) return rota.fulfill(respostaErro(422, "Esta obra já tem receitas lançadas."));
      const total = centavos(obra.valorTotal);
      const entrada = Math.round((total * c.percentualEntrada) / 100);
      const novas = [
        { id: estado.proximoId++, orcamentoId: c.orcamentoId, tipo: "RECEITA" as const, situacao: "PREVISTO" as const, dataLancamento: null, vencimento: c.vencimentoEntrada, valor: texto(entrada), descricao: "Entrada", ativo: true },
        { id: estado.proximoId++, orcamentoId: c.orcamentoId, tipo: "RECEITA" as const, situacao: "PREVISTO" as const, dataLancamento: null, vencimento: c.vencimentoSaldo, valor: texto(total - entrada), descricao: "Restante", ativo: true },
      ];
      lancs.push(...novas);
      return rota.fulfill(respostaOk("Parcelas geradas.", novas.map(dto), 201));
    }
    const m = /^\/(\d+)$/.exec(p);
    if (m && req.method() === "PUT") {
      const l = lancs.find((x) => x.id === Number(m[1]))!;
      const c = req.postDataJSON();
      estado.puts.push(c);
      Object.assign(l, { tipo: c.tipo, situacao: c.situacao, dataLancamento: c.dataLancamento, vencimento: c.vencimento, valor: c.valor, descricao: c.descricao });
      return rota.fulfill(respostaOk("Lançamento atualizado.", dto(l)));
    }
    if (m && req.method() === "DELETE") {
      const l = lancs.find((x) => x.id === Number(m[1]));
      if (l) l.ativo = false;
      estado.deletes++;
      return rota.fulfill(respostaOk("Lançamento excluído.", null));
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  return estado;
}


for (const largura of [320, 390, 820, 1280]) {
  test(`financeiro em ${largura} px: resumo, gráfico, lançar, parcelas, receber, editar e excluir sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    const api = await simularFinanceiro(page);
    await entrarEAbrirModulo(page, /^Financeiro/, "Financeiro");

    // CA-1: indicadores (receitas 14.700, despesas 9.550, lucro 5.150 no estado inicial)
    await expect(page.getByText("R$ 14.700,00", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("R$ 9.550,00", { exact: true }).first()).toBeVisible();
    await conferirSemRolagemHorizontal(page);

    // CA-2: gráfico com seis meses
    const grafico = page.getByRole("group", { name: "Receita dos últimos 6 meses" });
    await expect(grafico.getByRole("listitem")).toHaveCount(6);
    await expect(grafico.getByText("Nov/2026")).toBeVisible();

    // CA-4: prejuízo em vermelho
    const prejuizo = page.getByText("-R$ 150,00", { exact: true });
    await expect(prejuizo).toBeVisible();
    await expect(prejuizo).toHaveClass(/neg/);
    await expect(prejuizo).toHaveCSS("color", "rgb(214, 69, 93)");

    // CA-3: lançar receita e despesa
    await page.getByRole("button", { name: "Novo lançamento" }).click();
    await page.getByLabel("Obra", { exact: true }).selectOption("144");
    await page.getByLabel("Valor (R$)").fill("0");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Informe um valor válido, com até 2 casas decimais.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Valor (R$)").fill("925,00");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Lançamento salvo.")).toBeVisible();
    await expect(page.getByText("R$ 15.625,00", { exact: true }).first()).toBeVisible();
    expect(api.posts[0]).toMatchObject({ orcamentoId: 144, tipo: "RECEITA", valor: "925.00" });

    // despesa na mesma obra
    await page.getByRole("button", { name: "Novo lançamento" }).click();
    await page.getByLabel("Obra", { exact: true }).selectOption("144");
    await page.getByLabel("Tipo", { exact: true }).selectOption("DESPESA");
    await page.getByLabel("Valor (R$)").fill("310,50");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("R$ 9.860,50", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Abrir obra #0144" }).first().click();
    const painel = page.getByRole("region", { name: "Lançamentos da obra #0144" });
    await expect(painel).toBeVisible();
    await conferirSemRolagemHorizontal(page);

    // CA-6: editar e excluir com confirmação
    await painel.getByRole("button", { name: "Editar" }).first().click();
    await page.getByLabel("Valor (R$)").fill("1.000,00");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Lançamento atualizado.")).toBeVisible();
    await expect(page.getByText("R$ 15.700,00", { exact: true }).first()).toBeVisible();
    expect(api.puts).toHaveLength(1);

    await painel.getByRole("button", { name: "Excluir" }).last().click();
    await conferirSemRolagemHorizontal(page);
    expect(api.deletes).toBe(0);
    await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Lançamento excluído.")).toBeVisible();
    expect(api.deletes).toBe(1);
    await conferirSemRolagemHorizontal(page);
  });

  test(`parcelas e recebimento em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    const api = await simularFinanceiro(page);
    await entrarEAbrirModulo(page, /^Financeiro/, "Financeiro");
    await page.getByRole("button", { name: "Abrir obra #0144" }).first().click();
    const painel = page.getByRole("region", { name: "Lançamentos da obra #0144" });
    await painel.getByRole("button", { name: "Gerar parcelas" }).click();
    const form = page.getByRole("form", { name: "Gerar parcelas" });
    await form.getByLabel("Vencimento da entrada").fill("2027-01-05");
    await form.getByLabel("Vencimento do restante").fill("2027-02-05");
    await conferirSemRolagemHorizontal(page);
    await form.getByRole("button", { name: "Gerar" }).click();
    await expect(page.getByText("Parcelas geradas.")).toBeVisible();
    expect(api.posts[0]).toMatchObject({ orcamentoId: 144, percentualEntrada: 50, vencimentoEntrada: "2027-01-05", vencimentoSaldo: "2027-02-05" });
    await expect(painel.getByText("Receita: R$ 1.575,00")).toHaveCount(2);
    await expect(page.getByText("Vence em 05/01/2027").first()).toBeVisible();

    await painel.getByRole("button", { name: "Receber" }).first().click();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Data do recebimento").fill("2026-12-22");
    await page.getByRole("button", { name: "Confirmar recebimento" }).click();
    await expect(page.getByText("Lançamento atualizado.")).toBeVisible();
    await expect(painel.getByText("Prevista")).toHaveCount(1);
    await expect(page.getByText("R$ 1.575,00", { exact: true }).first()).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });
}

test("sem conexão ao salvar avisa e mantém o digitado", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularSessao(page);
  await simularFinanceiro(page);
  await entrarEAbrirModulo(page, /^Financeiro/, "Financeiro");
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  await page.getByLabel("Obra", { exact: true }).selectOption("144");
  await page.getByLabel("Valor (R$)").fill("925,00");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para salvar o lançamento.")).toBeVisible();
  await expect(page.getByLabel("Valor (R$)")).toHaveValue("925,00");
  await context.setOffline(false);
});

test("a tela abre em menos de 2 segundos com a API respondendo em 300 ms", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularSessao(page);
  await simularFinanceiro(page, { atraso: 300 });
  await entrarEAbrirModulo(page, /^Financeiro/, "Financeiro");
  const inicio = Date.now();
  await page.reload();
  await expect(page.getByText("R$ 14.700,00", { exact: true }).first()).toBeVisible({ timeout: 5000 });
  const ms = Date.now() - inicio;
  console.log(`abertura da tela Financeiro com API simulada em 300 ms: ${ms} ms`);
  expect(ms).toBeLessThan(2000);
});
