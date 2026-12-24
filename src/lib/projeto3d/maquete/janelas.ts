import { caixa, cilindro, marco, painel, quadro, type Contexto, type Peca, type Resultado } from "./base";
import { deslizante } from "./deslizante";

/** Lote janelas: correr (2, 3, 4 e 6 folhas), maxim-ar, basculante, pivotante, fixa e de abrir. */
export function janelaCorrer(c: Contexto): Resultado {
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

export function janelaMaximar(c: Contexto): Resultado {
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

export function janelaBasculante(c: Contexto): Resultado {
  const { W, H, sp, pecas } = folhaUnica(c);
  for (const s of [-1, 1]) pecas.push(cilindro("ferragem", "pivo", "z", s * (W / 2 - 2.5), 0, sp / 2 + 0.4, 2.4, 0.8));
  pecas.push(caixa("ferragem", "fecho", 0, -H / 2 + c.p * 0.3, sp / 2 + 0.4, 3, 1.4, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

export function janelaPivotante(c: Contexto): Resultado {
  const { H, sp, pecas } = folhaUnica(c);
  for (const s of [-1, 1]) pecas.push(cilindro("ferragem", "pivo", "z", 0, s * (H / 2 - 2.5), sp / 2 + 0.4, 2.4, 0.8));
  pecas.push(caixa("ferragem", "fecho", c.l / 2 - c.p - 2, 0, sp / 2 + 0.4, 1.4, 6, 0.8));
  return { pecas, profundidadeCm: c.prof };
}

export function janelaFixa(c: Contexto): Resultado {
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

export function janelaAbrir(c: Contexto): Resultado {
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
