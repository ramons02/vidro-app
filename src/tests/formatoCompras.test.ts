import { describe, expect, it } from "vitest";
import { moedaCompra, quantidadeCompra } from "@/lib/compras/formato";

describe("formato da lista de compras (FR-016)", () => {
  it("moeda em R$ com vírgula decimal e milhar com ponto", () => {
    expect(moedaCompra("180")).toBe("R$ 180,00");
    expect(moedaCompra("1234.5")).toBe("R$ 1.234,50");
    expect(moedaCompra("0")).toBe("R$ 0,00");
  });

  it("não depende de ponto flutuante em valores grandes", () => {
    expect(moedaCompra("99999999999999999.99")).toBe("R$ 99.999.999.999.999.999,99");
  });

  it("barra, un e kit saem como inteiro", () => {
    expect(quantidadeCompra("5", "barra")).toBe("5");
    expect(quantidadeCompra("1200.000", "un")).toBe("1.200");
    expect(quantidadeCompra("3", "kit")).toBe("3");
  });

  it("m² sai com vírgula e 2 casas", () => {
    expect(quantidadeCompra("7.5", "m²")).toBe("7,50");
    expect(quantidadeCompra("12.34", "m²")).toBe("12,34");
    expect(quantidadeCompra("0", "m²")).toBe("0,00");
  });
});
