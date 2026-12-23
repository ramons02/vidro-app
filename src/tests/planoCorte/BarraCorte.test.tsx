import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import BarraCorte from "@/components/relatorio/BarraCorte";
import { plano } from "./apoio";

describe("Desenho da barra (CA-3)", () => {
  it("desenha cada peça e a sobra em proporção, com texto de uso e sobra", () => {
    const b = plano().grupos[0].barras[0];
    render(<BarraCorte barra={b} />);
    const img = screen.getByRole("img", { name: "Barra 1: usado 520,6 cm, sobra 79,4 cm" });
    const partes = Array.from(img.children) as HTMLElement[];
    expect(partes.map((p) => p.style.flexGrow)).toEqual(["2000", "2000", "1200", "794"]);
    expect(partes[0].className).toContain("corte-uso");
    expect(partes[3].className).toContain("corte-sobra");
  });
  it("barra vazia de peças desenha só a sobra", () => {
    render(<BarraCorte barra={{ numero: 1, usadoCm: "0.0", sobraCm: "600.0", pecas: [] }} />);
    expect(screen.getByRole("img").children).toHaveLength(1);
  });
});
