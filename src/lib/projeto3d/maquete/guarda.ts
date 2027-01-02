import { cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { correrBlindex } from "./blindex-correr";

/** Lote guarda-corpo e sacada (HU-34): vidro temperado preso por botões de inox, sem moldura. */
export function guardaCorpo(c: Contexto): Resultado {
  const n = c.exato ? c.n : Math.max(c.n, Math.ceil(c.l / 150));
  const g = 1;
  const wp = (c.l - (n - 1) * g) / n;
  const k = c.k;
  const tubo = 4.2;
  const topo = c.a / 2 - 2.6;
  const h = topo + c.a / 2;
  const cy = (topo - c.a / 2) / 2;
  const pecas: Peca[] = [];
  for (let i = 0; i < n; i++) {
    const cx = -c.l / 2 + i * (wp + g) + wp / 2;
    pecas.push(painel(cx, cy, 0, wp, h, c.esp, i));
    const dx = Math.min(9, wp / 4);
    for (const s of [-1, 1]) for (const y of [-c.a / 2 + 10, topo - 12]) pecas.push(cilindro("ferragem", "botao", "z", cx + s * (wp / 2 - dx), y, 0, 5 * k, c.esp + 2.4));
  }
  pecas.push(cilindro("ferragem", "corrimao", "x", 0, c.a / 2 - tubo / 2, 0, tubo, c.l));
  return { pecas, profundidadeCm: Math.max(5, c.esp + 3) };
}

/** Sacada e cortina de vidro: folhas recolhíveis penduradas no trilho superior, com trilho inferior baixo, puxador e trava. */
export function sacada(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return correrBlindex(c, { topo: "caixa", base: "baixo", roldanas: "suspensa", puxador: "concha", trava: true, borracha: true, fixas: [] }, n);
}
