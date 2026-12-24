import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Cabecalho from "@/components/site/Cabecalho";

describe("Cabecalho do site (HU-24)", () => {
  it("mostra a logo, o nome e o menu com três âncoras", () => {
    render(<Cabecalho />);
    const topo = screen.getByRole("banner");
    expect(within(topo).getByText("Arte Vidros")).toBeInTheDocument();
    expect(within(topo).getByRole("link", { name: /Arte Vidros/ })).toHaveAttribute("href", "#topo");
    const menu = within(topo).getByRole("navigation", { name: "Principal" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Serviços", "#servicos"],
      ["Como atendemos", "#como"],
      ["Esquadrias", "#esquadria"],
    ]);
  });

  it("tem o botão Entrar para /sistema", () => {
    render(<Cabecalho />);
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/sistema");
  });

  it("a logo do cabeçalho é decorativa (o nome já está em texto)", () => {
    const { container } = render(<Cabecalho />);
    const img = container.querySelector("header img");
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("alt", "");
  });
});
