import { escalar, lerDecimal } from "@/lib/decimal";
import { MSG_LINHAS } from "@/lib/linhas/tipos";
import { MSG_TIPOLOGIAS, type CategoriaTipologia, type ModeloTipologia, type TipologiaDados } from "./tipos";

export type CampoTipologia = "nome" | "folhas" | "linhaAluminioId" | "trespasseCm" | "descontoAlturaCm";
export type ErrosTipologia = Partial<Record<CampoTipologia, string>>;

export type EntradaTipologia = {
  nome: string;
  categoria: CategoriaTipologia;
  folhas: number;
  modelo: ModeloTipologia;
  linhaId: number | null;
  /** Texto do campo, com vírgula. */
  trespasse: string;
  desconto: string;
  meiaEsquadria: boolean;
};

const MAX_MEDIDA = BigInt(999); // 99,9 cm em décimos

export type LeituraMedida = { ok: true; valor: string } | { ok: false; mensagem: string };

/** Trespasse ou desconto: de 0 a 99,9 cm com 1 casa, vírgula ou ponto, sem negativo. */
export function lerMedida(texto: string, vazio: string, negativo: string): LeituraMedida {
  const r = lerDecimal(texto, { casas: 1, pontoDecimal: true });
  if (!r.ok) return { ok: false, mensagem: r.motivo === "negativo" ? negativo : r.motivo === "casas" ? MSG_LINHAS.limite : vazio };
  if (escalar(r.valor, 1) > MAX_MEDIDA) return { ok: false, mensagem: MSG_LINHAS.limite };
  return { ok: true, valor: r.valor };
}

export const lerTrespasse = (t: string) => lerMedida(t, MSG_LINHAS.trespasseVazio, MSG_LINHAS.trespasseNegativo);
export const lerDesconto = (t: string) => lerMedida(t, MSG_LINHAS.descontoVazio, MSG_LINHAS.descontoNegativo);

/** Valida como a API (que valida de novo). Devolve os erros ou os dados prontos para enviar. */
export function validarTipologia(e: EntradaTipologia): { erros: ErrosTipologia; dados?: TipologiaDados } {
  const erros: ErrosTipologia = {};
  const nome = e.nome.trim();
  if (nome === "") erros.nome = MSG_TIPOLOGIAS.nome;
  else if (nome.length > 80) erros.nome = MSG_TIPOLOGIAS.nomeLongo;

  const dados: TipologiaDados = { nome, categoria: e.categoria, folhas: e.folhas, modelo: e.modelo };
  if (e.categoria === "ALUMINIO") {
    if (e.linhaId === null) erros.linhaAluminioId = MSG_TIPOLOGIAS.linha;
    const t = lerTrespasse(e.trespasse);
    const d = lerDesconto(e.desconto);
    if (!t.ok) erros.trespasseCm = t.mensagem;
    if (!d.ok) erros.descontoAlturaCm = d.mensagem;
    if (e.linhaId !== null && t.ok && d.ok) {
      dados.linhaAluminioId = e.linhaId;
      dados.trespasseCm = t.valor;
      dados.descontoAlturaCm = d.valor;
      dados.meiaEsquadria = e.meiaEsquadria;
    }
  }
  return Object.keys(erros).length > 0 ? { erros } : { erros, dados };
}
