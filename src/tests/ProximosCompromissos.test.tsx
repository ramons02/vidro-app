import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProximosCompromissos from "@/components/agenda/ProximosCompromissos";
import { quandoCompromisso } from "@/lib/inicio/formatar";
import { RESUMO } from "./inicioApoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const AGORA = new Date("2026-12-23T12:00:00-03:00");

describe("rótulos dos compromissos (FR-007)", () => {
  it("Hoje, Amanhã e dia da semana com a data", () => {
    expect(quandoCompromisso("2026-12-23T14:00:00-03:00", AGORA)).toBe("Hoje, 14:00");
    expect(quandoCompromisso("2026-12-24T08:30:00-03:00", AGORA)).toBe("Amanhã, 08:30");
    expect(quandoCompromisso("2026-12-25T10:00:00-03:00", AGORA)).toBe("Sex, 25/12/2026, 10:00");
  });

  it("usa o fuso de São Paulo na virada do dia", () => {
    expect(quandoCompromisso("2026-12-24T01:30:00Z", AGORA)).toBe("Hoje, 22:30");
  });
});

describe("ProximosCompromissos ligado ao resumo do Início (CA-4)", () => {
  it("mostra tipo, cliente e quando, sem chamar a API", () => {
    const f = vi.spyOn(globalThis, "fetch");
    render(<ProximosCompromissos itens={RESUMO.proximosCompromissos} agora={AGORA} />);
    const lista = screen.getAllByRole("listitem");
    expect(lista).toHaveLength(3);
    expect(within(lista[0]).getByText("Hoje, 14:00")).toBeInTheDocument();
    expect(within(lista[0]).getByText(/Medição/)).toHaveTextContent("Medição · Maria Exemplo");
    expect(within(lista[1]).getByText("Amanhã, 08:30")).toBeInTheDocument();
    expect(within(lista[1]).getByText(/Instalação/)).toBeInTheDocument();
    expect(within(lista[2]).getByText("Sex, 25/12/2026, 10:00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver agenda" })).toHaveAttribute("href", "/sistema/agenda");
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });

  it("sem compromissos mostra Nenhum compromisso marcado.", () => {
    render(<ProximosCompromissos itens={[]} agora={AGORA} />);
    expect(screen.getByText("Nenhum compromisso marcado.")).toBeInTheDocument();
  });
});
