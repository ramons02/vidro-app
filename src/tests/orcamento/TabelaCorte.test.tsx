import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TabelaCorte from "@/components/orcamento/TabelaCorte";
import vetores from "../fixtures/vetores-esquadria.json";

const v1 = vetores.esquadria.find((c) => c.caso === "V1")!;

describe("Tabela de corte (CA-2 e CA-3)", () => {
  it("mostra peça, quantidade, medida e ângulo de cada linha de V1", () => {
    render(<TabelaCorte cortes={v1.cortes} />);
    const linhas = screen.getAllByRole("row").slice(1);
    expect(linhas).toHaveLength(4);
    expect(within(linhas[0]).getByText("Marco superior/inferior")).toBeInTheDocument();
    expect(linhas[0]).toHaveTextContent("2");
    expect(linhas[0]).toHaveTextContent("200,0 cm");
    expect(linhas[2]).toHaveTextContent("Folha travessa");
    expect(linhas[2]).toHaveTextContent("8");
    expect(linhas[2]).toHaveTextContent("53,0 cm");
    expect(linhas[3]).toHaveTextContent("116,0 cm");
    expect(screen.getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Peça", "Qtd", "Medida", "Ângulo"]);
  });

  it("o marco sai em 45° (azul) e as folhas em 90° (verde)", () => {
    render(<TabelaCorte cortes={v1.cortes} />);
    const linhas = screen.getAllByRole("row").slice(1);
    const pilula = (i: number) => within(linhas[i]).getByText(/°/);
    expect(pilula(0)).toHaveTextContent("45° / 45°");
    expect(pilula(0)).toHaveClass("p-blue");
    expect(pilula(1)).toHaveClass("p-blue");
    expect(pilula(2)).toHaveTextContent("90° / 90°");
    expect(pilula(2)).toHaveClass("p-ok");
    expect(pilula(3)).toHaveClass("p-ok");
  });

  it("sem meia esquadria o marco sai em 90° e 90° (V6)", () => {
    const v6 = vetores.esquadria.find((c) => c.caso === "V6")!;
    render(<TabelaCorte cortes={v6.cortes} />);
    for (const p of screen.getAllByText("90° / 90°")) expect(p).toHaveClass("p-ok");
    expect(screen.queryByText("45° / 45°")).toBeNull();
  });
});
