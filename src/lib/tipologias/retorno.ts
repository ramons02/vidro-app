import type { Filtro } from "./filtros";

let filtroInicial: Filtro | null = null;

/** Depois de cadastrar, a biblioteca abre no filtro Minhas. Valor de uso único, só em memória. */
export function definirFiltroInicial(f: Filtro) {
  filtroInicial = f;
}

export function consumirFiltroInicial(): Filtro | null {
  const f = filtroInicial;
  filtroInicial = null;
  return f;
}
