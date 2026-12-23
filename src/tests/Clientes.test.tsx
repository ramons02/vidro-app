import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Clientes from "@/components/Clientes";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";

function cli(p: Partial<api.Cliente>): api.Cliente {
  return {
    id: 1,
    nome: "Maria Exemplo",
    telefone: "31988221010",
    email: "maria@exemplo.com.br",
    endereco: "Rua Exemplo, 100",
    cidade: "Belo Horizonte",
    ativo: true,
    idLocal: null,
    ...p,
  };
}

const LISTA = [
  cli({ id: 1 }),
  cli({ id: 2, nome: "João Batista", telefone: "3133221010", cidade: "Contagem" }),
  cli({ id: 3, nome: "Álvaro Sem Fone", telefone: null, cidade: null }),
  cli({ id: 4, nome: "Zé Antigo", telefone: "31911112222", ativo: false }),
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
  it("lista os ativos em ordem alfabética com nome, telefone formatado e cidade (CA-1)", async () => {
    render(<Clientes />);
    await screen.findByText("João Batista");
    const nomes = screen.getAllByRole("listitem").map((li) => li.querySelector(".t")?.textContent);
    expect(nomes).toEqual(["Álvaro Sem Fone", "João Batista", "Maria Exemplo"]);
    expect(within(linhaDe("Maria Exemplo")).getByText("(31) 98822-1010 · Belo Horizonte")).toBeInTheDocument();
    expect(within(linhaDe("João Batista")).getByText("(31) 3322-1010 · Contagem")).toBeInTheDocument();
    expect(screen.queryByText("Zé Antigo")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar cliente" })).toBeInTheDocument();
  });

  it("busca sem acento nem caixa e por telefone sem máscara (CA-2)", async () => {
    const u = userEvent.setup();
    render(<Clientes />);
    await screen.findByText("João Batista");
    await u.type(screen.getByRole("searchbox"), "  JOAO ");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("João Batista")).toBeInTheDocument();
    await u.clear(screen.getByRole("searchbox"));
    await u.type(screen.getByRole("searchbox"), "(31) 98822");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Maria Exemplo")).toBeInTheDocument();
  });

  it("mostra Nenhum cliente encontrado. sem resultado", async () => {
    const u = userEvent.setup();
    render(<Clientes />);
    await screen.findByText("João Batista");
    await u.type(screen.getByRole("searchbox"), "zzzz");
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

describe("Clientes: WhatsApp", () => {
  it("abre wa.me com o telefone em nova aba (CA-4)", async () => {
    render(<Clientes />);
    await screen.findByText("João Batista");
    const a = screen.getByRole("link", { name: "Chamar Maria Exemplo no WhatsApp" });
    expect(a).toHaveAttribute("href", "https://wa.me/5531988221010");
    expect(a).toHaveAttribute("target", "_blank");
    expect(a.getAttribute("rel")).toContain("noopener");
  });

  it("sem telefone o ícone fica desabilitado como Sem telefone", async () => {
    render(<Clientes />);
    await screen.findByText("João Batista");
    const b = within(linhaDe("Álvaro Sem Fone")).getByRole("button", { name: "Sem telefone" });
    expect(b).toBeDisabled();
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
