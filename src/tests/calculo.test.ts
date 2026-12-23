import { describe, expect, it } from "vitest";
import { calcularVidro } from "@/lib/orcamentos/calculo";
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
