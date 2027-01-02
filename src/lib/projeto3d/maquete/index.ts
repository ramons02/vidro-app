import type { ItemProjeto3d } from "../tipos";
import type { Contexto, Peca, V3 } from "./base";
import { boxAbrir, boxCanto, boxFrontal } from "./box";
import { estiloDoItem, normalizar, resolverFamilia, type EstiloMaquete, type FamiliaMaquete } from "./familia";
import { guardaCorpo, sacada } from "./guarda";
import { janelaAbrir, janelaBasculante, janelaCorrer, janelaFixa, janelaMaximar, janelaPivotante } from "./janelas";
import { divisoria, fachada, vitrine } from "./outros";
import { portaAbrir, portaCamarao, portaCorrer, portaPivotante } from "./portas";
import { espelho, tampo, vidroLiso } from "./vidros";

export type { Peca, Papel, V3 } from "./base";
export { meiaExtensao } from "./base";
export { ESTILOS, estiloDoItem, FAMILIAS, resolverFamilia, rotuloDaFamilia, type EstiloMaquete, type FamiliaMaquete } from "./familia";

/** Máximo de peças por maquete, para o celular de entrada (FR-012). */
export const MAX_PECAS = 400;

export type Modelo = {
  familia: FamiliaMaquete;
  estilo: EstiloMaquete;
  larguraCm: number;
  alturaCm: number;
  profundidadeCm: number;
  /** Vidro liso: só a placa, sem moldura de ferragens. */
  placa: boolean;
  vista: "frontal" | "superior";
  /** Espessura do perfil e do vidro usadas, em cm. */
  perfilCm: number;
  vidroCm: number;
  pecas: Peca[];
};

export type EntradaModelo = Pick<ItemProjeto3d, "tipo" | "rotulo" | "vidro" | "folhas" | "larguraCm" | "alturaCm"> & {
  modelo?: string | null;
  categoria?: string | null;
  modeloPeca?: string | null;
};

const CONSTRUTORES: Record<FamiliaMaquete, (c: Contexto) => ReturnType<typeof vidroLiso>> = {
  "janela-correr": janelaCorrer,
  "janela-maximar": janelaMaximar,
  "janela-basculante": janelaBasculante,
  "janela-pivotante": janelaPivotante,
  "janela-fixa": janelaFixa,
  "janela-abrir": janelaAbrir,
  "porta-abrir": portaAbrir,
  "porta-correr": portaCorrer,
  "porta-pivotante": portaPivotante,
  "porta-camarao": portaCamarao,
  "box-frontal": boxFrontal,
  "box-canto": boxCanto,
  "box-abrir": boxAbrir,
  "guarda-corpo": guardaCorpo,
  sacada,
  divisoria,
  vitrine,
  fachada,
  "vidro-liso": vidroLiso,
  espelho,
  tampo,
};

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Espessura do vidro em cm pelo "8mm" do nome do material; sem número, o padrão. */
export function espessuraDoVidro(nome: string, padrao: number): number {
  const m = /(\d+(?:[.,]\d+)?)\s*mm/i.exec(nome);
  return m ? limitar(Number(m[1].replace(",", ".")) / 10, 0.3, 2.5) : padrao;
}

export function acabamentoDoNome(texto: string): Contexto["acabamento"] {
  const t = normalizar(texto);
  if (/bisot|biselad/.test(t)) return "bisote";
  if (/lapid/.test(t)) return "lapidado";
  if (/polid/.test(t)) return "polido";
  return null;
}

/**
 * Monta a maquete pronta do modelo (FR-001): perfis, trilhos, folhas, vidro e ferragens como caixas e cilindros
 * proporcionais, sem arquivo 3D. Só o vidro liso é placa. `como` e `estiloEscolhido` trocam a família e o estilo só na tela (Ver como e Estilo). No estilo Blindex não há marco nem moldura de folha (HU-34).
 */
export function montarModelo(item: EntradaModelo, como?: FamiliaMaquete | null, estiloEscolhido?: EstiloMaquete | null): Modelo {
  const familia = como ?? resolverFamilia(item);
  const estilo = estiloEscolhido ?? estiloDoItem(item);
  const l = Number.isFinite(item.larguraCm) && item.larguraCm > 0 ? item.larguraCm : 1;
  const a = Number.isFinite(item.alturaCm) && item.alturaCm > 0 ? item.alturaCm : 1;
  const alum = estilo === "aluminio";
  const p = limitar(Math.min(l, a) * 0.05, 0.8, 5);
  const nBruto = item.folhas && item.folhas >= 1 ? Math.floor(item.folhas) : familia === "janela-correr" ? 2 : 1;
  const c: Contexto = {
    l,
    a,
    n: Math.min(nBruto, 12),
    exato: !!item.modeloPeca,
    p,
    prof: p * 1.2,
    esp: espessuraDoVidro(item.vidro, alum ? 0.6 : 0.8),
    k: limitar(Math.min(l, a) / 80, 0.45, 1),
    alum,
    acabamento: acabamentoDoNome(`${item.rotulo} ${item.vidro}`),
    temperado: /tempera/i.test(item.vidro) || item.categoria === "VIDRO_TEMPERADO",
  };
  const r = CONSTRUTORES[familia](c);
  return {
    familia,
    estilo,
    larguraCm: l,
    alturaCm: r.alturaCm ?? a,
    profundidadeCm: r.profundidadeCm,
    placa: familia === "vidro-liso",
    vista: r.vista ?? "frontal",
    perfilCm: p,
    vidroCm: c.esp,
    pecas: r.pecas.slice(0, MAX_PECAS),
  };
}

const Z_PAPEL: Record<Peca["papel"], number> = { marco: -1, trilho: -0.5, perfilFolha: 0.4, vidro: 1, espelho: 1, borda: 1.2, vedacao: 1.5, ferragem: 2 };

/**
 * Deslocamento da peça na visão explodida (FR-009): afasta do centro no plano da frente e empurra cada camada para o
 * observador (marco atrás, ferragem na frente). Com fator 0 tudo fica no lugar.
 */
export function afastamento(m: Modelo, p: Peca, fator: number): V3 {
  if (!fator) return [0, 0, 0];
  const dim = Math.max(m.larguraCm, m.alturaCm);
  const base = dim * 0.12 * fator;
  const nx = limitar(p.centro[0] / (m.larguraCm / 2 || 1), -1.2, 1.2);
  const ny = limitar(p.centro[1] / (m.alturaCm / 2 || 1), -1.2, 1.2);
  return [nx * base * 0.6, ny * base * 0.6, (Z_PAPEL[p.papel] + (p.folha ?? 0) * 0.4) * base * 0.5];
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

export const COR_FERRAGEM = "#7d838c";
export const COR_VEDACAO = "#1f1f22";
