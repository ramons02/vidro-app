import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { listarOrcamentos } from "@/lib/orcamentos/api";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_COMPRAS, type GrupoCompra, type LinhaCompra, type ListaCompras, type OrcamentoAprovado } from "./tipos";

export type { Resultado };

/** A API envia o decimal como número JSON; daqui em diante só circula como texto. */
function texto(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return "0";
}

type Bruto<T, K extends keyof T> = Omit<T, K> & Record<K, unknown>;
type LinhaBruta = Bruto<LinhaCompra, "necessario" | "emEstoque" | "aComprar" | "precoUnitario" | "subtotal">;
type GrupoBruto = Omit<Bruto<GrupoCompra, "total">, "itens"> & { itens: LinhaBruta[] };
type ListaBruta = Omit<Bruto<ListaCompras, "totalGeral">, "grupos"> & { grupos: GrupoBruto[] };

function linha(l: LinhaBruta): LinhaCompra {
  return {
    ...l,
    necessario: texto(l.necessario),
    emEstoque: texto(l.emEstoque),
    aComprar: texto(l.aComprar),
    precoUnitario: texto(l.precoUnitario),
    subtotal: texto(l.subtotal),
  };
}

function lista(b: ListaBruta): ListaCompras {
  return {
    ...b,
    avisos: b.avisos ?? [],
    totalGeral: texto(b.totalGeral),
    grupos: (b.grupos ?? []).map((g) => ({ ...g, total: texto(g.total), itens: (g.itens ?? []).map(linha) })),
  };
}

/** Lista calculada pela API a cada abertura (FR-011). */
export async function buscarLista(orcamentoId: number, abaterEstoque: boolean): Promise<Resultado<ListaCompras>> {
  const id = Math.trunc(orcamentoId);
  const r = await executarRecurso<ListaBruta>(
    `/api/lista-compras/orcamento/${id}`,
    `?abaterEstoque=${abaterEstoque ? "true" : "false"}`,
    {},
    { semConexao: MSG_COMPRAS.semConexao, falhaGenerica: MSG_COMPRAS.carregar },
  );
  return r.ok ? { ok: true, dados: lista(r.dados), mensagem: r.mensagem } : r;
}

/** Orçamentos Aprovados (HU-15); só o número aparece na tela (FR-015). */
export async function listarAprovados(): Promise<Resultado<OrcamentoAprovado[]>> {
  const r = await listarOrcamentos({ status: "APROVADO", busca: "", pagina: 0, tamanho: 100 });
  if (!r.ok) return r;
  const itens = (r.dados?.itens ?? []).filter((o) => o.id !== null);
  return {
    ok: true,
    mensagem: r.mensagem,
    dados: itens.map((o) => ({ id: o.id as number, numeroFormatado: o.numeroFormatado ?? `#${o.numero ?? o.id}` })),
  };
}

export type ResultadoExcel =
  | { ok: true; blob: Blob; nome: string }
  | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Baixa o .xlsx. O token vai no cabeçalho, nunca no endereço. */
export async function baixarExcel(orcamentoId: number, abaterEstoque: boolean): Promise<ResultadoExcel> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  const id = Math.trunc(orcamentoId);
  try {
    const r = await fetch(`/api/lista-compras/orcamento/${id}/excel?abaterEstoque=${abaterEstoque ? "true" : "false"}`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", Authorization: `Bearer ${token}` },
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) return { ok: false, tipo: "falha", mensagem: MSG_COMPRAS.arquivo };
    const nome = /filename="?([^";]+)"?/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `lista-compras-orcamento-${id}.xlsx`;
    return { ok: true, blob: await r.blob(), nome };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_COMPRAS.arquivo };
  }
}
