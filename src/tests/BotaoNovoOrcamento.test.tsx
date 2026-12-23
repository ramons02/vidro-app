import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/AppShell";
import BotaoNovoOrcamento from "@/components/inicio/BotaoNovoOrcamento";
import { entrarComoPaulo } from "./inicioApoio";

const mocks = vi.hoisted(() => ({ caminho: "/sistema" }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.caminho }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const TELAS = [
  "/sistema",
  "/sistema/mais",
  "/sistema/calculadora",
  "/sistema/clientes",
  "/sistema/materiais",
  "/sistema/linhas-aluminio",
  "/sistema/tipologias",
  "/sistema/usuarios",
  "/sistema/agenda",
  "/sistema/financeiro",
  "/sistema/orcamentos",
  "/sistema/orcamentos/48",
  "/sistema/orcamentos/48/proposta",
  "/sistema/orcamentos/48/relatorio",
];

beforeEach(() => {
  mocks.caminho = "/sistema";
  entrarComoPaulo();
});

describe("BotaoNovoOrcamento (CA-6, FR-009, SC-005)", () => {
  it.each(TELAS)("aparece em %s e abre novo orçamento", (caminho) => {
    mocks.caminho = caminho;
    render(<AppShell>{null}</AppShell>);
    const b = screen.getByRole("link", { name: "Novo orçamento" });
    expect(b).toHaveAttribute("href", "/sistema/orcamentos/novo");
    expect(b).toHaveClass("fab-orcamento");
  });

  it("não aparece na tela de novo orçamento", () => {
    mocks.caminho = "/sistema/orcamentos/novo";
    render(<AppShell>{null}</AppShell>);
    expect(screen.queryByRole("link", { name: "Novo orçamento" })).not.toBeInTheDocument();
  });

  it("o componente sozinho respeita a mesma regra", () => {
    mocks.caminho = "/sistema/orcamentos/novo/";
    const { container } = render(<BotaoNovoOrcamento />);
    expect(container).toBeEmptyDOMElement();
  });
});
