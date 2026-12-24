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
