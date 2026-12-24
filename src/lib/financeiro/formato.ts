import { formatarDecimal, lerDecimal } from "@/lib/decimal";
import { MSG_FIN } from "./tipos";

/** Exibição apenas: os valores chegam prontos da API como texto decimal com ponto. */

/** "1850.50" vira "R$ 1.850,50"; "-150.00" vira "-R$ 150,00". */
export function moeda(valor: string): string {
  const v = valor.trim();
  if (v.startsWith("-")) return `-R$ ${formatarDecimal(v.slice(1), 2)}`;
  return `R$ ${formatarDecimal(v.replace(/^\+/, ""), 2)}`;
}

/** Como `moeda`, com "+" nos valores positivos (lucro por obra). */
export function moedaComSinal(valor: string): string {
  const v = valor.trim();
  const zero = /^-?0+(\.0+)?$/.test(v);
  return v.startsWith("-") || zero ? moeda(v) : `+${moeda(v)}`;
}

/** Negativo se o texto decimal começa com "-" e não é zero. */
export function ehNegativo(valor: string): boolean {
  const v = valor.trim();
  return v.startsWith("-") && !/^-0+(\.0+)?$/.test(v);
}

/** "43.0" vira "43,0%"; "-12.5" vira "-12,5%"; ausente vira "-". */
export function margem(valor: string | null): string {
  if (valor === null || valor === "") return "-";
  const v = valor.trim();
  return v.startsWith("-") ? `-${formatarDecimal(v.slice(1), 1)}%` : `${formatarDecimal(v, 1)}%`;
}

/** "2026-12-23" vira "23/12/2026". */
export function dataBr(iso: string | null): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-12" vira "Dez/2026". */
export function mesBr(mes: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) return mes;
  return `${MESES[Number(m[2]) - 1] ?? m[2]}/${m[1]}`;
}

/** Data de hoje em America/Sao_Paulo, AAAA-MM-DD. */
export function hojeSaoPaulo(agora: Date = new Date()): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(agora);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}`;
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function utc(texto: string): Date {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export type ChavePeriodo = "ESTE_MES" | "MES_ANTERIOR" | "ULTIMOS_90" | "ANO_ATUAL";

export const PERIODOS: { chave: ChavePeriodo; rotulo: string }[] = [
  { chave: "ESTE_MES", rotulo: "Este mês" },
  { chave: "MES_ANTERIOR", rotulo: "Mês anterior" },
  { chave: "ULTIMOS_90", rotulo: "Últimos 90 dias" },
  { chave: "ANO_ATUAL", rotulo: "Ano atual" },
];

/** Datas de início e fim do período escolhido, a partir de "hoje" (AAAA-MM-DD). */
export function intervalo(chave: ChavePeriodo, hoje: string): { de: string; ate: string } {
  const h = utc(hoje);
  const a = h.getUTCFullYear();
  const m = h.getUTCMonth();
  if (chave === "ESTE_MES") return { de: iso(new Date(Date.UTC(a, m, 1))), ate: iso(new Date(Date.UTC(a, m + 1, 0))) };
  if (chave === "MES_ANTERIOR") return { de: iso(new Date(Date.UTC(a, m - 1, 1))), ate: iso(new Date(Date.UTC(a, m, 0))) };
  if (chave === "ULTIMOS_90") return { de: iso(new Date(h.getTime() - 89 * 86_400_000)), ate: hoje };
  return { de: `${a}-01-01`, ate: `${a}-12-31` };
}

const VALOR_MAXIMO = BigInt(9999999999); // 99.999.999,99 em centavos

export type LeituraValor = { ok: true; valor: string } | { ok: false; mensagem: string };

/** Valor digitado ("1.850,50") para texto com ponto ("1850.50"); maior que zero, até 99.999.999,99 e 2 casas. */
export function lerValor(entrada: string): LeituraValor {
  const r = lerDecimal(entrada, { casas: 2 });
  if (!r.ok) return { ok: false, mensagem: MSG_FIN.valor };
  const [i, f] = r.valor.split(".");
  const centavos = BigInt(i + f);
  if (centavos <= BigInt(0) || centavos > VALOR_MAXIMO) return { ok: false, mensagem: MSG_FIN.valor };
  return { ok: true, valor: r.valor };
}
