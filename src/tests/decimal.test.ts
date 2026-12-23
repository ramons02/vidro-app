import { describe, expect, it } from "vitest";
import { formatarDecimal, formatarMoeda } from "@/lib/decimal";

describe("formatação decimal", () => {
  it("exibe moeda com vírgula e milhar", () => {
    expect(formatarMoeda("1850.00")).toBe("R$ 1.850,00");
    expect(formatarMoeda("0.5")).toBe("R$ 0,50");
    expect(formatarMoeda("999999.99")).toBe("R$ 999.999,99");
    expect(formatarMoeda("abc")).toBe("abc");
  });

  it("completa ou corta casas sem passar por número", () => {
    expect(formatarDecimal("3", 1)).toBe("3,0");
    expect(formatarDecimal("1234567890123456789.1", 2)).toBe("1.234.567.890.123.456.789,10");
  });
});

import { escalar, lerDecimal, limitarEntradaDecimal, paraCampo } from "@/lib/decimal";

describe("lerDecimal", () => {
  it("aceita vírgula e ponto decimal quando permitido e completa as casas", () => {
    expect(lerDecimal("3,5", { casas: 1, pontoDecimal: true })).toEqual({ ok: true, valor: "3.5" });
    expect(lerDecimal("3.5", { casas: 1, pontoDecimal: true })).toEqual({ ok: true, valor: "3.5" });
    expect(lerDecimal("38", { casas: 2, pontoDecimal: true })).toEqual({ ok: true, valor: "38.00" });
    expect(lerDecimal("0", { casas: 1, pontoDecimal: true })).toEqual({ ok: true, valor: "0.0" });
    expect(lerDecimal("38,5", { casas: 2 })).toEqual({ ok: true, valor: "38.50" });
  });

  it("recusa negativo, casas a mais, vazio e texto", () => {
    expect(lerDecimal("-1", { casas: 1, pontoDecimal: true })).toEqual({ ok: false, motivo: "negativo" });
    expect(lerDecimal("-0,0", { casas: 1 })).toEqual({ ok: false, motivo: "negativo" });
    expect(lerDecimal("3,55", { casas: 1, pontoDecimal: true })).toEqual({ ok: false, motivo: "casas" });
    expect(lerDecimal("38,123", { casas: 2, pontoDecimal: true })).toEqual({ ok: false, motivo: "casas" });
    expect(lerDecimal("", { casas: 1 })).toEqual({ ok: false, motivo: "vazio" });
    expect(lerDecimal("abc", { casas: 1 })).toEqual({ ok: false, motivo: "formato" });
    expect(lerDecimal("3,5", { casas: 1, pontoDecimal: false })).toEqual({ ok: true, valor: "3.5" });
    expect(lerDecimal("3.5", { casas: 1 })).toEqual({ ok: false, motivo: "formato" });
  });

  it("sem arredondamento: valores de 2 casas e de 1 casa voltam idênticos (SC-004)", () => {
    for (let i = 0; i <= 9999999; i += 7919) {
      const v = `${Math.floor(i / 100)}.${String(i % 100).padStart(2, "0")}`;
      expect(lerDecimal(paraCampo(v), { casas: 2, pontoDecimal: true })).toEqual({ ok: true, valor: v });
    }
    for (let i = 0; i <= 999; i++) {
      const v = `${Math.floor(i / 10)}.${i % 10}`;
      expect(lerDecimal(paraCampo(v), { casas: 1, pontoDecimal: true })).toEqual({ ok: true, valor: v });
      expect(escalar(v, 1)).toBe(BigInt(i));
    }
  });
});

describe("limitarEntradaDecimal", () => {
  it("não deixa digitar casas a mais nem letras", () => {
    expect(limitarEntradaDecimal("3,55", 1)).toBe("3,5");
    expect(limitarEntradaDecimal("38,123", 2)).toBe("38,12");
    expect(limitarEntradaDecimal("a1b2", 2)).toBe("12");
    expect(limitarEntradaDecimal("1,2,3", 2)).toBe("1,23");
    expect(limitarEntradaDecimal("-4", 1)).toBe("-4");
    expect(limitarEntradaDecimal("4-", 1)).toBe("4");
  });
});
