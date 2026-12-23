/**
 * Valores decimais como texto, nunca como número de ponto flutuante.
 * A API troca texto com ponto ("1850.00"); a tela exibe com vírgula ("1.850,00").
 */

function agruparMilhar(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "1850.5" vira "1.850,50". Texto que não é decimal volta como veio. */
export function formatarDecimal(valor: string, casas: number): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(valor.trim());
  if (!m) return valor;
  const frac = (m[2] ?? "").padEnd(casas, "0").slice(0, casas);
  const inteiro = agruparMilhar(String(BigInt(m[1])));
  return casas > 0 ? `${inteiro},${frac}` : inteiro;
}

/** "1850.00" vira "R$ 1.850,00". */
export function formatarMoeda(valor: string): string {
  const f = formatarDecimal(valor, 2);
  return f === valor ? valor : `R$ ${f}`;
}

export type LeituraDecimal =
  | { ok: true; valor: string }
  | { ok: false; motivo: "vazio" | "formato" | "casas" | "negativo" };

/**
 * Lê um decimal digitado em pt-BR e devolve texto com ponto e exatamente `casas` casas ("1234,5" com 2 casas vira "1234.50").
 * Vírgula é o separador decimal; ponto de milhar é opcional ("1.234,56"). Com `pontoDecimal`, um ponto sozinho é o separador decimal.
 * Mais casas que o permitido é recusado, nunca arredondado.
 */
export function lerDecimal(
  entrada: string,
  opcoes: { casas: number; pontoDecimal?: boolean },
): LeituraDecimal {
  let s = entrada.trim();
  if (s === "") return { ok: false, motivo: "vazio" };
  const negativo = s.startsWith("-");
  if (negativo) s = s.slice(1).trim();
  const comVirgula = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(s);
  const soPonto = opcoes.pontoDecimal && !s.includes(",") ? /^(\d+)(?:\.(\d+))?$/.exec(s) : null;
  const m = soPonto ?? comVirgula;
  if (!m) return { ok: false, motivo: "formato" };
  const frac = m[2] ?? "";
  if (frac.length > opcoes.casas) return { ok: false, motivo: "casas" };
  const inteiro = String(BigInt(m[1].replace(/\./g, "")));
  const valor = opcoes.casas > 0 ? `${inteiro}.${frac.padEnd(opcoes.casas, "0")}` : inteiro;
  if (negativo) return { ok: false, motivo: "negativo" };
  return { ok: true, valor };
}

/** Valor em texto na escala inteira (centavos para 2 casas), para comparar sem ponto flutuante. */
export function escalar(valor: string, casas: number): bigint {
  const [i, f = ""] = valor.split(".");
  return BigInt(i + f.padEnd(casas, "0").slice(0, casas));
}

/** "380.00" vira "380,00", o texto do campo de edição. */
export function paraCampo(valor: string): string {
  return valor.replace(".", ",");
}

/**
 * Filtra o que se digita num campo decimal: só dígitos, um separador (vírgula ou ponto) e sinal de menos no início,
 * com no máximo `casas` casas depois do separador. O que passa disso simplesmente não entra no campo.
 */
export function limitarEntradaDecimal(texto: string, casas: number): string {
  let s = texto.replace(/[^\d.,-]/g, "");
  const negativo = s.startsWith("-");
  s = s.replace(/-/g, "");
  const i = s.search(/[.,]/);
  if (i >= 0) {
    const frac = s.slice(i + 1).replace(/[.,]/g, "").slice(0, casas);
    s = `${s.slice(0, i)}${casas > 0 ? s[i] + frac : ""}`;
  }
  return negativo ? `-${s}` : s;
}
