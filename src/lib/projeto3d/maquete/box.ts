import { caixa, cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { deslizante } from "./deslizante";

/** Lote box: frontal, de canto e de abrir. */
const fixasDoBox = (n: number) => (n <= 1 ? [] : n === 2 ? [0] : [0, n - 1]);

export function boxFrontal(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return deslizante({ ...c, prof: 6 }, { marco: false, perfil: false, roldanas: "cima", fecho: false, puxador: "concha", batente: true, fixas: fixasDoBox(n) }, n);
}

export function boxCanto(c: Contexto): Resultado {
  const D = Math.max(40, Math.min(90, c.l * 0.5));
  const frontal = deslizante({ ...c, prof: 6 }, { marco: false, perfil: false, roldanas: "cima", fecho: false, puxador: "concha", batente: false, fixas: [0] }, 2);
  const dz = D / 2 - frontal.profundidadeCm / 2;
  const pecas: Peca[] = frontal.pecas.map((p) => ({ ...p, centro: [p.centro[0], p.centro[1], p.centro[2] + dz] }));
  const compr = D - frontal.profundidadeCm;
  const lateral = painel(c.l / 2 - c.esp / 2, 0, -D / 2 + compr / 2, c.esp, c.a - 4, c.esp, 2);
  lateral.tamanho = [c.esp, c.a - 4, compr];
  pecas.push(lateral);
  for (const y of [c.a / 2 - 12, -c.a / 2 + 12]) pecas.push(caixa("ferragem", "suporte", c.l / 2 - c.esp / 2, y, -D / 2 + 1.5, c.esp, 6, 3));
  return { pecas, profundidadeCm: D };
}

export function boxAbrir(c: Contexto): Resultado {
  const pecas: Peca[] = [];
  const fixa = c.n >= 2 ? c.l * 0.4 : 0;
  const porta = c.l - fixa;
  const cxPorta = c.l / 2 - porta / 2;
  if (fixa > 0) {
    pecas.push(painel(-c.l / 2 + fixa / 2, 1, 0, fixa, c.a - 2, c.esp, 0));
    pecas.push(caixa("trilho", "perfil-u", -c.l / 2 + fixa / 2, -c.a / 2 + 1, 0, fixa, 2, c.esp + 1.2));
  }
  pecas.push(painel(cxPorta, 0, 0, porta, c.a, c.esp, 1));
  const xd = c.l / 2 - porta;
  for (const y of [c.a / 2 - 14, -c.a / 2 + 14]) pecas.push(caixa("ferragem", "dobradica", fixa > 0 ? xd : -c.l / 2 + 2, y, 0, 4, 8, c.esp + 1.2));
  pecas.push(cilindro("ferragem", "puxador", "y", c.l / 2 - 8, 0, c.esp / 2 + 3, 1.8, Math.min(40, c.a * 0.3)));
  pecas.push(caixa("vedacao", "batente", c.l / 2 - 0.25, 0, 0, 0.5, c.a, c.esp * 0.8));
  return { pecas, profundidadeCm: Math.max(c.prof, c.esp + 8) };
}
