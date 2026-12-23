import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { listaDeCorte, MSG_DESCONTO_MAIOR } from "@/lib/esquadria/listaCorte";
import vetores from "./vetores-lista-corte.json";

type Caso = (typeof vetores.casos)[number];

describe("listaDeCorte: vetores P1 a P9 do contrato", () => {
  it.each(vetores.casos.map((c) => [c.caso, c] as [string, Caso]))("%s", (_nome, c) => {
    const e = c.entrada;
    const r = listaDeCorte({
      larguraCm: e.larguraCm,
      alturaCm: e.alturaCm,
      folhas: e.folhas,
      trespasseCm: e.trespasseCm,
      descontoAlturaCm: e.descontoAlturaCm,
      meiaEsquadria: e.meiaEsquadria,
      quantidade: e.quantidade,
    });
    expect(r).toEqual(c.esperado.map((x) => ({ aviso: undefined, ...x })));
  });
});

describe("listaDeCorte: regras", () => {
  const base = { larguraCm: "200", alturaCm: "120", folhas: 2, trespasseCm: "3", descontoAlturaCm: "4", meiaEsquadria: true, quantidade: 1 };

  it("usa HALF_UP: 53,25 vira 53,3 e nunca 53,2", () => {
    const r = listaDeCorte({ ...base, larguraCm: "100.5" });
    expect(r[2].medida).toBe("53.3");
  });

  it("a mensagem de desconto maior é a da spec", () => {
    expect(MSG_DESCONTO_MAIOR).toBe("Desconto igual ou maior que o vão de exemplo.");
  });

  it("desconto maior que a altura também não gera montante", () => {
    expect(listaDeCorte({ ...base, descontoAlturaCm: "130" })[3].medida).toBeNull();
  });

  it("não usa valores fixos: mudar trespasse e desconto muda as medidas", () => {
    const r = listaDeCorte({ ...base, trespasseCm: "10", descontoAlturaCm: "20" });
    expect(r[2].medida).toBe("110.0");
    expect(r[3].medida).toBe("100.0");
  });

  it("multiplica as quantidades pela quantidade de peças", () => {
    const r = listaDeCorte({ ...base, quantidade: 3 });
    expect(r.map((l) => l.quantidade)).toEqual([6, 6, 12, 12]);
  });

  it("o código da função não usa ponto flutuante nem valores fixos de desconto", () => {
    const fonte = readFileSync(resolve(__dirname, "../../lib/esquadria/listaCorte.ts"), "utf8");
    expect(fonte).not.toMatch(/\bNumber\(|parseFloat|Math\.round|toFixed\(\d\)\s*\*/);
  });
});
