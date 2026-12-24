import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
import StatusPill from "@/components/orcamento/StatusPill";
import * as sessao from "@/lib/auth/sessao";
import { apiListaFalsa } from "./apoioLista";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Lista de orçamentos (CA-1, FR-001, FR-013)", () => {
  it("mostra número, cliente, descrição, valor e status de cada orçamento, do maior número para o menor", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    const itens = await screen.findAllByRole("listitem");
    expect(itens).toHaveLength(4);
    const primeiro = within(itens[0]);
    expect(primeiro.getByText("#0150")).toBeInTheDocument();
    expect(primeiro.getByText("João da Silva")).toBeInTheDocument();
    expect(primeiro.getByText("Obra 150")).toBeInTheDocument();
    expect(primeiro.getByText("R$ 1.850,00")).toBeInTheDocument();
    expect(primeiro.getByText("Recusado")).toBeInTheDocument();
    expect(within(itens[3]).getByText("#0147")).toBeInTheDocument();
  });

  it("o status aparece por texto e por cor", () => {
    const { rerender } = render(<StatusPill status="RASCUNHO" />);
    expect(screen.getByText("Rascunho")).toHaveClass("p-blue");
    rerender(<StatusPill status="ENVIADO" />);
    expect(screen.getByText("Enviado")).toHaveClass("p-warn");
    rerender(<StatusPill status="APROVADO" />);
    expect(screen.getByText("Aprovado")).toHaveClass("p-ok");
    rerender(<StatusPill status="RECUSADO" />);
    expect(screen.getByText("Recusado")).toHaveClass("p-bad");
  });

  it("pede a primeira página com 20 por vez", async () => {
    const { pedidos } = apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    expect(pedidos[0].params.get("pagina")).toBe("0");
    expect(pedidos[0].params.get("tamanho")).toBe("20");
    expect(pedidos[0].params.has("status")).toBe(false);
  });
});
