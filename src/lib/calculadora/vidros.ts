import { listarMateriais, type Material } from "@/lib/materiais/api";
import { gravarItem, lerItem } from "@/lib/offline/db";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";

/**
 * Cópia local dos materiais para a calculadora funcionar sem conexão (FR-010).
 * Fica no armazém `materiais` da base local (IndexedDB, HU-22).
 */

type Copia = { materiais: Material[]; atualizadoEm: string };

export const MSG_VIDROS = {
  nenhum: "Nenhum tipo de vidro cadastrado. Cadastre em Materiais.",
  semLista: "Sem lista de vidros salva neste aparelho. Conecte-se uma vez para carregar.",
  falha: "Não foi possível carregar os vidros. Tente de novo.",
} as const;

export function lerCopia(): Copia | null {
  return lerItem<Copia>("materiais", "lista");
}

function gravarCopia(c: Copia) {
  gravarItem("materiais", "lista", c);
}

/** Vidros da calculadora: material ativo, categoria vidro e unidade m², em ordem alfabética. */
export function filtrarVidros(materiais: Material[]): Material[] {
  return ordenarPorNome(materiais.filter((m) => m.ativo && m.categoria === "VIDRO" && m.unidade === "M2"));
}

/** "2026-12-23T10:00:00.000Z" vira "23/12/2026", no fuso do aparelho. */
export function formatarDataLocal(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export type CargaVidros =
  | { estado: "ok"; vidros: Material[]; atualizadoEm: string; local: boolean }
  | { estado: "semLista" }
  | { estado: "sessao" }
  | { estado: "falha" };

/** Vidros da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. */
export async function carregarVidros(): Promise<CargaVidros> {
  const copia = lerCopia();
  const daCopia = (): CargaVidros =>
    copia ? { estado: "ok", vidros: filtrarVidros(copia.materiais), atualizadoEm: copia.atualizadoEm, local: true } : { estado: "semLista" };
  if (!navigator.onLine) return daCopia();
  const r = await listarMateriais();
  if (r.ok) {
    const nova: Copia = { materiais: r.dados ?? [], atualizadoEm: new Date().toISOString() };
    gravarCopia(nova);
    return { estado: "ok", vidros: filtrarVidros(nova.materiais), atualizadoEm: nova.atualizadoEm, local: false };
  }
  if (r.tipo === "sessao") return { estado: "sessao" };
  if (copia) return daCopia();
  return r.tipo === "rede" ? { estado: "semLista" } : { estado: "falha" };
}
