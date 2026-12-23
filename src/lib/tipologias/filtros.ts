import { ROTULO_CATEGORIA, type Tipologia } from "./tipos";

export type Filtro = "TODAS" | "MINHAS" | "VIDRO_TEMPERADO" | "VIDRO_COMUM" | "ALUMINIO";

export const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "MINHAS", rotulo: "Minhas" },
  { valor: "VIDRO_TEMPERADO", rotulo: ROTULO_CATEGORIA.VIDRO_TEMPERADO },
  { valor: "VIDRO_COMUM", rotulo: ROTULO_CATEGORIA.VIDRO_COMUM },
  { valor: "ALUMINIO", rotulo: ROTULO_CATEGORIA.ALUMINIO },
];

/** Filtra no aparelho a lista já carregada, mantendo a ordem recebida. Inativas nunca entram. */
export function filtrarTipologias(lista: Tipologia[], filtro: Filtro): Tipologia[] {
  return lista.filter((t) => {
    if (!t.ativo) return false;
    if (filtro === "TODAS") return true;
    if (filtro === "MINHAS") return t.propria;
    return t.categoria === filtro;
  });
}
