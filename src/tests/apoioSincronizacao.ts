import { vi } from "vitest";
import type { OrcamentoDTO } from "@/lib/orcamentos/tipos";
import { dto } from "./orcamento/apoio";

type Operacao = {
  chave: string;
  tipo: "CRIAR_CLIENTE" | "CRIAR_ORCAMENTO" | "EDITAR_ORCAMENTO";
  idLocal: string;
  orcamentoId: number | null;
  versaoBase: number | null;
  editadoEm: string;
  valorTotalPrevia?: string;
  clienteIdLocal?: string;
  dados: Record<string, unknown>;
};

export type ResultadoFalso = {
  chave: string;
  resultado: "APLICADA" | "APLICADA_COM_AVISO" | "DESCARTADA_POR_CONFLITO" | "REJEITADA";
  orcamentoId: number | null;
  numeroFormatado: string | null;
  versao: number | null;
  valorTotal: string | null;
  totalMudou: boolean;
  mensagem: string | null;
  orcamento: OrcamentoDTO | null;
  clienteId: number | null;
};

type Opcoes = {
  /** Corpo da base devolvida em GET /api/sincronizacao/base. */
  base?: (desde: string | null) => Record<string, unknown>;
  /** Resposta de uma operação (por padrão, aplica). */
  decidir?: (op: Operacao, aplicadas: number) => Partial<ResultadoFalso> | null;
  /** Número (1, 2, ...) das chamadas de POST em que a rede cai antes da resposta, depois de o servidor aplicar. */
  cairDepoisDeAplicar?: number[];
  /** Número das chamadas de POST em que a rede cai antes de chegar ao servidor. */
  cairAntesDeAplicar?: number[];
  statusPost?: number;
};

export function baseVazia(extra: Record<string, unknown> = {}) {
  return {
    geradaEm: "2026-12-23T10:00:00-03:00",
    completa: true,
    clientes: [],
    materiais: [],
    linhas: [],
    tipologias: [],
    orcamentos: [],
    removidos: { clientes: [], materiais: [], linhas: [], tipologias: [], orcamentos: [] },
    avisos: [],
    ...extra,
  };
}

/** API falsa de sincronização por mock de rede: base, operações idempotentes por chave e quedas de rede. */
export function servidorSincronizacao(o: Opcoes = {}) {
  const guardadas = new Map<string, ResultadoFalso>();
  const aplicacoes: string[] = [];
  const lotes: Operacao[][] = [];
  const bases: (string | null)[] = [];
  let proximoNumero = 150;
  let proximoCliente = 500;
  let chamadasPost = 0;

  const resposta = (dados: unknown, status = 200) =>
    new Response(JSON.stringify({ sucesso: status < 400, mensagem: "ok", dados, erros: [] }), { status });

  const aplicar = (op: Operacao): ResultadoFalso => {
    const existente = guardadas.get(op.chave);
    if (existente) return existente;
    aplicacoes.push(op.chave);
    let r: ResultadoFalso;
    if (op.tipo === "CRIAR_CLIENTE") {
      r = { chave: op.chave, resultado: "APLICADA", orcamentoId: null, numeroFormatado: null, versao: null, valorTotal: null, totalMudou: false, mensagem: null, orcamento: null, clienteId: proximoCliente++ };
    } else {
      const numero = proximoNumero++;
      const id = op.orcamentoId ?? 1000 + numero;
      const versao = op.tipo === "CRIAR_ORCAMENTO" ? 1 : (op.versaoBase ?? 1) + 1;
      const orc = dto({ id, idLocal: op.idLocal, numero, numeroFormatado: `#0${numero}`, versao, descricao: String(op.dados.descricao ?? "") });
      r = { chave: op.chave, resultado: "APLICADA", orcamentoId: id, numeroFormatado: orc.numeroFormatado, versao, valorTotal: orc.valorTotal, totalMudou: false, mensagem: null, orcamento: orc, clienteId: null };
    }
    const decidido = o.decidir?.(op, aplicacoes.length);
    if (decidido) r = { ...r, ...decidido };
    guardadas.set(op.chave, r);
    return r;
  };

  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
    const url = new URL(String(entrada), "http://localhost");
    const metodo = (init?.method ?? "GET").toUpperCase();
    if (url.pathname === "/api/sincronizacao/base") {
      const desde = url.searchParams.get("desde");
      bases.push(desde);
      return resposta((o.base ?? (() => baseVazia()))(desde));
    }
    if (url.pathname === "/api/sincronizacao/operacoes" && metodo === "POST") {
      chamadasPost += 1;
      if (o.cairAntesDeAplicar?.includes(chamadasPost)) throw new TypeError("Failed to fetch");
      const corpo = JSON.parse(String(init?.body)) as { dispositivoId: string; operacoes: Operacao[] };
      lotes.push(corpo.operacoes);
      if (o.statusPost && o.statusPost !== 200) return resposta(null, o.statusPost);
      const resultados = corpo.operacoes.map(aplicar);
      if (o.cairDepoisDeAplicar?.includes(chamadasPost)) throw new TypeError("Failed to fetch");
      return resposta(resultados);
    }
    return new Response(JSON.stringify({ sucesso: false, mensagem: "sem rota", erros: [] }), { status: 404 });
  });
  return { spy, aplicacoes, lotes, bases, guardadas };
}
