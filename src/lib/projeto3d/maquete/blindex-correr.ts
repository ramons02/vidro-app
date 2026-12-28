import { caixa, cilindro, painel, type Contexto, type Peca, type Resultado } from "./base";
import { canal, concha, kitRoldana, perfilUVertical, planoDz, puxadorTubular } from "./blindex";

export type OpcoesCorrer = {
  /** Trilho superior: canal aberto (janela e box) ou caixa com roldanas penduradas (porta e cortina). */
  topo: "canal" | "caixa";
  /** Trilho inferior: canal (janela, box), canal baixo (cortina) ou só guias de piso (porta). */
  base: "canal" | "baixo" | "guia";
  roldanas: "baixo" | "cima" | "suspensa";
  puxador: "concha" | "toalheiro" | "tubular";
  fecho?: boolean;
  trava?: boolean;
  /** Fechadura de piso da porta de correr. */
  fechadura?: boolean;
  /** Perfil U vertical nas paredes (box). */
  paredes?: boolean;
  /** Borracha de vedação nas arestas (box) em vez de escova. */
  borracha?: boolean;
  /** Índices das folhas fixas; as demais correm. */
  fixas: number[];
};

/**
 * Folhas de vidro temperado sem marco e sem moldura, em trilhos paralelos que se sobrepõem. O alumínio é só o trilho
 * superior e o inferior (e o perfil U da parede no box); as ferragens abraçam o vidro (HU-34, FR-002).
 */
export function correrBlindex(c: Contexto, o: OpcoesCorrer, n = c.n): Resultado {
  const out: Peca[] = [];
  const esp = c.esp;
  const k = c.k;
  const m = n === 1 ? 1 : n === 3 || n >= 5 ? 3 : 2;
  const dz = planoDz(esp);
  const zPlano = (i: number) => (i - (m - 1) / 2) * dz;
  const zs = Array.from({ length: m }, (_, i) => zPlano(i));
  const topH = o.topo === "canal" ? 2.6 : 5 * Math.max(0.7, k);
  const baseH = o.base === "canal" ? 1.8 : o.base === "baixo" ? 1.4 : 1.6;
  const margem = o.paredes ? 1.2 : 0;
  const W = c.l - 2 * margem;

  const yTopo = o.topo === "canal" ? c.a / 2 - 1 : c.a / 2 - topH - 2.2 * Math.max(0.7, k);
  const yBase = o.base === "canal" ? (o.roldanas === "baixo" ? -c.a / 2 + 1.7 : -c.a / 2 + 1) : o.base === "baixo" ? -c.a / 2 + 0.9 : -c.a / 2 + 1;
  const H = yTopo - yBase;
  const cy = (yTopo + yBase) / 2;

  if (o.topo === "canal") out.push(...canal(c, "topo", topH, zs, esp));
  else out.push(caixa("trilho", "trilho-sup", 0, c.a / 2 - topH / 2, 0, c.l, topH, (m - 1) * dz + esp + 3));
  if (o.base === "canal") out.push(...canal(c, "base", baseH, zs, esp));
  else if (o.base === "baixo") out.push(...canal(c, "base", baseH, zs, esp));
  else for (const z of zs) out.push(caixa("ferragem", "guia-piso", 0, -c.a / 2 + baseH / 2, z, 4.5 * k, baseH, esp + 0.8));

  if (o.paredes) for (const s of [-1, 1]) out.push(perfilUVertical(s * (c.l / 2 - 0.6), yBase, yTopo, zPlano(s < 0 ? 0 : m - 1), esp + 0.8));

  const t = n === 1 ? 0 : Math.min(3, W / (n * 4));
  const w = (W + (n - 1) * t) / n;
  const xc = (i: number) => -W / 2 + i * (w - t) + w / 2;
  const movel = (i: number) => !o.fixas.includes(i);
  const moveis = Array.from({ length: n }, (_, i) => i).filter(movel);

  for (let i = 0; i < n; i++) {
    const cx = xc(i);
    const z = zPlano(i % m);
    out.push(painel(cx, cy, z, w, H, esp, i));
    if (!movel(i)) continue;
    for (const s of [-1, 1]) {
      const x = cx + s * (w / 2 - 4.5 * k);
      if (o.roldanas === "baixo") out.push(...kitRoldana(c, x, yBase, z, esp, true));
      else if (o.roldanas === "cima") out.push(...kitRoldana(c, x, yTopo, z, esp, false));
      else {
        const yc = c.a / 2 - topH - 0.9;
        out.push(cilindro("ferragem", "roldana", "z", x, yc, z, 2.6 * k, 1));
        out.push(caixa("ferragem", "cavalete", x, (yTopo - 5 * k + c.a / 2 - topH - 0.1) / 2, z, 4.5 * k, c.a / 2 - topH - 0.1 - (yTopo - 5 * k), esp + 1));
      }
    }
    if (o.base === "canal" || o.base === "baixo") {
      // Escova ou borracha nas arestas que se sobrepõem às folhas vizinhas.
      for (const [s, ok] of [[-1, i > 0], [1, i < n - 1]] as const) {
        if (!ok) continue;
        out.push(caixa("vedacao", o.borracha ? "borracha" : "escova", cx + s * (w / 2 - 0.2), cy, z, 0.35, H * 0.86, esp + 0.12));
      }
    }
  }

  if (moveis.length > 0) {
    const pontas = moveis.length === 1 ? [moveis[0]] : [moveis[0], moveis[moveis.length - 1]];
    for (const i of pontas) {
      const z = zPlano(i % m);
      const ponta = i === pontas[0] ? -1 : 1;
      const x = xc(i) + (moveis.length === 1 ? 1 : ponta) * (w / 2 - (o.puxador === "toalheiro" ? w * 0.18 : 6.5 * k));
      if (o.puxador === "concha") out.push(concha(x, 0, z, esp, k));
      else if (o.puxador === "tubular") out.push(...puxadorTubular(x, 0, z, esp, Math.min(60, H * 0.3), k));
      else {
        // Toalheiro: barra horizontal presa por dois apoios, só na frente do box.
        const compr = Math.min(50, w * 0.7);
        const zf = z + esp / 2 + 3 * k;
        out.push(cilindro("ferragem", "toalheiro", "x", xc(i), cy * 0.2, zf, 2 * k, compr));
        for (const s of [-1, 1]) out.push(cilindro("ferragem", "puxador-apoio", "z", xc(i) + s * compr * 0.42, cy * 0.2, z + esp / 2 + 1.5 * k, 1.4 * k, 3 * k));
      }
    }
  }
  if (o.fecho && n >= 2) {
    const z0 = zPlano(0);
    const z1 = zPlano(1 % m);
    const zc = (z0 + z1) / 2;
    out.push(caixa("ferragem", "fecho", xc(1) - w / 2 + t / 2, 0, zc, 1.8 * k, Math.min(8, H * 0.16), Math.abs(z1 - z0) + esp + 0.8));
  }
  if (o.fechadura) {
    const z = zPlano((n - 1) % m);
    out.push(caixa("ferragem", "fechadura", W / 2 - 7 * k, yBase + 4 * k, z, 12 * k, 7 * k, esp + 1.1));
  }
  if (o.trava) out.push(caixa("ferragem", "trava", W / 2 - 4, yBase + 7, zPlano((n - 1) % m), 2 * k, 6 * k, esp + 0.9));
  return { pecas: out, profundidadeCm: (m - 1) * dz + esp + 3 };
}
