import Decimal from "decimal.js";
import { listaDeCorte } from "@/lib/esquadria/listaCorte";
import { calcularVidro } from "./calculo";

/** Decimal exato com arredondamento HALF_UP, igual ao `BigDecimal` com `RoundingMode.HALF_UP` da API. */
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

/** Parâmetros já resolvidos de uma esquadria. Tudo vem do cadastro (linha e tipologia), nada é fixo aqui. */
export type ParametrosEsquadria = {
  folhas: number;
  meiaEsquadria: boolean;
  linhaNome: string;
  /** Texto decimal com ponto, em R$ por metro. */
  precoMetro: string;
  trespasseCm: string;
  descontoAlturaCm: string;
};

export type EntradaEsquadria = {
  larguraCm: string;
  alturaCm: string;
  /** Inteiro em texto, de 1 a 999. */
  quantidade: string;
  /** Preço por m² do vidro, texto com ponto. */
  precoM2Vidro: string;
  parametros: ParametrosEsquadria;
};

export type CorteCalculado = {
  ordem: number;
  peca: string;
  perfil: string;
  /** Quantidade total: por unidade vezes a quantidade do item. */
  quantidade: number;
  medidaCm: string;
  anguloGraus: 45 | 90;
};

export type ResultadoEsquadria = {
  ok: true;
  cortes: CorteCalculado[];
  /** Metros de perfil com 3 casas. */
  perfilTotalM: string;
  /** Metros de perfil para exibição, 2 casas. */
  perfilTotalExibicao: string;
  valorPerfil: string;
  /** Área do vão em m², 4 casas. */
  area: string;
  valorVidro: string;
  valorItem: string;
};

export type ErroEsquadria = { ok: false; mensagem: string };

type LinhaDoCadastro = { id: number; nome: string; precoMetro: string; trespasseCm: string; descontoAlturaCm: string };
type TipologiaDoCadastro = {
  folhas: number;
  meiaEsquadria: boolean | null;
  linhaAluminioId: number | null;
  trespasseCm: string | null;
  descontoAlturaCm: string | null;
};

/**
 * Precedência entre linha e tipologia (HU-12, FR-007): trespasse e desconto gravados na tipologia (tipologia própria)
 * valem só quando preenchidos e a linha escolhida é a linha da própria tipologia; em qualquer outro caso valem os da
 * linha. Folhas e meia esquadria vêm sempre da tipologia; o preço por metro, sempre da linha.
 */
export function resolverParametros(t: TipologiaDoCadastro, linha: LinhaDoCadastro): ParametrosEsquadria {
  const daTipologia =
    t.trespasseCm !== null && t.descontoAlturaCm !== null && t.linhaAluminioId !== null && t.linhaAluminioId === linha.id;
  return {
    folhas: t.folhas,
    meiaEsquadria: t.meiaEsquadria === true,
    linhaNome: linha.nome,
    precoMetro: linha.precoMetro,
    trespasseCm: daTipologia ? (t.trespasseCm as string) : linha.trespasseCm,
    descontoAlturaCm: daTipologia ? (t.descontoAlturaCm as string) : linha.descontoAlturaCm,
  };
}

/** "4.0" vira "4" e "4.50" vira "4,5": o desconto como aparece na mensagem. */
function textoDesconto(v: string): string {
  return new D(v).toString().replace(".", ",");
}

/**
 * Lista de corte, metros de perfil e valor da esquadria, com a mesma regra da API (HU-12, FR-009):
 * peças pela `listaDeCorte` da HU-09; metros = soma(quantidade x medida) / 100, exato com 3 casas;
 * valor do perfil = round2(metros x preço por metro); vidro pela área do vão (regra da HU-11);
 * valor do item = vidro + perfil. As medidas chegam já arredondadas a 1 casa.
 */
export function calcularEsquadria(e: EntradaEsquadria): ResultadoEsquadria | ErroEsquadria {
  const p = e.parametros;
  const linhas = listaDeCorte({
    larguraCm: e.larguraCm,
    alturaCm: e.alturaCm,
    folhas: p.folhas,
    trespasseCm: p.trespasseCm,
    descontoAlturaCm: p.descontoAlturaCm,
    meiaEsquadria: p.meiaEsquadria,
    quantidade: Number(e.quantidade),
  });
  if (linhas.some((l) => l.medida === null)) {
    return { ok: false, mensagem: `A altura deve ser maior que o desconto da linha (${textoDesconto(p.descontoAlturaCm)} cm).` };
  }
  const prefixo: Record<string, string> = {
    "Marco superior/inferior": "Marco",
    "Marco lateral": "Marco",
    "Folha travessa": "Travessa",
    "Folha montante": "Montante",
  };
  const cortes: CorteCalculado[] = linhas.map((l, i) => ({
    ordem: i + 1,
    peca: l.peca,
    perfil: `${prefixo[l.peca]} ${p.linhaNome}`,
    quantidade: l.quantidade,
    medidaCm: l.medida as string,
    anguloGraus: l.angulo.startsWith("45") ? 45 : 90,
  }));
  const somaCm = cortes.reduce((s, c) => s.plus(new D(c.medidaCm).times(c.quantidade)), new D(0));
  const metros = somaCm.dividedBy(100).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
  const valorPerfil = metros.times(new D(p.precoMetro)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const vidro = calcularVidro({ larguraCm: e.larguraCm, alturaCm: e.alturaCm, quantidade: e.quantidade, precoM2: e.precoM2Vidro });
  return {
    ok: true,
    cortes,
    perfilTotalM: metros.toFixed(3),
    perfilTotalExibicao: metros.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    valorPerfil: valorPerfil.toFixed(2),
    area: vidro.area,
    valorVidro: vidro.valor,
    valorItem: new D(vidro.valor).plus(valorPerfil).toFixed(2),
  };
}
