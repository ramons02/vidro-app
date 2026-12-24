import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AreaEquipe from "@/components/site/AreaEquipe";
import Rodape from "@/components/site/Rodape";

afterEach(() => vi.useRealTimers());

describe("AreaEquipe e Rodape (HU-24)", () => {
  it("AreaEquipe: título, âncora e Entrar para /sistema", () => {
    const { container } = render(<AreaEquipe />);
    expect(screen.getByRole("heading", { level: 2, name: "Área da equipe" })).toBeInTheDocument();
    expect(container.querySelector("#equipe")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/sistema");
  });

  it("Rodape: logo, slogan e ano calculado", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-05-10T12:00:00"));
    const { container } = render(<Rodape contatos={{}} />);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.getByText(/Tudo em vidros em um só lugar/)).toBeInTheDocument();
    expect(screen.getByText(/© 2031 Arte Vidros/)).toBeInTheDocument();
  });

  it("Rodape: mostra o endereço só quando configurado", () => {
    const { rerender } = render(<Rodape contatos={{}} />);
    expect(screen.queryByText("Rua Exemplo, 123")).toBeNull();
    rerender(<Rodape contatos={{ endereco: "Rua Exemplo, 123" }} />);
    expect(screen.getByText("Rua Exemplo, 123")).toBeInTheDocument();
  });
});
