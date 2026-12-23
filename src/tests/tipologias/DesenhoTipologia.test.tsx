import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DesenhoTipologia from "@/components/tipologias/DesenhoTipologia";
import { AMOSTRA } from "./apoio";

function desenhar(categoria: "VIDRO_TEMPERADO" | "VIDRO_COMUM" | "ALUMINIO", folhas: number, modelo: "JANELA" | "PORTA" | "BOX" | "VIDRO_FIXO") {
  const { container } = render(<DesenhoTipologia categoria={categoria} folhas={folhas} modelo={modelo} />);
  return container.querySelector("svg") as SVGSVGElement;
}

describe("DesenhoTipologia", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("com %i folhas tem folhas menos uma divisórias", (n) => {
    const svg = desenhar("VIDRO_TEMPERADO", n, "JANELA");
    expect(svg.querySelectorAll('[data-parte="divisoria"]')).toHaveLength(n - 1);
  });

  it("limita as folhas de 1 a 8", () => {
    expect(desenhar("VIDRO_COMUM", 20, "JANELA").getAttribute("data-folhas")).toBe("8");
    expect(desenhar("VIDRO_COMUM", 0, "JANELA").getAttribute("data-folhas")).toBe("1");
  });

  it("desenha os quatro modelos", () => {
    expect(desenhar("VIDRO_TEMPERADO", 1, "PORTA").querySelector('[data-parte="macaneta"]')).not.toBeNull();
    expect(desenhar("VIDRO_TEMPERADO", 2, "BOX").querySelector('[data-parte="trilho"]')).not.toBeNull();
    expect(desenhar("VIDRO_TEMPERADO", 1, "VIDRO_FIXO").querySelector('[data-parte="reflexo"]')).not.toBeNull();
    const janela = desenhar("VIDRO_TEMPERADO", 2, "JANELA");
    for (const p of ["macaneta", "trilho", "reflexo"]) expect(janela.querySelector(`[data-parte="${p}"]`)).toBeNull();
  });

  it("usa contorno mais grosso e índigo em alumínio", () => {
    const alu = desenhar("ALUMINIO", 2, "JANELA").querySelector('[data-parte="contorno"]')!;
    const vid = desenhar("VIDRO_TEMPERADO", 2, "JANELA").querySelector('[data-parte="contorno"]')!;
    expect(Number(alu.getAttribute("stroke-width"))).toBeGreaterThan(Number(vid.getAttribute("stroke-width")));
    expect(alu.getAttribute("stroke")).toBe("#100072");
    expect(vid.getAttribute("stroke")).toBe("#27b4d8");
  });

  it("desenha as 12 tipologias de amostra de forma coerente", () => {
    for (const t of AMOSTRA) {
      const svg = desenhar(t.categoria, t.folhas, t.modelo);
      expect(svg.querySelectorAll('[data-parte="divisoria"]')).toHaveLength(t.folhas - 1);
      expect(svg.getAttribute("data-modelo")).toBe(t.modelo);
    }
  });
});
