import { caixa, cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { bracadeira, perfilUVertical } from "./blindex";
import { correrBlindex } from "./blindex-correr";

/** Lote box (HU-34): vidro temperado com perfis U nas paredes, trilhos finos, roldanas, toalheiro, borrachas e dobradiças de box. */
const fixasDoBox = (n: number) => (n <= 1 ? [] : n === 2 ? [0] : [0, n - 1]);

export function boxFrontal(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return correrBlindex(c, { topo: "canal", base: "canal", roldanas: "cima", puxador: "toalheiro", paredes: true, borracha: true, fixas: fixasDoBox(n) }, n);
}

export function boxCanto(c: Contexto): Resultado {
  const D = Math.max(40, Math.min(90, c.l * 0.5));
  const frontal = correrBlindex(c, { topo: "canal", base: "canal", roldanas: "cima", puxador: "toalheiro", paredes: true, borracha: true, fixas: [0] }, 2);
  const dz = D / 2 - frontal.profundidadeCm / 2;
  const pecas: Peca[] = frontal.pecas.map((p) => ({ ...p, centro: [p.centro[0], p.centro[1], p.centro[2] + dz] }));
  const compr = D - frontal.profundidadeCm;
  const h = c.a - 3;
  const laterais = c.n >= 4 ? 2 : 1;
  const cada = (compr - 1.2) / laterais;
  for (let i = 0; i < laterais; i++) {
    const lateral = painel(c.l / 2 - c.esp / 2 - 1.2, 0, -D / 2 + 1.2 + i * cada + cada / 2, c.esp, h, c.esp, 2 + i);
    lateral.tamanho = [c.esp, h, cada - (laterais > 1 ? 0.6 : 0)];
    pecas.push(lateral);
  }
  // Perfil U na parede do fundo e suportes de canto que unem o vidro lateral ao frontal.
  pecas.push(perfilUVertical(c.l / 2 - c.esp / 2 - 1.2, -h / 2, h / 2, -D / 2 + 0.6, 1.2));
  for (const y of [h / 2 - 12, -h / 2 + 12]) pecas.push(caixa("ferragem", "suporte", c.l / 2 - c.esp / 2 - 1.2, y, dz - frontal.profundidadeCm / 2, c.esp + 1.2, 6 * c.k, 3));
  return { pecas, profundidadeCm: D };
}

/** Box de abrir: vidro fixo com perfil U na parede e a porta presa por dobradiças de box. */
export function boxAbrir(c: Contexto): Resultado {
  const k = c.k;
  const pecas: Peca[] = [];
  const fixa = c.n >= 2 ? c.l * 0.4 : 0;
  const porta = c.l - fixa - (fixa > 0 ? 0.6 : 0);
  const H = c.a;
  const cxPorta = c.l / 2 - porta / 2;
  const prof = Math.max(c.prof, c.esp + 6);
  if (fixa > 0) {
    pecas.push(painel(-c.l / 2 + fixa / 2 + 1.2, 0, 0, fixa - 1.2, H, c.esp, 0));
    pecas.push(perfilUVertical(-c.l / 2 + 0.6, -H / 2, H / 2, 0, c.esp + 0.8));
  }
  pecas.push(painel(cxPorta, 0, 0, porta, H, c.esp, 1));
  const xd = c.l / 2 - porta - 0.3;
  for (const y of [H / 2 - 15, 0, -H / 2 + 15]) pecas.push(bracadeira("dobradica-box", fixa > 0 ? xd : -c.l / 2 + 2 * k, y, 0, 4 * k, 8 * k, c.esp));
  pecas.push(cilindro("ferragem", "puxador", "y", c.l / 2 - 8 * k, 0, c.esp / 2 + 3 * k, 2 * k, Math.min(40, H * 0.3)));
  for (const y of [-0.38, 0.38]) pecas.push(cilindro("ferragem", "puxador-apoio", "z", c.l / 2 - 8 * k, y * Math.min(40, H * 0.3), c.esp / 2 + 1.5 * k, 1.2 * k, 3 * k));
  pecas.push(caixa("vedacao", "borracha", c.l / 2 - 0.2, 0, 0, 0.35, H * 0.9, c.esp * 0.9));
  return { pecas, profundidadeCm: prof };
}
