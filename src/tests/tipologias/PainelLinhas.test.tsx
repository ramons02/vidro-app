import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PainelLinhas from "@/components/tipologias/PainelLinhas";
import { linha } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

describe("PainelLinhas", () => {
  it("lista só as linhas ativas com preço, trespasse e desconto", () => {
    render(<PainelLinhas linhas={[linha(1, "Suprema 25"), linha(2, "Antiga", false)]} />);
    expect(screen.getByText("Suprema 25")).toBeInTheDocument();
    expect(screen.getByText(/R\$ 38,00 por metro, trespasse 3,0 cm, desconto 4,0 cm/)).toBeInTheDocument();
    expect(screen.queryByText("Antiga")).toBeNull();
  });

  it("sem linhas ativas mostra o aviso e o atalho Configurar linhas", () => {
    render(<PainelLinhas linhas={[linha(2, "Antiga", false)]} />);
    expect(screen.getByText("Nenhuma linha de alumínio cadastrada.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configurar linhas" })).toHaveAttribute("href", "/sistema/linhas-aluminio");
  });
});
