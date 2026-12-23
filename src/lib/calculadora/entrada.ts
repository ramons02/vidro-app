import Decimal from "decimal.js";
import { lerDecimal } from "@/lib/decimal";

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export const MSG_CALC = {
  largura: "Informe a largura.",
  altura: "Informe a altura.",
  quantidade: "Informe a quantidade.",
  larguraMax: "A largura deve ser de até 1.000,0 cm.",
  alturaMax: "A altura deve ser de até 1.000,0 cm.",
  vazio: "Preencha as medidas para ver o resultado.",
} as const;

export type LeituraCalc = { ok: true; valor: string } | { ok: false; mensagem: string };

const MINIMO = new D("0.1");
const MAXIMO = new D("1000.0");

/** Arredonda o texto digitado a 1 casa (HALF_UP). Devolve nulo se não for um decimal não negativo. */
function arredondar1(texto: string): Decimal | null {
  const r = lerDecimal(texto, { casas: 12, pontoDecimal: true });
  if (!r.ok) return null;
  return new D(r.valor).toDecimalPlaces(1, Decimal.ROUND_HALF_UP);
}

/** Largura ou altura em cm: vírgula ou ponto, arredondada a 1 casa, de 0,1 a 1.000,0. Devolve "120.5". */
export function lerMedidaCalc(texto: string, campo: "largura" | "altura"): LeituraCalc {
  const v = arredondar1(texto);
  if (v === null || v.lessThan(MINIMO)) return { ok: false, mensagem: campo === "largura" ? MSG_CALC.largura : MSG_CALC.altura };
  if (v.greaterThan(MAXIMO)) return { ok: false, mensagem: campo === "largura" ? MSG_CALC.larguraMax : MSG_CALC.alturaMax };
  return { ok: true, valor: v.toFixed(1) };
}

/** Texto do campo ao sair dele: o valor arredondado a 1 casa, com vírgula. Texto inválido volta como veio. */
export function arredondarCampoMedida(texto: string): string {
  const v = arredondar1(texto);
  return v === null ? texto : v.toFixed(1).replace(".", ",");
}

/** Quantidade inteira de 1 a 999. */
export function lerQuantidadeCalc(texto: string): LeituraCalc {
  const t = texto.trim();
  if (!/^\d+$/.test(t)) return { ok: false, mensagem: MSG_CALC.quantidade };
  const v = new D(t);
  if (v.lessThan(1) || v.greaterThan(999)) return { ok: false, mensagem: MSG_CALC.quantidade };
  return { ok: true, valor: v.toFixed(0) };
}
