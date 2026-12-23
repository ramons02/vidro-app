import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Indicadores from "@/components/inicio/Indicadores";
import Saudacao from "@/components/inicio/Saudacao";
import { RESUMO, RESUMO_VAZIO } from "./inicioApoio";

describe("Saudacao (CA-1, FR-001)", () => {
  it("usa só o primeiro nome e traz o texto de apoio", () => {
    render(<Saudacao nome="Paulo Roberto Exemplo" />);
    expect(screen.getByRole("heading", { level: 2, name: "Olá, Paulo" })).toBeInTheDocument();
    expect(screen.getByText("Resumo da Arte Vidros hoje")).toBeInTheDocument();
  });

  it("com nome vazio mostra só Olá", () => {
    render(<Saudacao nome="  " />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Olá$/);
  });
});

describe("Indicadores (CA-1, FR-002, FR-004)", () => {
  it("mostra os quatro rótulos, R$ com vírgula e as contagens", () => {
    render(<Indicadores indicadores={RESUMO.indicadores} />);
    const g = screen.getByRole("group", { name: "Indicadores" });
    expect(within(g).getByText("Aprovado no mês").nextElementSibling).toHaveTextContent("R$ 38.450,00");
    expect(within(g).getByText("Orçamentos abertos").nextElementSibling).toHaveTextContent("9");
    expect(within(g).getByText("A receber").nextElementSibling).toHaveTextContent("R$ 11.200,00");
    expect(within(g).getByText("Obras em andamento").nextElementSibling).toHaveTextContent("4");
  });

  it("sem dados mostra R$ 0,00 e 0", () => {
    render(<Indicadores indicadores={RESUMO_VAZIO.indicadores} />);
    expect(screen.getByText("Aprovado no mês").nextElementSibling).toHaveTextContent("R$ 0,00");
    expect(screen.getByText("A receber").nextElementSibling).toHaveTextContent("R$ 0,00");
    expect(screen.getByText("Orçamentos abertos").nextElementSibling).toHaveTextContent("0");
    expect(screen.getByText("Obras em andamento").nextElementSibling).toHaveTextContent("0");
  });

  it("valor alto aparece inteiro e reduz a fonte", () => {
    render(<Indicadores indicadores={{ ...RESUMO.indicadores, aprovadoNoMes: "1250000.00" }} />);
    const v = screen.getByText("Aprovado no mês").nextElementSibling!;
    expect(v).toHaveTextContent("R$ 1.250.000,00");
    expect(v).toHaveClass("kpi-longo");
    expect(screen.getByText("A receber").nextElementSibling).not.toHaveClass("kpi-longo");
  });
});
