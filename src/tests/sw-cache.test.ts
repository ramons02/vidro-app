import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

type Ouvinte = (e: { request?: unknown; respondWith?: (p: Promise<unknown>) => void; waitUntil?: (p: Promise<unknown>) => void }) => void;

/** Executa o sw.js em um ambiente de service worker simulado, com cache e rede falsos. */
function carregar() {
  const ouvintes: Record<string, Ouvinte> = {};
  const guardados = new Map<string, Set<string>>();
  const pedidos: string[] = [];
  const cache = (nome: string) => ({
    put: async (r: string | { url: string }) => {
      const url = typeof r === "string" ? r : new URL(r.url).pathname + new URL(r.url).search;
      if (!guardados.has(nome)) guardados.set(nome, new Set());
      guardados.get(nome)!.add(typeof r === "string" ? r : url);
    },
  });
  const resposta = (corpo = "") => ({ ok: true, type: "basic", clone() { return this; }, text: async () => corpo });
  const ambiente = {
    location: { origin: "http://localhost:3217" },
    addEventListener: (n: string, f: Ouvinte) => {
      ouvintes[n] = f;
    },
    clients: { claim: async () => undefined },
    skipWaiting: () => {
      throw new Error("a nova versão não pode se impor: ativa na próxima abertura");
    },
  };
  const caches = {
    open: async (n: string) => cache(n),
    match: async () => undefined,
    keys: async () => [],
    delete: async () => true,
  };
  const buscar = async (r: string | { url: string }) => {
    const url = typeof r === "string" ? r : r.url;
    pedidos.push(new URL(url, "http://localhost:3217").pathname);
    return resposta('<script src="/_next/static/chunks/app.js"></script>');
  };
  const codigo = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  new Function("self", "caches", "fetch", "URL", codigo)(ambiente, caches, buscar, URL);
  const chamar = async (caminho: string, extra: { method?: string; mode?: string } = {}) => {
    let tratado = false;
    let espera: Promise<unknown> = Promise.resolve();
    ouvintes.fetch({
      request: { method: extra.method ?? "GET", url: `http://localhost:3217${caminho}`, mode: extra.mode ?? "navigate" },
      respondWith: (p) => {
        tratado = true;
        espera = p;
      },
    });
    await espera.catch(() => undefined);
    return tratado;
  };
  return { chamar, guardados, pedidos, ouvintes };
}

function carregarComCaches(nomes: string[], apagados: string[]) {
  const ouvintes: Record<string, Ouvinte> = {};
  const ambiente = { location: { origin: "http://localhost:3217" }, addEventListener: (n: string, f: Ouvinte) => void (ouvintes[n] = f), clients: { claim: async () => undefined } };
  const caches = { open: async () => ({ put: async () => undefined }), match: async () => undefined, keys: async () => nomes, delete: async (n: string) => (apagados.push(n), true) };
  const codigo = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  new Function("self", "caches", "fetch", "URL", codigo)(ambiente, caches, async () => ({}), URL);
  return { ouvintes };
}

let sw: ReturnType<typeof carregar>;
beforeEach(() => {
  sw = carregar();
});

