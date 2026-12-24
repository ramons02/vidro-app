import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
import * as sessao from "@/lib/auth/sessao";
import { apiListaFalsa, semearRascunhoLocal } from "./apoioLista";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Rascunhos locais na lista (FR-016)", () => {
  it("aparecem no topo com Sem número e Aguardando sincronização", async () => {
    const o = semearRascunhoLocal();
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(5));
    const itens = screen.getAllByRole("listitem");
    const topo = within(itens[0]);
    expect(topo.getByText("Sem número")).toBeInTheDocument();
    expect(topo.getByText("Aguardando sincronização")).toBeInTheDocument();
    expect(topo.getByText("Pedro Alves")).toBeInTheDocument();
    expect(topo.getByText("Rascunho")).toBeInTheDocument();
    expect(topo.getByRole("link")).toHaveAttribute("href", `/sistema/orcamentos/${o.idLocal}`);
  });

  it("respeitam o filtro: somem em Enviado e voltam em Rascunho", async () => {
    semearRascunhoLocal();
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    await userEvent.click(screen.getByRole("button", { name: "Enviado" }));
    await screen.findByText("Maria Fernandes");
    expect(screen.queryByText("Pedro Alves")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Rascunho" }));
    expect(await screen.findByText("Pedro Alves")).toBeInTheDocument();
  });

  it("respeitam a busca por cliente e somem na busca por número", async () => {
    semearRascunhoLocal();
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    await userEvent.type(screen.getByLabelText("Buscar orçamento"), "pedro");
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(screen.getByText("Aguardando sincronização")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Buscar orçamento"));
    await userEvent.type(screen.getByLabelText("Buscar orçamento"), "148");
    await vi.waitFor(() => expect(screen.queryByText("Pedro Alves")).not.toBeInTheDocument());
  });

  it("sozinhos na lista, não mostram o aviso de lista vazia", async () => {
    semearRascunhoLocal();
    apiListaFalsa({ base: [] });
    render(<ListaOrcamentos />);
    expect(await screen.findByText("Pedro Alves")).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum orçamento/)).not.toBeInTheDocument();
  });
});
