import { lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import { calcularOrcamento, calcularVidro, type ResultadoOrcamento } from "./calculo";
import { lerPercentual } from "./entrada";
import type { ItemLocal } from "./tipos";

export type ErrosItem = { largura?: string; altura?: string; quantidade?: string };

export type ItemResumo = {
  idLocal: string;
  erros: ErrosItem;
  /** Área com 4 casas e valor com 2 casas; nulos enquanto o item estiver incompleto. */
  area: string | null;
  valor: string | null;
  larguraCm: string | null;
  alturaCm: string | null;
};

export type Resumo = {
  itens: ItemResumo[];
  totais: ResultadoOrcamento;
  percentualValido: boolean;
  /** Todos os itens prontos e percentual válido: o orçamento pode ser enviado ao servidor. */
  completo: boolean;
};

/**
 * Valor de cada item e totais do orçamento, no aparelho e sem conexão (FR-004, FR-010).
 * `precoDe` devolve o preço por m² (texto com ponto) do material, ou nulo se não for conhecido.
 * Item incompleto ou sem preço não entra nos totais.
 */
export function montarResumo(
  itens: ItemLocal[],
  percentualTexto: string,
  precoDe: (materialId: number | null) => string | null,
): Resumo {
  const prontos: { area: string; valor: string }[] = [];
  const linhas = itens.map<ItemResumo>((it) => {
    const l = lerMedidaCalc(it.larguraCm, "largura");
    const a = lerMedidaCalc(it.alturaCm, "altura");
    const q = lerQuantidadeCalc(it.quantidade);
    const erros: ErrosItem = {};
    if (!l.ok) erros.largura = l.mensagem;
    if (!a.ok) erros.altura = a.mensagem;
    if (!q.ok) erros.quantidade = q.mensagem;
    const preco = precoDe(it.materialId);
    if (l.ok && a.ok && q.ok && preco !== null) {
      const r = calcularVidro({ larguraCm: l.valor, alturaCm: a.valor, quantidade: q.valor, precoM2: preco });
      prontos.push({ area: r.area, valor: r.valor });
      return { idLocal: it.idLocal, erros, area: r.area, valor: r.valor, larguraCm: l.valor, alturaCm: a.valor };
    }
    return {
      idLocal: it.idLocal,
      erros,
      area: null,
      valor: null,
      larguraCm: l.ok ? l.valor : null,
      alturaCm: a.ok ? a.valor : null,
    };
  });
  const p = lerPercentual(percentualTexto);
  return {
    itens: linhas,
    totais: calcularOrcamento(prontos, p.ok ? p.valor : "0.00"),
    percentualValido: p.ok,
    completo: p.ok && linhas.length > 0 && linhas.every((i) => i.valor !== null),
  };
}
