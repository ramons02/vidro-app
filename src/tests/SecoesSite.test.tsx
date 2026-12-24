import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Banner from "@/components/site/Banner";
import ComoAtendemos from "@/components/site/ComoAtendemos";
import PedirOrcamento from "@/components/site/PedirOrcamento";
import Esquadrias from "@/components/site/Esquadrias";
import Servicos from "@/components/site/Servicos";

describe("Seções do site (HU-24)", () => {
  it("Banner: slogan como título principal, apoio e Conhecer os serviços", () => {
    const { container } = render(<Banner />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tudo em vidros em um só lugar");
    expect(screen.getByText(/box, portas, janelas, sacadas, guarda-corpos e espelhos/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Conhecer os serviços" })).toHaveAttribute("href", "#servicos");
    expect(container.querySelector("#topo")).not.toBeNull();
  });

  it("Banner: sem WhatsApp não há Pedir orçamento e não há botão Entrar (equipe)", () => {
    render(<Banner />);
    expect(screen.queryByRole("link", { name: "Pedir orçamento" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Entrar/ })).toBeNull();
  });

  it("Banner: com WhatsApp mostra Pedir orçamento", () => {
    render(<Banner orcamento={<PedirOrcamento contatos={{ whatsapp: "31900000000" }} className="s-btn" />} />);
    const l = screen.getByRole("link", { name: "Pedir orçamento" });
    expect(l.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/5531900000000\?text=/);
    expect(l).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("Servicos: título, âncora e seis cartões", () => {
    const { container } = render(<Servicos />);
    expect(screen.getByRole("heading", { level: 2, name: "Nossos serviços" })).toBeInTheDocument();
    expect(container.querySelector("#servicos")).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(6);
  });

  it("ComoAtendemos: título, âncora e três passos numerados", () => {
    const { container } = render(<ComoAtendemos />);
    expect(screen.getByRole("heading", { level: 2, name: "Como atendemos" })).toBeInTheDocument();
    expect(container.querySelector("#como")).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Visita e medição",
      "Orçamento claro",
      "Produção e instalação",
    ]);
  });

  it("Esquadrias: título, âncora, meia esquadria e benefícios", () => {
    const { container } = render(<Esquadrias />);
    expect(screen.getByRole("heading", { level: 2, name: "Esquadrias de alumínio sob medida" })).toBeInTheDocument();
    expect(container.querySelector("#esquadria")).not.toBeNull();
    expect(container.textContent).toContain("meia esquadria (45°)");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByAltText("Arte Vidros, tudo em vidros em um só lugar")).toBeInTheDocument();
  });
});
