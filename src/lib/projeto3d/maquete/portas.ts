import { caixa, cilindro, girarGrupo, marco, painel, quadro, type Contexto, type Peca, type Resultado } from "./base";
import { bracadeira, puxadorTubular } from "./blindex";
import { correrBlindex } from "./blindex-correr";
import { deslizante } from "./deslizante";

/** Lote portas, estilo alumínio (HU-33): com marco e folhas com moldura. */
function portaAbrirAlum(c: Contexto): Resultado {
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

function portaCorrerAlum(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return deslizante(c, { marco: c.alum, perfil: c.alum, roldanas: c.alum ? "baixo" : "cima", fecho: true, puxador: c.alum ? "barra" : "concha", fixas: [] }, n);
}

function portaPivotanteAlum(c: Contexto): Resultado {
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
function portaCamaraoAlum(c: Contexto): Resultado {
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

/* ---------- Estilo Blindex (HU-34): porta de vidro temperado, sem marco ---------- */

/** Porta de abrir: placa de vidro lapidada, dobradiças de canto no topo e na base, dobradiça central, fechadura e puxador tubular. */
function portaAbrirBlindex(c: Contexto): Resultado {
  const k = c.k;
  const folhas = Math.min(2, Math.max(1, c.n));
  const folga = folhas === 2 ? 0.4 : 0;
  const w = (c.l - folga) / folhas;
  const H = c.a;
  const pecas: Peca[] = [];
  for (let i = 0; i < folhas; i++) {
    const cx = -c.l / 2 + i * (w + folga) + w / 2;
    pecas.push(painel(cx, 0, 0, w, H, c.esp, i));
    const dobra = folhas === 2 ? (i === 0 ? -1 : 1) : -1;
    const xh = cx + dobra * (w / 2 - 4 * k);
    for (const s of [-1, 1]) pecas.push(bracadeira("dobradica-canto", xh, s * (H / 2 - 3.5 * k), 0, 8 * k, 7 * k, c.esp));
    pecas.push(bracadeira("dobradica", cx + dobra * (w / 2 - 1.5 * k), 0, 0, 3 * k, 8 * k, c.esp));
    const xl = cx - dobra * (w / 2 - 4 * k);
    pecas.push(bracadeira("fechadura", xl, -H / 2 + 4 * k, 0, 8 * k, 8 * k, c.esp));
    pecas.push(...puxadorTubular(cx - dobra * (w / 2 - 9 * k), 0, 0, c.esp, Math.min(70, H * 0.33), k));
  }
  return { pecas, profundidadeCm: Math.max(c.esp + 8, 10) };
}

/** Porta de correr: folhas penduradas por cavaletes no trilho superior, guia no piso, puxador tubular e fechadura. */
function portaCorrerBlindex(c: Contexto): Resultado {
  const n = Math.max(2, c.n);
  return correrBlindex(c, { topo: "caixa", base: "guia", roldanas: "suspensa", puxador: "tubular", fechadura: true, fixas: [] }, n);
}

/** Porta pivotante: pivô superior e pivô de piso na borda da folha, fechadura de canto e puxador tubular. */
function portaPivotanteBlindex(c: Contexto): Resultado {
  const k = c.k;
  const H = c.a - 2.4;
  const xp = -c.l / 2 + 5 * k;
  const pecas: Peca[] = [painel(0, 0, 0, c.l, H, c.esp, 0)];
  pecas.push(bracadeira("pivo-sup", xp, H / 2 - 3 * k, 0, 10 * k, 6 * k, c.esp));
  pecas.push(cilindro("ferragem", "pivo-sup", "y", xp, c.a / 2 - 0.6, 0, 1.6 * k, 1.2));
  pecas.push(bracadeira("pivo-piso", xp, -H / 2 + 3 * k, 0, 10 * k, 6 * k, c.esp));
  pecas.push(caixa("ferragem", "pivo-piso", xp, -c.a / 2 + 0.6, 0, 10 * k, 1.2, c.esp + 4 * k));
  pecas.push(bracadeira("fechadura", c.l / 2 - 5 * k, -H / 2 + 4 * k, 0, 10 * k, 8 * k, c.esp));
  pecas.push(...puxadorTubular(c.l / 2 - 9 * k, 0, 0, c.esp, Math.min(70, H * 0.33), k));
  return { pecas, profundidadeCm: Math.max(c.esp + 8, 10) };
}

/** Porta camarão: folhas de vidro dobráveis em zigue-zague, penduradas no trilho superior, com dobradiças vidro com vidro. */
function portaCamaraoBlindex(c: Contexto): Resultado {
  const r = portaCamaraoAlum({ ...c, alum: false });
  const k = c.k;
  // Dobradiça vidro com vidro: braçadeira em duas partes, que abraça as duas folhas na junta.
  const pecas = r.pecas.map((p) => (p.tipo === "dobradica" ? caixa("ferragem", "dobradica-vidro", p.centro[0], p.centro[1], p.centro[2], 2.2 * k, 8 * k, 2.2 * k) : p));
  return { ...r, pecas };
}

export const portaAbrir = (c: Contexto) => (c.alum ? portaAbrirAlum(c) : portaAbrirBlindex(c));
export const portaCorrer = (c: Contexto) => (c.alum ? portaCorrerAlum(c) : portaCorrerBlindex(c));
export const portaPivotante = (c: Contexto) => (c.alum ? portaPivotanteAlum(c) : portaPivotanteBlindex(c));
export const portaCamarao = (c: Contexto) => (c.alum ? portaCamaraoAlum(c) : portaCamaraoBlindex(c));
