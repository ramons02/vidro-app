import { describe, expect, it } from "vitest";
import { calcularOrcamento, calcularVidro, lerDesconto, MSG_DESCONTO } from "@/lib/orcamentos/calculo";
import vetores from "./fixtures/vetores-calculo.json";

describe("calcularVidro com os vetores compartilhados", () => {
  it.each(vetores.vidro.map((c) => [c.caso, c] as const))("%s", (_n, c) => {
    const r = calcularVidro({
      larguraCm: c.larguraCm,
      alturaCm: c.alturaCm,
      quantidade: String(c.quantidade),
      precoM2: c.precoM2,
    });
    expect(r).toEqual({ area: c.area, areaExibicao: c.areaExibicao, valor: c.valor });
  });

  it("devolve texto decimal, nunca número", () => {
    const r = calcularVidro({ larguraCm: "120.0", alturaCm: "190.0", quantidade: "1", precoM2: "380.00" });
    expect(typeof r.area).toBe("string");
    expect(typeof r.valor).toBe("string");
    expect(r).toEqual({ area: "2.2800", areaExibicao: "2.28", valor: "866.40" });
  });

  it("usa HALF_UP e a área de 4 casas para o valor", () => {
    expect(calcularVidro({ larguraCm: "177.0", alturaCm: "56.5", quantidade: "1", precoM2: "100.00" }).area).toBe("1.0001");
    expect(calcularVidro({ larguraCm: "100.5", alturaCm: "100.5", quantidade: "1", precoM2: "150.50" }).valor).toBe("152.01");
    expect(calcularVidro({ larguraCm: "123.4", alturaCm: "56.7", quantidade: "1", precoM2: "450.00" }).valor).toBe("314.87");
  });
});

describe("calcularOrcamento com os vetores compartilhados", () => {
  it.each(vetores.orcamento.map((c) => [c.caso, c] as const))("%s", (_n, c) => {
    const r = calcularOrcamento(c.itens, c.percentual);
    expect(r).toEqual({
      areaTotal: c.areaTotal,
      areaTotalExibicao: c.areaTotalExibicao,
      valorItens: c.valorItens,
      instalacao: c.instalacao,
      desconto: "0.00",
      total: c.total,
    });
  });

  it("1,545 de instalação vira 1,55 em HALF_UP, não 1,54", () => {
    expect(calcularOrcamento([{ area: "0.0240", valor: "10.30" }], "15.00").instalacao).toBe("1.55");
  });

  it("o total é a soma de valores já arredondados, sem novo arredondamento", () => {
    const r = calcularOrcamento(
      [
        { area: "0.0050", valor: "0.01" },
        { area: "0.0050", valor: "0.01" },
      ],
      "15.00",
    );
    expect(r.valorItens).toBe("0.02");
    expect(r.total).toBe("0.02");
  });

  it("sem itens devolve zeros com as casas certas", () => {
    expect(calcularOrcamento([], "15.00")).toEqual({
      areaTotal: "0.0000",
      areaTotalExibicao: "0.00",
      valorItens: "0.00",
      instalacao: "0.00",
      desconto: "0.00",
      total: "0.00",
    });
  });

  it("devolve texto decimal, nunca número", () => {
    const r = calcularOrcamento([{ area: "2.2800", valor: "866.40" }], "15.00");
    for (const v of Object.values(r)) expect(typeof v).toBe("string");
  });
});

// Mesmos vetores de `DescontoCalculoTest` na API (HU-30, SC-002).
describe("total com desconto", () => {
  const itens = [{ area: "2.2800", valor: "866.40" }];
  it.each([
    ["sem desconto", "0.00", "996.36"],
    ["R$ 100,00", "100.00", "896.36"],
    ["centavos", "0.01", "996.35"],
    ["igual ao subtotal", "996.36", "0.00"],
  ])("%s", (_n, desconto, total) => {
    const r = calcularOrcamento(itens, "15.00", desconto);
    expect(r.desconto).toBe(desconto);
    expect(r.total).toBe(total);
  });

  it("lê o desconto dentro e fora da faixa", () => {
    expect(lerDesconto("", "996.36")).toEqual({ ok: true, valor: "0.00" });
    expect(lerDesconto("100", "996.36")).toEqual({ ok: true, valor: "100.00" });
    expect(lerDesconto("100,5", "996.36")).toEqual({ ok: true, valor: "100.50" });
    expect(lerDesconto("996,36", "996.36")).toEqual({ ok: true, valor: "996.36" });
    for (const t of ["996,37", "-1", "1,234", "abc"]) expect(lerDesconto(t, "996.36")).toEqual({ ok: false, mensagem: MSG_DESCONTO });
  });
});
