import { caixa, cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { perfilUHorizontal } from "./blindex";

/** Lote outros: divisória, vitrine, fachada e pele de vidro. */
export function divisoria(c: Contexto): Resultado {
  const n = c.exato ? c.n : Math.max(c.n, Math.ceil(c.l / 150));
  const g = 1;
  const wp = (c.l - (n - 1) * g) / n;
  const prof = Math.max(3, c.esp + 1.6);
  const base = 3;
  const topo = 2;
  const h = c.a - base - topo;
  const cy = (base - topo) / 2;
  const pecas: Peca[] = [caixa("trilho", "perfil-u", 0, -c.a / 2 + base / 2, 0, c.l, base, prof), caixa("trilho", "perfil-u", 0, c.a / 2 - topo / 2, 0, c.l, topo, prof)];
  for (let i = 0; i < n; i++) pecas.push(painel(-c.l / 2 + i * (wp + g) + wp / 2, cy, 0, wp, h, c.esp, i));
  for (let j = 0; j <= n; j++) {
    const x = j === 0 ? -c.l / 2 + 2 : j === n ? c.l / 2 - 2 : -c.l / 2 + j * (wp + g) - g / 2;
    for (const y of [cy + h / 2 - 12, cy - h / 2 + 12]) pecas.push(caixa("ferragem", "presilha", x, y, 0, 2, 6, c.esp + 1));
  }
  return { pecas, profundidadeCm: prof };
}

export function vitrine(c: Contexto): Resultado {
  const D = Math.max(30, Math.min(60, c.l * 0.5));
  const e = c.esp;
  const base = 6;
  const hv = c.a - base - e;
  const cyv = -c.a / 2 + base + hv / 2;
  const iw = c.l - 2 * e;
  const pecas: Peca[] = [perfilUHorizontal(0, -c.a / 2 + base / 2, 0, c.l, base, D)];
  pecas.push(caixa("vidro", "vidro", 0, c.a / 2 - e / 2, 0, c.l, e, D, 0));
  for (const s of [-1, 1]) pecas.push(caixa("vidro", "vidro", s * (c.l / 2 - e / 2), cyv, 0, e, hv, D, 1));
  pecas.push(caixa("vidro", "vidro", 0, cyv, -D / 2 + e / 2, iw, hv, e, 2));
  pecas.push(caixa("vidro", "vidro", 0, cyv, D / 2 - e / 2, iw, hv, e, 3));
  for (const f of [1 / 3, 2 / 3]) {
    const y = -c.a / 2 + base + hv * f;
    pecas.push(caixa("vidro", "vidro", 0, y, 0, iw, e, D - 2 * e, 4));
    for (const s of [-1, 1]) pecas.push(cilindro("ferragem", "suporte", "x", s * (iw / 2 - 0.4), y - e / 2 - 0.6, 0, 1, 1.4));
  }
  pecas.push(caixa("ferragem", "fechadura", iw / 2 - 4, cyv, D / 2 + 0.4, 2.4, 4, 0.8));
  return { pecas, profundidadeCm: D };
}

function fachadaAlum(c: Contexto): Resultado {
  const cols = Math.max(2, Math.min(8, Math.round(c.l / 90)));
  const lin = Math.max(1, Math.min(6, Math.round(c.a / 120)));
  const pm = Math.max(2, Math.min(4, Math.min(c.l, c.a) * 0.03));
  const prof = 6;
  const cw = (c.l - pm) / cols;
  const ch = (c.a - pm) / lin;
  const x = (j: number) => -c.l / 2 + pm / 2 + j * cw;
  const y = (k: number) => -c.a / 2 + pm / 2 + k * ch;
  const pecas: Peca[] = [];
  for (let j = 0; j <= cols; j++) pecas.push(caixa("marco", "montante", x(j), 0, 0, pm, c.a, prof));
  for (let k = 0; k <= lin; k++) for (let j = 0; j < cols; j++) pecas.push(caixa("marco", "travessa", x(j) + cw / 2, y(k), 0, cw - pm, pm, prof));
  let folha = 0;
  for (let k = 0; k < lin; k++) {
    for (let j = 0; j < cols; j++) {
      const cx = x(j) + cw / 2;
      const cy = y(k) + ch / 2;
      pecas.push(painel(cx, cy, 0, cw - pm, ch - pm, c.esp, folha++));
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) pecas.push(caixa("ferragem", "grampo", cx + sx * ((cw - pm) / 2 - 1), cy + sy * ((ch - pm) / 2 - 1), prof / 2 + 0.5, 2, 2, 1));
    }
  }
  return { pecas, profundidadeCm: prof + 1 };
}

/** Pele de vidro Blindex: painéis com junta de silicone presos por aranhas de inox nos cantos, sem montantes nem travessas. */
function fachadaBlindex(c: Contexto): Resultado {
  const cols = Math.max(2, Math.min(7, Math.round(c.l / 100)));
  const lin = Math.max(1, Math.min(5, Math.round(c.a / 140)));
  const g = 1;
  const cw = (c.l - (cols - 1) * g) / cols;
  const ch = (c.a - (lin - 1) * g) / lin;
  const pecas: Peca[] = [];
  let folha = 0;
  for (let k = 0; k < lin; k++) for (let j = 0; j < cols; j++) pecas.push(painel(-c.l / 2 + j * (cw + g) + cw / 2, -c.a / 2 + k * (ch + g) + ch / 2, 0, cw, ch, c.esp, folha++));
  const ex = (j: number) => (j === 0 ? -c.l / 2 + 3 : j === cols ? c.l / 2 - 3 : -c.l / 2 + j * (cw + g) - g / 2);
  const ey = (k: number) => (k === 0 ? -c.a / 2 + 3 : k === lin ? c.a / 2 - 3 : -c.a / 2 + k * (ch + g) - g / 2);
  const f = c.k;
  for (let k = 0; k <= lin; k++) {
    for (let j = 0; j <= cols; j++) {
      pecas.push(cilindro("ferragem", "aranha", "z", ex(j), ey(k), 0, 6 * f, c.esp + 2.4));
      pecas.push(cilindro("ferragem", undefined, "z", ex(j), ey(k), -c.esp / 2 - 4, 2 * f, 8));
    }
  }
  return { pecas, profundidadeCm: c.esp + 11 };
}

export const fachada = (c: Contexto) => (c.alum ? fachadaAlum(c) : fachadaBlindex(c));
