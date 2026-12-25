import { caixa, cilindro, quadro, painel, marco, type Contexto, type Peca, type Resultado } from "./base";

export type OpcoesDeslizante = {
  /** Com marco de alumínio (janela e porta) ou só trilhos (box, sacada). */
  marco: boolean;
  /** Folha com perfil de alumínio ou só vidro temperado. */
  perfil: boolean;
  roldanas: "baixo" | "cima";
  fecho: boolean;
  puxador: "barra" | "concha";
  trava?: boolean;
  batente?: boolean;
  /** Índices das folhas fixas; as demais correm. */
  fixas: number[];
};

/** Folhas que se sobrepõem em planos de profundidade diferentes, com trilhos, roldanas, puxador, fecho e escovas. */
export function deslizante(c: Contexto, o: OpcoesDeslizante, n = c.n): Resultado {
  const out: Peca[] = [];
  const desl = o.marco ? c.p : 0;
  if (o.marco) out.push(...marco(c.l, c.a, c.p, c.prof));
  const W = c.l - 2 * desl;
  const railH = o.marco ? 1.2 : 2;
  const H = c.a - 2 * desl - 2 * railH;
  const m = n === 1 ? 1 : n === 3 || n >= 5 ? 3 : 2;
  const dz = c.prof / m;
  const fd = o.perfil ? Math.max(0.6, Math.min(2.4, dz - 0.5)) : Math.max(0.3, Math.min(c.esp, dz - 0.3));
  const rw = Math.min(0.9, dz - 0.2);
  const tipoTrilho = o.marco ? "trilho" : "perfil-u";
  const zPlano = (k: number) => (k - (m - 1) / 2) * dz;
  for (let k = 0; k < m; k++) {
    out.push(caixa("trilho", tipoTrilho, 0, c.a / 2 - desl - railH / 2, zPlano(k), W, railH, rw));
    out.push(caixa("trilho", tipoTrilho, 0, -c.a / 2 + desl + railH / 2, zPlano(k), W, railH, rw));
  }
  const t = n === 1 ? 0 : Math.min(3, W / (n * 4));
  const w = (W + (n - 1) * t) / n;
  const b = Math.min(c.p * 0.7, 3.5);
  const xCentro = (i: number) => -W / 2 + i * (w - t) + w / 2;
  const movel = (i: number) => !o.fixas.includes(i);
  for (let i = 0; i < n; i++) {
    const cx = xCentro(i);
    const z = zPlano(i % m);
    if (o.perfil) out.push(...quadro(cx, 0, z, w, H, b, fd, c.esp, i));
    else out.push(painel(cx, 0, z, w, H, fd, i));
    if (!movel(i)) continue;
    const frente = z + fd / 2;
    for (const s of [-1, 1]) {
      const y = o.roldanas === "baixo" ? -H / 2 + b / 2 : H / 2 - 0.9;
      out.push(cilindro("ferragem", "roldana", "z", cx + s * w * 0.38, y, z, Math.min(1.6, b), fd + 0.5));
    }
    out.push(caixa("ferragem", "guia", cx, H / 2 + 0.4, z, 2.4, 0.8, Math.max(0.4, fd * 0.5)));
    if (o.perfil) {
      for (const s of [-1, 1]) out.push(caixa("vedacao", "escova", cx + s * (w / 2 - b / 2), 0, frente + 0.15, 0.5, H * 0.88, 0.3));
    }
  }
  const moveis = Array.from({ length: n }, (_, i) => i).filter(movel);
  if (moveis.length > 0) {
    const primeira = moveis[0];
    const ultima = moveis[moveis.length - 1];
    for (const i of primeira === ultima ? [primeira] : [primeira, ultima]) {
      const z = zPlano(i % m) + (o.perfil ? fd / 2 : c.esp / 2);
      const ponta = i === primeira ? -1 : 1;
      const x = xCentro(i) + ponta * (w / 2 - (o.perfil ? b / 2 : 6));
      if (o.puxador === "barra") out.push(cilindro("ferragem", "puxador", "y", x, 0, z + 0.7, 1.2, Math.min(16, H * 0.3)));
      else out.push(cilindro("ferragem", "puxador", "z", x, 0, z + 0.4, 4, 1.2));
    }
  }
  if (o.fecho && n >= 2) {
    const z = Math.max(zPlano(0), zPlano(1 % m)) + fd / 2 + 0.4;
    out.push(caixa("ferragem", "fecho", -W / 2 + w - t / 2, 0, z, 1.8, Math.min(8, H * 0.16), 0.8));
  }
  if (o.trava) out.push(caixa("ferragem", "trava", W / 2 - 3, -H / 2 + 8, zPlano((n - 1) % m) + fd / 2 + 0.4, 2, 6, 0.8));
  if (o.batente) {
    for (const s of [-1, 1]) out.push(caixa("vedacao", "batente", s * (W / 2 - 0.25), 0, 0, 0.5, H, c.prof * 0.6));
  }
  return { pecas: out, profundidadeCm: c.prof };
}
