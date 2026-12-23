import { dataBr } from "@/lib/financeiro/formato";
import type { Agendamento, TipoAgendamento } from "./tipos";

export const ROTULO_TIPO: Record<TipoAgendamento, string> = {
  MEDICAO: "Medição",
  INSTALACAO: "Instalação",
};

/** "Hoje" e "Amanhã" no lugar da data (FR-007); nos demais dias, dd/mm/aaaa. Texto puro, sem Date ingênuo. */
export function rotuloData(a: Pick<Agendamento, "data" | "rotuloDia">): string {
  if (a.rotuloDia === "HOJE") return "Hoje";
  if (a.rotuloDia === "AMANHA") return "Amanhã";
  return dataBr(a.data);
}

/** "14:00:00" ou "14:00" vira "14:00". */
export function horaBr(hora: string): string {
  const m = /^(\d{2}):(\d{2})/.exec(hora);
  return m ? `${m[1]}:${m[2]}` : hora;
}

/** "Hoje, 14:00", "Amanhã, 08:30" ou "26/12/2026, 10:00". */
export function quando(a: Pick<Agendamento, "data" | "hora" | "rotuloDia">): string {
  return `${rotuloData(a)}, ${horaBr(a.hora)}`;
}

/** Hora digitada no formato 24 horas, HH:mm. */
export function horaValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}
