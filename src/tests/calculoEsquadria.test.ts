import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { calcularEsquadria, resolverParametros } from "@/lib/orcamentos/calculoEsquadria";
import vetores from "./fixtures/vetores-esquadria.json";

type Caso = (typeof vetores.esquadria)[number];

function entrada(c: Caso | (typeof vetores.erros)[number], precoM2Vidro = "380.00") {
  return {
    larguraCm: c.larguraCm,
    alturaCm: c.alturaCm,
    quantidade: String(c.quantidade),
    precoM2Vidro: "precoM2Vidro" in c ? c.precoM2Vidro : precoM2Vidro,
    parametros: {
      folhas: c.folhas,
      meiaEsquadria: c.meiaEsquadria,
      linhaNome: c.linha,
      precoMetro: c.precoMetro,
      trespasseCm: c.trespasseCm,
      descontoAlturaCm: c.descontoAlturaCm,
    },
  };
}

describe("calcularEsquadria com os vetores compartilhados", () => {
  it.each(vetores.esquadria.map((c) => [c.caso, c] as const))("%s", (_n, c) => {
    const r = calcularEsquadria(entrada(c));
    if (!r.ok) throw new Error(r.mensagem);
    expect(r.cortes.map(({ peca, perfil, quantidade, medidaCm, anguloGraus }) => ({ peca, perfil, quantidade, medidaCm, anguloGraus }))).toEqual(
      c.cortes,
    );
    expect(r.perfilTotalM).toBe(c.perfilTotalM);
    expect(r.perfilTotalExibicao).toBe(c.perfilTotalExibicao);
    expect(r.valorPerfil).toBe(c.valorPerfil);
    expect(r.valorVidro).toBe(c.valorVidro);
    expect(r.valorItem).toBe(c.valorItem);
  });

  it.each(vetores.erros.map((c) => [c.caso, c] as const))("erro %s", (_n, c) => {
    expect(calcularEsquadria(entrada(c))).toEqual({ ok: false, mensagem: c.mensagem });
  });

  it("V1: 19,92 m de perfil, vidro R$ 912,00, perfil R$ 756,96 e item R$ 1.668,96", () => {
    const v1 = vetores.esquadria.find((c) => c.caso === "V1")!;
    const r = calcularEsquadria(entrada(v1));
    expect(r).toMatchObject({ ok: true, perfilTotalM: "19.920", valorPerfil: "756.96", valorVidro: "912.00", valorItem: "1668.96", area: "2.4000" });
  });

  it("V4: 100,5 em 2 folhas dá travessa 53,3 (HALF_UP; o bancário daria 53,2)", () => {
    const v4 = vetores.esquadria.find((c) => c.caso === "V4")!;
    const r = calcularEsquadria(entrada(v4));
    expect(r.ok && r.cortes[2].medidaCm).toBe("53.3");
  });

  it("devolve texto decimal, nunca número, nos valores", () => {
    const r = calcularEsquadria(entrada(vetores.esquadria[0]));
    if (!r.ok) throw new Error(r.mensagem);
    for (const v of [r.perfilTotalM, r.valorPerfil, r.valorVidro, r.valorItem, r.area]) expect(typeof v).toBe("string");
  });
});

describe("precedência entre linha e tipologia (FR-007)", () => {
  const linha = { id: 2, nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0" };
  const gold = { id: 3, nome: "Gold 30", precoMetro: "52.00", trespasseCm: "3.5", descontoAlturaCm: "4.5" };
  const tipologia = { folhas: 4, meiaEsquadria: true, linhaAluminioId: 2, trespasseCm: null as string | null, descontoAlturaCm: null as string | null };

  it("biblioteca (valores nulos): valem os da linha escolhida", () => {
    expect(resolverParametros(tipologia, linha)).toEqual({
      folhas: 4,
      meiaEsquadria: true,
      linhaNome: "Suprema 25",
      precoMetro: "38.00",
      trespasseCm: "3.0",
      descontoAlturaCm: "4.0",
    });
  });

  it("tipologia própria com a sua linha: valem trespasse e desconto da tipologia", () => {
    const propria = { ...tipologia, trespasseCm: "2.5", descontoAlturaCm: "3.5" };
    const p = resolverParametros(propria, linha);
    expect(p.trespasseCm).toBe("2.5");
    expect(p.descontoAlturaCm).toBe("3.5");
    expect(p.precoMetro).toBe("38.00");
  });

  it("tipologia própria com outra linha: valem sempre os da linha", () => {
    const propria = { ...tipologia, trespasseCm: "2.5", descontoAlturaCm: "3.5" };
    const p = resolverParametros(propria, gold);
    expect(p.trespasseCm).toBe("3.5");
    expect(p.descontoAlturaCm).toBe("4.5");
    expect(p.linhaNome).toBe("Gold 30");
  });

  it("meia esquadria ausente na tipologia vale como sem meia esquadria", () => {
    expect(resolverParametros({ ...tipologia, meiaEsquadria: null }, linha).meiaEsquadria).toBe(false);
  });
});

describe("nada fixo no código (FR-008, SC-005)", () => {
  it("o cálculo não traz preço, trespasse, desconto nem nome de linha escritos", () => {
    const fonte = readFileSync(resolve(__dirname, "../lib/orcamentos/calculoEsquadria.ts"), "utf8");
    for (const proibido of ["Suprema", "Gold", "Pesada", "38.00", "52.00", "64.00", "380.00"]) expect(fonte).not.toContain(proibido);
  });
});
