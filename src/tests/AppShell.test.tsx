import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/AppShell";
import Mais from "@/components/Mais";
import * as sessao from "@/lib/auth/sessao";

const mocks = vi.hoisted(() => ({ caminho: "/sistema" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.caminho }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  sessao.reiniciarParaTeste();
  mocks.caminho = "/sistema";
  sessao.iniciarSessao({
    tokenAcesso: "t",
    expiraEm: new Date(Date.now() + 900000).toISOString(),
    senhaProvisoria: false,
    usuario: { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" },
  });
});

describe("AppShell", () => {
  it("tem navegação com Início e Mais na barra inferior e na lateral", () => {
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    const navs = screen.getAllByRole("navigation", { name: "Principal" });
    expect(navs).toHaveLength(2);
    expect(navs[0]).toHaveClass("side");
    expect(navs[1]).toHaveClass("tabbar");
    for (const nav of navs) {
      expect(nav.querySelector('a[href="/sistema"]')).toHaveTextContent("Início");
      expect(nav.querySelector('a[href="/sistema/mais"]')).toHaveTextContent("Mais");
    }
  });

  it("marca Início em /sistema e Mais em /sistema/usuarios, com o título da tela", () => {
    mocks.caminho = "/sistema/usuarios";
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Usuários");
    for (const a of document.querySelectorAll('a[href="/sistema/mais"]')) {
      expect(a).toHaveAttribute("aria-current", "page");
    }
    for (const a of document.querySelectorAll('a[href="/sistema"]')) {
      expect(a).not.toHaveAttribute("aria-current");
    }
  });
});

describe("Mais", () => {
  it("tem o atalho Usuários para /sistema/usuarios", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Usuários/ })).toHaveAttribute("href", "/sistema/usuarios");
  });
});

describe("Mais: Clientes", () => {
  it("tem o atalho Clientes para /sistema/clientes", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Clientes/ })).toHaveAttribute("href", "/sistema/clientes");
  });
});

describe("Mais: Materiais", () => {
  it("tem o atalho Materiais para /sistema/materiais", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Materiais/ })).toHaveAttribute("href", "/sistema/materiais");
  });
});

describe("Mais: Linhas de alumínio", () => {
  it("tem o atalho Linhas de alumínio para /sistema/linhas-aluminio", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Linhas de alumínio/ })).toHaveAttribute(
      "href",
      "/sistema/linhas-aluminio",
    );
  });
});

describe("Mais: Tipologias", () => {
  it("tem o atalho Tipologias para /sistema/tipologias", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Tipologias/ })).toHaveAttribute("href", "/sistema/tipologias");
  });
});

describe("Mais: Estoque", () => {
  it("tem o atalho Estoque para /sistema/estoque", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Estoque/ })).toHaveAttribute("href", "/sistema/estoque");
  });

  it("a tela Estoque tem título próprio e mantém o Mais marcado", () => {
    mocks.caminho = "/sistema/estoque";
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Estoque");
    for (const nav of screen.getAllByRole("navigation", { name: "Principal" })) {
      expect(nav.querySelector('a[href="/sistema/mais"]')).toHaveAttribute("aria-current", "page");
    }
  });
});

describe("Mais: Lista de compras", () => {
  it("tem a entrada Lista de compras para /sistema/compras", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Lista de compras/ })).toHaveAttribute("href", "/sistema/compras");
  });

  it("a tela tem título próprio e mantém o Mais marcado", () => {
    mocks.caminho = "/sistema/compras";
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Lista de compras");
    for (const nav of screen.getAllByRole("navigation", { name: "Principal" })) {
      expect(nav.querySelector('a[href="/sistema/mais"]')).toHaveAttribute("aria-current", "page");
    }
  });
});

describe("Mais: Contratos e recibos (HU-27)", () => {
  it("tem a entrada para /sistema/documentos", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Contratos e recibos/ })).toHaveAttribute("href", "/sistema/documentos");
  });

  it("a tela tem título próprio e mantém o Mais marcado", () => {
    mocks.caminho = "/sistema/documentos";
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Contratos e recibos");
    for (const nav of screen.getAllByRole("navigation", { name: "Principal" })) {
      expect(nav.querySelector('a[href="/sistema/mais"]')).toHaveAttribute("aria-current", "page");
    }
  });
});

describe("Calculadora na navegação", () => {
  it("tem o item Calc. nas duas barras e o título Calculadora", () => {
    mocks.caminho = "/sistema/calculadora";
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );
    for (const nav of screen.getAllByRole("navigation", { name: "Principal" })) {
      const a = nav.querySelector('a[href="/sistema/calculadora"]');
      expect(a).toHaveTextContent("Calc.");
      expect(a).toHaveAttribute("aria-current", "page");
      expect(nav.querySelector('a[href="/sistema/mais"]')).not.toHaveAttribute("aria-current");
    }
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Calculadora");
  });
});
