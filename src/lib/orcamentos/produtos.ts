import type { FamiliaMaquete } from "@/lib/projeto3d/maquete/familia";
import { FAMILIAS, resolverFamilia, rotuloDaFamilia } from "@/lib/projeto3d/maquete/familia";
import type { ModeloTipologia, Tipologia } from "@/lib/tipologias/tipos";
import type { Parametros } from "./parametros";
import type { ItemLocal } from "./tipos";

/**
 * Catálogo de produtos, modelos e folhas do item (HU-36, research D1). Os códigos de modelo são as famílias da maquete 3D;
 * a API guarda a mesma tabela.
 */
export const PRODUTOS = [
  { codigo: "JANELA", rotulo: "Janela" },
  { codigo: "PORTA", rotulo: "Porta" },
  { codigo: "BOX", rotulo: "Box" },
  { codigo: "GUARDA_CORPO", rotulo: "Guarda-corpo" },
  { codigo: "SACADA", rotulo: "Sacada e cortina de vidro" },
  { codigo: "DIVISORIA", rotulo: "Divisória" },
  { codigo: "VITRINE", rotulo: "Vitrine" },
  { codigo: "FACHADA", rotulo: "Fachada e pele de vidro" },
  { codigo: "VIDRO_AVULSO", rotulo: "Vidro avulso" },
  { codigo: "ESPELHO", rotulo: "Espelho" },
  { codigo: "TAMPO", rotulo: "Tampo" },
] as const;

export type Produto = (typeof PRODUTOS)[number]["codigo"];

export const MODELOS: Record<FamiliaMaquete, { produto: Produto; folhas: number[]; padrao: number }> = {
  "janela-correr": { produto: "JANELA", folhas: [2, 3, 4, 6], padrao: 2 },
  "janela-maximar": { produto: "JANELA", folhas: [1], padrao: 1 },
  "janela-basculante": { produto: "JANELA", folhas: [1], padrao: 1 },
  "janela-pivotante": { produto: "JANELA", folhas: [1], padrao: 1 },
  "janela-fixa": { produto: "JANELA", folhas: [1], padrao: 1 },
  "janela-abrir": { produto: "JANELA", folhas: [1, 2], padrao: 2 },
  "porta-abrir": { produto: "PORTA", folhas: [1], padrao: 1 },
  "porta-pivotante": { produto: "PORTA", folhas: [1], padrao: 1 },
  "porta-correr": { produto: "PORTA", folhas: [2, 3, 4], padrao: 2 },
  "porta-camarao": { produto: "PORTA", folhas: [3, 4], padrao: 4 },
  "box-frontal": { produto: "BOX", folhas: [2], padrao: 2 },
  "box-canto": { produto: "BOX", folhas: [3, 4], padrao: 3 },
  "box-abrir": { produto: "BOX", folhas: [1, 2], padrao: 2 },
  "guarda-corpo": { produto: "GUARDA_CORPO", folhas: [2, 3, 4, 6], padrao: 3 },
  sacada: { produto: "SACADA", folhas: [4, 6, 8], padrao: 6 },
  divisoria: { produto: "DIVISORIA", folhas: [1, 2, 3, 4], padrao: 2 },
  vitrine: { produto: "VITRINE", folhas: [1], padrao: 1 },
  fachada: { produto: "FACHADA", folhas: [1], padrao: 1 },
  "vidro-liso": { produto: "VIDRO_AVULSO", folhas: [1], padrao: 1 },
  espelho: { produto: "ESPELHO", folhas: [1], padrao: 1 },
  tampo: { produto: "TAMPO", folhas: [1], padrao: 1 },
};

export const CORES_FERRAGEM = [
  { codigo: "CROMADO", rotulo: "Cromado", texto: "ferragens cromadas", hex: "#c9ced3" },
  { codigo: "PRETO", rotulo: "Preto", texto: "ferragens pretas", hex: "#232427" },
  { codigo: "BRANCO", rotulo: "Branco", texto: "ferragens brancas", hex: "#f2f2ee" },
  { codigo: "BRONZE", rotulo: "Bronze", texto: "ferragens em bronze", hex: "#8a6440" },
] as const;

