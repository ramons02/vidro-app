import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Clientes from "@/components/Clientes";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";

/** Como a API entrega depois da HU-32: a lista só traz dado mascarado. */
function cli(p: Partial<api.Cliente>): api.Cliente {
  return {
    id: 1,
    nome: "Maria Exemplo",
    telefoneMascarado: "(31) *****-1010",
    emailMascarado: "m****@exemplo.com.br",
    cidade: "Belo Horizonte",
    ativo: true,
    idLocal: null,
    ...p,
  };
}

const LISTA = [
  cli({ id: 1 }),
  cli({ id: 2, nome: "João Batista", telefoneMascarado: "(31) ****-1010", cidade: "Contagem" }),
  cli({ id: 3, nome: "Álvaro Sem Fone", telefoneMascarado: null, cidade: null }),
  cli({ id: 4, nome: "Zé Antigo", telefoneMascarado: "(31) *****-2222", ativo: false }),
];

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

function definirOnline(valor: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(valor);
}

function linhaDe(nome: string) {
  return screen.getByText(nome).closest("li") as HTMLElement;
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  definirOnline(true);
  vi.spyOn(api, "listarClientes").mockResolvedValue(ok(LISTA));
  vi.spyOn(api, "historicoCliente").mockResolvedValue(ok([]));
});

describe("Clientes: lista e busca", () => {
  it("lista os ativos em ordem alfabética com nome, telefone mascarado e cidade (CA-1)", async () => {
    render(<Clientes />);
    await screen.findByText("João Batista");
    const nomes = screen.getAllByRole("listitem").map((li) => li.querySelector(".t")?.textContent);
    expect(nomes).toEqual(["Álvaro Sem Fone", "João Batista", "Maria Exemplo"]);
    expect(within(linhaDe("Maria Exemplo")).getByText("(31) *****-1010 · Belo Horizonte")).toBeInTheDocument();
    expect(within(linhaDe("João Batista")).getByText("(31) ****-1010 · Contagem")).toBeInTheDocument();
    expect(screen.queryByText("Zé Antigo")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar cliente" })).toBeInTheDocument();
  });

  it("busca sem acento nem caixa, sem conexão, sobre o nome guardado (CA-2)", async () => {
    const u = userEvent.setup();
    render(<Clientes />);
    await screen.findByText("João Batista");
    definirOnline(false);
    await u.type(screen.getByRole("searchbox"), "  JOAO ");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("João Batista")).toBeInTheDocument();
  });

  it("mostra Nenhum cliente encontrado. sem resultado", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarClientes").mockResolvedValue(ok([]));
    render(<Clientes />);
    await screen.findByText("João Batista");
    await u.type(screen.getByRole("searchbox"), "zzzz");
    await screen.findByText("Nenhum cliente encontrado.");
    expect(screen.getByText("Nenhum cliente encontrado.")).toBeInTheDocument();
  });

  it("Mostrar desativados inclui os desativados com a marca", async () => {
    const u = userEvent.setup();
    render(<Clientes />);
    await screen.findByText("João Batista");
    await u.click(screen.getByRole("checkbox", { name: "Mostrar desativados" }));
    expect(within(linhaDe("Zé Antigo")).getByText("Desativado")).toBeInTheDocument();
  });

  it("sem conexão avisa e não chama a API", async () => {
    definirOnline(false);
    render(<Clientes />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver os clientes.")).toBeInTheDocument();
    expect(api.listarClientes).not.toHaveBeenCalled();
  });

  it("falha do servidor oferece tentar de novo", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "listarClientes").mockResolvedValueOnce({
      ok: false,
      tipo: "erro",
      mensagem: api.MSG_CLIENTES.carregar,
      erros: [],
    });
    render(<Clientes />);
    expect(await screen.findByText(/Não foi possível carregar os clientes/)).toBeInTheDocument();
    vi.spyOn(api, "listarClientes").mockResolvedValue(ok(LISTA));
    await u.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("João Batista")).toBeInTheDocument();
  });
});

describe("Clientes: sem contato completo na lista (HU-32, FR-007)", () => {
  it("a lista não tem link de WhatsApp nem telefone completo; o contato completo fica no detalhe", async () => {
    render(<Clientes />);
    await screen.findByText("João Batista");
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("98822");
  });
});

describe("Clientes: novo cliente", () => {
  it("abre o formulário, cadastra e recarrega a lista (CA-3)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente").mockResolvedValue(ok(cli({ id: 9, nome: "Novo" }), "Cliente cadastrado."));
    render(<Clientes />);
    await screen.findByText("João Batista");
    await u.click(screen.getByRole("button", { name: "+ Novo cliente" }));
    await u.type(screen.getByLabelText("Nome"), "Novo");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(api.listarClientes).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "+ Novo cliente" })).toBeInTheDocument();
  });
});
