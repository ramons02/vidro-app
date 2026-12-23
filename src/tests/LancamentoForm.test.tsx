import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LancamentoForm from "@/components/financeiro/LancamentoForm";
import * as sessao from "@/lib/auth/sessao";
import { hojeSaoPaulo } from "@/lib/financeiro/formato";
import { servidorFalso } from "./orcamento/apoio";
import { OBRAS, lanc } from "./financeiroApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const MSG_VALOR = "Informe um valor válido, com até 2 casas decimais.";

function montar(extra: Partial<Parameters<typeof LancamentoForm>[0]> = {}) {
  const onSalvo = vi.fn();
  const onCancelar = vi.fn();
  render(<LancamentoForm obras={OBRAS} onSalvo={onSalvo} onCancelar={onCancelar} {...extra} />);
  return { onSalvo, onCancelar };
}

describe("Formulário de lançamento (FR-004, CA-3)", () => {
  it("converte valor com vírgula e milhar antes de enviar", async () => {
    const s = servidorFalso({ rotas: [{ metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 201, corpo: { mensagem: "Lançamento salvo.", dados: lanc(1) } }) }] });
    const { onSalvo } = montar();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "1.850,50");
    await userEvent.type(screen.getByLabelText("Descrição (opcional)"), "Entrada");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    expect(s.pedidos.filter((p) => p.metodo === "POST")[0].corpo).toEqual({
      orcamentoId: 144,
      tipo: "RECEITA",
      situacao: "REALIZADO",
      dataLancamento: hojeSaoPaulo(),
      vencimento: null,
      valor: "1850.50",
      descricao: "Entrada",
    });
  });

  it("despesa é sempre realizada e não oferece situação", async () => {
    const s = servidorFalso({ rotas: [{ metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 201, corpo: { dados: lanc(2, { tipo: "DESPESA" }) } }) }] });
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Tipo"), "DESPESA");
    expect(screen.queryByLabelText("Situação")).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "310,50");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(s.pedidos.some((p) => p.metodo === "POST")).toBe(true));
    expect(s.pedidos.find((p) => p.metodo === "POST")?.corpo).toMatchObject({ tipo: "DESPESA", situacao: "REALIZADO", valor: "310.50" });
  });

  it("não salva e mostra a mensagem do campo para valor zero, 3 casas e obra ausente", async () => {
    const s = servidorFalso();
    montar();
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe a obra.")).toBeInTheDocument();
    expect(screen.getByText(MSG_VALOR)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "0");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText(MSG_VALOR)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Valor (R$)"));
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "10,123");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText(MSG_VALOR)).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });

  it("recusa data futura de lançamento realizado", async () => {
    const s = servidorFalso();
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "100");
    const campo = screen.getByLabelText("Data");
    await userEvent.clear(campo);
    await userEvent.type(campo, "2099-01-01");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("A data não pode ser futura. Use uma parcela prevista.")).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });

  it("receita prevista pede vencimento e envia sem data de lançamento", async () => {
    const s = servidorFalso({ rotas: [{ metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 201, corpo: { dados: lanc(3) } }) }] });
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Situação"), "PREVISTO");
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "1575");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Parcela prevista exige vencimento e só vale para receita.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Vencimento"), "2027-01-05");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(s.pedidos.some((p) => p.metodo === "POST")).toBe(true));
    expect(s.pedidos.find((p) => p.metodo === "POST")?.corpo).toMatchObject({ situacao: "PREVISTO", dataLancamento: null, vencimento: "2027-01-05", valor: "1575.00" });
  });

  it("descrição acima de 120 caracteres é recusada", async () => {
    servidorFalso();
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "10");
    await userEvent.click(screen.getByLabelText("Descrição (opcional)"));
    await userEvent.paste("a".repeat(121));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("A descrição deve ter até 120 caracteres.")).toBeInTheDocument();
  });

  it("botão fica desabilitado durante o envio e um duplo toque cria um único lançamento", async () => {
    let liberar: () => void = () => {};
    const espera = new Promise<void>((r) => (liberar = r));
    const s = servidorFalso({ rotas: [{ metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 201, corpo: { dados: lanc(1) } }) }] });
    const original = s.spy.getMockImplementation()!;
    s.spy.mockImplementation(async (...a: Parameters<typeof fetch>) => {
      await espera;
      return original(...a);
    });
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "925");
    const botao = screen.getByRole("button", { name: "Salvar" });
    await userEvent.dblClick(botao);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    liberar();
    await waitFor(() => expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1));
  });

  it("mostra a mensagem da API quando ela recusa (422)", async () => {
    servidorFalso({ rotas: [{ metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 422, corpo: { mensagem: "O lançamento só vale para obra com orçamento Aprovado." } }) }] });
    montar();
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "925");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("O lançamento só vale para obra com orçamento Aprovado.")).toBeInTheDocument();
    expect(screen.getByLabelText("Valor (R$)")).toHaveValue("925");
  });

  it("edição preenche os campos com vírgula e envia PUT", async () => {
    const s = servidorFalso({ rotas: [{ metodo: "PUT", caminho: /lancamentos\/7$/, responder: () => ({ status: 200, corpo: { mensagem: "Lançamento atualizado.", dados: lanc(7) } }) }] });
    const { onSalvo } = montar({ lancamento: lanc(7, { valor: "1850.50", descricao: "Sinal" }) });
    expect(screen.getByLabelText("Valor (R$)")).toHaveValue("1850,50");
    expect(screen.getByLabelText("Obra")).toBeDisabled();
    await userEvent.clear(screen.getByLabelText("Valor (R$)"));
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "2.000,00");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    expect(s.pedidos.find((p) => p.metodo === "PUT")?.corpo).toMatchObject({ valor: "2000.00", orcamentoId: 144 });
  });
});
