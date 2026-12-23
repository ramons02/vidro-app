import { lerDecimal, escalar } from "@/lib/decimal";
import { MSG_TEMPERA, type ItemDados, type Lapidacao } from "./tipos";

export type EntradaItem = { lapidacao: Lapidacao; furos: string; diametro: string; observacao: string };
export type ErrosItem = Partial<Record<"furos" | "diametro" | "observacao", string>>;

const MAX_DIAMETRO = BigInt(9999); // 999,9 mm em décimos

/** Valida como a API (que valida de novo): furos de 0 a 50, diâmetro obrigatório com furos, observação até 200. */
export function validarItem(e: EntradaItem): { erros: ErrosItem; dados?: ItemDados } {
  const erros: ErrosItem = {};
  const txt = e.furos.trim();
  const furos = /^\d{1,3}$/.test(txt) ? Number(txt) : -1;
  if (furos < 0 || furos > 50) erros.furos = MSG_TEMPERA.furos;
  let diametro: string | null = null;
  if (furos > 0) {
    const d = lerDecimal(e.diametro, { casas: 1, pontoDecimal: true });
    if (!d.ok) erros.diametro = d.motivo === "vazio" ? MSG_TEMPERA.diametro : MSG_TEMPERA.diametroInvalido;
    else if (escalar(d.valor, 1) <= BigInt(0) || escalar(d.valor, 1) > MAX_DIAMETRO) erros.diametro = MSG_TEMPERA.diametroInvalido;
    else diametro = d.valor;
  }
  if (e.observacao.length > 200) erros.observacao = MSG_TEMPERA.observacao;
  if (Object.keys(erros).length > 0) return { erros };
  const obs = e.observacao.trim();
  return { erros, dados: { lapidacao: e.lapidacao, furosQuantidade: furos, furoDiametroMm: diametro, observacao: obs === "" ? null : obs } };
}
