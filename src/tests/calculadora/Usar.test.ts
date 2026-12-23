import { describe, expect, it } from "vitest";
import { enderecoUsarCalculo } from "@/lib/calculadora/usar";
import { calcularVidro } from "@/lib/orcamentos/calculo";
import { lerMedidaCalc } from "@/lib/calculadora/entrada";

describe("Usar no orçamento", () => {
  it("monta o endereço com largura, altura, quantidade e material", () => {
    expect(enderecoUsarCalculo({ larguraCm: "120.0", alturaCm: "190.0", quantidade: "1", materialId: 1 })).toBe(
      "/sistema/orcamentos/novo?largura=120.0&altura=190.0&quantidade=1&material=1",
    );
  });

  it("os parâmetros reproduzem o mesmo valor da calculadora (SC-005)", () => {
    const l = lerMedidaCalc("123,4", "largura");
    const a = lerMedidaCalc("56,7", "altura");
    if (!l.ok || !a.ok) throw new Error("medida inválida");
    const url = new URL(enderecoUsarCalculo({ larguraCm: l.valor, alturaCm: a.valor, quantidade: "1", materialId: 3 }), "http://x");
    const calc = (preco: string) =>
      calcularVidro({
        larguraCm: url.searchParams.get("largura")!,
        alturaCm: url.searchParams.get("altura")!,
        quantidade: url.searchParams.get("quantidade")!,
        precoM2: preco,
      });
    expect(calc("450.00").valor).toBe("314.87");
    expect(url.searchParams.get("material")).toBe("3");
  });
});
