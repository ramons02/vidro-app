import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { carregarVidros } from "@/lib/calculadora/vidros";
import { calcularVidro } from "@/lib/orcamentos/calculo";
import { gravarItem } from "@/lib/offline/db";
import { MATERIAIS, servidorMateriais } from "./calculadora/apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const VETORES = [
  ["120.0", "190.0", "1"],
  ["100.5", "200.3", "2"],
  ["33.3", "77.7", "3"],
  ["250.0", "99.9", "1"],
  ["15.5", "15.5", "10"],
] as const;

describe("calculadora com a base local", () => {
  it("dá o mesmo resultado offline e online para os mesmos dados (SC-007)", async () => {
    servidorMateriais();
    const online = await carregarVidros();
    expect(online).toMatchObject({ estado: "ok", local: false });
    vi.restoreAllMocks();
    vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const offline = await carregarVidros();
    expect(offline).toMatchObject({ estado: "ok", local: true });
    if (online.estado !== "ok" || offline.estado !== "ok") throw new Error("sem vidros");
    for (const v of online.vidros) {
      const dele = offline.vidros.find((x) => x.id === v.id);
      for (const [l, a, q] of VETORES) {
        const e = { larguraCm: l, alturaCm: a, quantidade: q, precoM2: v.preco };
        expect(calcularVidro({ ...e, precoM2: dele!.preco })).toEqual(calcularVidro(e));
      }
    }
  });

  it("lê os vidros do armazém materiais da base local, sem fetch", async () => {
    gravarItem("materiais", "lista", { materiais: MATERIAIS, atualizadoEm: "2026-12-01T12:00:00.000Z" });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const f = vi.spyOn(globalThis, "fetch");
    const r = await carregarVidros();
    expect(r).toMatchObject({ estado: "ok", local: true });
    expect(f).not.toHaveBeenCalled();
  });

  it("usa decimal.js com arredondamento HALF_UP: 120 x 190 cm a R$ 380,00 o m² dá R$ 866,40", () => {
    expect(calcularVidro({ larguraCm: "120.0", alturaCm: "190.0", quantidade: "1", precoM2: "380.00" }).valor).toBe("866.40");
  });
});
