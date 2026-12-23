import Decimal from "decimal.js";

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
