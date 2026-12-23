import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
import * as sessao from "@/lib/auth/sessao";
import { apiListaFalsa, listaGrande } from "./apoioLista";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Estados vazios e Carregar mais (FR-012, FR-014)", () => {
  it("nenhum orçamento cadastrado", async () => {
    apiListaFalsa({ base: [] });
    render(<ListaOrcamentos />);
    expect(await screen.findByText("Nenhum orçamento ainda. Toque em Novo orçamento para começar.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Novo orçamento" })).toHaveAttribute("href", "/sistema/orcamentos/novo");
  });

  it("filtro ou busca sem resultado", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    await userEvent.type(screen.getByLabelText("Buscar orçamento"), "zzzz");
    expect(await screen.findByText("Nenhum orçamento encontrado.")).toBeInTheDocument();
  });

  it("carrega 20 por vez e o Carregar mais traz o restante", async () => {
    const { pedidos } = apiListaFalsa({ base: listaGrande(45) });
    render(<ListaOrcamentos />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(20);
    await userEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(40));
    expect(pedidos.at(-1)!.params.get("pagina")).toBe("1");
    await userEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(45));
    expect(screen.queryByRole("button", { name: "Carregar mais" })).not.toBeInTheDocument();
  });

  it("sem Carregar mais quando tudo coube na primeira página", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    expect(screen.queryByRole("button", { name: "Carregar mais" })).not.toBeInTheDocument();
  });
});
