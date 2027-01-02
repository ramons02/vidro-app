import { gravarItem, lerItem, novoUuid } from "@/lib/offline/db";
import { atualizarPendencias } from "@/lib/offline/pendencias";
import { registrarAlteracao } from "@/lib/offline/rascunhos";
import { escolhaDeProduto, type Produto } from "./produtos";
import type { EsquadriaLocal, ItemLocal, OrcamentoLocal, TipoItem } from "./tipos";

/**
 * Armazenamento local dos rascunhos de orçamento (FR-005, FR-006): armazém `orcamentos` da base local (IndexedDB,
 * HU-22), atrás de uma interface síncrona. Nada de token ou senha é guardado aqui.
 */

export function novoId(): string {
  return novoUuid();
}

export function lerRascunhos(): OrcamentoLocal[] {
  return lerItem<OrcamentoLocal[]>("orcamentos", "lista") ?? [];
}

function gravarTodos(lista: OrcamentoLocal[]) {
  gravarItem("orcamentos", "lista", lista);
  atualizarPendencias();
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
  // Alteração ainda não confirmada pelo servidor entra na fila de sincronização (HU-22, FR-008).
  registrarAlteracao(o);
}

export function itemVazio(
  materialId: number | null,
  parcial: Partial<Pick<ItemLocal, "larguraCm" | "alturaCm" | "quantidade" | "tipo" | "esquadria" | "produto" | "modeloPeca" | "folhas">> = {},
): ItemLocal {
  return { idLocal: novoId(), tipo: "VIDRO", materialId, larguraCm: "", alturaCm: "", quantidade: "1", produto: null, ...parcial };
}

/** Troca o tipo do item. Voltar para vidro descarta os campos de esquadria (HU-12). */
export function trocarTipoItem(item: ItemLocal, tipo: TipoItem, esquadria: EsquadriaLocal = { tipologiaId: null, linhaId: null, corId: null }): ItemLocal {
  const { esquadria: _descartada, modeloPeca, corFerragem, folhas, ...resto } = item;
  void _descartada;
  if (tipo === item.tipo) return { ...item, ...(tipo === "ESQUADRIA" ? { esquadria } : {}) };
  // A troca apaga o que é da outra construção (HU-36); o produto continua. No vidro, um só modelo já vem preenchido.
  void modeloPeca;
  void corFerragem;
  void folhas;
  if (tipo === "ESQUADRIA") return { ...resto, tipo, esquadria };
  return { ...resto, tipo, ...(resto.produto ? escolhaDeProduto(resto.produto as Produto) : {}) };
}

export type DadosNovo = {
  clienteId: number | null;
  clienteIdLocal?: string;
  clienteNome: string;
  descricao: string;
  percentualInstalacao: string;
  validadeDias: string;
  solicitarNf?: boolean;
  item: {
    materialId: number | null;
    larguraCm: string;
    alturaCm: string;
    quantidade: string;
    tipo?: TipoItem;
    esquadria?: EsquadriaLocal;
    produto?: string | null;
    modeloPeca?: string | null;
    folhas?: number | null;
  };
};

/** Rascunho novo: status Rascunho, sem número, com o item inicial e marcado como não sincronizado (FR-001). */
export function novoRascunho(d: DadosNovo): OrcamentoLocal {
  return {
    idLocal: novoId(),
    status: "RASCUNHO",
    clienteId: d.clienteId,
    ...(d.clienteIdLocal ? { clienteIdLocal: d.clienteIdLocal } : {}),
    clienteNome: d.clienteNome,
    descricao: d.descricao,
    percentualInstalacao: d.percentualInstalacao,
    validadeDias: d.validadeDias,
    ...(d.solicitarNf !== undefined ? { solicitarNf: d.solicitarNf } : {}),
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
