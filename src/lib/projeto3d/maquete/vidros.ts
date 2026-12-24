import { caixa, cilindro, type Contexto, type Peca, type Resultado } from "./base";

/** Lote vidro liso, espelho e tampo: espessura, borda e fixadores do produto. */
function bordas(c: Contexto, l: number, a: number, z: number, esp: number, horizontal = false): Peca[] {
  if (!c.acabamento) return [];
  const o: Peca[] = [];
  if (c.acabamento === "bisote") {
    // Faixa chanfrada vista na face: quatro tiras de 2 cm junto da borda.
    const f = Math.min(2, Math.min(l, a) / 6);
    const zf = z + esp / 2 + 0.03;
    if (horizontal) {
      for (const s of [-1, 1]) {
        o.push(caixa("borda", "borda", 0, esp / 2 + 0.03, s * (a / 2 - f / 2), l, 0.06, f));
        o.push(caixa("borda", "borda", s * (l / 2 - f / 2), esp / 2 + 0.03, 0, f, 0.06, a - 2 * f));
      }
      return o;
    }
    for (const s of [-1, 1]) {
      o.push(caixa("borda", "borda", 0, s * (a / 2 - f / 2), zf, l, f, 0.06));
      o.push(caixa("borda", "borda", s * (l / 2 - f / 2), 0, zf, f, a - 2 * f, 0.06));
    }
    return o;
  }
  // Lapidado e polido: faixa de borda um pouco mais grossa que o vidro, que mostra a espessura trabalhada.
  const t = 0.4;
  const d = esp + 0.12;
  if (horizontal) {
    for (const s of [-1, 1]) {
      o.push(caixa("borda", "borda", 0, 0, s * (a / 2 - t / 2), l, d, t));
      o.push(caixa("borda", "borda", s * (l / 2 - t / 2), 0, 0, t, d, a - 2 * t));
    }
    return o;
  }
  for (const s of [-1, 1]) {
    o.push(caixa("borda", "borda", 0, s * (a / 2 - t / 2), z, l, t, d));
    o.push(caixa("borda", "borda", s * (l / 2 - t / 2), 0, z, t, a - 2 * t, d));
  }
  return o;
}

export function vidroLiso(c: Contexto): Resultado {
  const pecas: Peca[] = [caixa("vidro", "vidro", 0, 0, 0, c.l, c.a, c.esp, 0), ...bordas(c, c.l, c.a, 0, c.esp)];
  const inset = Math.min(8, Math.min(c.l, c.a) / 4);
  if (c.temperado) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) pecas.push(cilindro("ferragem", "botao", "z", sx * (c.l / 2 - inset), sy * (c.a / 2 - inset), 0, 3.5, c.esp + 2.4));
  } else {
    for (const sx of [-1, 1]) pecas.push(caixa("ferragem", "calco", sx * c.l * 0.25, -c.a / 2 + 0.5, 0, Math.min(6, c.l / 5), 1, c.esp + 0.6));
  }
  return { pecas, profundidadeCm: Math.max(c.esp + 2.4, 3) };
}

export function espelho(c: Contexto): Resultado {
  const e = Math.min(c.esp, 0.6);
  const pecas: Peca[] = [caixa("espelho", "espelho", 0, 0, 0, c.l, c.a, e, 0), ...bordas(c, c.l, c.a, 0, e)];
  const inset = Math.min(6, Math.min(c.l, c.a) / 4);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pecas.push(cilindro("ferragem", "botao", "z", sx * (c.l / 2 - inset), sy * (c.a / 2 - inset), 0, 2.6, e + 1.6));
  return { pecas, profundidadeCm: Math.max(e + 1.6, 2.5) };
}

/** Tampo deitado: largura em x, profundidade da mesa em z, espessura e pés de apoio em y. */
export function tampo(c: Contexto): Resultado {
  const pe = 3;
  const y0 = pe + c.esp / 2;
  const pecas: Peca[] = [caixa("vidro", "vidro", 0, y0, 0, c.l, c.esp, c.a, 0)];
  for (const p of bordas(c, c.l, c.a, 0, c.esp, true)) pecas.push({ ...p, centro: [p.centro[0], p.centro[1] + y0, p.centro[2]] });
  const inset = Math.min(8, Math.min(c.l, c.a) / 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pecas.push(cilindro("vedacao", "pe-apoio", "y", sx * (c.l / 2 - inset), pe / 2, sz * (c.a / 2 - inset), 4, pe));
  return { pecas, profundidadeCm: c.a, alturaCm: pe + c.esp, vista: "superior" };
}
