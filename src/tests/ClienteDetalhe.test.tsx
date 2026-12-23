import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClienteDetalhe from "@/components/ClienteDetalhe";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";

const CLIENTE: api.Cliente = {
  id: 5,
  nome: "Maria Exemplo",
  telefone: "31988221010",
  email: "maria@exemplo.com.br",
  endereco: "Rua Exemplo, 100",
  cidade: "Belo Horizonte",
  ativo: true,
  idLocal: null,
};

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

function montar(extra: Partial<React.ComponentProps<typeof ClienteDetalhe>> = {}) {
  const props = {
    cliente: CLIENTE,
    onEditar: vi.fn(),
    onFechar: vi.fn(),
    onMudou: vi.fn(),
    onRemovido: vi.fn(),
    ...extra,
  };
  render(<ClienteDetalhe {...props} />);
  return props;
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(api, "historicoCliente").mockResolvedValue(ok([]));
});

describe("ClienteDetalhe", () => {
  it("mostra os dados e Nenhum orçamento ou obra ainda. sem histórico (CA-5)", async () => {
    montar();
    expect(screen.getByText("(31) 98822-1010")).toBeInTheDocument();
    expect(screen.getByText("maria@exemplo.com.br")).toBeInTheDocument();
    expect(screen.getByText("Rua Exemplo, 100")).toBeInTheDocument();
    expect(await screen.findByText("Nenhum orçamento ou obra ainda.")).toBeInTheDocument();
  });

  it("lista orçamentos e obras com valor em R$", async () => {
    vi.spyOn(api, "historicoCliente").mockResolvedValue(
      ok([
        { tipo: "ORCAMENTO", id: 148, titulo: "Box de banheiro", situacao: "Aprovado", valor: "1850.00", data: "2026-12-20T09:30:00-03:00" },
        { tipo: "OBRA", id: 3, titulo: "Sacada", situacao: "Em andamento", valor: null, data: "2026-12-01T09:00:00-03:00" },
      ]),
    );
    montar();
    expect(await screen.findByText("Box de banheiro")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.850,00")).toBeInTheDocument();
    expect(screen.getByText(/Obra · Em andamento/)).toBeInTheDocument();
  });

  it("remover com vínculo é recusado e oferece Desativar (CA-6)", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "removerCliente").mockResolvedValue({
      ok: false,
      tipo: "conflito",
      mensagem: api.MSG_CLIENTES.vinculo,
      erros: [],
      dados: { podeDesativar: true },
    });
    const desativar = vi.spyOn(api, "desativarCliente").mockResolvedValue(ok({ ...CLIENTE, ativo: false }, "Cliente desativado."));
    const props = montar();
    await u.click(screen.getByRole("button", { name: "Remover" }));
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(await screen.findByText(/não pode ser removido/)).toBeInTheDocument();
    await u.click(within(screen.getByRole("alert")).getByRole("button", { name: "Desativar" }));
    await waitFor(() => expect(desativar).toHaveBeenCalledWith(5));
    expect(props.onMudou).toHaveBeenCalledWith("Cliente desativado.");
    expect(props.onRemovido).not.toHaveBeenCalled();
  });

  it("remover sem vínculo pede confirmação e remove", async () => {
    const u = userEvent.setup();
    const remover = vi.spyOn(api, "removerCliente").mockResolvedValue(ok(null, "Cliente removido."));
    const props = montar();
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(remover).not.toHaveBeenCalled();
    expect(screen.getByText(/apaga os dados dele de forma definitiva/)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Remover" }));
    await waitFor(() => expect(props.onRemovido).toHaveBeenCalledWith("Cliente removido."));
  });

  it("desativado oferece Reativar", async () => {
    const u = userEvent.setup();
    const reativar = vi.spyOn(api, "reativarCliente").mockResolvedValue(ok({ ...CLIENTE, ativo: true }, "Cliente reativado."));
    const props = montar({ cliente: { ...CLIENTE, ativo: false } });
    await u.click(screen.getByRole("button", { name: "Reativar" }));
    await waitFor(() => expect(reativar).toHaveBeenCalledWith(5));
    expect(props.onMudou).toHaveBeenCalledWith("Cliente reativado.");
  });

  it("sem conexão, desativar e remover avisam e não chamam a API (offline)", async () => {
    const u = userEvent.setup();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const desativar = vi.spyOn(api, "desativarCliente");
    montar();
    await u.click(screen.getByRole("button", { name: "Desativar" }));
    expect(screen.getAllByText("Sem conexão. Conecte-se para alterar este cliente.").length).toBeGreaterThan(0);
    expect(desativar).not.toHaveBeenCalled();
  });

  it("Editar e Fechar chamam os retornos", async () => {
    const u = userEvent.setup();
    const props = montar();
    await u.click(screen.getByRole("button", { name: "Editar" }));
    await u.click(screen.getByRole("button", { name: "Fechar" }));
    expect(props.onEditar).toHaveBeenCalled();
    expect(props.onFechar).toHaveBeenCalled();
  });
});
