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
