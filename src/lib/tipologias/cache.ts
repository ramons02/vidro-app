import { gravarItem, lerItem } from "@/lib/offline/db";
import { listarLinhas } from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { listarTipologias } from "./api";
import type { Tipologia } from "./tipos";

/**
 * Cópia local da biblioteca e das linhas para consulta sem conexão (FR-009).
 * A cópia fica nos armazéns `tipologias` e `linhas` da base local (IndexedDB, HU-22).
 */

export const lerTipologiasLocais = () => lerItem<Tipologia[]>("tipologias", "lista");
export const gravarTipologiasLocais = (l: Tipologia[]) => gravarItem("tipologias", "lista", l);
export const lerLinhasLocais = () => lerItem<LinhaAluminio[]>("linhas", "lista");
export const gravarLinhasLocais = (l: LinhaAluminio[]) => gravarItem("linhas", "lista", l);

/** Depois de salvar ou excluir, a cópia local acompanha o servidor (FR-016). */
export function incluirTipologiaLocal(t: Tipologia) {
  const atual = lerTipologiasLocais() ?? [];
  gravarTipologiasLocais([t, ...atual.filter((x) => x.id !== t.id)]);
}

export function removerTipologiaLocal(id: number) {
  const atual = lerTipologiasLocais();
  if (atual) gravarTipologiasLocais(atual.filter((x) => x.id !== id));
}

export type Biblioteca = { tipologias: Tipologia[]; linhas: LinhaAluminio[] };

export type Carga =
  | { estado: "ok"; dados: Biblioteca; local: boolean }
  | { estado: "sessao" }
  | { estado: "semCopia" }
  | { estado: "falha"; dados: Biblioteca | null };

/** Biblioteca e linhas: da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. */
export async function carregarBiblioteca(): Promise<Carga> {
  const tipologiasLocais = lerTipologiasLocais();
  const linhasLocais = lerLinhasLocais() ?? [];
  const copia: Biblioteca | null = tipologiasLocais ? { tipologias: tipologiasLocais, linhas: linhasLocais } : null;

  if (!navigator.onLine) {
    return copia ? { estado: "ok", dados: copia, local: true } : { estado: "semCopia" };
  }
  const r = await listarTipologias();
  if (!r.ok) {
    if (r.tipo === "sessao") return { estado: "sessao" };
    if (r.tipo === "rede" && !copia) return { estado: "semCopia" };
    return { estado: "falha", dados: copia };
  }
  const tipologias = r.dados ?? [];
  gravarTipologiasLocais(tipologias);
  const lr = await listarLinhas();
  let linhas = linhasLocais;
  if (lr.ok) {
    linhas = lr.dados ?? [];
    gravarLinhasLocais(linhas);
  }
  return { estado: "ok", dados: { tipologias, linhas }, local: false };
}
