import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_ORC } from "./entrada";
import type { OrcamentoDTO } from "./tipos";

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
