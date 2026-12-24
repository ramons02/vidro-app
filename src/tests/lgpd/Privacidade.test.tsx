import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Privacidade from "@/components/privacidade/Privacidade";
import * as sessao from "@/lib/auth/sessao";
import * as clientes from "@/lib/clientes/api";
import * as entrega from "@/lib/entregarArquivo";
import * as api from "@/lib/privacidade/api";

const hoje = (() => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
})();

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}
function falha(tipo: "validacao" | "recusada" | "erro", mensagem: string): api.Resultado<never> {
  return { ok: false, tipo, mensagem, erros: [] };
}

const SITUACAO: api.SituacaoPrivacidade = {
  idChave: "k7",
  valoresPorChave: { k7: 1520, k6: 4 },
  fase: "VERIFICADO",
  pendentesMigracao: 0,
  solicitacoesAbertas: 2,
};
const PEDIDOS: api.Solicitacao[] = [
  { id: 1, tipo: "ACESSO", titularTipo: "CLIENTE", titularId: 5, recebidaEm: "2026-12-20", diasRestantes: 11 },
  { id: 2, tipo: "ELIMINACAO", titularTipo: "FORNECEDOR", titularId: 3, recebidaEm: "2026-12-01", diasRestantes: -2 },
];
const MARIA: clientes.Cliente = { id: 5, nome: "Maria Exemplo", telefoneMascarado: "(31) *****-1010", cidade: null, ativo: true };
const RELATORIO: api.RelatorioTitular = {
  cadastro: { id: 5, nome: "Maria Exemplo" },
  orcamentos: [{ id: 10, data: "2026-12-01", valor: "1500.00", situacao: "APROVADO" }, { id: 11, data: "2026-12-05", valor: "300.00", situacao: "PENDENTE" }],
  agendamentos: [],
  contratos: [{ id: 2, data: "2026-12-02", situacao: "EMITIDO" }],
  recibos: [],
  lancamentos: [{ id: 8, data: "2026-12-03", valor: "500.00" }],
};

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(api, "situacaoPrivacidade").mockResolvedValue(ok(SITUACAO));
  vi.spyOn(api, "listarSolicitacoes").mockResolvedValue(ok(PEDIDOS));
  vi.spyOn(clientes, "buscarClientes").mockResolvedValue(ok([MARIA]));
});

async function escolherMaria(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText("Buscar titular"), "maria");
  await u.click(screen.getByRole("button", { name: "Buscar" }));
  await u.click(await screen.findByRole("button", { name: "Selecionar Maria Exemplo" }));
}

