import { describe, expect, it } from "vitest";
import { afastamento, corDoPerfil, corDoVidro, espessuraDoVidro, MAX_PECAS, meiaExtensao, montarModelo, type Peca } from "@/lib/projeto3d/maquete";
import { CASOS } from "./casos";

const ESTRUTURAIS = new Set(["marco", "trilho", "perfilFolha", "vidro", "espelho"]);

function extensao(pecas: Peca[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of pecas) {
    const h = meiaExtensao(p);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.centro[i] - h[i]);
      max[i] = Math.max(max[i], p.centro[i] + h[i]);
    }
  }
  return { l: max[0] - min[0], a: max[1] - min[1], d: max[2] - min[2], min, max };
}

function sobrepoe(a: Peca, b: Peca) {
  const ha = meiaExtensao(a);
  const hb = meiaExtensao(b);
  return [0, 1, 2].every((i) => Math.abs(a.centro[i] - b.centro[i]) < ha[i] + hb[i] - 1e-3);
}

describe("montarModelo: todas as famílias (FR-001, FR-002)", () => {
  for (const c of CASOS) {
    describe(c.titulo, () => {
      const m = montarModelo(c.item);

      it("tem a família esperada, peças finitas e dentro do limite", () => {
        expect(m.familia).toBe(c.familia);
        expect(m.pecas.length).toBeGreaterThan(0);
        expect(m.pecas.length).toBeLessThanOrEqual(MAX_PECAS);
        for (const p of m.pecas) for (const v of [...p.centro, ...p.tamanho]) expect(Number.isFinite(v)).toBe(true);
        for (const p of m.pecas) for (const v of p.tamanho) expect(v).toBeGreaterThan(0);
      });

      it("não é placa sem motivo: só o vidro liso é placa", () => {
        expect(m.placa).toBe(c.familia === "vidro-liso");
        if (c.familia !== "vidro-liso") expect(m.pecas.some((p) => p.papel === "ferragem" || p.papel === "vedacao" || p.papel === "marco" || p.papel === "trilho")).toBe(true);
      });

      it("a extensão acompanha as medidas (largura por altura; tampo deitado)", () => {
        const e = extensao(m.pecas);
        const tol = c.familia === "porta-camarao" ? 4 : 0.6;
        expect(Math.abs(e.l - c.item.larguraCm)).toBeLessThanOrEqual(tol);
        if (c.familia === "tampo") {
          expect(Math.abs(e.d - c.item.alturaCm)).toBeLessThanOrEqual(tol);
          expect(m.vista).toBe("superior");
        } else {
          expect(Math.abs(e.a - c.item.alturaCm)).toBeLessThanOrEqual(tol);
        }
      });

      it("as peças estruturais não se atravessam (folhas em planos diferentes, sem colisão visual)", () => {
        const s = m.pecas.filter((p) => ESTRUTURAIS.has(p.papel) && !p.giro && !p.incl);
        for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(sobrepoe(s[i], s[j]), `${s[i].tipo}#${i} x ${s[j].tipo}#${j}`).toBe(false);
      });
    });
  }
});

describe("janela de correr de 2 folhas (a mais caprichada)", () => {
  const m = montarModelo(CASOS[0].item);
  const cnt = (tipo: string) => m.pecas.filter((p) => p.tipo === tipo).length;

  it("tem marco, trilhos duplos, duas folhas, vidro, fecho, puxadores, roldanas e escovas", () => {
    expect(cnt("marco")).toBe(4);
    expect(cnt("trilho")).toBe(4);
    expect(cnt("perfil-folha")).toBe(8);
    expect(cnt("vidro")).toBe(2);
    expect(cnt("fecho")).toBe(1);
    expect(cnt("puxador")).toBe(2);
    expect(cnt("roldana")).toBe(4);
    expect(cnt("escova")).toBe(4);
  });

  it("as duas folhas ficam em planos de profundidade diferentes e se sobrepõem no trespasse", () => {
    const [v1, v2] = m.pecas.filter((p) => p.papel === "vidro");
    expect(Math.abs(v1.centro[2] - v2.centro[2])).toBeGreaterThan(v1.tamanho[2]);
    const folha = (i: number) => m.pecas.filter((p) => p.folha === i && p.papel === "perfilFolha");
    const x = (ps: Peca[]) => [Math.min(...ps.map((p) => p.centro[0] - p.tamanho[0] / 2)), Math.max(...ps.map((p) => p.centro[0] + p.tamanho[0] / 2))];
    const [a0, a1] = x(folha(0));
    const [b0, b1] = x(folha(1));
    expect(Math.min(a1, b1) - Math.max(a0, b0)).toBeGreaterThan(0);
  });

  it("3 folhas usam trilho triplo e as 4 e 6 folhas mantêm as pontas fixas", () => {
    expect(montarModelo(CASOS[1].item).pecas.filter((p) => p.tipo === "trilho")).toHaveLength(6);
    expect(montarModelo(CASOS[2].item).pecas.filter((p) => p.tipo === "roldana")).toHaveLength(4);
  });
});

