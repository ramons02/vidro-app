import { escalar, lerDecimal, limitarEntradaDecimal } from "@/lib/decimal";
import { MSG_LINHAS, type LinhaDados } from "@/lib/linhas/tipos";

export type CampoLinha =
  | "nome"
  | "precoMetro"
  | "trespasseCm"
  | "descontoAlturaCm"
  | "descontoVidroLarguraCm"
  | "descontoVidroAlturaCm";
export type EntradaLinha = Record<CampoLinha, string>;
export type ErrosLinha = Partial<Record<CampoLinha, string>>;

const MAX_PRECO = BigInt(9999999); // 99.999,99 em centavos
const MAX_MEDIDA = BigInt(999); // 99,9 cm em décimos

export const CASAS: Record<Exclude<CampoLinha, "nome">, number> = {
  precoMetro: 2,
  trespasseCm: 1,
  descontoAlturaCm: 1,
  descontoVidroLarguraCm: 1,
  descontoVidroAlturaCm: 1,
};

/** Folgas de vidro (HU-16): opcionais, não negativas, uma casa decimal. Vazio vale "ainda não informado". */
function vidro(entrada: string, campo: "descontoVidroLarguraCm" | "descontoVidroAlturaCm", erros: ErrosLinha): string {
  if (entrada.trim() === "") return "";
  const r = lerDecimal(entrada, { casas: 1, pontoDecimal: true });
  if (!r.ok) {
    erros[campo] = r.motivo === "negativo" ? MSG_LINHAS.descontoVidroNegativo : MSG_LINHAS.limite;
    return "";
  }
  if (escalar(r.valor, 1) > MAX_MEDIDA) {
    erros[campo] = MSG_LINHAS.limite;
    return "";
  }
  return r.valor;
}

export { limitarEntradaDecimal };

/** Valida os quatro campos como a API (que valida de novo). Devolve os erros ou os valores em texto decimal com ponto. */
export function validarLinha(e: EntradaLinha): { erros: ErrosLinha; dados?: LinhaDados } {
  const erros: ErrosLinha = {};
  if (e.nome.trim() === "") erros.nome = MSG_LINHAS.nome;

  let preco = "";
  const p = lerDecimal(e.precoMetro, { casas: 2, pontoDecimal: true });
  if (!p.ok) erros.precoMetro = p.motivo === "casas" ? MSG_LINHAS.limite : MSG_LINHAS.preco;
  else if (escalar(p.valor, 2) <= BigInt(0)) erros.precoMetro = MSG_LINHAS.preco;
  else if (escalar(p.valor, 2) > MAX_PRECO) erros.precoMetro = MSG_LINHAS.limite;
  else preco = p.valor;

  const medida = (campo: "trespasseCm" | "descontoAlturaCm", vazio: string, negativo: string) => {
    const r = lerDecimal(e[campo], { casas: 1, pontoDecimal: true });
    if (!r.ok) {
      erros[campo] = r.motivo === "negativo" ? negativo : r.motivo === "casas" ? MSG_LINHAS.limite : vazio;
      return "";
    }
    if (escalar(r.valor, 1) > MAX_MEDIDA) {
      erros[campo] = MSG_LINHAS.limite;
      return "";
    }
    return r.valor;
  };
  const trespasse = medida("trespasseCm", MSG_LINHAS.trespasseVazio, MSG_LINHAS.trespasseNegativo);
  const desconto = medida("descontoAlturaCm", MSG_LINHAS.descontoVazio, MSG_LINHAS.descontoNegativo);

  const vidroLargura = vidro(e.descontoVidroLarguraCm, "descontoVidroLarguraCm", erros);
  const vidroAltura = vidro(e.descontoVidroAlturaCm, "descontoVidroAlturaCm", erros);

  if (Object.keys(erros).length > 0) return { erros };
  const dados: LinhaDados = { nome: e.nome, precoMetro: preco, trespasseCm: trespasse, descontoAlturaCm: desconto };
  if (vidroLargura !== "") dados.descontoVidroLarguraCm = vidroLargura;
  if (vidroAltura !== "") dados.descontoVidroAlturaCm = vidroAltura;
  return { erros, dados };
}
