import Decimal from "decimal.js";
import { lerDecimal } from "@/lib/decimal";

/** Decimal exato com arredondamento HALF_UP, igual ao `BigDecimal` com `RoundingMode.HALF_UP` da API. */
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type EntradaVidro = {
  /** Texto decimal com ponto, em cm, por exemplo "120.0". */
  larguraCm: string;
  alturaCm: string;
  /** Inteiro em texto, de 1 a 999. */
  quantidade: string;
  /** Texto decimal com ponto, por exemplo "380.00". */
  precoM2: string;
};

export type ResultadoVidro = {
  /** Área em m² com 4 casas. */
  area: string;
  /** Área para exibição, com 2 casas. */
  areaExibicao: string;
  /** Valor em R$ com 2 casas, calculado a partir da área de 4 casas. */
  valor: string;
};

function arredondar(v: Decimal, casas: number): string {
  return v.toDecimalPlaces(casas, Decimal.ROUND_HALF_UP).toFixed(casas);
}

/**
 * area = round4(L x A x Q / 10000); areaExibicao = round2(area); valor = round2(area x precoM2).
 * O valor usa a área de 4 casas, não a exibida (constituição, Princípio IV).
 */
export function calcularVidro(e: EntradaVidro): ResultadoVidro {
  const bruta = new D(e.larguraCm).times(new D(e.alturaCm)).times(new D(e.quantidade)).dividedBy(10000);
  const area = arredondar(bruta, 4);
  return {
    area,
    areaExibicao: arredondar(new D(area), 2),
    valor: arredondar(new D(area).times(new D(e.precoM2)), 2),
  };
}

export type ItemCalculado = {
  /** Área do item em m² com 4 casas. */
  area: string;
  /** Valor do item em R$ com 2 casas, já arredondado. */
  valor: string;
};

export type ResultadoOrcamento = {
  /** Soma das áreas dos itens, 4 casas. */
  areaTotal: string;
  /** Área total para exibição, 2 casas. */
  areaTotalExibicao: string;
  valorItens: string;
  instalacao: string;
  /** Desconto em R$ com 2 casas (HU-30); "0.00" quando não há. */
  desconto: string;
  total: string;
};

/**
 * Totais do orçamento (HU-11), idênticos aos da API: soma das áreas e dos valores dos itens (já arredondados),
 * instalação = round2(valorItens x percentual / 100) e total = valorItens + instalação - desconto, sem novo arredondamento.
 * O desconto (HU-30) já vem validado por `lerDesconto`; o padrão é "0.00".
 */
export function calcularOrcamento(itens: ItemCalculado[], percentual: string, desconto = "0.00"): ResultadoOrcamento {
  let area = new D(0);
  let valores = new D(0);
  for (const i of itens) {
    area = area.plus(new D(i.area));
    valores = valores.plus(new D(i.valor));
  }
  const areaTotal = arredondar(area, 4);
  const valorItens = arredondar(valores, 2);
  const instalacao = arredondar(valores.times(new D(percentual)).dividedBy(100), 2);
  return {
    areaTotal,
    areaTotalExibicao: arredondar(new D(areaTotal), 2),
    valorItens,
    instalacao,
    desconto: arredondar(new D(desconto), 2),
    total: arredondar(new D(valorItens).plus(new D(instalacao)).minus(new D(desconto)), 2),
  };
}

/** Área de 4 casas arredondada a 2 casas (HALF_UP) para exibir, por exemplo "2.2800" vira "2.28". */
export function areaParaExibicao(area4: string): string {
  return arredondar(new D(area4), 2);
}

export const MSG_DESCONTO = "O desconto deve ficar entre R$ 0,00 e o valor do orçamento.";

/** Valor do orçamento antes do desconto: itens mais instalação. */
export function subtotalOrcamento(valorItens: string, instalacao: string): string {
  return arredondar(new D(valorItens).plus(new D(instalacao)), 2);
}

/**
 * Lê o desconto digitado (HU-30, FR-007): vazio vale "0.00"; negativo, com mais de 2 casas ou maior que o subtotal
 * (itens mais instalação) é recusado. Igual ao subtotal é aceito (total zero).
 */
export function lerDesconto(texto: string, subtotal: string): { ok: true; valor: string } | { ok: false; mensagem: string } {
  const t = texto.trim();
  if (t === "") return { ok: true, valor: "0.00" };
  const r = lerDecimal(t, { casas: 2, pontoDecimal: true });
  if (!r.ok) return { ok: false, mensagem: MSG_DESCONTO };
  if (new D(r.valor).greaterThan(new D(subtotal))) return { ok: false, mensagem: MSG_DESCONTO };
  return { ok: true, valor: r.valor };
}
