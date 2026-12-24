import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import UltimosOrcamentos from "@/components/inicio/UltimosOrcamentos";
import { RESUMO } from "./inicioApoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

afterEach(() => vi.restoreAllMocks());

describe("UltimosOrcamentos (CA-3, FR-006, FR-010)", () => {
  it("mostra número, cliente, descrição, status e valor, e o toque abre o orçamento", () => {
    render(<UltimosOrcamentos itens={RESUMO.ultimosOrcamentos} />);
    const lista = screen.getAllByRole("listitem");
    expect(lista).toHaveLength(4);
    const primeiro = lista[0];
    expect(within(primeiro).getByText("#0148")).toBeInTheDocument();
    expect(within(primeiro).getByText("Maria Exemplo")).toBeInTheDocument();
    expect(within(primeiro).getByText("Box de banheiro 1,20 x 1,90")).toBeInTheDocument();
    expect(within(primeiro).getByText("Aprovado")).toBeInTheDocument();
    expect(within(primeiro).getByText("R$ 1.850,00")).toBeInTheDocument();
    expect(within(primeiro).getByRole("link")).toHaveAttribute("href", "/sistema/orcamentos/48/relatorio");
    expect(within(lista[3]).getByText("Recusado")).toBeInTheDocument();
  });

  it("sem orçamentos mostra o estado vazio", () => {
    render(<UltimosOrcamentos itens={[]} />);
    expect(screen.getByText("Nenhum orçamento ainda.")).toBeInTheDocument();
  });

  it("nome e descrição longos ficam em uma linha com reticências", () => {
    const longo = { ...RESUMO.ultimosOrcamentos[0], clienteNome: "Cliente ".repeat(30), descricao: "Descrição ".repeat(30) };
    render(<UltimosOrcamentos itens={[longo]} />);
    expect(screen.getByText(longo.clienteNome.trim())).toHaveClass("trunca");
    expect(screen.getByText(longo.descricao.trim())).toHaveClass("trunca");
  });

  it("rascunho local aparece no topo com Aguardando sincronização", async () => {
    const { gravarRascunho, novoRascunho } = await import("@/lib/orcamentos/local");
    gravarRascunho(novoRascunho({ clienteId: 12, clienteNome: "Beatriz Local", descricao: "Obra nova", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" } }));
    render(<UltimosOrcamentos itens={RESUMO.ultimosOrcamentos} />);
    const lista = screen.getAllByRole("listitem");
    expect(lista).toHaveLength(4);
    expect(within(lista[0]).getByText("Beatriz Local")).toBeInTheDocument();
    expect(within(lista[0]).getByText("Aguardando sincronização")).toBeInTheDocument();
    expect(within(lista[3]).queryByText("#0145")).not.toBeInTheDocument();
  });

  it("sem conexão o orçamento do servidor avisa que precisa de conexão", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<UltimosOrcamentos itens={RESUMO.ultimosOrcamentos} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    await userEvent.click(screen.getAllByRole("button", { name: /#0148/ })[0]);
    expect(screen.getByRole("status")).toHaveTextContent("Esta ação precisa de conexão.");
  });
});
