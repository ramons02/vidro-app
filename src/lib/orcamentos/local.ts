import { definirRascunhosPendentes } from "@/lib/auth/sessao";
import type { EsquadriaLocal, ItemLocal, OrcamentoLocal, TipoItem } from "./tipos";

/**
 * Armazenamento local dos rascunhos de orçamento (FR-005, FR-006). Enquanto a base offline completa (HU-22)
 * não existe, fica no localStorage, atrás de uma interface pequena que pode passar a usar IndexedDB sem mudar
 * as telas. Nada de token ou senha é guardado aqui.
 */
const CHAVE = "vidro-offline:orcamentos";

export function novoId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-8${hex(3)}-${hex(12)}`;
}

export function lerRascunhos(): OrcamentoLocal[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as OrcamentoLocal[]) : [];
  } catch {
    return [];
  }
}

function gravarTodos(lista: OrcamentoLocal[]) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem espaço ou armazenamento bloqueado: a tela segue com os dados em memória.
  }
  definirRascunhosPendentes(lista.filter((o) => !o.sincronizado).length);
}

/** Procura pelo identificador local ou, se a referência for numérica, pelo identificador do servidor. */
export function lerRascunho(ref: string): OrcamentoLocal | null {
  const lista = lerRascunhos();
  return (
    lista.find((o) => o.idLocal === ref) ?? (/^\d+$/.test(ref) ? lista.find((o) => o.idServidor === Number(ref)) : undefined) ?? null
  );
}

export function gravarRascunho(o: OrcamentoLocal) {
  const lista = lerRascunhos();
  const i = lista.findIndex((x) => x.idLocal === o.idLocal);
  if (i >= 0) lista[i] = o;
  else lista.unshift(o);
  gravarTodos(lista);
}

export function itemVazio(
  materialId: number | null,
  parcial: Partial<Pick<ItemLocal, "larguraCm" | "alturaCm" | "quantidade" | "tipo" | "esquadria">> = {},
): ItemLocal {
  return { idLocal: novoId(), tipo: "VIDRO", materialId, larguraCm: "", alturaCm: "", quantidade: "1", ...parcial };
}

/** Troca o tipo do item. Voltar para vidro descarta os campos de esquadria (HU-12). */
export function trocarTipoItem(item: ItemLocal, tipo: TipoItem, esquadria: EsquadriaLocal = { tipologiaId: null, linhaId: null, corId: null }): ItemLocal {
  const { esquadria: _descartada, ...resto } = item;
  void _descartada;
  return tipo === "ESQUADRIA" ? { ...resto, tipo, esquadria } : { ...resto, tipo };
}

export type DadosNovo = {
  clienteId: number | null;
  clienteNome: string;
  descricao: string;
  percentualInstalacao: string;
  validadeDias: string;
  item: {
    materialId: number | null;
    larguraCm: string;
    alturaCm: string;
    quantidade: string;
    tipo?: TipoItem;
    esquadria?: EsquadriaLocal;
  };
};

/** Rascunho novo: status Rascunho, sem número, com o item inicial e marcado como não sincronizado (FR-001). */
export function novoRascunho(d: DadosNovo): OrcamentoLocal {
  return {
    idLocal: novoId(),
    status: "RASCUNHO",
    clienteId: d.clienteId,
    clienteNome: d.clienteNome,
    descricao: d.descricao,
    percentualInstalacao: d.percentualInstalacao,
    validadeDias: d.validadeDias,
    itens: [itemVazio(d.item.materialId, d.item)],
    sincronizado: false,
    ultimaAlteracao: new Date().toISOString(),
  };
}

/** Remove um item; o último restante nunca é removido (FR-003). */
export function removerItemLocal(o: OrcamentoLocal, idLocal: string): OrcamentoLocal {
  if (o.itens.length <= 1) return o;
  return { ...o, itens: o.itens.filter((i) => i.idLocal !== idLocal) };
}
