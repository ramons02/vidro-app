import { caixa, cilindro, painel, type Contexto, type Peca } from "./base";

/**
 * Peças de vidro temperado Blindex (HU-34): o vidro é a peça principal e o alumínio só entra onde prende, guia ou desliza
 * o vidro. As ferragens são braçadeiras e cantoneiras que abraçam o vidro (um pouco mais grossas que a folha); a maquete
 * não inventa furos. Medidas reais aproximadas em cm; `c.k` reduz a ferragem em peças pequenas.
 */

/** Espessura do lábio do canal e folga entre o vidro e o lábio. */
export const LABIO = 0.25;
export const FOLGA = 0.4;
/** Distância entre planos de folhas que correm em trilhos paralelos. */
export const planoDz = (esp: number) => esp + 1.4;

/** Canal de trilho de alumínio: lâmina externa e dois lábios finos por plano de folha (o vidro corre entre os lábios). */
export function canal(c: Contexto, lado: "topo" | "base", altura: number, zs: number[], esp: number, largura: number = c.l, cx = 0): Peca[] {
  const tipo = lado === "topo" ? "trilho-sup" : "trilho-inf";
  const dir = lado === "topo" ? 1 : -1;
  const lamina = 0.5;
  const profundidade = Math.max(...zs) - Math.min(...zs) + esp + 2 * (FOLGA + LABIO) + 0.2;
  const zc = (Math.max(...zs) + Math.min(...zs)) / 2;
  const out: Peca[] = [caixa("trilho", tipo, cx, dir * (c.a / 2 - lamina / 2), zc, largura, lamina, profundidade)];
  const h = altura - lamina;
  for (const z of zs) {
    for (const s of [-1, 1]) out.push(caixa("trilho", undefined, cx, dir * (c.a / 2 - lamina - h / 2), z + s * (esp / 2 + FOLGA + LABIO / 2), largura, h, LABIO));
  }
  return out;
}

/** Perfil U vertical de parede (box e vidro fixo): fino, com o vidro encostado. */
export const perfilUVertical = (x: number, y0: number, y1: number, z: number, prof: number): Peca =>
  caixa("trilho", "perfil-u", x, (y0 + y1) / 2, z, 1.2, y1 - y0, prof);

/** Perfil U horizontal baixo (piso, teto, base de vidro fixo). */
export const perfilUHorizontal = (cx: number, y: number, z: number, largura: number, altura: number, prof: number): Peca =>
  caixa("trilho", "perfil-u", cx, y, z, largura, altura, prof);

/** Cantoneira da roldana: abraça o canto inferior (ou superior) do vidro, com a roldana junto dela. */
export function kitRoldana(c: Contexto, cx: number, yBorda: number, z: number, esp: number, baixo: boolean): Peca[] {
  const k = c.k;
  const w = 6 * k;
  const h = 3.3 * k;
  const s = baixo ? 1 : -1;
  const roda = 1.2 * k;
  return [
    caixa("ferragem", "cantoneira", cx, yBorda + s * (h / 2 - 0.3), z, w, h, esp + 0.6),
    cilindro("ferragem", "roldana", "z", cx, yBorda - s * (roda / 2 - 0.1), z, roda, 0.5),
  ];
}

/** Puxador concha: anel metálico embutido que atravessa a folha. */
export const concha = (cx: number, cy: number, z: number, esp: number, k: number): Peca => cilindro("ferragem", "concha", "z", cx, cy, z, 4.4 * k, esp + 0.5);

/** Puxador tubular de inox, preso por dois apoios (frente e verso da folha). */
export function puxadorTubular(cx: number, cy: number, z: number, esp: number, comprimento: number, k: number, verso = true): Peca[] {
  const d = 2.2 * k;
  const afast = esp / 2 + 3 * k;
  const lados = verso ? [1, -1] : [1];
  const out: Peca[] = [];
  for (const s of lados) {
    out.push(cilindro("ferragem", "puxador", "y", cx, cy, z + s * afast, d, comprimento));
    for (const y of [-0.38, 0.38]) out.push(cilindro("ferragem", "puxador-apoio", "z", cx, cy + y * comprimento, z + s * (esp / 2 + 1.5 * k), 1.2 * k, 3 * k));
  }
  return out;
}

/** Braçadeira que abraça o canto do vidro (dobradiça de canto, pivô, fechadura): caixa um pouco mais grossa que a folha. */
export const bracadeira = (tipo: string, cx: number, cy: number, z: number, w: number, h: number, esp: number): Peca => caixa("ferragem", tipo, cx, cy, z, w, h, esp + 0.9);

export { painel };
