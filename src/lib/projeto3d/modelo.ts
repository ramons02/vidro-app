import type { ItemProjeto3d } from "./tipos";

/** Medidas ilustrativas, em cm (spec, modelo de dados): perfil 5, divisão 2, vidro 1. */
export const PERFIL_CM = 5;
export const DIVISAO_CM = 2;
export const VIDRO_CM = 1;
/** Lado a partir do qual a peça deixa de ser placa: com 10 cm ou menos o marco não deixaria vão. */
const LADO_MINIMO_ESQUADRIA_CM = 2 * PERFIL_CM;
/** Vão mínimo de cada vidro; abaixo disso a peça vira placa. */
const VAO_MINIMO_CM = 1;

export type Peca = {
  papel: "marco" | "divisao" | "vidro";
  /** Centro da peça em cm, com a origem no centro da extensão total (x para a direita, y para cima, z para o observador). */
  centro: [number, number, number];
  /** Largura, altura e profundidade em cm. */
  tamanho: [number, number, number];
};

export type Modelo = { larguraCm: number; alturaCm: number; profundidadeCm: number; placa: boolean; pecas: Peca[] };

type Entrada = Pick<ItemProjeto3d, "tipo" | "folhas" | "larguraCm" | "alturaCm">;

function placa(l: number, a: number): Modelo {
  return { larguraCm: l, alturaCm: a, profundidadeCm: VIDRO_CM, placa: true, pecas: [{ papel: "vidro", centro: [0, 0, 0], tamanho: [l, a, VIDRO_CM] }] };
}

/**
 * Monta a peça como caixas proporcionais (marco, divisões e vidros), sem arquivo 3D (research D1).
 * A extensão total é sempre a largura por altura. Vidro liso e esquadria com lado de 10 cm ou menos viram placa.
 */
export function montarModelo(item: Entrada): Modelo {
  const l = item.larguraCm;
  const a = item.alturaCm;
  if (item.tipo === "VIDRO" || Math.min(l, a) <= LADO_MINIMO_ESQUADRIA_CM) return placa(l, a);
  const n = item.folhas && item.folhas >= 1 ? Math.floor(item.folhas) : 1;
  const vaoL = l - 2 * PERFIL_CM;
  const vaoA = a - 2 * PERFIL_CM;
  const vidroL = (vaoL - (n - 1) * DIVISAO_CM) / n;
  if (vidroL < VAO_MINIMO_CM) return placa(l, a);

  const p = PERFIL_CM;
  const pecas: Peca[] = [
    { papel: "marco", centro: [0, a / 2 - p / 2, 0], tamanho: [l, p, p] },
    { papel: "marco", centro: [0, -(a / 2 - p / 2), 0], tamanho: [l, p, p] },
    { papel: "marco", centro: [-(l / 2 - p / 2), 0, 0], tamanho: [p, vaoA, p] },
    { papel: "marco", centro: [l / 2 - p / 2, 0, 0], tamanho: [p, vaoA, p] },
  ];
  const inicio = -vaoL / 2;
  for (let k = 0; k < n; k++) {
    const x0 = inicio + k * (vidroL + DIVISAO_CM);
    pecas.push({ papel: "vidro", centro: [x0 + vidroL / 2, 0, 0], tamanho: [vidroL, vaoA, VIDRO_CM] });
    if (k < n - 1) pecas.push({ papel: "divisao", centro: [x0 + vidroL + DIVISAO_CM / 2, 0, 0], tamanho: [DIVISAO_CM, vaoA, p] });
  }
  return { larguraCm: l, alturaCm: a, profundidadeCm: p, placa: false, pecas };
}

const ALUMINIO = "#b8bcc2";
const PERFIS: [RegExp, string][] = [
  [/branc/i, "#f4f4f2"],
  [/pret/i, "#1c1c1e"],
  [/bronze/i, "#6b4a2f"],
  [/champanhe|champagne|gold|dourad/i, "#c9b27c"],
  [/natural|anodiz|fosc.*natural|inox/i, ALUMINIO],
];

/** Cor do perfil pelo nome da cor cadastrada; sem correspondência, alumínio natural. */
export function corDoPerfil(nome: string | null): string {
  if (!nome) return ALUMINIO;
  return PERFIS.find(([r]) => r.test(nome))?.[1] ?? ALUMINIO;
}

/** Cor e opacidade do vidro pelo nome do material: incolor, fumê, verde, bronze ou espelho. */
export function corDoVidro(nome: string): { cor: string; opacidade: number } {
  if (/espelho/i.test(nome)) return { cor: "#aab4bb", opacidade: 0.9 };
  if (/fum[eê]|fume/i.test(nome)) return { cor: "#4a4f55", opacidade: 0.55 };
  if (/verde/i.test(nome)) return { cor: "#7fbf9f", opacidade: 0.45 };
  if (/bronze/i.test(nome)) return { cor: "#a77d58", opacidade: 0.5 };
  return { cor: "#9fd8ea", opacidade: 0.35 };
}
