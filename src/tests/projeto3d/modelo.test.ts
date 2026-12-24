import { describe, expect, it } from "vitest";
import { corDoPerfil, corDoVidro, DIVISAO_CM, montarModelo, PERFIL_CM, VIDRO_CM } from "@/lib/projeto3d/modelo";

const esquadria = (folhas: number, larguraCm = 200, alturaCm = 120) => ({ tipo: "ESQUADRIA" as const, folhas, larguraCm, alturaCm });

function extensao(m: ReturnType<typeof montarModelo>) {
  const x = m.pecas.flatMap((p) => [p.centro[0] - p.tamanho[0] / 2, p.centro[0] + p.tamanho[0] / 2]);
  const y = m.pecas.flatMap((p) => [p.centro[1] - p.tamanho[1] / 2, p.centro[1] + p.tamanho[1] / 2]);
  return { largura: Math.max(...x) - Math.min(...x), altura: Math.max(...y) - Math.min(...y), x0: Math.min(...x), y0: Math.min(...y) };
}

describe("montarModelo (FR-005)", () => {
  it("vidro liso vira uma placa de 1 cm com a extensão das medidas", () => {
    const m = montarModelo({ tipo: "VIDRO", folhas: null, larguraCm: 120, alturaCm: 190 });
    expect(m.placa).toBe(true);
    expect(m.pecas).toHaveLength(1);
    expect(m.pecas[0]).toMatchObject({ papel: "vidro", tamanho: [120, 190, VIDRO_CM] });
  });

  it("esquadria de 2 folhas tem marco (4), 1 divisão e 2 vidros", () => {
    const m = montarModelo(esquadria(2));
    expect(m.placa).toBe(false);
    expect(m.pecas.filter((p) => p.papel === "marco")).toHaveLength(4);
    expect(m.pecas.filter((p) => p.papel === "divisao")).toHaveLength(1);
    expect(m.pecas.filter((p) => p.papel === "vidro")).toHaveLength(2);
    expect(m.profundidadeCm).toBe(PERFIL_CM);
  });

  it("a extensão total é a largura por altura, centrada na origem", () => {
    for (const f of [1, 2, 3, 4]) {
      const m = montarModelo(esquadria(f, 300, 150));
      const e = extensao(m);
      expect(e.largura).toBeCloseTo(300, 6);
      expect(e.altura).toBeCloseTo(150, 6);
      expect(e.x0).toBeCloseTo(-150, 6);
      expect(e.y0).toBeCloseTo(-75, 6);
    }
  });

  it("os vidros e as divisões preenchem o vão sem sobrepor", () => {
    const m = montarModelo(esquadria(3, 300, 150));
    const vao = 300 - 2 * PERFIL_CM;
    const vidros = m.pecas.filter((p) => p.papel === "vidro");
    const divisoes = m.pecas.filter((p) => p.papel === "divisao");
    const soma = vidros.reduce((s, p) => s + p.tamanho[0], 0) + divisoes.length * DIVISAO_CM;
    expect(soma).toBeCloseTo(vao, 6);
    expect(vidros[0].tamanho[1]).toBeCloseTo(150 - 2 * PERFIL_CM, 6);
    expect(divisoes.every((d) => d.tamanho[0] === DIVISAO_CM)).toBe(true);
  });

  it("lado de 10 cm ou menos vira placa, mesmo sendo esquadria", () => {
    expect(montarModelo(esquadria(2, 10, 80)).placa).toBe(true);
    expect(montarModelo(esquadria(2, 80, 10)).placa).toBe(true);
    expect(montarModelo(esquadria(1, 12, 80)).placa).toBe(false);
  });

  it("folhas ausentes ou inválidas contam como 1 e muitas folhas em peça estreita viram placa", () => {
    expect(montarModelo({ tipo: "ESQUADRIA", folhas: null, larguraCm: 100, alturaCm: 100 }).pecas.filter((p) => p.papel === "vidro")).toHaveLength(1);
    expect(montarModelo(esquadria(0, 100, 100)).pecas.filter((p) => p.papel === "vidro")).toHaveLength(1);
    expect(montarModelo(esquadria(8, 30, 100)).placa).toBe(true);
  });

  it("se a medida muda, a peça muda de proporção", () => {
    const a = extensao(montarModelo(esquadria(2, 200, 120)));
    const b = extensao(montarModelo(esquadria(2, 200, 240)));
    expect(b.altura / b.largura).toBeCloseTo(2 * (a.altura / a.largura), 6);
  });
});

describe("cores", () => {
  it("cor do perfil por nome, com padrão de alumínio", () => {
    expect(corDoPerfil("Branco")).toBe("#f4f4f2");
    expect(corDoPerfil("Preto fosco")).toBe("#1c1c1e");
    expect(corDoPerfil("Bronze")).toBe("#6b4a2f");
    expect(corDoPerfil(null)).toBe("#b8bcc2");
    expect(corDoPerfil("Cor desconhecida")).toBe("#b8bcc2");
  });

  it("cor do vidro por nome, com padrão incolor translúcido", () => {
    expect(corDoVidro("Temperado fumê 8mm").cor).not.toBe(corDoVidro("Temperado incolor 8mm").cor);
    expect(corDoVidro("Espelho 4mm").opacidade).toBeGreaterThan(corDoVidro("Comum incolor 4mm").opacidade);
    expect(corDoVidro("Comum incolor 4mm").opacidade).toBeLessThan(1);
  });
});