describe("service worker: o que fica no cache (FR-017, SC-005)", () => {
  it.each(["/api/auth/login", "/api/auth/renovar", "/api/usuarios", "/api/financeiro/obras", "/api/estoque", "/api/estoque/1/movimentos", "/api/lista-compras/orcamento/1", "/api/lista-compras/orcamento/1/excel", "/api/contratos/orcamento/1", "/api/contratos/5/pdf", "/api/contratos/modelo", "/api/recibos/orcamento/1", "/api/recibos/9/pdf", "/api/materiais", "/api/clientes", "/api/clientes/busca", "/api/clientes/7/documento", "/api/clientes/7/dados-do-titular", "/api/privacidade/situacao", "/api/sincronizacao/base"])(
    "%s passa direto pela rede: nada é interceptado nem guardado",
    async (caminho) => {
      expect(await sw.chamar(caminho, { mode: "cors" })).toBe(false);
      expect(sw.guardados.size).toBe(0);
    },
  );

  it("as telas de usuários e de financeiro nunca entram no cache", async () => {
    expect(await sw.chamar("/sistema/usuarios")).toBe(false);
    expect(await sw.chamar("/sistema/financeiro")).toBe(false);
    expect(await sw.chamar("/sistema/financeiro/obra-1")).toBe(false);
    expect(sw.guardados.size).toBe(0);
  });

  it("a tela de privacidade nunca entra no cache (HU-32, FR-023)", async () => {
    expect(await sw.chamar("/sistema/privacidade")).toBe(false);
    expect(sw.guardados.size).toBe(0);
  });

  it("a versão do cache é v2 e a ativação apaga os caches v1 (HU-32, FR-014, D11)", async () => {
    const apagados: string[] = [];
    const ambiente = carregarComCaches(["vidro-telas-v1", "vidro-estaticos-v1", "vidro-telas-v2", "vidro-estaticos-v2", "outro"], apagados);
    let ativacao: Promise<unknown> = Promise.resolve();
    ambiente.ouvintes.activate({ waitUntil: (p) => void (ativacao = p) });
    await ativacao;
    expect(apagados.sort()).toEqual(["vidro-estaticos-v1", "vidro-telas-v1"]);
  });

  it("as telas guardadas na instalação não são as de dados de cliente", async () => {
    let instalacao: Promise<unknown> = Promise.resolve();
    sw.ouvintes.install({ waitUntil: (p) => void (instalacao = p) });
    await instalacao;
    expect(sw.pedidos.some((p) => p.includes("privacidade") || p.includes("documentos") || p.includes("/api"))).toBe(false);
  });

  it("a tela de lista de compras nunca entra no cache (FR-012)", async () => {
    expect(await sw.chamar("/sistema/compras")).toBe(false);
  });

  it("a tela de contratos e recibos nunca entra no cache (FR-015, FR-019)", async () => {
    expect(await sw.chamar("/sistema/documentos")).toBe(false);
    expect(await sw.chamar("/sistema/documentos?orcamento=144")).toBe(false);
    expect(await sw.chamar("/sistema/vidracaria")).toBe(false);
    expect(sw.guardados.size).toBe(0);
  });

  it("a tela de estoque nunca entra no cache (FR-012, FR-015)", async () => {
    expect(await sw.chamar("/sistema/estoque")).toBe(false);
    expect(sw.guardados.size).toBe(0);
  });

  it("a página pública do projeto 3D e a foto nunca são interceptadas nem guardadas (HU-28, FR-014)", async () => {
    const token = "A".repeat(43);
    expect(await sw.chamar(`/3d/${token}`)).toBe(false);
    expect(await sw.chamar(`/api/publico/projeto-3d/${token}`, { mode: "cors" })).toBe(false);
    expect(await sw.chamar(`/api/publico/projeto-3d/${token}/foto`, { mode: "no-cors" })).toBe(false);
    expect(sw.guardados.size).toBe(0);
  });

  it("só requisições GET são tratadas", async () => {
    expect(await sw.chamar("/sistema", { method: "POST" })).toBe(false);
  });

  it("a sonda de conexão e o próprio sw.js ficam sempre na rede", async () => {
    expect(await sw.chamar("/sonda.txt", { mode: "cors" })).toBe(false);
    expect(await sw.chamar("/sw.js", { mode: "cors" })).toBe(false);
  });

  it("as telas do sistema e os arquivos do app são guardados", async () => {
    expect(await sw.chamar("/sistema/calculadora")).toBe(true);
    expect(await sw.chamar("/_next/static/chunks/app.js", { mode: "no-cors" })).toBe(true);
    expect([...(sw.guardados.get("vidro-telas-v2") ?? [])].some((u) => u.includes("/sistema/calculadora"))).toBe(true);
    expect(sw.guardados.get("vidro-estaticos-v2")?.size).toBeGreaterThan(0);
  });

  it("a instalação guarda o início e os arquivos citados, sem tela sensível, e não se impõe sobre a versão em uso", async () => {
    let instalacao: Promise<unknown> = Promise.resolve();
    sw.ouvintes.install({ waitUntil: (p) => void (instalacao = p) });
    await instalacao;
    expect(sw.pedidos).toContain("/sistema");
    expect(sw.pedidos).toContain("/_next/static/chunks/app.js");
    expect(sw.pedidos.some((p) => p.startsWith("/api") || p.includes("usuarios") || p.includes("financeiro") || p.includes("estoque"))).toBe(false);
  });
});
