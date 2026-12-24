import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

type Regra = { source: string; headers: { key: string; value: string }[] };

async function regras(): Promise<Regra[]> {
  return (await nextConfig.headers?.()) as Regra[];
}

function valor(regra: Regra, chave: string) {
  return regra.headers.find((h) => h.key.toLowerCase() === chave.toLowerCase())?.value;
}

describe("cabeçalhos de segurança do app", () => {
  it("toda rota recebe os cabeçalhos de proteção do navegador", async () => {
    const geral = (await regras()).find((r) => r.source === "/:path*");
    expect(geral).toBeDefined();
    expect(valor(geral!, "X-Frame-Options")).toBe("DENY");
    expect(valor(geral!, "X-Content-Type-Options")).toBe("nosniff");
    expect(valor(geral!, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(valor(geral!, "Permissions-Policy")).toContain("camera=()");
    const csp = valor(geral!, "Content-Security-Policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });

  it("a regra geral vem antes das específicas, que continuam valendo", async () => {
    const lista = await regras();
    expect(lista[0].source).toBe("/:path*");
    const tres = lista.find((r) => r.source === "/3d/:token");
    expect(valor(tres!, "Referrer-Policy")).toBe("no-referrer");
    const sw = lista.find((r) => r.source === "/sw.js");
    expect(valor(sw!, "Cache-Control")).toContain("no-store");
  });

  it("não anuncia a tecnologia do servidor", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("não publica mapas de código no navegador", () => {
    expect(nextConfig.productionBrowserSourceMaps).not.toBe(true);
  });
});