describe("Mais, Privacidade: situação e pedidos (FR-018, FR-021)", () => {
  it("mostra o identificador da chave, a fase e as contagens, sem valor nenhum", async () => {
    render(<Privacidade />);
    const secao = await screen.findByRole("region", { name: "Situação da proteção dos dados" });
    expect(within(secao).getByText("k7")).toBeInTheDocument();
    expect(within(secao).getByText(/Verificado/)).toBeInTheDocument();
    expect(within(secao).getByText(/1520/)).toBeInTheDocument();
    expect(within(secao).getByText(/k6/)).toBeInTheDocument();
    expect(within(secao).getByText(/Guarde a chave em dois lugares/)).toBeInTheDocument();
  });

  it("lista os pedidos em aberto com o prazo restante e marca o vencido", async () => {
    render(<Privacidade />);
    const secao = await screen.findByRole("region", { name: "Pedidos em aberto" });
    expect(within(secao).getByText(/Acesso/)).toBeInTheDocument();
    expect(within(secao).getByText("11 dias restantes")).toBeInTheDocument();
    expect(within(secao).getByText("Prazo vencido há 2 dias")).toBeInTheDocument();
  });

  it("sem pedidos mostra a mensagem vazia", async () => {
    vi.spyOn(api, "listarSolicitacoes").mockResolvedValue(ok([]));
    render(<Privacidade />);
    expect(await screen.findByText(api.MSG_PRIVACIDADE.semPedidos)).toBeInTheDocument();
  });

  it("falha ao carregar mostra o erro e deixa tentar de novo", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "situacaoPrivacidade").mockResolvedValueOnce(falha("erro", api.MSG_PRIVACIDADE.carregar));
    render(<Privacidade />);
    expect(await screen.findByText(api.MSG_PRIVACIDADE.carregar)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("k7")).toBeInTheDocument();
  });

  it("registra um pedido para o titular escolhido, com a data de recebimento, e recarrega", async () => {
    const u = userEvent.setup();
    const registrar = vi.spyOn(api, "registrarSolicitacao").mockResolvedValue(ok(PEDIDOS[0], "Solicitação registrada."));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.selectOptions(screen.getByLabelText("Tipo do pedido"), "CORRECAO");
    expect(screen.getByLabelText("Recebido em")).toHaveValue(hoje);
    await u.click(screen.getByRole("button", { name: "Registrar pedido" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledWith({ tipo: "CORRECAO", titularTipo: "CLIENTE", titularId: 5, recebidaEm: hoje }));
    expect(await screen.findByText("Solicitação registrada.")).toBeInTheDocument();
    expect(api.listarSolicitacoes).toHaveBeenCalledTimes(2);
  });

  it("registrar sem escolher o titular mostra o erro e não chama a API", async () => {
    const u = userEvent.setup();
    const registrar = vi.spyOn(api, "registrarSolicitacao");
    render(<Privacidade />);
    await screen.findByText("k7");
    await u.click(screen.getByRole("button", { name: "Registrar pedido" }));
    expect(screen.getByText(api.MSG_PRIVACIDADE.titular)).toBeInTheDocument();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("a busca de titular de cliente usa a busca por POST", async () => {
    const u = userEvent.setup();
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    expect(clientes.buscarClientes).toHaveBeenCalledWith("maria", true);
  });
});

describe("relatório de acesso do titular (FR-018)", () => {
  it("mostra as contagens e os itens, e entrega o arquivo JSON sem nova chamada à API", async () => {
    const u = userEvent.setup();
    const dados = vi.spyOn(api, "dadosDoTitular").mockResolvedValue(ok(RELATORIO));
    const baixar = vi.spyOn(entrega, "entregarArquivo").mockResolvedValue("ok");
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Gerar relatório de acesso" }));
    const rel = await screen.findByRole("region", { name: "Relatório de acesso" });
    expect(dados).toHaveBeenCalledWith("CLIENTE", 5);
    expect(within(rel).getByText("Orçamentos: 2")).toBeInTheDocument();
    expect(within(rel).getByText("Contratos: 1")).toBeInTheDocument();
    expect(within(rel).getByText("Agendamentos: 0")).toBeInTheDocument();
    await u.click(within(rel).getByRole("button", { name: "Baixar arquivo" }));
    await waitFor(() => expect(baixar).toHaveBeenCalledTimes(1));
    const [blob, nome, , tipo] = baixar.mock.calls[0];
    expect(nome).toMatch(/^dados-do-titular-cliente-5\.json$/);
    expect(tipo).toBe("application/json");
    expect(JSON.parse(await (blob as Blob).text())).toEqual(RELATORIO);
    expect(dados).toHaveBeenCalledTimes(1);
  });

  it("fechar o relatório o tira da tela", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "dadosDoTitular").mockResolvedValue(ok(RELATORIO));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Gerar relatório de acesso" }));
    await screen.findByRole("region", { name: "Relatório de acesso" });
    await u.click(screen.getByRole("button", { name: "Fechar relatório" }));
    expect(screen.queryByRole("region", { name: "Relatório de acesso" })).not.toBeInTheDocument();
  });

  it("o relatório não vai para a base local nem para o localStorage", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "dadosDoTitular").mockResolvedValue(ok(RELATORIO));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Gerar relatório de acesso" }));
    await screen.findByRole("region", { name: "Relatório de acesso" });
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("1500.00");
  });
});

