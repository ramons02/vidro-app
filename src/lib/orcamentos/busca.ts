import { normalizarBusca } from "@/lib/clientes/normalizarBusca";
import type { FiltroStatus } from "./api";
import type { ResumoOrcamento } from "./tipos";

/** "148", "0148" e "#0148" viram 148; qualquer outro texto não é número. */
export function numeroDaBusca(termo: string): number | null {
  const t = termo.trim().replace(/^#/, "");
  return /^\d+$/.test(t) ? Number(t) : null;
}

/** Mesma regra da API: parte do nome do cliente sem caixa nem acento, ou o número. */
export function combinaBusca(r: Pick<ResumoOrcamento, "clienteNome" | "numero">, busca: string): boolean {
  const termo = normalizarBusca(busca);
  if (!termo) return true;
  if (normalizarBusca(r.clienteNome).includes(termo)) return true;
  const n = numeroDaBusca(termo);
  return n !== null && r.numero === n;
}

/** Filtro de status e busca sobre a lista guardada no aparelho (uso offline). */
export function filtrarLista(itens: ResumoOrcamento[], status: FiltroStatus, busca: string): ResumoOrcamento[] {
  return itens.filter((r) => (status === "TODOS" || r.status === status) && combinaBusca(r, busca));
}
