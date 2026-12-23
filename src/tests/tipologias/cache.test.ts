import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { carregarBiblioteca, gravarLinhasLocais, gravarTipologiasLocais, lerTipologiasLocais } from "@/lib/tipologias/cache";
import { AMOSTRA, linha } from "./apoio";

function envelope(dados: unknown) {
  return new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados }), { status: 200, headers: { "Content-Type": "application/json" } });
}

function ficarOffline(offline: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(!offline);
}

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("cópia local da biblioteca", () => {
  it("com conexão lê da rede e atualiza a cópia de tipologias e linhas", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
      String(url).includes("tipologias") ? envelope(AMOSTRA) : envelope([linha(1, "Suprema 25")]),
    );
    const r = await carregarBiblioteca();
    expect(r).toMatchObject({ estado: "ok", local: false });
    expect(lerTipologiasLocais()).toHaveLength(12);
  });

  it("sem conexão usa a cópia, sem chamar a rede", async () => {
    gravarTipologiasLocais(AMOSTRA);
    gravarLinhasLocais([linha(1, "Suprema 25")]);
    ficarOffline(true);
    const f = vi.spyOn(globalThis, "fetch");
    const r = await carregarBiblioteca();
    expect(f).not.toHaveBeenCalled();
    expect(r).toMatchObject({ estado: "ok", local: true });
    if (r.estado === "ok") {
      expect(r.dados.tipologias).toHaveLength(12);
      expect(r.dados.linhas).toHaveLength(1);
    }
  });

  it("sem conexão e sem cópia pede para conectar uma vez", async () => {
    ficarOffline(true);
    expect(await carregarBiblioteca()).toEqual({ estado: "semCopia" });
  });

  it("falha do servidor mantém a lista local e marca a falha", async () => {
    gravarTipologiasLocais(AMOSTRA);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
    const r = await carregarBiblioteca();
    expect(r.estado).toBe("falha");
    if (r.estado === "falha") expect(r.dados?.tipologias).toHaveLength(12);
  });

  it("falha do servidor sem cópia vira falha sem dados", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
    expect(await carregarBiblioteca()).toEqual({ estado: "falha", dados: null });
  });

  it("sessão expirada é repassada", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 401 }));
    expect(await carregarBiblioteca()).toEqual({ estado: "sessao" });
  });
});