describe("eliminação com confirmação (FR-020)", () => {
  it("só habilita depois de digitar ELIMINAR e envia a confirmação com a data", async () => {
    const u = userEvent.setup();
    const eliminar = vi.spyOn(api, "eliminarTitular").mockResolvedValue(ok({ resultado: "ELIMINADO" }));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Eliminar dados do titular" }));
    const dialogo = screen.getByRole("alertdialog", { name: "Confirmar eliminação" });
    const botao = within(dialogo).getByRole("button", { name: "Eliminar" });
    expect(botao).toBeDisabled();
    await u.type(within(dialogo).getByLabelText("Digite ELIMINAR para confirmar"), "eliminar");
    expect(botao).toBeDisabled();
    await u.clear(within(dialogo).getByLabelText("Digite ELIMINAR para confirmar"));
    await u.type(within(dialogo).getByLabelText("Digite ELIMINAR para confirmar"), "ELIMINAR");
    expect(botao).toBeEnabled();
    await u.click(botao);
    await waitFor(() => expect(eliminar).toHaveBeenCalledWith("CLIENTE", 5, hoje));
    expect(await screen.findByText("Dados eliminados.")).toBeInTheDocument();
  });

  it("com vínculo fiscal informa a anonimização e até quando os documentos ficam retidos", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "eliminarTitular").mockResolvedValue(ok({ resultado: "ANONIMIZADO", reterAte: "2031-12-24" }));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Eliminar dados do titular" }));
    await u.type(screen.getByLabelText("Digite ELIMINAR para confirmar"), "ELIMINAR");
    await u.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText(/Dados anonimizados\. Os registros fiscais ficam retidos até 24\/12\/2031/)).toBeInTheDocument();
  });

  it("cancelar fecha a confirmação sem chamar a API", async () => {
    const u = userEvent.setup();
    const eliminar = vi.spyOn(api, "eliminarTitular");
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Eliminar dados do titular" }));
    await u.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(eliminar).not.toHaveBeenCalled();
  });

  it("mostra a recusa da API", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "eliminarTitular").mockResolvedValue(falha("recusada", "Cadastro não encontrado."));
    render(<Privacidade />);
    await screen.findByText("k7");
    await escolherMaria(u);
    await u.click(screen.getByRole("button", { name: "Eliminar dados do titular" }));
    await u.type(screen.getByLabelText("Digite ELIMINAR para confirmar"), "ELIMINAR");
    await u.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Cadastro não encontrado.")).toBeInTheDocument();
  });
});

describe("sem conexão (FR-023)", () => {
  it("avisa que precisa de conexão e não chama a API", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<Privacidade />);
    expect(await screen.findAllByText(api.MSG_PRIVACIDADE.semConexao)).not.toHaveLength(0);
    expect(api.situacaoPrivacidade).not.toHaveBeenCalled();
  });
});

describe("rotas da API de privacidade (contrato)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  });
  function servir(dados: unknown) {
    return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados }), { status: 200 }));
  }

  it("situação, pedidos e registro usam /api/privacidade, com token e sem cache", async () => {
    const f = servir({});
    await api.situacaoPrivacidade();
    await api.listarSolicitacoes();
    await api.registrarSolicitacao({ tipo: "ACESSO", titularTipo: "CLIENTE", titularId: 5, recebidaEm: "2026-12-24" });
    expect(f.mock.calls.map((c) => c[0])).toEqual(["/api/privacidade/situacao", "/api/privacidade/solicitacoes", "/api/privacidade/solicitacoes"]);
    expect(f.mock.calls[2][1]?.method).toBe("POST");
    expect(JSON.parse(String(f.mock.calls[2][1]?.body))).toEqual({ tipo: "ACESSO", titularTipo: "CLIENTE", titularId: 5, recebidaEm: "2026-12-24" });
    for (const [, init] of f.mock.calls) {
      expect(init?.cache).toBe("no-store");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer jwt");
    }
  });

  it("relatório e eliminação usam a rota do tipo do titular", async () => {
    const f = servir({});
    await api.dadosDoTitular("CLIENTE", 5);
    await api.dadosDoTitular("FORNECEDOR", 3);
    await api.eliminarTitular("FORNECEDOR", 3, "2026-12-24");
    expect(f.mock.calls.map((c) => c[0])).toEqual(["/api/clientes/5/dados-do-titular", "/api/fornecedores/3/dados-do-titular", "/api/fornecedores/3/eliminacao"]);
    expect(JSON.parse(String(f.mock.calls[2][1]?.body))).toEqual({ confirmacao: "ELIMINAR", recebidaEm: "2026-12-24" });
  });
});
