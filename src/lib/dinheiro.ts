import { escalar, formatarMoeda, lerDecimal, paraCampo } from "@/lib/decimal";

export const MSG_PRECO = {
  vazio: "Informe o preço.",
  formato: "Informe o preço com vírgula e até 2 casas decimais.",
  faixa: "O preço deve ser de R$ 0,01 até R$ 999.999,99.",
} as const;

export type LeituraPreco = { ok: true; valor: string } | { ok: false; mensagem: string };

const MINIMO = BigInt(1); // R$ 0,01 em centavos
const MAXIMO = BigInt(99999999); // R$ 999.999,99 em centavos

/** Lê o preço digitado: vírgula decimal, milhar opcional, até 2 casas, de 0,01 a 999.999,99. Devolve "1234.56". */
export function parsePreco(entrada: string): LeituraPreco {
  if (!/\d/.test(entrada)) return { ok: false, mensagem: MSG_PRECO.vazio };
  const r = lerDecimal(entrada, { casas: 2 });
  if (!r.ok) {
    return { ok: false, mensagem: r.motivo === "negativo" ? MSG_PRECO.faixa : MSG_PRECO.formato };
  }
  const centavos = escalar(r.valor, 2);
  if (centavos < MINIMO || centavos > MAXIMO) return { ok: false, mensagem: MSG_PRECO.faixa };
  return { ok: true, valor: r.valor };
}

/** "1234.56" vira "R$ 1.234,56". */
export function formatarPreco(valor: string): string {
  return formatarMoeda(valor);
}

/** "1234.56" vira "1234,56" para o campo de edição. */
export function precoParaCampo(valor: string): string {
  return paraCampo(valor);
}
