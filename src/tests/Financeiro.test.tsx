import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Financeiro from "@/components/financeiro/Financeiro";
import * as sessao from "@/lib/auth/sessao";
import type { Lancamento } from "@/lib/financeiro/tipos";
import { servidorFalso } from "./orcamento/apoio";
import { OBRAS, detalhe, lanc, resumo } from "./financeiroApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

function rotasBase(resumoFn = () => resumo(), lancamentos: () => Lancamento[] = () => [lanc(1)]) {
  return [
    { metodo: "GET", caminho: /financeiro\/resumo$/, responder: () => ({ status: 200, corpo: { dados: resumoFn() } }) },
    { metodo: "GET", caminho: /financeiro\/obras$/, responder: () => ({ status: 200, corpo: { dados: OBRAS } }) },
    { metodo: "GET", caminho: /financeiro\/obras\/144$/, responder: () => ({ status: 200, corpo: { dados: detalhe(lancamentos()) } }) },
  ];
}

describe("Tela Financeiro (CA-1, CA-2, CA-4, CA-5)", () => {
  it("mostra receitas, despesas, lucro e margem do caso de referência", async () => {
    servidorFalso({ rotas: rotasBase() });
    render(<Financeiro />);
    expect(await screen.findByText("R$ 38.450,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 21.900,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 16.550,00")).toBeInTheDocument();
    expect(screen.getByText("43,0%")).toBeInTheDocument();
  });

  it("margem aparece como traço quando as receitas são zero", async () => {
    servidorFalso({ rotas: rotasBase(() => resumo({ receitas: "0.00", despesas: "0.00", lucro: "0.00", margemPercentual: null })) });
    render(<Financeiro />);
    const kpi = (await screen.findByText("Margem")).closest(".kpi") as HTMLElement;
    expect(within(kpi).getByText("-")).toBeInTheDocument();
  });

  it("lucro negativo e margem negativa ficam em vermelho", async () => {
    servidorFalso({ rotas: rotasBase(() => resumo({ lucro: "-1200.00", margemPercentual: "-12.5" })) });
    render(<Financeiro />);
    expect(await screen.findByText("-R$ 1.200,00")).toHaveClass("neg");
    expect(screen.getByText("-12,5%")).toHaveClass("neg");
  });

  it("troca de período pede o intervalo certo à API", async () => {
    const s = servidorFalso({ rotas: rotasBase() });
    render(<Financeiro />);
    await screen.findByText("R$ 38.450,00");
    await userEvent.selectOptions(screen.getByLabelText("Período"), "ANO_ATUAL");
    await waitFor(() => expect(s.pedidos.filter((p) => /resumo$/.test(p.caminho)).length).toBe(2));
    const chamadas = s.spy.mock.calls.map((c) => String(c[0])).filter((u) => u.includes("/resumo"));
    expect(chamadas[0]).toMatch(/de=\d{4}-\d{2}-01&ate=\d{4}-\d{2}-\d{2}/);
    expect(chamadas[1]).toMatch(/de=\d{4}-01-01&ate=\d{4}-12-31/);
  });

  it("gráfico mostra 6 meses com o valor de cada um, inclusive o mês sem receita", async () => {
    servidorFalso({ rotas: rotasBase() });
    render(<Financeiro />);
    const g = await screen.findByRole("group", { name: "Receita dos últimos 6 meses" });
    expect(within(g).getAllByRole("listitem")).toHaveLength(6);
    expect(within(g).getByText("Dez/2026")).toBeInTheDocument();
    expect(within(g).getByText("R$ 9.000,00")).toBeInTheDocument();
    expect(within(g).getByText("Nov/2026")).toBeInTheDocument();
    expect(within(g).getByText("R$ 0,00")).toBeInTheDocument();
  });

  it("lucro por obra mostra receita, custo e lucro com prejuízo negativo", async () => {
    servidorFalso({ rotas: rotasBase() });
    render(<Financeiro />);
    expect(await screen.findByText(/Receita R\$ 12\.400,00 · Custo R\$ 7\.100,00/)).toBeInTheDocument();
    expect(screen.getByText("+R$ 5.300,00")).toBeInTheDocument();
    expect(screen.getByText("-R$ 150,00")).toBeInTheDocument();
  });

  it("saldo pendente mostra vencimento, vencido em destaque, sem vencimento e situação da obra", async () => {
    servidorFalso({ rotas: rotasBase() });
    render(<Financeiro />);
    expect(await screen.findByText("Vence em 05/01/2027")).toBeInTheDocument();
    expect(screen.getByText("Vence em 01/12/2026")).toHaveClass("vencido");
    expect(screen.getByText("Vencido")).toHaveClass("p-bad");
    expect(screen.getByText("Sem vencimento definido")).toBeInTheDocument();
    expect(screen.getByText("Em andamento")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.575,00", { selector: ".v" })).toBeInTheDocument();
  });
});

describe("Lançamentos da obra (CA-3, CA-5, CA-6)", () => {
  it("lançar receita atualiza a tela e mostra o aviso da API sem bloquear", async () => {
    let n = 0;
    const s = servidorFalso({
      rotas: [
        ...rotasBase(() => resumo({ receitas: n ? "39375.00" : "38450.00" })),
        { metodo: "POST", caminho: /lancamentos$/, responder: () => { n++; return { status: 201, corpo: { mensagem: "Lançamento salvo.", dados: lanc(9, { avisos: ["Receitas acima do valor da obra."] }) } }; } },
      ],
    });
    render(<Financeiro />);
    await screen.findByText("R$ 38.450,00");
    await userEvent.click(screen.getByRole("button", { name: "Novo lançamento" }));
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "925,00");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Lançamento salvo.")).toBeInTheDocument();
    expect(screen.getByText("Receitas acima do valor da obra.")).toBeInTheDocument();
    expect(await screen.findByText("R$ 39.375,00")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
  });

  it("abre a obra, lista os lançamentos e oferece Gerar parcelas quando não há receita", async () => {
    servidorFalso({ rotas: rotasBase(() => resumo(), () => []) });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    const painel = await screen.findByRole("region", { name: "Lançamentos da obra #0144" });
    expect(within(painel).getByText("Nenhum lançamento nesta obra.")).toBeInTheDocument();
    expect(within(painel).getByRole("button", { name: "Gerar parcelas" })).toBeInTheDocument();
  });

  it("gera as parcelas com percentual e vencimentos e recarrega", async () => {
    const s = servidorFalso({
      rotas: [
        ...rotasBase(() => resumo(), () => []),
        { metodo: "POST", caminho: /parcelas-padrao$/, responder: () => ({ status: 201, corpo: { mensagem: "Parcelas geradas.", dados: [lanc(1), lanc(2)] } }) },
      ],
    });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    await userEvent.click(await screen.findByRole("button", { name: "Gerar parcelas" }));
    const form = screen.getByRole("form", { name: "Gerar parcelas" });
    expect(within(form).getByLabelText("Entrada (%)")).toHaveValue("50");
    await userEvent.type(within(form).getByLabelText("Vencimento da entrada"), "2026-12-23");
    await userEvent.type(within(form).getByLabelText("Vencimento do restante"), "2027-01-05");
    await userEvent.click(within(form).getByRole("button", { name: "Gerar" }));
    expect(await screen.findByText("Parcelas geradas.")).toBeInTheDocument();
    expect(s.pedidos.find((p) => /parcelas-padrao/.test(p.caminho))?.corpo).toEqual({
      orcamentoId: 144,
      percentualEntrada: 50,
      vencimentoEntrada: "2026-12-23",
      vencimentoSaldo: "2027-01-05",
    });
  });

  it("percentual fora de 1 a 99 mostra a mensagem e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotasBase(() => resumo(), () => []) });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    await userEvent.click(await screen.findByRole("button", { name: "Gerar parcelas" }));
    const form = screen.getByRole("form", { name: "Gerar parcelas" });
    await userEvent.clear(within(form).getByLabelText("Entrada (%)"));
    await userEvent.type(within(form).getByLabelText("Entrada (%)"), "0");
    await userEvent.type(within(form).getByLabelText("Vencimento da entrada"), "2026-12-23");
    await userEvent.type(within(form).getByLabelText("Vencimento do restante"), "2027-01-05");
    await userEvent.click(within(form).getByRole("button", { name: "Gerar" }));
    expect(within(form).getByText("O percentual da entrada deve ficar entre 1 e 99.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("recebe uma parcela prevista com a data informada", async () => {
    const prevista = lanc(5, { situacao: "PREVISTO", dataLancamento: null, vencimento: "2026-12-01", valor: "1575.00" });
    const s = servidorFalso({
      rotas: [
        ...rotasBase(() => resumo(), () => [prevista]),
        { metodo: "PUT", caminho: /lancamentos\/5$/, responder: () => ({ status: 200, corpo: { mensagem: "Lançamento atualizado.", dados: lanc(5) } }) },
      ],
    });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    expect(await screen.findByText("Vencida")).toHaveClass("p-bad");
    await userEvent.click(screen.getByRole("button", { name: "Receber" }));
    const campo = screen.getByLabelText("Data do recebimento");
    await userEvent.clear(campo);
    await userEvent.type(campo, "2026-12-20");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar recebimento" }));
    expect(await screen.findByText("Lançamento atualizado.")).toBeInTheDocument();
    expect(s.pedidos.find((p) => p.metodo === "PUT")?.corpo).toEqual({
      orcamentoId: 144,
      tipo: "RECEITA",
      situacao: "REALIZADO",
      dataLancamento: "2026-12-20",
      vencimento: "2026-12-01",
      valor: "1575.00",
      descricao: null,
    });
  });

  it("excluir pede confirmação, e só então chama DELETE e recalcula", async () => {
    const s = servidorFalso({
      rotas: [
        ...rotasBase(),
        { metodo: "DELETE", caminho: /lancamentos\/1$/, responder: () => ({ status: 200, corpo: { mensagem: "Lançamento excluído." } }) },
      ],
    });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    await userEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    expect(s.pedidos.filter((p) => p.metodo === "DELETE")).toHaveLength(0);
    const dialogo = screen.getByRole("alertdialog", { name: "Confirmar exclusão" });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(s.pedidos.filter((p) => p.metodo === "DELETE")).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Lançamento excluído.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "DELETE")).toHaveLength(1);
  });

  it("editar abre o formulário preenchido", async () => {
    servidorFalso({ rotas: rotasBase(() => resumo(), () => [lanc(1, { valor: "925.00", descricao: "Entrada" })]) });
    render(<Financeiro />);
    await userEvent.click((await screen.findAllByRole("button", { name: "Abrir obra #0144" }))[0]);
    await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
    expect(screen.getByRole("form", { name: "Editar lançamento" })).toBeInTheDocument();
    expect(screen.getByLabelText("Valor (R$)")).toHaveValue("925,00");
  });

  it("obra concluída mostra a situação e segue aceitando lançamento", async () => {
    servidorFalso({
      rotas: [
        ...rotasBase(),
        { metodo: "GET", caminho: /financeiro\/obras\/147$/, responder: () => ({ status: 200, corpo: { dados: detalhe([], { obra: OBRAS[1] }) } }) },
      ],
    });
    render(<Financeiro />);
    await userEvent.click(await screen.findByRole("button", { name: "Abrir obra #0147" }));
    const painel = await screen.findByRole("region", { name: "Lançamentos da obra #0147" });
    expect(within(painel).getByText("Concluída")).toBeInTheDocument();
    expect(within(painel).getByRole("button", { name: "Lançar nesta obra" })).toBeEnabled();
  });
});
