import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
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

describe("Navegação por status (FR-004, FR-006, CA-4, CA-6)", () => {
  it("cada status abre a tela certa", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    const itens = await screen.findAllByRole("listitem");
    const destino = (i: number) => within(itens[i]).getByRole("link").getAttribute("href");
    expect(destino(0)).toBe("/sistema/orcamentos/190/proposta"); // Recusado: proposta somente leitura
    expect(destino(1)).toBe("/sistema/orcamentos/189/relatorio"); // Aprovado: relatório
    expect(destino(2)).toBe("/sistema/orcamentos/188/proposta"); // Enviado: proposta
    expect(destino(3)).toBe("/sistema/orcamentos/187"); // Rascunho: editor
  });
});
