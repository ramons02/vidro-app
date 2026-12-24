import { vi } from "vitest";

export const TOKEN = "A".repeat(43);

export const ITENS = [
  { tipo: "ESQUADRIA", rotulo: "Janela de correr 2 folhas", folhas: 2, corPerfil: "Branco", vidro: "Temperado incolor 8mm", larguraCm: 150, alturaCm: 100, quantidade: 1 },
  { tipo: "VIDRO", rotulo: "Vidro Espelho 4mm", folhas: null, corPerfil: null, vidro: "Espelho 4mm", larguraCm: 60.5, alturaCm: 120, quantidade: 2 },
  { tipo: "ESQUADRIA", rotulo: "Porta de giro", folhas: 1, corPerfil: "Preto", vidro: "Comum incolor 4mm", larguraCm: 90, alturaCm: 210, quantidade: 1 },
];

export const AMBIENTE = { indiceItem: 1, x: 0.4, y: 0.55, largura: 0.3, rotacao: 5, giro: -10, larguraPx: 1200, alturaPx: 900 };

export function projeto(extra: Record<string, unknown> = {}) {
  return { empresa: "Arte Vidros", itens: ITENS, ambiente: null, ...extra };
}

type Resposta = { status: number; corpo?: unknown; bruto?: BodyInit; tipo?: string };

/** Rede falsa: cada rota devolve o envelope da API; guarda o que foi pedido (inclusive cabeçalhos e opções). */
export function redeFalsa(rotas: { metodo?: string; caminho: RegExp; responder: (corpo: unknown, url: URL) => Resposta }[]) {
  const pedidos: { metodo: string; caminho: string; init: RequestInit | undefined; corpo: unknown }[] = [];
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
    const url = new URL(String(entrada), "http://localhost");
    const metodo = (init?.method ?? "GET").toUpperCase();
    const corpo = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    pedidos.push({ metodo, caminho: url.pathname, init, corpo });
    const rota = rotas.find((r) => (r.metodo ?? "GET") === metodo && r.caminho.test(url.pathname));
    if (!rota) return new Response(JSON.stringify({ sucesso: false, mensagem: "sem rota", erros: [] }), { status: 404 });
    const r = rota.responder(corpo, url);
    if (r.bruto !== undefined) return new Response(r.bruto, { status: r.status, headers: { "Content-Type": r.tipo ?? "image/png" } });
    const env = (r.corpo ?? {}) as { mensagem?: string; dados?: unknown };
    return new Response(JSON.stringify({ sucesso: r.status < 400, mensagem: env.mensagem ?? "", dados: env.dados ?? null, erros: [] }), { status: r.status });
  });
  return { spy, pedidos };
}
