import { describe, expect, it } from "vitest";
import { ESTILOS, estiloDoItem, montarModelo } from "@/lib/projeto3d/maquete";
import { CASOS, CASOS_ALUMINIO } from "./casos";

describe("estiloDoItem (HU-34, D2)", () => {
  it("item de vidro é Blindex e esquadria de alumínio cadastrada é alumínio", () => {
    expect(estiloDoItem({ tipo: "VIDRO" })).toBe("blindex");
    expect(estiloDoItem({ tipo: "VIDRO", categoria: null })).toBe("blindex");
    expect(estiloDoItem({ tipo: "ESQUADRIA", categoria: "ALUMINIO" })).toBe("aluminio");
    expect(estiloDoItem({ tipo: "ESQUADRIA" })).toBe("aluminio");
  });

  it("tipologia de vidro temperado ou comum é Blindex, mesmo em item de esquadria", () => {
    expect(estiloDoItem({ tipo: "ESQUADRIA", categoria: "VIDRO_TEMPERADO" })).toBe("blindex");
    expect(estiloDoItem({ tipo: "ESQUADRIA", categoria: "VIDRO_COMUM" })).toBe("blindex");
  });

  it("os casos do catálogo seguem o estilo esperado", () => {
    for (const c of CASOS) expect(estiloDoItem(c.item), c.titulo).toBe("blindex");
    for (const c of CASOS_ALUMINIO) expect(estiloDoItem(c.item), c.titulo).toBe("aluminio");
  });

  it("oferece os dois estilos para o 'Estilo' do sistema", () => {
    expect(ESTILOS.map((e) => e.valor)).toEqual(["blindex", "aluminio"]);
  });

  it("o modelo guarda o estilo usado e o escolhido na tela vale mais que o do item", () => {
    expect(montarModelo(CASOS[0].item).estilo).toBe("blindex");
    expect(montarModelo(CASOS[0].item, null, "aluminio").estilo).toBe("aluminio");
    expect(montarModelo(CASOS_ALUMINIO[0].item).estilo).toBe("aluminio");
  });

  it("o vidro temperado tem a espessura do material (8 e 10 mm) e a esquadria a sua", () => {
    expect(montarModelo(CASOS[0].item).vidroCm).toBeCloseTo(0.8);
    expect(montarModelo(CASOS[9].item).vidroCm).toBeCloseTo(1);
    expect(montarModelo({ ...CASOS[0].item, vidro: "Temperado" }).vidroCm).toBeCloseTo(0.8);
  });
});
