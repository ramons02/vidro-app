import { escalar, formatarDecimal, lerDecimal } from "@/lib/decimal";

export const MSG_QUANTIDADE = {
  maiorQueZero: "Informe uma quantidade maior que zero.",
  inteira: "Esta unidade aceita apenas quantidades inteiras.",
  casas: "Use até 3 casas decimais.",
  minimo: "Informe um mínimo válido.",
} as const;

export type LeituraQuantidade = { ok: true; valor: string } | { ok: false; mensagem: string };

/** Só o m² aceita fração (até 3 casas); un, kit e barra são inteiros (FR-005). */
export function unidadeInteira(unidade: string): boolean {
  return unidade !== "m²" && unidade !== "m2";
}

/**
 * Lê a quantidade digitada (vírgula decimal) como texto com ponto, sem passar por número de ponto flutuante.
 * Com `minimo`, o zero é aceito e a mensagem de formato é a do mínimo.
 */
export function lerQuantidade(entrada: string, unidade: string, opcoes: { minimo?: boolean } = {}): LeituraQuantidade {
  const invalido = opcoes.minimo ? MSG_QUANTIDADE.minimo : MSG_QUANTIDADE.maiorQueZero;
  const r = lerDecimal(entrada, { casas: 3 });
  if (!r.ok) {
    return { ok: false, mensagem: r.motivo === "casas" ? MSG_QUANTIDADE.casas : invalido };
  }
  const [inteiro, frac = ""] = r.valor.split(".");
  const fracao = frac.replace(/0+$/, "");
  if (unidadeInteira(unidade) && fracao !== "") return { ok: false, mensagem: MSG_QUANTIDADE.inteira };
  if (!opcoes.minimo && escalar(r.valor, 3) === BigInt(0)) return { ok: false, mensagem: invalido };
  return { ok: true, valor: fracao === "" ? inteiro : `${inteiro}.${fracao}` };
}

/** "12.500" em m² vira "12,5 m²"; "4.000" em barra vira "4 barra". */
export function formatarQuantidade(valor: string, unidade: string): string {
  return `${formatarNumero(valor, unidade)} ${unidade}`;
}

function formatarNumero(valor: string, unidade: string): string {
  if (unidadeInteira(unidade)) return formatarDecimal(valor, 0);
  const f = formatarDecimal(valor, 3);
  return f.includes(",") ? f.replace(/,?0+$/, "") : f;
}

/** Texto do campo de edição: "6.000" em barra vira "6"; "2.500" em m² vira "2,5". */
export function quantidadeParaCampo(valor: string, unidade: string): string {
  return formatarNumero(valor, unidade).replace(/\./g, "");
}
