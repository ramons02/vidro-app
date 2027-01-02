import { lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import type { PedidoOrcamento } from "./api";
import { lerDesconto } from "./calculo";
import { lerPercentual, lerValidade } from "./entrada";
import { formaValida } from "./pagamento";
import { COR_PADRAO, faltaProduto } from "./produtos";
import type { OrcamentoLocal } from "./tipos";

/**
 * Pedido da API a partir do rascunho, ou nulo se faltar dado obrigatório. Sem valores calculados:
 * o servidor recalcula tudo e prevalece (FR-016).
 */
export function pedidoDe(o: OrcamentoLocal): PedidoOrcamento | null {
  if (o.clienteId === null || o.descricao.trim() === "") return null;
  const p = lerPercentual(o.percentualInstalacao);
  const v = lerValidade(o.validadeDias);
  if (!p.ok || !v.ok || o.itens.length === 0) return null;
  // Só o formato aqui; a faixa (até itens mais instalação) depende dos totais e a API confere de novo.
  const d = lerDesconto(o.desconto ?? "", "999999999999.99");
  if (!d.ok) return null;
  const itens: PedidoOrcamento["itens"] = [];
  for (const i of o.itens) {
    const l = lerMedidaCalc(i.larguraCm, "largura");
    const a = lerMedidaCalc(i.alturaCm, "altura");
    const q = lerQuantidadeCalc(i.quantidade);
    if (!l.ok || !a.ok || !q.ok || i.materialId === null) return null;
    const e = i.esquadria;
    if (i.tipo === "ESQUADRIA" && (!e || e.tipologiaId === null || e.linhaId === null || e.corId === null)) return null;
    if (faltaProduto(i)) return null;
    itens.push({
      ...(i.tipo === "VIDRO" && i.produto
        ? { produto: i.produto, modeloPeca: i.modeloPeca as string, folhas: i.folhas as number, corFerragem: i.corFerragem ?? COR_PADRAO }
        : {}),
      ...(i.idServidor !== undefined ? { id: i.idServidor } : {}),
      idLocal: i.idLocal,
      tipo: i.tipo,
      ...(i.tipo === "ESQUADRIA" && e ? { esquadria: { tipologiaId: e.tipologiaId as number, linhaId: e.linhaId as number, corId: e.corId as number } } : {}),
      materialId: i.materialId,
      larguraCm: l.valor,
      alturaCm: a.valor,
      quantidade: Number(q.valor),
    });
  }
  return {
    idLocal: o.idLocal,
    clienteId: o.clienteId,
    descricao: o.descricao.trim().replace(/\s+/g, " "),
    percentualInstalacao: p.valor,
    validadeDias: v.valor,
    desconto: d.valor,
    formaPagamento: formaValida(o.formaPagamento) ? o.formaPagamento : null,
    ...(o.solicitarNf !== undefined ? { solicitarNf: o.solicitarNf } : {}),
    itens,
  };
}

/** Rascunho cujo cliente ainda é um cadastro pendente do aparelho (id temporário negativo). */
export function clienteEhPendente(o: OrcamentoLocal): boolean {
  return o.clienteId !== null && o.clienteId < 0;
}

/** Corpo e identificação do cliente para a fila: cliente pendente vai por `clienteIdLocal`, sem id (FR-026). */
export function pedidoParaFila(o: OrcamentoLocal): { dados: PedidoOrcamento | (Omit<PedidoOrcamento, "clienteId"> & { clienteId: null }); clienteIdLocal?: string } | null {
  const p = pedidoDe(o);
  if (!p) return null;
  if (!clienteEhPendente(o)) return { dados: p };
  if (!o.clienteIdLocal) return null;
  return { dados: { ...p, clienteId: null }, clienteIdLocal: o.clienteIdLocal };
}
