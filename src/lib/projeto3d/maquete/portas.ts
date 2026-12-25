import { caixa, cilindro, girarGrupo, marco, painel, quadro, type Contexto, type Peca, type Resultado } from "./base";
import { deslizante } from "./deslizante";

/** Lote portas: de abrir, de correr, pivotante e camarão. */
export function portaAbrir(c: Contexto): Resultado {
  const pecas: Peca[] = [];
  const folhas = Math.min(2, Math.max(1, c.n));
  const W = c.alum ? c.l - 2 * c.p : c.l;
  const H = c.alum ? c.a - c.p : c.a;
  const cy = c.alum ? -c.p / 2 : 0;
  if (c.alum) pecas.push(...marco(c.l, c.a, c.p, c.prof, false));
  const sp = c.alum ? c.prof * 0.5 : c.esp;
  const w = W / folhas;
  for (let i = 0; i < folhas; i++) {
    const cx = -W / 2 + i * w + w / 2;
    if (c.alum) pecas.push(...quadro(cx, cy, 0, w, H, c.p * 1.1, sp, c.esp, i));
    else pecas.push(painel(cx, cy, 0, w, H, c.esp, i));
    const dobra = folhas === 2 ? (i === 0 ? -1 : 1) : -1;
    const z = sp / 2 + 0.3;
    for (const y of [cy - H * 0.38, cy, cy + H * 0.38]) {
      if (c.alum) pecas.push(cilindro("ferragem", "dobradica", "y", cx + dobra * (w / 2 - 0.5), y, z, 1.6, 8));
      else pecas.push(caixa("ferragem", "dobradica", cx + dobra * (w / 2 - 2), y, 0, 4, 8, c.esp + 1.2));
    }
    const livre = cx - dobra * (w / 2 - (c.alum ? c.p * 0.55 : 4));
    pecas.push(caixa("ferragem", "fechadura", livre, cy - H * 0.02, z + 0.2, 2.6, 12, 0.8));
    pecas.push(cilindro("ferragem", "macaneta", "x", livre, cy + H * 0.02, z + 1.4, 1.6, 10));
  }
  return { pecas, profundidadeCm: c.prof };
}

export function portaCorrer(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return deslizante(c, { marco: c.alum, perfil: c.alum, roldanas: c.alum ? "baixo" : "cima", fecho: true, puxador: c.alum ? "barra" : "concha", fixas: [] }, n);
}

export function portaPivotante(c: Contexto): Resultado {
  const pecas: Peca[] = [];
  const W = c.alum ? c.l - 2 * c.p : c.l;
  const H = c.alum ? c.a - c.p : c.a;
  const cy = c.alum ? -c.p / 2 : 0;
  if (c.alum) pecas.push(...marco(c.l, c.a, c.p, c.prof, false));
  const sp = c.alum ? c.prof * 0.5 : c.esp;
  if (c.alum) pecas.push(...quadro(0, cy, 0, W, H, c.p * 1.1, sp, c.esp, 0));
  else pecas.push(painel(0, cy, 0, W, H, c.esp, 0));
  const z = sp / 2 + 0.5;
  for (const y of [cy + H / 2 - 3, cy - H / 2 + 3]) pecas.push(caixa("ferragem", "pivo", -W / 2 + 6, y, 0, 12, 6, sp + 1.2));
  pecas.push(caixa("ferragem", "fechadura", W / 2 - 4, cy - H / 2 + 8, 0, 6, 10, sp + 1.2));
  pecas.push(cilindro("ferragem", "puxador", "y", W / 2 - 9, cy, z + 3, 3, Math.min(H * 0.4, 90)));
  for (const y of [0.15, -0.15]) pecas.push(cilindro("ferragem", "puxador-apoio", "z", W / 2 - 9, cy + Math.min(H * 0.4, 90) * y * 2 * 0.9, z + 1.5, 1.4, 3));
  return { pecas, profundidadeCm: c.prof };
}

/** Folhas dobráveis em zigue-zague, penduradas num trilho superior. */
export function portaCamarao(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  const ang = 0.6;
  const S = c.l / n;
  const sp = c.alum ? c.prof * 0.5 : c.esp;
  const wp = S / Math.cos(ang);
  const dz = S * Math.tan(ang);
  const trilhoH = 2.5;
  const h = c.a - trilhoH;
  const cy = -trilhoH / 2;
  const pecas: Peca[] = [caixa("trilho", "trilho", 0, c.a / 2 - trilhoH / 2, 0, c.l, trilhoH, Math.max(4, dz + sp))];
  for (let i = 0; i < n; i++) {
    const cx = -c.l / 2 + S * (i + 0.5);
    const g = c.alum ? quadro(cx, cy, 0, wp, h, c.p, sp, c.esp, i) : [painel(cx, cy, 0, wp, h, c.esp, i)];
    pecas.push(...girarGrupo(g, cx, 0, i % 2 === 0 ? ang : -ang));
  }
  const zj = (j: number) => (j % 2 === 0 ? -dz / 2 : dz / 2);
  for (let j = 0; j <= n; j++) {
    const x = -c.l / 2 + S * j;
    pecas.push(cilindro("ferragem", "roldana", "y", x, c.a / 2 - trilhoH - 0.8, zj(j), 2, 1.5));
    if (j > 0 && j < n) for (const y of [cy + h * 0.35, cy - h * 0.35]) pecas.push(cilindro("ferragem", "dobradica", "y", x, y, zj(j), 1.2, 6));
  }
  pecas.push(caixa("ferragem", "trinco", c.l / 2 - 2, cy, zj(n) + 1, 1.5, 6, 1));
  return { pecas, profundidadeCm: dz + sp };
}
