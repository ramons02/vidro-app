import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { lerItem } from "@/lib/offline/db";
import { carregarVidros, filtrarVidros, formatarDataLocal } from "@/lib/calculadora/vidros";
import { MATERIAIS, mat } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("lista de vidros", () => {
  it("só material ativo, categoria vidro e unidade m², em ordem alfabética", () => {
    expect(filtrarVidros(MATERIAIS).map((m) => m.nome)).toEqual(["Comum incolor 4mm", "Espelho 4mm", "Temperado incolor 8mm"]);
  });

  it("não inclui vidro com outra unidade", () => {
    expect(filtrarVidros([mat(9, "Vidro por peça", "10.00", { unidade: "UN" })])).toEqual([]);
  });

  it("formata a data como dd/mm/aaaa", () => {
    expect(formatarDataLocal(new Date(2026, 11, 3, 12).toISOString())).toBe("03/12/2026");
  });
});

describe("carga dos vidros", () => {
  it("online lê da rede e guarda a cópia", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ sucesso: true, mensagem: "", dados: MATERIAIS }), { status: 200 }));
    const r = await carregarVidros();
    expect(r).toMatchObject({ estado: "ok", local: false });
    expect(JSON.stringify(lerItem("materiais", "lista"))).toContain("Temperado incolor 8mm");
  });

  it("offline usa a cópia sem chamar a rede e traz a data da atualização", async () => {
    window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais: MATERIAIS, atualizadoEm: "2026-12-01T12:00:00.000Z" }));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const f = vi.spyOn(globalThis, "fetch");
    const r = await carregarVidros();
    expect(f).not.toHaveBeenCalled();
    expect(r).toMatchObject({ estado: "ok", local: true, atualizadoEm: "2026-12-01T12:00:00.000Z" });
  });

  it("offline sem cópia pede conexão", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(await carregarVidros()).toEqual({ estado: "semLista" });
  });

  it("falha do servidor com cópia usa a cópia; sem cópia é falha", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
    expect(await carregarVidros()).toEqual({ estado: "falha" });
    window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais: MATERIAIS, atualizadoEm: "2026-12-01T12:00:00.000Z" }));
    expect(await carregarVidros()).toMatchObject({ estado: "ok", local: true });
  });
});
