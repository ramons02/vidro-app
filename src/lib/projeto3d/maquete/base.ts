/** Peças da maquete 3D (HU-33): caixas e cilindros descritos em dados, sem WebGL, para testar proporção e quantidade. */
export type V3 = [number, number, number];

export type Papel = "marco" | "trilho" | "perfilFolha" | "vidro" | "espelho" | "ferragem" | "vedacao" | "borda";

export type Peca = {
  papel: Papel;
  forma: "caixa" | "cilindro";
  /** Eixo do cilindro. */
  eixo?: "x" | "y" | "z";
  /** Centro em cm, com a origem no centro da peça (x para a direita, y para cima, z para o observador). */
  centro: V3;
  /** Largura, altura e profundidade da caixa envolvente, em cm (no cilindro, o comprimento está no eixo). */
  tamanho: V3;
  /** Giro em torno de y (porta camarão) e inclinação em torno de z (braço), em radianos. */
  giro?: number;
  incl?: number;
  /** Chave do catálogo de perfis e ferragens (lista da peça). */
  tipo?: string;
  /** Índice da folha a que o perfil ou o vidro pertence. */
  folha?: number;
};

export type Contexto = {
  /** Largura e altura totais em cm. */
  l: number;
  a: number;
  /** Folhas informadas (pelo menos 1). */
  n: number;
  /** Folhas escolhidas no item (HU-36): desenhar exatamente essas, sem acrescentar painéis pela largura. */
  exato?: boolean;
  /** Espessura do perfil e profundidade do marco. */
  p: number;
  prof: number;
  /** Espessura do vidro em cm. */
  esp: number;
  /** Peça com moldura de alumínio (esquadria cadastrada) ou só vidro temperado (Blindex). */
  alum: boolean;
  /** Fator de escala das ferragens (peças pequenas têm ferragem menor, com mínimo). */
  k: number;
  /** Acabamento da borda deduzido do nome do material. */
  acabamento: "bisote" | "lapidado" | "polido" | null;
  /** Vidro temperado (botões em vez de calços). */
  temperado: boolean;
};

export type Resultado = { pecas: Peca[]; profundidadeCm: number; alturaCm?: number; vista?: "frontal" | "superior" };

export const caixa = (papel: Papel, tipo: string | undefined, cx: number, cy: number, cz: number, w: number, h: number, d: number, folha?: number): Peca => ({
  papel,
  forma: "caixa",
  tipo,
  centro: [cx, cy, cz],
  tamanho: [w, h, d],
  folha,
});

export const cilindro = (papel: Papel, tipo: string | undefined, eixo: "x" | "y" | "z", cx: number, cy: number, cz: number, diametro: number, comprimento: number): Peca => ({
  papel,
  forma: "cilindro",
  eixo,
  tipo,
  centro: [cx, cy, cz],
  tamanho: eixo === "x" ? [comprimento, diametro, diametro] : eixo === "y" ? [diametro, comprimento, diametro] : [diametro, diametro, comprimento],
});

/** Quadro de perfil com vidro: quatro barras que se encaixam sem sobrepor e o vidro no vão. */
export function quadro(cx: number, cy: number, z: number, w: number, h: number, borda: number, prof: number, esp: number, folha: number, papelVidro: Papel = "vidro"): Peca[] {
  const b = Math.max(0.3, Math.min(borda, w / 4, h / 4));
  const t = "perfil-folha";
  return [
    caixa("perfilFolha", t, cx, cy + h / 2 - b / 2, z, w, b, prof, folha),
    caixa("perfilFolha", t, cx, cy - h / 2 + b / 2, z, w, b, prof, folha),
    caixa("perfilFolha", t, cx - w / 2 + b / 2, cy, z, b, h - 2 * b, prof, folha),
    caixa("perfilFolha", t, cx + w / 2 - b / 2, cy, z, b, h - 2 * b, prof, folha),
    caixa(papelVidro, "vidro", cx, cy, z, w - 2 * b, h - 2 * b, Math.min(esp, prof), folha),
  ];
}

/** Painel só de vidro (temperado, sem moldura). */
export const painel = (cx: number, cy: number, z: number, w: number, h: number, esp: number, folha: number, papel: Papel = "vidro"): Peca =>
  caixa(papel, "vidro", cx, cy, z, w, h, esp, folha);

/** Gira um grupo de peças em torno do eixo y no ponto (cx, cz): usado nas folhas dobradas da porta camarão. */
export function girarGrupo(pecas: Peca[], cx: number, cz: number, ang: number): Peca[] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return pecas.map((p) => {
    const dx = p.centro[0] - cx;
    const dz = p.centro[2] - cz;
    return { ...p, centro: [cx + dx * c + dz * s, p.centro[1], cz - dx * s + dz * c] as V3, giro: (p.giro ?? 0) + ang };
  });
}

/** Metade da extensão de uma peça em cada eixo, considerando giro e inclinação. */
export function meiaExtensao(p: Peca): V3 {
  let [w, h, d] = p.tamanho.map((v) => v / 2) as V3;
  if (p.incl) {
    const c = Math.abs(Math.cos(p.incl));
    const s = Math.abs(Math.sin(p.incl));
    [w, h] = [w * c + h * s, w * s + h * c];
  }
  if (p.giro) {
    const c = Math.abs(Math.cos(p.giro));
    const s = Math.abs(Math.sin(p.giro));
    [w, d] = [w * c + d * s, w * s + d * c];
  }
  return [w, h, d];
}

/** Marco retangular: soleira, cabeçote e duas laterais; devolve também o vão livre. */
export function marco(l: number, a: number, p: number, prof: number, soleira = true): Peca[] {
  const lateralH = soleira ? a - 2 * p : a - p;
  const cy = soleira ? 0 : -p / 2;
  const t = "marco";
  const o = [
    caixa("marco", t, 0, a / 2 - p / 2, 0, l, p, prof),
    caixa("marco", t, -(l / 2 - p / 2), cy, 0, p, lateralH, prof),
    caixa("marco", t, l / 2 - p / 2, cy, 0, p, lateralH, prof),
  ];
  if (soleira) o.push(caixa("marco", t, 0, -(a / 2 - p / 2), 0, l, p, prof));
  return o;
}
