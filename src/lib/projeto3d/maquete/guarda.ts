import { cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { deslizante } from "./deslizante";

/** Lote guarda-corpo e sacada. */
export function guardaCorpo(c: Contexto): Resultado {
  const n = Math.max(c.n, Math.ceil(c.l / 150));
  const g = 1;
  const wp = (c.l - (n - 1) * g) / n;
  const topo = 4.5;
  const h = c.a - topo;
  const cy = -topo / 2;
  const pecas: Peca[] = [];
  for (let i = 0; i < n; i++) {
    const cx = -c.l / 2 + i * (wp + g) + wp / 2;
    pecas.push(painel(cx, cy, 0, wp, h, c.esp, i));
    const dx = Math.min(8, wp / 4);
    for (const s of [-1, 1]) for (const y of [cy - h / 2 + 8, cy + h / 2 - 8]) pecas.push(cilindro("ferragem", "botao", "z", cx + s * (wp / 2 - dx), y, 0, 4.5, c.esp + 3));
  }
  pecas.push(cilindro("ferragem", "corrimao", "x", 0, c.a / 2 - 2, 0, 4, c.l));
  return { pecas, profundidadeCm: Math.max(4, c.esp + 3) };
}

export function sacada(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return deslizante({ ...c, prof: 6 }, { marco: false, perfil: false, roldanas: "cima", fecho: false, puxador: "concha", trava: true, fixas: [] }, n);
}
