import { formatarDecimal, formatarMoeda } from "@/lib/decimal";

/** "1234.5" vira "R$ 1.234,50", sem ponto flutuante. */
export function moedaCompra(valor: string): string {
  return formatarMoeda(valor);
}

/** barra, un e kit saem inteiros ("1.200"); m² sai com vírgula e 2 casas ("7,50"). A API já entrega o valor arredondado. */
export function quantidadeCompra(valor: string, unidade: string): string {
  const inteira = unidade === "barra" || unidade === "un" || unidade === "kit";
  return formatarDecimal(valor, inteira ? 0 : 2);
}
