import { describe, expect, it } from "vitest";
import { estiloMarcador, limitarPosicao, moverPara, POSICAO_PADRAO, projetarAmbiente } from "@/lib/projeto3d/ambiente";

describe("limitarPosicao (FR-010)", () => {
  it("mantém os valores dentro dos limites do servidor", () => {
    const p = limitarPosicao({ x: 1.4, y: -0.2, largura: 3, rotacao: 90, giro: -90 });
    expect(p).toEqual({ x: 1, y: 0, largura: 1, rotacao: 45, giro: -60 });
  });

  it("largura mínima positiva e arredondamento de 4 casas", () => {
    expect(limitarPosicao({ ...POSICAO_PADRAO, largura: 0 }).largura).toBeGreaterThan(0);
    expect(limitarPosicao({ ...POSICAO_PADRAO, x: 0.123456789 }).x).toBe(0.1235);
    expect(limitarPosicao({ ...POSICAO_PADRAO, rotacao: 10.04 }).rotacao).toBe(10);
  });

  it("valores não numéricos voltam ao padrão", () => {
    expect(limitarPosicao({ ...POSICAO_PADRAO, x: Number.NaN }).x).toBe(POSICAO_PADRAO.x);
  });
});

describe("moverPara", () => {
  it("converte o toque em fração da foto e limita às bordas", () => {
    const caixa = { left: 10, top: 20, width: 200, height: 100 };
    expect(moverPara(110, 70, caixa)).toEqual({ x: 0.5, y: 0.5 });
    expect(moverPara(-50, 500, caixa)).toEqual({ x: 0, y: 1 });
  });
});

describe("projetarAmbiente (SC-004)", () => {
  it("a largura da peça na tela é a fração da largura da foto, em qualquer tamanho", () => {
    for (const largura of [320, 390, 820, 1280]) {
      const altura = largura * 0.75;
      const r = projetarAmbiente({ x: 0.25, y: 0.6, largura: 0.4, rotacao: 0, giro: 0 }, 150, largura, altura);
      expect(150 / r.cmPorPx / largura).toBeCloseTo(0.4, 6);
      // O centro, em frações da foto, não depende do tamanho.
      expect(r.centroXCm / (largura * r.cmPorPx) + 0.5).toBeCloseTo(0.25, 6);
      expect(-r.centroYCm / (altura * r.cmPorPx) + 0.5).toBeCloseTo(0.6, 6);
    }
  });
});

describe("estiloMarcador", () => {
  it("posiciona o marcador em porcentagens da foto, com diferença máxima de 1%", () => {
    const e = estiloMarcador({ x: 0.3333, y: 0.5, largura: 0.25, rotacao: 0, giro: 0 });
    expect(e).toEqual({ left: "33.33%", top: "50%", width: "25%" });
  });
});
