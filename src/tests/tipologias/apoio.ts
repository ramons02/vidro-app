import type { LinhaAluminio } from "@/lib/linhas/tipos";
import type { Tipologia } from "@/lib/tipologias/tipos";

const AGORA = "2026-12-23T10:00:00-03:00";

export function tip(id: number, nome: string, extra: Partial<Tipologia> = {}): Tipologia {
  return {
    id,
    nome,
    categoria: "VIDRO_TEMPERADO",
    folhas: 2,
    modelo: "JANELA",
    propria: false,
    linhaAluminioId: null,
    linhaAluminioNome: null,
    trespasseCm: null,
    descontoAlturaCm: null,
    meiaEsquadria: null,
    ativo: true,
    dataHoraCriacao: AGORA,
    ...extra,
  };
}

export function linha(id: number, nome: string, ativo = true): LinhaAluminio {
  return {
    id,
    nome,
    precoMetro: "38.00",
    trespasseCm: "3.0",
    descontoAlturaCm: "4.0",
    ativo,
    dataHoraCriacao: AGORA,
    dataHoraAtualizacao: AGORA,
  };
}

/** As 12 tipologias de amostra da biblioteca inicial (FR-007). */
export const AMOSTRA: Tipologia[] = [
  tip(1, "Box frontal", { folhas: 2, modelo: "BOX" }),
  tip(2, "Box de canto", { folhas: 3, modelo: "BOX" }),
  tip(3, "Porta pivotante", { folhas: 1, modelo: "PORTA" }),
  tip(4, "Porta de correr 2 folhas", { folhas: 2, modelo: "PORTA" }),
  tip(5, "Sacada 6 folhas", { folhas: 6, modelo: "JANELA" }),
  tip(6, "Guarda-corpo", { folhas: 3, modelo: "VIDRO_FIXO" }),
  tip(7, "Espelho lapidado", { categoria: "VIDRO_COMUM", folhas: 1, modelo: "VIDRO_FIXO" }),
  tip(8, "Tampo de mesa", { categoria: "VIDRO_COMUM", folhas: 1, modelo: "VIDRO_FIXO" }),
  tip(9, "Janela 2 folhas", { categoria: "ALUMINIO", folhas: 2, modelo: "JANELA", meiaEsquadria: true }),
  tip(10, "Janela 4 folhas", { categoria: "ALUMINIO", folhas: 4, modelo: "JANELA", meiaEsquadria: true }),
  tip(11, "Porta de correr", { categoria: "ALUMINIO", folhas: 2, modelo: "PORTA", meiaEsquadria: true }),
  tip(12, "Maxim-ar", { categoria: "ALUMINIO", folhas: 1, modelo: "JANELA", meiaEsquadria: true }),
];
