import { vi } from "vitest";
import { novoRascunho, gravarRascunho } from "@/lib/orcamentos/local";
import type { ResumoOrcamento, StatusOrcamento } from "@/lib/orcamentos/tipos";

export function resumo(numero: number, cliente: string, status: StatusOrcamento, extra: Partial<ResumoOrcamento> = {}): ResumoOrcamento {
  return {
    id: 40 + numero,
    idLocal: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`,
    numero,
    numeroFormatado: `#${String(numero).padStart(4, "0")}`,
    clienteNome: cliente,
    descricao: `Obra ${numero}`,
    valorTotal: "1850.00",
    status,
    enviadoEm: null,
    decididoEm: null,
    assinado: false,
    atualizadoEm: "2026-12-23T10:00:00-03:00",
    ...extra,
  };
}

export const LISTA: ResumoOrcamento[] = [
  resumo(150, "João da Silva", "RECUSADO"),
  resumo(149, "Carlos Lima", "APROVADO", { assinado: true }),
  resumo(148, "Maria Fernandes", "ENVIADO"),
  resumo(147, "Ana Paula", "RASCUNHO"),
];

export type PedidoLista = { metodo: string; caminho: string; params: URLSearchParams };

/**
 * API falsa de orçamentos por mock de rede: aplica status, busca e paginação sobre `base`, como a API real, e
 * responde às decisões. `decisao` permite simular erros do servidor.
 */
export function apiListaFalsa(
  opcoes: {
    base?: ResumoOrcamento[];
    decisao?: (acao: string) => { status: number; mensagem: string; dados?: unknown };
    atraso?: number;
  } = {},
) {
  const base = opcoes.base ?? LISTA;
  const pedidos: PedidoLista[] = [];
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
    const url = new URL(String(entrada), "http://localhost");
    const metodo = (init?.method ?? "GET").toUpperCase();
    pedidos.push({ metodo, caminho: url.pathname, params: url.searchParams });
    if (opcoes.atraso) await new Promise((r) => setTimeout(r, opcoes.atraso));
    const resp = (status: number, mensagem: string, dados: unknown = null) =>
      new Response(JSON.stringify({ sucesso: status < 400, mensagem, dados, erros: [] }), { status });
    if (url.pathname === "/api/orcamentos" && metodo === "GET") {
      const st = url.searchParams.get("status");
      const busca = (url.searchParams.get("busca") ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^#/, "");
      const pagina = Number(url.searchParams.get("pagina") ?? 0);
      const tamanho = Number(url.searchParams.get("tamanho") ?? 20);
      const todos = base
        .filter((r) => !st || r.status === st)
        .filter(
          (r) =>
            !busca ||
            r.clienteNome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(busca) ||
            (/^\d+$/.test(busca) && r.numero === Number(busca)),
        );
      return resp(200, "OK", { itens: todos.slice(pagina * tamanho, (pagina + 1) * tamanho), pagina, tamanho, total: todos.length });
    }
    const m = /^\/api\/orcamentos\/(\d+)\/(aprovar|recusar)$/.exec(url.pathname);
    if (m && metodo === "POST") {
      const d = opcoes.decisao?.(m[2]);
      if (d) return resp(d.status, d.mensagem, d.dados ?? null);
      const novo = m[2] === "aprovar" ? "APROVADO" : "RECUSADO";
      const alvo = base.find((r) => r.id === Number(m[1]));
      return resp(200, m[2] === "aprovar" ? "Orçamento aprovado." : "Orçamento recusado.", alvo ? { ...alvo, status: novo } : null);
    }
    return resp(404, "sem rota");
  });
  return { spy, pedidos, chamadas: (acao: string) => pedidos.filter((p) => p.caminho.endsWith(`/${acao}`)).length };
}

/** Muitos orçamentos Enviados, do número maior para o menor, para paginar. */
export function listaGrande(qtd: number): ResumoOrcamento[] {
  return Array.from({ length: qtd }, (_, i) => resumo(qtd - i, `Cliente ${qtd - i}`, "ENVIADO"));
}

/** Rascunho criado offline, ainda sem número e sem ir ao servidor. */
export function semearRascunhoLocal(cliente = "Pedro Alves", descricao = "Porta de vidro") {
  const o = novoRascunho({
    clienteId: 12,
    clienteNome: cliente,
    descricao,
    percentualInstalacao: "15",
    validadeDias: "15",
    item: { materialId: 2, larguraCm: "100,0", alturaCm: "200,0", quantidade: "1" },
  });
  gravarRascunho(o);
  return o;
}

export function semearListaLocal(itens: ResumoOrcamento[] = LISTA) {
  window.localStorage.setItem("vidro-offline:lista-orcamentos", JSON.stringify(itens));
}

export function ficarOffline() {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
}
