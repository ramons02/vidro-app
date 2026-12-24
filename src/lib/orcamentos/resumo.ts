import { lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import { calcularOrcamento, calcularVidro, lerDesconto, subtotalOrcamento, type ResultadoOrcamento } from "./calculo";
import { calcularEsquadria, resolverParametros, type ResultadoEsquadria } from "./calculoEsquadria";
import { lerPercentual } from "./entrada";
import { MSG_PARAMETROS, type Parametros } from "./parametros";
import type { ItemLocal } from "./tipos";

export type ErrosItem = { largura?: string; altura?: string; quantidade?: string };

/** Avisos da esquadria: tipologia, linha, cor ou vão que impedem o cálculo (HU-12). */
export type AvisosEsquadria = { bloco?: string; tipologia?: string; linha?: string; cor?: string; vao?: string };

export type ItemResumo = {
  idLocal: string;
  erros: ErrosItem;
  /** Lista de corte, metros e valores da esquadria; nulo em vidro ou enquanto não for possível calcular. */
  esquadria: ResultadoEsquadria | null;
  avisos: AvisosEsquadria;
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
  /** Mensagem quando o desconto digitado está fora da faixa (HU-30); nulo quando vale. */
  descontoErro: string | null;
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
  parametros: Parametros | null = null,
  descontoTexto = "",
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
    if (it.tipo === "ESQUADRIA") {
      const vazio = { idLocal: it.idLocal, erros, area: null, valor: null, esquadria: null, larguraCm: l.ok ? l.valor : null, alturaCm: a.ok ? a.valor : null };
      const e = it.esquadria;
      if (!e || e.tipologiaId === null || e.linhaId === null || e.corId === null) {
        return { ...vazio, avisos: { bloco: MSG_PARAMETROS.bloco } };
      }
      if (!parametros) return { ...vazio, avisos: {} };
      const tipologia = parametros.tipologias.find((t) => t.id === e.tipologiaId);
      const linha = parametros.linhas.find((x) => x.id === e.linhaId && x.ativo);
      const cor = parametros.cores.find((x) => x.id === e.corId);
      const avisos: AvisosEsquadria = {};
      if (!tipologia) avisos.tipologia = MSG_PARAMETROS.tipologiaInvalida;
      if (!linha) avisos.linha = MSG_PARAMETROS.linhaInativa;
      if (!cor && !parametros.semCores) avisos.cor = MSG_PARAMETROS.corInvalida;
      if (!(l.ok && a.ok && q.ok && preco !== null && tipologia && linha)) return { ...vazio, avisos };
      const r = calcularEsquadria({
        larguraCm: l.valor,
        alturaCm: a.valor,
        quantidade: q.valor,
        precoM2Vidro: preco,
        parametros: resolverParametros(tipologia, linha),
      });
      if (!r.ok) return { ...vazio, avisos: { ...avisos, vao: r.mensagem } };
      prontos.push({ area: r.area, valor: r.valorItem });
      return { ...vazio, avisos, esquadria: r, area: r.area, valor: r.valorItem };
    }
    if (l.ok && a.ok && q.ok && preco !== null) {
      const r = calcularVidro({ larguraCm: l.valor, alturaCm: a.valor, quantidade: q.valor, precoM2: preco });
      prontos.push({ area: r.area, valor: r.valor });
      return { idLocal: it.idLocal, erros, avisos: {}, esquadria: null, area: r.area, valor: r.valor, larguraCm: l.valor, alturaCm: a.valor };
    }
    return {
      idLocal: it.idLocal,
      erros,
      avisos: {},
      esquadria: null,
      area: null,
      valor: null,
      larguraCm: l.ok ? l.valor : null,
      alturaCm: a.ok ? a.valor : null,
    };
  });
  const p = lerPercentual(percentualTexto);
  const percentual = p.ok ? p.valor : "0.00";
  const semDesconto = calcularOrcamento(prontos, percentual);
  const d = lerDesconto(descontoTexto, subtotalOrcamento(semDesconto.valorItens, semDesconto.instalacao));
  return {
    itens: linhas,
    totais: d.ok ? calcularOrcamento(prontos, percentual, d.valor) : semDesconto,
    percentualValido: p.ok,
    descontoErro: d.ok ? null : d.mensagem,
    completo: p.ok && d.ok && linhas.length > 0 && linhas.every((i) => i.valor !== null),
  };
}