describe("proporções e casos de borda", () => {
  it("se a altura dobra, a proporção da janela dobra", () => {
    const base = CASOS[0].item;
    const a = extensao(montarModelo(base).pecas);
    const b = extensao(montarModelo({ ...base, alturaCm: base.alturaCm * 2 }).pecas);
    expect(b.a / b.l).toBeCloseTo(2 * (a.a / a.l), 1);
  });

  it("peça pequena não vira placa: o perfil diminui em proporção", () => {
    const m = montarModelo({ ...CASOS[0].item, larguraCm: 15, alturaCm: 15 });
    expect(m.placa).toBe(false);
    expect(m.perfilCm).toBeLessThan(5);
    const e = extensao(m.pecas);
    expect(e.l).toBeCloseTo(15, 1);
  });

  it("medidas extremas respeitam o limite de peças em todas as famílias", () => {
    for (const c of CASOS) {
      for (const [l, a, n] of [[1000, 1000, 8], [20, 400, 8], [5, 5, 1]] as const) {
        const m = montarModelo({ ...c.item, larguraCm: l, alturaCm: a, folhas: n });
        expect(m.pecas.length, `${c.titulo} ${l}x${a}`).toBeLessThanOrEqual(MAX_PECAS);
        expect(m.pecas.length).toBeGreaterThan(0);
      }
    }
  });

  it("medida inválida não quebra", () => {
    expect(montarModelo({ ...CASOS[0].item, larguraCm: Number.NaN, alturaCm: 0 }).pecas.length).toBeGreaterThan(0);
  });

  it("'Ver como' troca a família só no cálculo", () => {
    const m = montarModelo(CASOS[21].item, "porta-camarao");
    expect(m.familia).toBe("porta-camarao");
    expect(m.placa).toBe(false);
  });

  it("espessura do vidro vem do nome e acabamento da borda aparece", () => {
    expect(espessuraDoVidro("Temperado 8mm", 1)).toBeCloseTo(0.8);
    expect(espessuraDoVidro("Temperado", 1)).toBe(1);
    expect(montarModelo(CASOS[22].item).pecas.some((p) => p.papel === "borda")).toBe(true);
    expect(montarModelo(CASOS[21].item).pecas.some((p) => p.papel === "borda")).toBe(false);
  });
});

describe("visão explodida (FR-009)", () => {
  const m = montarModelo(CASOS[0].item);
  it("com fator 0 nada se move e com fator maior a ferragem vai à frente do vidro", () => {
    for (const p of m.pecas) expect(afastamento(m, p, 0)).toEqual([0, 0, 0]);
    const vidro = m.pecas.find((p) => p.papel === "vidro")!;
    const ferragem = m.pecas.find((p) => p.papel === "ferragem")!;
    expect(afastamento(m, ferragem, 1)[2]).toBeGreaterThan(afastamento(m, vidro, 1)[2]);
    for (const p of m.pecas) for (const v of afastamento(m, p, 1)) expect(Number.isFinite(v)).toBe(true);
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
    expect(corDoVidro("Espelho 4mm").opacidade).toBeGreaterThan(0.8);
    expect(corDoVidro("Qualquer").opacidade).toBeLessThan(0.5);
  });
});
