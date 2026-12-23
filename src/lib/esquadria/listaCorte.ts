import Decimal from "decimal.js";

/** Decimal exato com arredondamento HALF_UP, o mesmo critério do cálculo do orçamento de esquadria. */
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export const MSG_DESCONTO_MAIOR = "Desconto igual ou maior que o vão de exemplo.";

export type EntradaListaCorte = {
  /** Texto decimal com ponto, em cm. */
  larguraCm: string;
  alturaCm: string;
  /** Número de folhas, inteiro de 1 a 8. */
  folhas: number;
  trespasseCm: string;
  descontoAlturaCm: string;
  meiaEsquadria: boolean;
  /** Quantidade de peças do vão, inteiro. */
  quantidade: number;
};

export type LinhaCorte = {
  peca: string;
  quantidade: number;
  /** Medida em cm com 1 casa e ponto; nula quando não há medida válida. */
  medida: string | null;
  angulo: string;
  aviso?: string;
};

function round1(v: Decimal): string {
  return v.toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1);
}

/**
 * Lista de corte de uma esquadria: marco superior e inferior, marco lateral, folha travessa e folha montante.
 * travessa = round1(L / n + T), com a divisão em escala 6 (HALF_UP), como na API; montante = round1(A - D); o marco usa L e A sem desconto.
 * Todos os valores vêm da entrada (linha e tipologia); nada é fixo aqui. Reaproveitada pelo orçamento de esquadria (HU-12).
 */
export function listaDeCorte(e: EntradaListaCorte): LinhaCorte[] {
  const largura = new D(e.larguraCm);
  const altura = new D(e.alturaCm);
  const n = e.folhas;
  const q = e.quantidade;
  const anguloMarco = e.meiaEsquadria ? "45° / 45°" : "90° / 90°";
  const anguloFolha = "90° / 90°";
  const montante = altura.minus(new D(e.descontoAlturaCm));
  const montanteValido = montante.greaterThan(0);

  return [
    { peca: "Marco superior/inferior", quantidade: 2 * q, medida: round1(largura), angulo: anguloMarco, aviso: undefined },
    { peca: "Marco lateral", quantidade: 2 * q, medida: round1(altura), angulo: anguloMarco, aviso: undefined },
    {
      peca: "Folha travessa",
      quantidade: 2 * n * q,
      medida: round1(largura.dividedBy(n).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).plus(new D(e.trespasseCm))),
      angulo: anguloFolha,
      aviso: undefined,
    },
    {
      peca: "Folha montante",
      quantidade: 2 * n * q,
      medida: montanteValido ? round1(montante) : null,
      angulo: anguloFolha,
      aviso: montanteValido ? undefined : MSG_DESCONTO_MAIOR,
    },
  ];
}
