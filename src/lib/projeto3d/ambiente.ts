import type { Posicao } from "./tipos";

export const POSICAO_PADRAO: Posicao = { x: 0.5, y: 0.5, largura: 0.3, rotacao: 0, giro: 0 };
export const LARGURA_MIN = 0.05;
export const ROTACAO_MAX = 45;
export const GIRO_MAX = 60;

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const arred = (v: number, casas: number) => Number(v.toFixed(casas));

/** Mantém a posição nos limites aceitos pelo servidor (FR-010) e com o número de casas que ele guarda. */
export function limitarPosicao(p: Posicao): Posicao {
  const ok = (v: number, padrao: number) => (Number.isFinite(v) ? v : padrao);
  return {
    x: arred(limitar(ok(p.x, POSICAO_PADRAO.x), 0, 1), 4),
    y: arred(limitar(ok(p.y, POSICAO_PADRAO.y), 0, 1), 4),
    largura: arred(limitar(ok(p.largura, POSICAO_PADRAO.largura), LARGURA_MIN, 1), 4),
    rotacao: arred(limitar(ok(p.rotacao, 0), -ROTACAO_MAX, ROTACAO_MAX), 1),
    giro: arred(limitar(ok(p.giro, 0), -GIRO_MAX, GIRO_MAX), 1),
  };
}

/** Ponto de toque ou do mouse convertido em fração da foto (centro da peça), limitado às bordas. */
export function moverPara(clientX: number, clientY: number, caixa: { left: number; top: number; width: number; height: number }) {
  return { x: limitar((clientX - caixa.left) / caixa.width, 0, 1), y: limitar((clientY - caixa.top) / caixa.height, 0, 1) };
}

/**
 * Câmera ortográfica sobre a foto: a unidade é o cm e `cmPorPx` faz a largura da peça ocupar a fração `largura` da foto,
 * qualquer que seja o tamanho da tela (SC-004). O centro sai em cm a partir do centro da foto, com y para cima.
 */
export function projetarAmbiente(p: Posicao, larguraPecaCm: number, larguraTelaPx: number, alturaTelaPx: number) {
  const cmPorPx = larguraPecaCm / (p.largura * larguraTelaPx);
  return {
    cmPorPx,
    centroXCm: (p.x - 0.5) * larguraTelaPx * cmPorPx,
    centroYCm: -(p.y - 0.5) * alturaTelaPx * cmPorPx,
  };
}

const pct = (v: number) => `${Number((v * 100).toFixed(2))}%`;

/** Caixa de referência da peça sobre a foto, em porcentagens (independe do tamanho da tela). */
export function estiloMarcador(p: Posicao) {
  return { left: pct(p.x), top: pct(p.y), width: pct(p.largura) };
}
