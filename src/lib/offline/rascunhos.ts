import { clienteEhPendente, pedidoParaFila } from "@/lib/orcamentos/pedido";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { enfileirar, listarFila, operacoesDe, removerOperacao, type OperacaoFila } from "./fila";

/**
 * Liga o rascunho local à fila (FR-006, FR-008): toda alteração que o servidor ainda não confirmou vira uma operação
 * durável, e várias edições do mesmo rascunho viram uma só. Rascunho incompleto fica só no aparelho até ficar enviável.
 */
export function registrarAlteracao(o: OrcamentoLocal): OperacaoFila | null {
  if (o.status !== "RASCUNHO" || o.sincronizado) return null;
  const alvo = pedidoParaFila(o);
  if (!alvo) return null;
  const jaCriando = operacoesDe(o.idLocal).some((x) => x.tipo === "CRIAR_ORCAMENTO" && x.enviada);
  const edicao = o.idServidor !== undefined || jaCriando;
  return enfileirar({
    tipo: edicao ? "EDITAR_ORCAMENTO" : "CRIAR_ORCAMENTO",
    idLocal: o.idLocal,
    dados: alvo.dados,
    editadoEm: o.ultimaAlteracao,
    versaoBase: edicao ? (o.versao ?? 1) : null,
    ...(o.idServidor !== undefined ? { orcamentoId: o.idServidor } : {}),
    ...(alvo.clienteIdLocal ? { clienteIdLocal: alvo.clienteIdLocal } : {}),
    ...(o.valorTotalPrevia ? { valorTotalPrevia: o.valorTotalPrevia } : {}),
  });
}

/** O servidor já tem o que o aparelho tem: as operações ainda não enviadas desse rascunho saem da fila. */
export function descartarOperacoesDe(idLocal: string) {
  for (const o of operacoesDe(idLocal)) if (o.tipo !== "CRIAR_CLIENTE" && !o.enviada) removerOperacao(o.chave);
}

/** Rascunhos que mudaram sem passar pela fila (por exemplo, o app fechou antes) entram nela agora. */
export function reconciliarFila(rascunhos: OrcamentoLocal[]) {
  const comOperacao = new Set(listarFila().map((o) => o.idLocal));
  for (const r of rascunhos) if (!r.sincronizado && !comOperacao.has(r.idLocal)) registrarAlteracao(r);
}

export { clienteEhPendente };
