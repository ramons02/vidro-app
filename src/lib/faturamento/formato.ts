import { formatarDecimal } from "@/lib/decimal";
import type { Faturamento } from "./tipos";
import { MSG_FAT } from "./tipos";

/** "43.2" vira "43,2%". */
export function percentualBr(p: string): string {
  return `${formatarDecimal(p, 1)}%`;
}

/** Largura da barra em porcentagem inteira, de 0 a 100, só para o desenho (o número exibido vem da API). */
export function larguraBarra(p: string): number {
  const n = Number(p);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export function textoAviso(f: Pick<Faturamento, "aviso">): string | null {
  if (f.aviso === "ULTRAPASSADO") return MSG_FAT.ultrapassado;
  if (f.aviso === "ATENCAO") return MSG_FAT.atencao;
  return null;
}
