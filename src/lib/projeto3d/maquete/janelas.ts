import { caixa, cilindro, marco, painel, quadro, type Contexto, type Peca, type Resultado } from "./base";
import { bracadeira, perfilUHorizontal } from "./blindex";
import { correrBlindex } from "./blindex-correr";
import { deslizante } from "./deslizante";

/** Lote janelas, estilo alumínio (HU-33): esquadria cadastrada, com marco e folhas com moldura. */
function janelaCorrerAlum(c: Contexto): Resultado {
  const fixas = c.n >= 4 ? [0, c.n - 1] : [];
  return deslizante(c, { marco: true, perfil: true, roldanas: "baixo", fecho: true, puxador: "barra", fixas });
}

/** Folha única no marco, a meia profundidade, com o vão todo. */
function folhaUnica(c: Contexto) {
  const W = c.l - 2 * c.p;
  const H = c.a - 2 * c.p;
  const sp = c.prof * 0.5;
  return { W, H, sp, pecas: [...marco(c.l, c.a, c.p, c.prof), ...quadro(0, 0, 0, W, H, c.p * 0.6, sp, c.esp, 0)] };
}

function janelaMaximarAlum(c: Contexto): Resultado {
  const { W, H, sp, pecas } = folhaUnica(c);
  const z = sp / 2 + 0.3;
  for (const s of [-1, 1]) {
    const braco = caixa("ferragem", "braco", s * (W / 2 - 2.5), -H * 0.18, z, 0.6, Math.max(2, H * 0.28), 0.5);
    braco.incl = s * 0.5;
    pecas.push(braco);
  }
  pecas.push(caixa("ferragem", "fecho", 0, -H / 2 + c.p * 0.3, z, 3, 1.4, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

function janelaBasculanteAlum(c: Contexto): Resultado {
  const { W, H, sp, pecas } = folhaUnica(c);
  for (const s of [-1, 1]) pecas.push(cilindro("ferragem", "pivo", "z", s * (W / 2 - 2.5), 0, sp / 2 + 0.4, 2.4, 0.8));
  pecas.push(caixa("ferragem", "fecho", 0, -H / 2 + c.p * 0.3, sp / 2 + 0.4, 3, 1.4, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

function janelaPivotanteAlum(c: Contexto): Resultado {
  const { H, sp, pecas } = folhaUnica(c);
  for (const s of [-1, 1]) pecas.push(cilindro("ferragem", "pivo", "z", 0, s * (H / 2 - 2.5), sp / 2 + 0.4, 2.4, 0.8));
  pecas.push(caixa("ferragem", "fecho", c.l / 2 - c.p - 2, 0, sp / 2 + 0.4, 1.4, 6, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

function janelaFixaAlum(c: Contexto): Resultado {
  const W = c.l - 2 * c.p;
  const H = c.a - 2 * c.p;
  const pecas: Peca[] = [...marco(c.l, c.a, c.p, c.prof), painel(0, 0, 0, W, H, c.esp, 0)];
  const g = c.esp / 2 + 0.2;
  for (const s of [-1, 1]) {
    pecas.push(caixa("vedacao", "gaxeta", 0, s * (H / 2 - 0.4), s * g, W, 0.8, 0.4));
    pecas.push(caixa("vedacao", "gaxeta", s * (W / 2 - 0.4), 0, -s * g, 0.8, H - 1.6, 0.4));
  }
  return { pecas, profundidadeCm: c.prof };
}

function janelaAbrirAlum(c: Contexto): Resultado {
  const W = c.l - 2 * c.p;
  const H = c.a - 2 * c.p;
  const sp = c.prof * 0.5;
  const folhas = Math.min(2, Math.max(1, c.n));
  const w = W / folhas;
  const pecas: Peca[] = marco(c.l, c.a, c.p, c.prof);
  for (let i = 0; i < folhas; i++) {
    const cx = -W / 2 + i * w + w / 2;
    pecas.push(...quadro(cx, 0, 0, w, H, c.p * 0.6, sp, c.esp, i));
    const lado = folhas === 2 ? (i === 0 ? -1 : 1) : -1;
    for (const y of [-H * 0.3, H * 0.3]) pecas.push(cilindro("ferragem", "dobradica", "y", cx + lado * (w / 2 - 0.5), y, sp / 2 + 0.3, 1.2, 6));
  }
  pecas.push(caixa("ferragem", "fecho", folhas === 2 ? 0 : W / 2 - 2, 0, sp / 2 + 0.4, 1.6, 6, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

/* ---------- Estilo Blindex (HU-34): vidro sem marco e sem moldura; alumínio só de fixação ---------- */

/** Janela de correr Blindex: folhas de vidro em trilho superior e inferior, roldanas na base presas por cantoneiras. */
function janelaCorrerBlindex(c: Contexto): Resultado {
  const fixas = c.n >= 4 ? [0, c.n - 1] : [];
  return correrBlindex(c, { topo: "canal", base: "canal", roldanas: "baixo", puxador: "concha", fecho: true, fixas });
}

/** Folha única de vidro, sem moldura, ocupando o vão. */
const folhaDeVidro = (c: Contexto, ybase = 0, yTopo = 0): { H: number; cy: number; pecas: Peca[] } => {
  const H = c.a - ybase - yTopo;
  const cy = (ybase - yTopo) / 2;
  return { H, cy, pecas: [painel(0, cy, 0, c.l, H, c.esp, 0)] };
};

function janelaMaximarBlindex(c: Contexto): Resultado {
  const { H, cy, pecas } = folhaDeVidro(c);
  const k = c.k;
  for (const s of [-1, 1]) {
    pecas.push(bracadeira("dobradica", s * c.l * 0.3, c.a / 2 - 1.5 * k, 0, 6 * k, 3 * k, c.esp));
    const braco = caixa("ferragem", "braco", s * (c.l / 2 - 3 * k), cy - H * 0.12, c.esp / 2 + 0.5, 0.7, Math.max(6, H * 0.28), 0.5);
    braco.incl = s * 0.5;
    pecas.push(braco);
  }
  pecas.push(bracadeira("fecho", 0, -c.a / 2 + 1.5 * k, 0, 7 * k, 3 * k, c.esp));
  return { pecas, profundidadeCm: Math.max(c.esp + 3, 4) };
}

function janelaBasculanteBlindex(c: Contexto): Resultado {
  const { pecas } = folhaDeVidro(c);
  const k = c.k;
  for (const s of [-1, 1]) {
    pecas.push(bracadeira("pivo", s * (c.l / 2 - 1.5 * k), 0, 0, 3 * k, 9 * k, c.esp));
    pecas.push(cilindro("ferragem", "pivo", "x", s * (c.l / 2 + 0.3), 0, 0, 1.8 * k, 3));
  }
  pecas.push(bracadeira("fecho", 0, -c.a / 2 + 1.5 * k, 0, 7 * k, 3 * k, c.esp));
  return { pecas, profundidadeCm: Math.max(c.esp + 3, 4) };
}

function janelaPivotanteBlindex(c: Contexto): Resultado {
  const { pecas } = folhaDeVidro(c);
  const k = c.k;
  for (const s of [-1, 1]) {
    pecas.push(bracadeira("pivo", 0, s * (c.a / 2 - 1.5 * k), 0, 9 * k, 3 * k, c.esp));
    pecas.push(cilindro("ferragem", "pivo", "y", 0, s * (c.a / 2 + 0.3), 0, 1.8 * k, 3));
  }
  pecas.push(bracadeira("fecho", c.l / 2 - 1.5 * k, 0, 0, 3 * k, 8 * k, c.esp));
  return { pecas, profundidadeCm: Math.max(c.esp + 3, 4) };
}

/** Vidro fixo: perfil U baixo na base e dois grampos no topo; sem moldura. */
function janelaFixaBlindex(c: Contexto): Resultado {
  const k = c.k;
  const base = 2.2;
  const prof = c.esp + 1;
  const { pecas } = folhaDeVidro(c, base, 0);
  pecas.push(perfilUHorizontal(0, -c.a / 2 + base / 2, 0, c.l, base, prof));
  for (const s of [-1, 1]) pecas.push(bracadeira("grampo", s * c.l * 0.3, c.a / 2 - 2 * k, 0, 4 * k, 3.5 * k, c.esp));
  return { pecas, profundidadeCm: Math.max(prof, 4) };
}

/** Janela de abrir: uma ou duas folhas de vidro presas por dobradiças pequenas, com fecho; sem marco. */
function janelaAbrirBlindex(c: Contexto): Resultado {
  const k = c.k;
  const folhas = Math.min(2, Math.max(1, c.n));
  const folga = folhas === 2 ? 0.4 : 0;
  const w = (c.l - folga) / folhas;
  const pecas: Peca[] = [];
  for (let i = 0; i < folhas; i++) {
    const cx = -c.l / 2 + i * (w + folga) + w / 2;
    pecas.push(painel(cx, 0, 0, w, c.a, c.esp, i));
    const lado = folhas === 2 ? (i === 0 ? -1 : 1) : -1;
    for (const y of [c.a * 0.3, -c.a * 0.3]) pecas.push(bracadeira("dobradica", cx + lado * (w / 2 - 1.8 * k), y, 0, 3.6 * k, 7 * k, c.esp));
  }
  pecas.push(bracadeira("fecho", folhas === 2 ? 0 : c.l / 2 - 1.5 * k, 0, 0, folhas === 2 ? 1.6 : 3 * k, 8 * k, c.esp));
  return { pecas, profundidadeCm: Math.max(c.esp + 3, 4) };
}

export const janelaCorrer = (c: Contexto) => (c.alum ? janelaCorrerAlum(c) : janelaCorrerBlindex(c));
export const janelaMaximar = (c: Contexto) => (c.alum ? janelaMaximarAlum(c) : janelaMaximarBlindex(c));
export const janelaBasculante = (c: Contexto) => (c.alum ? janelaBasculanteAlum(c) : janelaBasculanteBlindex(c));
export const janelaPivotante = (c: Contexto) => (c.alum ? janelaPivotanteAlum(c) : janelaPivotanteBlindex(c));
export const janelaFixa = (c: Contexto) => (c.alum ? janelaFixaAlum(c) : janelaFixaBlindex(c));
export const janelaAbrir = (c: Contexto) => (c.alum ? janelaAbrirAlum(c) : janelaAbrirBlindex(c));
