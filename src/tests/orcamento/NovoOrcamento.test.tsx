import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NovoOrcamento from "@/components/orcamento/NovoOrcamento";
import * as sessao from "@/lib/auth/sessao";
import { lerRascunhos } from "@/lib/orcamentos/local";
import { semearCopias, servidorFalso } from "./apoio";

const mocks = vi.hoisted(() => ({ busca: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => mocks.busca,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  window.history.replaceState(null, "", "/sistema/orcamentos/novo");
  mocks.busca = new URLSearchParams();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

async function abrir() {
  servidorFalso();
  render(<NovoOrcamento />);
  await screen.findByRole("option", { name: "Maria Fernandes" });
}

describe("Novo orçamento (CA-1)", () => {
  it("lista só clientes ativos e começa com instalação 15% e validade 15 dias", async () => {
    await abrir();
    expect(screen.getByRole("option", { name: "Carlos Lima" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Antiga Ltda" })).toBeNull();
    expect(screen.getByLabelText("Instalação (%)")).toHaveValue("15");
    expect(screen.getByLabelText("Validade (dias)")).toHaveValue("15");
  });

  it("sem cliente e sem descrição mostra as duas mensagens e não cria nada", async () => {
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    expect(screen.getByText("Escolha o cliente.")).toBeInTheDocument();
    expect(screen.getByText("Informe a descrição da obra.")).toBeInTheDocument();
    expect(lerRascunhos()).toHaveLength(0);
    expect(window.location.pathname).not.toMatch(/orcamentos\/[0-9a-f-]{36}/);
  });

  it("com cliente e descrição cria o Rascunho com um item e abre o orçamento", async () => {
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Box de banheiro");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    const lista = lerRascunhos();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ status: "RASCUNHO", clienteId: 12, clienteNome: "Maria Fernandes", descricao: "Box de banheiro", sincronizado: false });
    expect(lista[0].itens).toHaveLength(1);
    expect(lista[0].itens[0].materialId).toBe(1);
    expect(window.location.pathname).toBe(`/sistema/orcamentos/${lista[0].idLocal}`);
    expect(await screen.findByText("Item 1")).toBeInTheDocument();
    expect(screen.getByText("Rascunho")).toBeInTheDocument();
  });

  it("toque duplo em criar gera um único rascunho", async () => {
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Carlos Lima");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Porta");
    const b = screen.getByRole("button", { name: "Criar orçamento" });
    await userEvent.dblClick(b);
    await screen.findByText("Item 1");
    expect(lerRascunhos()).toHaveLength(1);
  });

  it("instalação e validade fora da faixa mostram as mensagens da API", async () => {
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Obra");
    await userEvent.clear(screen.getByLabelText("Instalação (%)"));
    await userEvent.type(screen.getByLabelText("Instalação (%)"), "101");
    await userEvent.clear(screen.getByLabelText("Validade (dias)"));
    await userEvent.type(screen.getByLabelText("Validade (dias)"), "91");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    expect(screen.getByText("Informe a instalação de 0 a 100%.")).toBeInTheDocument();
    expect(screen.getByText("Informe a validade de 1 a 90 dias.")).toBeInTheDocument();
    expect(lerRascunhos()).toHaveLength(0);
  });

  it("vem preenchido pelo endereço da calculadora: medidas, quantidade e vidro (HU-10)", async () => {
    mocks.busca = new URLSearchParams("largura=120.0&altura=190.0&quantidade=3&material=2");
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Box");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    expect(lerRascunhos()[0].itens[0]).toMatchObject({ larguraCm: "120,0", alturaCm: "190,0", quantidade: "3", materialId: 2 });
  });

  it("vem da biblioteca com tipologia de alumínio: o primeiro item já é esquadria com linha e cor padrão (HU-08)", async () => {
    mocks.busca = new URLSearchParams("tipologia=7");
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Janela");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    expect(lerRascunhos()[0].itens[0]).toMatchObject({ tipo: "ESQUADRIA", esquadria: { tipologiaId: 7, linhaId: 2, corId: 1 } });
    expect(await screen.findByLabelText("Tipologia")).toHaveDisplayValue("Janela 4 folhas");
  });

  it("tipologia de vidro da biblioteca abre o item como vidro", async () => {
    mocks.busca = new URLSearchParams("tipologia=9");
    await abrir();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Box");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    expect(lerRascunhos()[0].itens[0].tipo).toBe("VIDRO");
  });

  it("sem conexão usa a lista de clientes guardada no aparelho", async () => {
    semearCopias();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso();
    render(<NovoOrcamento />);
    await screen.findByRole("option", { name: "Maria Fernandes" });
    expect(spy).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByLabelText("Cliente"), "Maria Fernandes");
    await userEvent.type(screen.getByLabelText("Descrição da obra"), "Obra offline");
    await userEvent.click(screen.getByRole("button", { name: "Criar orçamento" }));
    await waitFor(() => expect(lerRascunhos()).toHaveLength(1));
  });

  it("sem conexão e sem lista guardada avisa para conectar uma vez", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<NovoOrcamento />);
    expect(await screen.findByText("Sem lista de clientes salva neste aparelho. Conecte-se uma vez para carregar.")).toBeInTheDocument();
  });
});
