import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Contato from "@/components/site/Contato";

const completo = {
  whatsapp: "31900000000",
  telefone: "3133334444",
  email: "contato@exemplo.com.br",
  endereco: "Rua Exemplo, 123, Bairro Exemplo, Cidade Exemplo",
  instagram: "https://www.instagram.com/exemplo",
  facebook: "https://www.facebook.com/exemplo",
};

describe("Contato do site (HU-24)", () => {
  it("sem contatos não renderiza nada", () => {
    const { container } = render(<Contato contatos={{}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("com todos os contatos mostra cada item com o link adequado", () => {
    const { container } = render(<Contato contatos={completo} />);
    expect(screen.getByRole("heading", { level: 2, name: "Fale com a gente" })).toBeInTheDocument();
    expect(container.querySelector("#contato")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Pedir orçamento" }).getAttribute("href")).toMatch(
      /^https:\/\/wa\.me\/5531900000000\?text=Ol%C3%A1/,
    );
    expect(screen.getByRole("link", { name: /\(31\) 3333-4444/ })).toHaveAttribute("href", "tel:+553133334444");
    expect(screen.getByRole("link", { name: /\(31\) 90000-0000/ })).toHaveAttribute("href", "https://wa.me/5531900000000");
    expect(screen.getByRole("link", { name: /contato@exemplo\.com\.br/ })).toHaveAttribute("href", "mailto:contato@exemplo.com.br");
    expect(screen.getByText(completo.endereco)).toBeInTheDocument();
    for (const nome of ["Instagram", "Facebook"]) {
      const l = screen.getByRole("link", { name: nome });
      expect(l).toHaveAttribute("target", "_blank");
      expect(l).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("links externos usam noopener noreferrer", () => {
    render(<Contato contatos={completo} />);
    for (const l of screen.getAllByRole("link")) {
      if (l.getAttribute("href")?.startsWith("https://")) expect(l).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("só endereço: mostra o endereço, sem Pedir orçamento e sem link vazio", () => {
    render(<Contato contatos={{ endereco: "Rua Exemplo, 123" }} />);
    expect(screen.getByText("Rua Exemplo, 123")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pedir orçamento" })).toBeNull();
    for (const l of screen.queryAllByRole("link")) expect(l.getAttribute("href")).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
