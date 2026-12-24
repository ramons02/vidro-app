import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Atalhos from "@/components/inicio/Atalhos";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

afterEach(() => vi.restoreAllMocks());

describe("Atalhos (CA-2, FR-005)", () => {
  it("traz Orçamento, Calculadora, Cliente e Agenda com os destinos", () => {
    render(<Atalhos />);
    expect(screen.getByRole("link", { name: "Orçamento" })).toHaveAttribute("href", "/sistema/orcamentos/novo");
    expect(screen.getByRole("link", { name: "Calculadora" })).toHaveAttribute("href", "/sistema/calculadora");
    expect(screen.getByRole("link", { name: "Cliente" })).toHaveAttribute("href", "/sistema/clientes");
    expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/sistema/agenda");
  });

  it("sem conexão a Agenda avisa que precisa de conexão e os demais seguem", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Atalhos />);
    expect(screen.queryByRole("link", { name: "Agenda" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByRole("status")).toHaveTextContent("Esta ação precisa de conexão.");
    expect(screen.getByRole("link", { name: "Orçamento" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Calculadora" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cliente" })).toBeInTheDocument();
  });
});
