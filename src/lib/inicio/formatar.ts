import { horaBr } from "@/lib/agenda/rotulos";

const FUSO = "America/Sao_Paulo";

type Partes = { ano: string; mes: string; dia: string; hora: string; minuto: string; semana: string };

function partes(d: Date): Partes {
  const p = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const semana = g("weekday").replace(/\.$/, "");
  return { ano: g("year"), mes: g("month"), dia: g("day"), hora: g("hour"), minuto: g("minute"), semana: semana.charAt(0).toUpperCase() + semana.slice(1) };
}

function diaCivil(p: Partes): number {
  return Date.UTC(Number(p.ano), Number(p.mes) - 1, Number(p.dia)) / 86_400_000;
}

/** Primeiro nome para a saudação; nome vazio devolve texto vazio (FR-001). */
export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

/** "Hoje, 14:00", "Amanhã, 08:30" ou "Sex, 25/12/2026, 10:00", no fuso America/Sao_Paulo (FR-007). */
export function quandoCompromisso(dataHora: string, agora: Date = new Date()): string {
  const d = new Date(dataHora);
  if (Number.isNaN(d.getTime())) return dataHora;
  const alvo = partes(d);
  const hora = horaBr(`${alvo.hora}:${alvo.minuto}`);
  const dif = diaCivil(alvo) - diaCivil(partes(agora));
  if (dif === 0) return `Hoje, ${hora}`;
  if (dif === 1) return `Amanhã, ${hora}`;
  return `${alvo.semana}, ${alvo.dia}/${alvo.mes}/${alvo.ano}, ${hora}`;
}

/** "23/12/2026 às 10:15" no fuso America/Sao_Paulo (FR-012). */
export function atualizadoEm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = partes(d);
  return `${p.dia}/${p.mes}/${p.ano} às ${p.hora}:${p.minuto}`;
}

/** Texto do valor com mais de 13 caracteres: o indicador reduz a fonte para caber (caso de borda). */
export function valorLongo(texto: string): boolean {
  return texto.length > 13;
}
