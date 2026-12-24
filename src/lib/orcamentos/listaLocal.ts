import { gravarItem, lerItem } from "@/lib/offline/db";
import { lerRascunhos } from "./local";
import type { ResumoOrcamento } from "./tipos";

/**
 * Última lista de orçamentos vista com conexão, para a tela funcionar offline (FR-008). A base offline
 * fica no armazém `listaOrcamentos` da base local (HU-22). Guarda só o que a lista mostra, sem token.
 */

export function lerListaLocal(): ResumoOrcamento[] | null {
  return lerItem<ResumoOrcamento[]>("listaOrcamentos", "lista");
}

/** Junta o que chegou da API ao que já estava guardado, pelo id, e mantém a ordem por número decrescente. */
export function guardarLista(novos: ResumoOrcamento[]) {
  const mapa = new Map<number, ResumoOrcamento>();
  for (const r of lerListaLocal() ?? []) if (r.id !== null) mapa.set(r.id, r);
  for (const r of novos) if (r.id !== null) mapa.set(r.id, r);
  const lista = [...mapa.values()].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0));
  gravarItem("listaOrcamentos", "lista", lista);
}

/** Rascunhos criados offline e ainda não enviados ao servidor, no formato da lista (FR-016). */
export function rascunhosLocaisPendentes(): ResumoOrcamento[] {
  return lerRascunhos()
    .filter((o) => !o.sincronizado && o.idServidor === undefined)
    .map((o) => ({
      id: null,
      idLocal: o.idLocal,
      numero: null,
      numeroFormatado: null,
      clienteNome: o.clienteNome,
      descricao: o.descricao,
      valorTotal: null,
      status: "RASCUNHO" as const,
      enviadoEm: null,
      decididoEm: null,
      assinado: false,
      atualizadoEm: o.ultimaAlteracao,
      local: true,
    }));
}
