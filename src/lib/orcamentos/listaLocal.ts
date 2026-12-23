import { lerRascunhos } from "./local";
import type { ResumoOrcamento } from "./tipos";

/**
 * Última lista de orçamentos vista com conexão, para a tela funcionar offline (FR-008). Enquanto a base offline
 * completa (HU-22) não existe, fica no localStorage. Guarda só o que a lista mostra, sem token.
 */
const CHAVE = "vidro-offline:lista-orcamentos";

export function lerListaLocal(): ResumoOrcamento[] | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as ResumoOrcamento[]) : null;
  } catch {
    return null;
  }
}

/** Junta o que chegou da API ao que já estava guardado, pelo id, e mantém a ordem por número decrescente. */
export function guardarLista(novos: ResumoOrcamento[]) {
  const mapa = new Map<number, ResumoOrcamento>();
  for (const r of lerListaLocal() ?? []) if (r.id !== null) mapa.set(r.id, r);
  for (const r of novos) if (r.id !== null) mapa.set(r.id, r);
  const lista = [...mapa.values()].sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0));
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem espaço ou armazenamento bloqueado: a tela segue com os dados em memória.
  }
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
