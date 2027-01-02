import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_ORC } from "./entrada";
import type { FormaPagamento } from "./pagamento";
import type { OrcamentoDTO, PaginaResumos, ResumoOrcamento, StatusOrcamento } from "./tipos";

export const TAMANHO_PAGINA = 20;

export type { Resultado };

export type PedidoItem = {
  /** Identificador do item no servidor; ausente em item novo. */
  id?: number;
  idLocal: string;
  tipo: "VIDRO" | "ESQUADRIA";
  /** Só em item de vidro com produto (HU-36). */
  produto?: string;
  modeloPeca?: string;
  folhas?: number;
  corFerragem?: string;
  /** Vidro do item; na esquadria, o vidro do vão. */
  materialId: number;
  /** Só em esquadria: o servidor calcula cortes, perfil e valores a partir destas escolhas. */
  esquadria?: { tipologiaId: number; linhaId: number; corId: number };
  larguraCm: string;
  alturaCm: string;
  quantidade: number;
};

/** Corpo de POST e PUT. Totais e valores nunca são enviados: o servidor recalcula tudo (FR-016). */
export type PedidoOrcamento = {
  idLocal: string;
  clienteId: number;
  descricao: string;
  percentualInstalacao: string;
  validadeDias: number;
  /** Texto decimal com ponto, por exemplo "100.00" (HU-30). */
  desconto: string;
  formaPagamento: FormaPagamento | null;
  /** Pedido de nota fiscal (HU-29); ausente deixa a regra automática do servidor. */
  solicitarNf?: boolean;
  /** Só no PUT. */
  versao?: number;
  itens: PedidoItem[];
};

const textos = { semConexao: MSG_ORC.semConexao, falhaGenerica: MSG_ORC.erro };

function chamar<T>(caminho: string, init: RequestInit = {}) {
  return executarRecurso<T>("/api/orcamentos", caminho, init, textos);
}

/** Cria o rascunho; repetir o envio com o mesmo `idLocal` devolve o existente (200). */
export function criarOrcamento(p: PedidoOrcamento) {
  return chamar<OrcamentoDTO>("", { method: "POST", body: JSON.stringify(p) });
}

export function salvarOrcamento(id: number, p: PedidoOrcamento) {
  return chamar<OrcamentoDTO>(`/${id}`, { method: "PUT", body: JSON.stringify(p) });
}

export function buscarOrcamento(id: number) {
  return chamar<OrcamentoDTO>(`/${id}`);
}

export type FiltroStatus = "TODOS" | StatusOrcamento;

export type ConsultaLista = { status: FiltroStatus; busca: string; pagina: number; tamanho?: number };

/** Lista paginada (HU-15). Sem `status` quando o filtro é Todos; `busca` só vai quando há texto. */
export function listarOrcamentos(c: ConsultaLista) {
  const q = new URLSearchParams();
  if (c.status !== "TODOS") q.set("status", c.status);
  const busca = c.busca.trim();
  if (busca) q.set("busca", busca);
  q.set("pagina", String(c.pagina));
  q.set("tamanho", String(c.tamanho ?? TAMANHO_PAGINA));
  return chamar<PaginaResumos>(`?${q.toString()}`);
}

/** Marca o orçamento Enviado como Aprovado; repetir devolve sucesso sem mudar nada. */
export function aprovarOrcamento(id: number) {
  return chamar<ResumoOrcamento>(`/${id}/aprovar`, { method: "POST" });
}

/** Marca o orçamento Enviado como Recusado; assinado não pode ser recusado (409). */
export function recusarOrcamento(id: number) {
  return chamar<ResumoOrcamento>(`/${id}/recusar`, { method: "POST" });
}

/** Data de conclusão da obra de um orçamento aprovado (HU-30, FR-011). Nulo apaga. Exige conexão. */
export function registrarConclusao(id: number, dataConclusao: string | null) {
  return chamar<OrcamentoDTO | null>(`/${id}/conclusao`, { method: "PUT", body: JSON.stringify({ dataConclusao }) });
}

/** Marca ou desmarca o pedido de nota fiscal (HU-29), em qualquer situação menos Recusado. Exige conexão. */
export function registrarNota(id: number, solicitarNf: boolean) {
  return chamar<OrcamentoDTO | null>(`/${id}/nota`, { method: "PUT", body: JSON.stringify({ solicitarNf }) });
}

export type ResultadoResumoFiscal =
  | { ok: true; blob: Blob; nome: string }
  | { ok: false; tipo: "sessao" | "pendencias" | "falha"; mensagem: string; pendencias: string[] };

/**
 * Baixa o PDF do resumo fiscal (HU-29). O token vai no cabeçalho, nunca no endereço, e nada é guardado no aparelho.
 * Dado obrigatório ausente chega como 422 e vira a lista `pendencias`, uma mensagem por campo.
 */
export async function baixarResumoFiscal(id: number): Promise<ResultadoResumoFiscal> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, pendencias: [] };
  try {
    const r = await fetch(`/api/orcamentos/${Math.trunc(id)}/resumo-fiscal`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/pdf", Authorization: `Bearer ${token}` },
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, pendencias: [] };
    if (r.status === 422) {
      const corpo = (await r.json().catch(() => ({}))) as { mensagem?: string; erros?: unknown[] };
      const pendencias = (corpo.erros ?? [])
        .map((e) => (typeof e === "object" && e !== null && "mensagem" in e ? String((e as { mensagem: unknown }).mensagem) : typeof e === "string" ? e : ""))
        .filter((t) => t !== "" && t !== corpo.mensagem);
      return { ok: false, tipo: "pendencias", mensagem: corpo.mensagem ?? MSG_RESUMO_FISCAL.erro, pendencias };
    }
    if (!r.ok) return { ok: false, tipo: "falha", mensagem: MSG_RESUMO_FISCAL.erro, pendencias: [] };
    const nome = /filename="?([^";]+)"?/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "resumo-fiscal.pdf";
    return { ok: true, blob: await r.blob(), nome };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_RESUMO_FISCAL.semConexao, pendencias: [] };
  }
}

export const MSG_RESUMO_FISCAL = {
  botao: "Gerar resumo para emissão fiscal",
  semConexao: "O resumo fiscal exige conexão.",
  erro: "Não foi possível gerar o resumo fiscal. Tente novamente.",
  pronto: "Resumo gerado.",
} as const;
