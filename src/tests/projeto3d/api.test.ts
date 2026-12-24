import { afterEach, describe, expect, it, vi } from "vitest";
import { buscarProjetoPublico, urlFotoPublica } from "@/lib/projeto3d/publicoApi";
import { AMBIENTE, projeto, redeFalsa, TOKEN } from "./apoio";

afterEach(() => vi.restoreAllMocks());

describe("API pública do projeto 3D (FR-013, FR-014)", () => {
  it("busca sem credenciais, sem cabeçalho de autorização e sem referenciador", async () => {
    const { pedidos } = redeFalsa([{ caminho: /projeto-3d\/A+$/, responder: () => ({ status: 200, corpo: { dados: projeto({ ambiente: AMBIENTE }) } }) }]);
    const r = await buscarProjetoPublico(TOKEN);
    expect(r.ok).toBe(true);
    const init = pedidos[0].init!;
    expect(init.credentials).toBe("omit");
    expect(init.referrerPolicy).toBe("no-referrer");
    expect(init.cache).toBe("no-store");
    expect(JSON.stringify(init.headers ?? {})).not.toMatch(/authorization/i);
    if (r.ok) {
      expect(r.dados.itens).toHaveLength(3);
      expect(r.dados.ambiente?.indiceItem).toBe(1);
    }
  });

  it("aceita medidas e posição vindas como texto", async () => {
    redeFalsa([
      {
        caminho: /projeto-3d\//,
        responder: () => ({
          status: 200,
          corpo: { dados: projeto({ itens: [{ tipo: "VIDRO", rotulo: "Vidro", folhas: null, corPerfil: null, vidro: "Comum", larguraCm: "120.50", alturaCm: "80", quantidade: 1 }], ambiente: { ...AMBIENTE, x: "0.5" } }) },
        }),
      },
    ]);
    const r = await buscarProjetoPublico(TOKEN);
    expect(r.ok && r.dados.itens[0].larguraCm).toBe(120.5);
    expect(r.ok && r.dados.ambiente?.x).toBe(0.5);
  });

  it("404 vira link inválido", async () => {
    redeFalsa([{ caminho: /projeto-3d\//, responder: () => ({ status: 404, corpo: { mensagem: "Link inválido ou expirado." } }) }]);
    expect(await buscarProjetoPublico(TOKEN)).toEqual({ ok: false, tipo: "invalido" });
  });

  it("token mal formado nem chega ao servidor", async () => {
    const { spy } = redeFalsa([]);
    expect(await buscarProjetoPublico("curto")).toEqual({ ok: false, tipo: "invalido" });
    expect(await buscarProjetoPublico("../../etc/passwd")).toEqual({ ok: false, tipo: "invalido" });
    expect(spy).not.toHaveBeenCalled();
  });

  it("falha de rede e erro do servidor são distintos", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("falhou"));
    expect(await buscarProjetoPublico(TOKEN)).toEqual({ ok: false, tipo: "rede" });
    redeFalsa([{ caminho: /projeto-3d\//, responder: () => ({ status: 500, corpo: {} }) }]);
    expect(await buscarProjetoPublico(TOKEN)).toEqual({ ok: false, tipo: "erro" });
  });

  it("o endereço da foto é o da rota pública", () => {
    expect(urlFotoPublica(TOKEN)).toBe(`/api/publico/projeto-3d/${TOKEN}/foto`);
  });
});
