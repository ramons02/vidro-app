import { vi } from "vitest";
import type { Cliente } from "@/lib/clientes/api";
import type { Material } from "@/lib/materiais/api";
import type { ItemDTO, OrcamentoDTO } from "@/lib/orcamentos/tipos";

export function cli(id: number, nome: string, extra: Partial<Cliente> = {}): Cliente {
  return { id, nome, telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null, ...extra };
}

export function mat(id: number, nome: string, preco: string, extra: Partial<Material> = {}): Material {
  return { id, nome, categoria: "VIDRO", unidade: "M2", preco, precoAtualizadoEm: null, ativo: true, emUso: false, ...extra };
}

export const CLIENTES: Cliente[] = [
  cli(12, "Maria Fernandes"),
  cli(7, "Carlos Lima"),
  cli(9, "Antiga Ltda", { ativo: false }),
];

export const MATERIAIS: Material[] = [
  mat(1, "Comum incolor 4mm", "150.00"),
  mat(2, "Temperado incolor 8mm", "380.00"),
  mat(3, "Espelho 4mm", "450.00"),
  mat(4, "Vidro antigo", "100.00", { ativo: false }),
  mat(5, "Dobradiça", "10.00", { categoria: "FERRAGEM", unidade: "UN" }),
];

export function dto(extra: Partial<OrcamentoDTO> = {}, itens: Partial<ItemDTO>[] = [{}]): OrcamentoDTO {
  return {
    id: 41,
    idLocal: "00000000-0000-4000-8000-000000000001",
    numero: 148,
    numeroFormatado: "#0148",
    clienteId: 12,
    clienteNome: "Maria Fernandes",
    descricao: "Box de banheiro",
    status: "RASCUNHO",
    percentualInstalacao: "15.00",
    validadeDias: 15,
    areaTotalM2: "2.2800",
    valorItens: "866.40",
    valorInstalacao: "129.96",
    valorTotal: "996.36",
    versao: 1,
    atualizadoEm: "2026-12-23T10:15:00-03:00",
    congeladoEm: null,
    itens: itens.map((i, n) => ({
      id: 90 + n,
      posicao: n + 1,
      tipo: "VIDRO",
      materialId: 2,
      vidroNome: "Temperado incolor 8mm",
      vidroPrecoM2: "380.00",
      larguraCm: "120.0",
      alturaCm: "190.0",
      quantidade: 1,
      areaM2: "2.2800",
      valorVidro: "866.40",
      valorItem: "866.40",
      ...i,
    })),
    ...extra,
  };
}

type Rota = { metodo: string; caminho: RegExp; responder: (corpo: unknown, url: string) => { status: number; corpo: unknown } };

/** API falsa por mock de rede: materiais, clientes e orçamentos. Guarda os pedidos de orçamento recebidos. */
export function servidorFalso(opcoes: { clientes?: Cliente[]; materiais?: Material[]; rotas?: Rota[] } = {}) {
  const pedidos: { metodo: string; caminho: string; corpo: unknown }[] = [];
  const clientes = opcoes.clientes ?? CLIENTES;
  const materiais = opcoes.materiais ?? MATERIAIS;
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
    const url = new URL(String(entrada), "http://localhost");
    const metodo = (init?.method ?? "GET").toUpperCase();
    const ok = (dados: unknown, status = 200) => new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados, erros: [] }), { status });
    if (url.pathname === "/api/materiais") return ok(materiais);
    if (url.pathname === "/api/clientes") return ok(clientes);
    const corpo = init?.body ? JSON.parse(String(init.body)) : undefined;
    pedidos.push({ metodo, caminho: url.pathname, corpo });
    const rota = (opcoes.rotas ?? []).find((r) => r.metodo === metodo && r.caminho.test(url.pathname));
    if (!rota) return new Response(JSON.stringify({ sucesso: false, mensagem: "sem rota", erros: [] }), { status: 404 });
    const r = rota.responder(corpo, url.pathname);
    const envelope = r.corpo as { mensagem?: string; dados?: unknown; erros?: unknown[] };
    return new Response(
      JSON.stringify({ sucesso: r.status < 400, mensagem: envelope.mensagem ?? "", dados: envelope.dados ?? null, erros: envelope.erros ?? [] }),
      { status: r.status },
    );
  });
  return { spy, pedidos };
}

/** Grava no aparelho as cópias de clientes e materiais, como a calculadora e a tela de orçamento fazem. */
export function semearCopias(clientes: Cliente[] = CLIENTES, materiais: Material[] = MATERIAIS) {
  const quando = "2026-12-23T10:00:00.000Z";
  window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais, atualizadoEm: quando }));
  window.localStorage.setItem("vidro-offline:clientes", JSON.stringify({ clientes, atualizadoEm: quando }));
}