export const COR_PADRAO = "CROMADO";

/** Largura e altura ilustrativas da maquete enquanto faltam as medidas, em cm. */
export const PROPORCAO: Record<Produto, [number, number]> = {
  JANELA: [120, 100],
  PORTA: [90, 210],
  BOX: [120, 190],
  GUARDA_CORPO: [300, 110],
  SACADA: [300, 220],
  DIVISORIA: [200, 210],
  VITRINE: [150, 200],
  FACHADA: [400, 300],
  VIDRO_AVULSO: [100, 100],
  ESPELHO: [100, 100],
  TAMPO: [140, 80],
};

export const msgEscolhaProduto = (numero: number) => `Escolha o produto do item ${numero} para sincronizar.`;

export const ehModelo = (codigo: string | null | undefined): codigo is FamiliaMaquete => !!codigo && Object.hasOwn(MODELOS, codigo);

export const modelosDe = (produto: string) => FAMILIAS.map((f) => f.valor).filter((m) => MODELOS[m].produto === produto);

/** Escolher o modelo traz a quantidade de folhas padrão. */
export function escolhaDeModelo(modelo: string | null) {
  return ehModelo(modelo) ? { modeloPeca: modelo, folhas: MODELOS[modelo].padrao } : { modeloPeca: null, folhas: null };
}

/** Escolher o produto limpa modelo e folhas; com um só modelo, ele já vem preenchido. */
export function escolhaDeProduto(produto: Produto) {
  const modelos = modelosDe(produto);
  return { produto, ...escolhaDeModelo(modelos.length === 1 ? modelos[0] : null) };
}

/** Item de vidro que ainda não pode ser enviado: novo sem produto, ou com o produto pela metade. */
export function faltaProduto(i: Pick<ItemLocal, "tipo" | "produto" | "modeloPeca" | "folhas">): boolean {
  return i.tipo === "VIDRO" && i.produto !== undefined && (!i.produto || !i.modeloPeca || !i.folhas);
}

/** Texto do item na proposta: modelo, folhas (se mais de uma) e cor das ferragens. A API monta o mesmo. */
export function descricaoProduto(modelo: string, folhas: number, cor: string | null | undefined): string {
  const nome = ehModelo(modelo) ? rotuloDaFamilia(modelo) : modelo;
  const texto = (CORES_FERRAGEM.find((c) => c.codigo === cor) ?? CORES_FERRAGEM[0]).texto;
  return [nome, ...(folhas > 1 ? [`${folhas} folhas`] : []), texto].join(", ");
}

/** Produto que corresponde ao modelo da tipologia; vidro fixo serve a vários produtos e não define nenhum. */
export const produtoDaTipologia = (m: ModeloTipologia): Produto | null => (m === "VIDRO_FIXO" ? null : m);

const modeloDeTipologia = (produto: string): ModeloTipologia => (produto === "JANELA" || produto === "PORTA" || produto === "BOX" ? produto : "VIDRO_FIXO");

/** Tipologias de alumínio do produto e, se escolhida, da quantidade de folhas. */
export function filtrarPorProduto(p: Parametros, produto: string | null | undefined, folhas: number | null | undefined): Parametros {
  if (!produto) return p;
  const doProduto = p.tipologias.filter((t) => t.modelo === modeloDeTipologia(produto));
  return { ...p, tipologias: folhas ? doProduto.filter((t) => t.folhas === folhas) : doProduto };
}

/** Escolhas que a tipologia de vidro da biblioteca já define para o primeiro item. */
export function escolhaDaTipologiaDeVidro(t: Tipologia) {
  const modelo = resolverFamilia({ tipo: "VIDRO", rotulo: t.nome, vidro: "", folhas: t.folhas, modelo: t.modelo, categoria: t.categoria });
  const m = MODELOS[modelo];
  return { produto: m.produto, modeloPeca: modelo, folhas: m.folhas.includes(t.folhas) ? t.folhas : m.padrao };
}
