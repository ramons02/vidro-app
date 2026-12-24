import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Faturamento from "@/components/faturamento/Faturamento";
import Mais from "@/components/Mais";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/faturamento/api";
import type { Faturamento as Dados, VendaExterna } from "@/lib/faturamento/tipos";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const FAT: Dados = {
  ano: 2026,
  faturamento: "1200.50",
  limite: "81000.00",
  limiteAnual: "81000.00",
  mesesProporcionais: null,
  percentual: "1.5",
  restante: "79799.50",
  excedente: "0.00",
  aviso: "NENHUM",
  limiteHerdadoDe: null,
  vigenciaInicio: null,
};
const VENDAS: VendaExterna[] = [
  { id: 1, data: "2026-07-01", valor: "1200.50", descricao: "Box de banheiro" },
  { id: 2, data: "2026-03-10", valor: "300.00", descricao: "Espelho" },
];
const ok = <T,>(dados: T, mensagem = "ok") => ({ ok: true as const, dados, mensagem });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T13:00:00Z") });
  sessao.reiniciarParaTeste();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok(FAT));
  vi.spyOn(api, "listarVendas").mockResolvedValue(ok(VENDAS));
  vi.spyOn(api, "obterConfiguracao").mockResolvedValue(ok({ dataAbertura: null }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function aberta() {
  const u = userEvent.setup({ advanceTimers: () => undefined });
  render(<Faturamento />);
  return u;
}

describe("Página de faturamento (HU-31)", () => {
  it("mostra o resumo, o aviso interno, o aviso de duplicidade e as vendas do ano", async () => {
    aberta();
    expect(await screen.findByText("R$ 1.200,50", { selector: "b" })).toBeInTheDocument();
    expect(screen.getByText("Acompanhamento interno. A apuração oficial é da contadora.")).toBeInTheDocument();
    expect(screen.getByText("Não lance aqui uma venda que já tem orçamento aprovado no sistema, para não contar duas vezes.")).toBeInTheDocument();
    expect(screen.getByText("Box de banheiro")).toBeInTheDocument();
    expect(screen.getByText("01/07/2026")).toBeInTheDocument();
    expect(screen.getByText("Espelho")).toBeInTheDocument();
  });

  it("salva o limite do ano e recarrega (CA-5)", async () => {
    const u = aberta();
    const salvar = vi.spyOn(api, "salvarLimite").mockResolvedValue(ok(null, "Limite salvo."));
    const campo = await screen.findByLabelText("Limite de 2026");
    expect(campo).toHaveValue("81.000,00");
    await u.clear(campo);
    await u.type(campo, "90000,50");
    await u.click(screen.getByRole("button", { name: "Salvar limite" }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(2026, "90000.50", null));
    expect(await screen.findByText("Limite salvo.")).toBeInTheDocument();
    expect(api.obterFaturamento).toHaveBeenCalledTimes(2);
  });

  it("envia a vigência do limite e recusa vigência de outro ano", async () => {
    const u = aberta();
    const salvar = vi.spyOn(api, "salvarLimite").mockResolvedValue(ok(null, "Limite salvo."));
    await screen.findByLabelText("Limite de 2026");
    await u.type(screen.getByLabelText("Vigência a partir de (opcional)"), "2027-06-01");
    await u.click(screen.getByRole("button", { name: "Salvar limite" }));
    expect(await screen.findByText("A vigência deve estar dentro do ano do limite.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
    const campo = screen.getByLabelText("Vigência a partir de (opcional)");
    await u.clear(campo);
    await u.type(campo, "2026-07-01");
    await u.click(screen.getByRole("button", { name: "Salvar limite" }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(2026, "81000.00", "2026-07-01"));
  });

  it("mostra a abertura gravada e salva uma nova, ou limpa", async () => {
    vi.spyOn(api, "obterConfiguracao").mockResolvedValue(ok({ dataAbertura: "2026-05-10" }));
    const u = aberta();
    const salvar = vi.spyOn(api, "salvarConfiguracao").mockResolvedValue(ok(null, "Configuração salva."));
    const campo = await screen.findByLabelText("Data de abertura do MEI (opcional)");
    expect(campo).toHaveValue("2026-05-10");
    await u.clear(campo);
    vi.spyOn(api, "obterConfiguracao").mockResolvedValue(ok({ dataAbertura: null }));
    await u.click(screen.getByRole("button", { name: "Salvar abertura" }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(null));
    expect(await screen.findByText("Configuração salva.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Data de abertura do MEI (opcional)")).toHaveValue(""));
    await u.type(screen.getByLabelText("Data de abertura do MEI (opcional)"), "2026-08-01");
    await u.click(screen.getByRole("button", { name: "Salvar abertura" }));
    await waitFor(() => expect(salvar).toHaveBeenLastCalledWith("2026-08-01"));
  });

  it("recusa limite zero ou inválido sem chamar a API", async () => {
    const u = aberta();
    const salvar = vi.spyOn(api, "salvarLimite");
    const campo = await screen.findByLabelText("Limite de 2026");
    await u.clear(campo);
    await u.type(campo, "0");
    await u.click(screen.getByRole("button", { name: "Salvar limite" }));
    expect(await screen.findByText("Informe um valor maior que zero.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });

  it("registra uma venda externa e atualiza a lista e o resumo (CA-6)", async () => {
    const u = aberta();
    const criar = vi.spyOn(api, "criarVenda").mockResolvedValue(ok(VENDAS[0], "Venda registrada."));
    await screen.findByText("Box de banheiro");
    await u.type(screen.getByLabelText("Data da venda"), "2026-12-01");
    await u.type(screen.getByLabelText("Valor"), "2500,5");
    await u.type(screen.getByLabelText("Descrição"), "Janela fora do sistema");
    await u.click(screen.getByRole("button", { name: "Registrar venda" }));
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ data: "2026-12-01", valor: "2500.50", descricao: "Janela fora do sistema" }));
    expect(await screen.findByText("Venda registrada.")).toBeInTheDocument();
    expect(api.listarVendas).toHaveBeenCalledTimes(2);
  });

  it("valida data futura, valor e descrição antes de enviar", async () => {
    const u = aberta();
    const criar = vi.spyOn(api, "criarVenda");
    await screen.findByText("Box de banheiro");
    await u.type(screen.getByLabelText("Data da venda"), "2026-12-24");
    await u.type(screen.getByLabelText("Valor"), "0");
    await u.click(screen.getByRole("button", { name: "Registrar venda" }));
    expect(screen.getByText("A data não pode ser futura.")).toBeInTheDocument();
    expect(screen.getByText("Informe um valor maior que zero.")).toBeInTheDocument();
    expect(screen.getByText("Informe a descrição (até 120 caracteres).")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("mostra o erro de campo devolvido pela API", async () => {
    const u = aberta();
    vi.spyOn(api, "criarVenda").mockResolvedValue({ ok: false, tipo: "validacao", mensagem: "x", erros: [{ campo: "descricao", mensagem: "Informe a descrição (até 120 caracteres)." }] });
    await screen.findByText("Box de banheiro");
    await u.type(screen.getByLabelText("Data da venda"), "2026-12-01");
    await u.type(screen.getByLabelText("Valor"), "10");
    await u.type(screen.getByLabelText("Descrição"), "Algo");
    await u.click(screen.getByRole("button", { name: "Registrar venda" }));
    expect(await screen.findByText("Informe a descrição (até 120 caracteres).")).toBeInTheDocument();
  });

  it("edita uma venda (CA-7)", async () => {
    const u = aberta();
    const atualizar = vi.spyOn(api, "atualizarVenda").mockResolvedValue(ok(VENDAS[1], "Venda salva."));
    const linha = (await screen.findByText("Espelho")).closest("li") as HTMLElement;
    await u.click(within(linha).getByRole("button", { name: /Editar/ }));
    const valor = screen.getByLabelText("Valor");
    expect(valor).toHaveValue("300,00");
    await u.clear(valor);
    await u.type(valor, "350");
    await u.click(screen.getByRole("button", { name: "Salvar venda" }));
    await waitFor(() => expect(atualizar).toHaveBeenCalledWith(2, { data: "2026-03-10", valor: "350.00", descricao: "Espelho" }));
    expect(await screen.findByText("Venda salva.")).toBeInTheDocument();
  });

  it("exclui só depois da confirmação (CA-7)", async () => {
    const u = aberta();
    const excluir = vi.spyOn(api, "excluirVenda").mockResolvedValue(ok(null, "Venda excluída."));
    const linha = (await screen.findByText("Espelho")).closest("li") as HTMLElement;
    await u.click(within(linha).getByRole("button", { name: /Excluir/ }));
    expect(excluir).not.toHaveBeenCalled();
    await u.click(within(linha).getByRole("button", { name: "Cancelar" }));
    expect(excluir).not.toHaveBeenCalled();
    await u.click(within(linha).getByRole("button", { name: /Excluir/ }));
    await u.click(within(linha).getByRole("button", { name: "Confirmar exclusão" }));
    await waitFor(() => expect(excluir).toHaveBeenCalledWith(2));
    expect(await screen.findByText("Venda excluída.")).toBeInTheDocument();
  });

  it("sem conexão avisa e desabilita os botões, sem chamar a API", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    aberta();
    expect((await screen.findAllByText("Sem conexão. Conecte-se para ver ou alterar o faturamento.")).length).toBeGreaterThan(0);
    expect(api.obterFaturamento).not.toHaveBeenCalled();
    expect(api.listarVendas).not.toHaveBeenCalled();
  });

  it("troca o ano consultado", async () => {
    const u = aberta();
    await screen.findByText("Box de banheiro");
    await u.selectOptions(screen.getByLabelText("Ano"), "2027");
    await waitFor(() => expect(api.obterFaturamento).toHaveBeenLastCalledWith(2027));
    expect(api.listarVendas).toHaveBeenLastCalledWith(2027);
  });

  it("o item aparece no menu Mais", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Faturamento do MEI/ })).toHaveAttribute("href", "/sistema/faturamento");
  });
});
