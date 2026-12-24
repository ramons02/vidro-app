import { escalar, lerDecimal } from "@/lib/decimal";
import { MSG_CORTE, type ParametrosCorte } from "./tipos";

export type ErrosParametros = Partial<Record<"barra" | "serra", string>>;

const ZERO = BigInt(0);
const MAX_BARRA = BigInt(12000); // 1.200 cm em décimos
const MAX_SERRA = BigInt(10); // 1 cm em décimos

/** Valida como a API (que valida de novo): barra maior que zero até 1.200 cm; perda de serra de 0 a 1 cm, 1 casa. */
export function validarParametros(barra: string, serra: string): { erros: ErrosParametros; dados?: ParametrosCorte } {
  const erros: ErrosParametros = {};
  const b = lerDecimal(barra, { casas: 1, pontoDecimal: true });
  const s = lerDecimal(serra, { casas: 1, pontoDecimal: true });
  if (!b.ok || escalar(b.valor, 1) <= ZERO || escalar(b.valor, 1) > MAX_BARRA) erros.barra = MSG_CORTE.barra;
  if (!s.ok || escalar(s.valor, 1) > MAX_SERRA) erros.serra = MSG_CORTE.perdaSerra;
  if (!b.ok || !s.ok || erros.barra || erros.serra) return { erros };
  return { erros, dados: { comprimentoBarraCm: b.valor, perdaSerraCm: s.valor } };
}
