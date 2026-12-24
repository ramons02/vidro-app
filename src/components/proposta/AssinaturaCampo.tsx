"use client";
import { useRef, useState } from "react";
import { MSG_PROPOSTA } from "@/lib/propostas/tipos";

/** Resolução interna fixa: girar o aparelho ou redimensionar a janela não apaga o desenho. */
export const LARGURA_CANVAS = 600;
export const ALTURA_CANVAS = 260;
const COR_TRACO = "#100072";
const ESPESSURA = 5;

/** Falha devolvida a quem chama; `limpar` apaga o desenho (imagem recusada pelo servidor). */
export type FalhaAssinar = { mensagem: string; limpar?: boolean };

type Props = {
  /** Sem conexão o toque em Assinar avisa e mantém o desenho. */
  online: boolean;
  /** Campo desabilitado (orçamento em Rascunho): mostra o motivo e não aceita traço. */
  desabilitado?: boolean;
  motivo?: string;
  /** Título e texto de aceite; `aceite` nulo omite o parágrafo (assinatura de entrega da HU-18). */
  titulo?: string;
  aceite?: string | null;
  /** Recebe o PNG em base64 puro; devolve nulo quando registrou. */
  onAssinar: (imagemPng: string) => Promise<FalhaAssinar | null>;
};

/**
 * Campo de assinatura por desenho (HU-14): dedo, caneta ou mouse por eventos de ponteiro, fundo transparente e
 * traço índigo. O campo bloqueia a rolagem durante o traço (`touch-action: none`). O desenho só vive na tela:
 * não é guardado no aparelho e só sai no pedido de registro.
 */
export default function AssinaturaCampo({
  online,
  desabilitado = false,
  motivo,
  titulo = "Assinatura",
  aceite = MSG_PROPOSTA.assinaturaTexto,
  onAssinar,
}: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const traco = useRef<{ id: number; x: number; y: number } | null>(null);
  const trava = useRef(false);
  const [temTraco, setTemTraco] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");

  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = tela.current!;
    const r = c.getBoundingClientRect();
    const sx = r.width > 0 ? LARGURA_CANVAS / r.width : 1;
    const sy = r.height > 0 ? ALTURA_CANVAS / r.height : 1;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }

  function contexto() {
    const ctx = tela.current?.getContext("2d") ?? null;
    if (ctx) {
      ctx.strokeStyle = COR_TRACO;
      ctx.fillStyle = COR_TRACO;
      ctx.lineWidth = ESPESSURA;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
    return ctx;
  }

  function iniciar(e: React.PointerEvent<HTMLCanvasElement>) {
    if (desabilitado || enviando || traco.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    tela.current?.setPointerCapture?.(e.pointerId);
    const p = ponto(e);
    traco.current = { id: e.pointerId, ...p };
    // Um toque sem movimento conta como traço: desenha um ponto.
    const ctx = contexto();
    if (ctx) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, ESPESSURA / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    setTemTraco(true);
    setAviso("");
  }

  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    const t = traco.current;
    if (!t || t.id !== e.pointerId) return;
    e.preventDefault();
    const p = ponto(e);
    const ctx = contexto();
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    traco.current = { id: t.id, ...p };
  }

  function encerrar(e: React.PointerEvent<HTMLCanvasElement>) {
    if (traco.current?.id === e.pointerId) traco.current = null;
  }

  function limparTela() {
    const c = tela.current;
    c?.getContext("2d")?.clearRect(0, 0, LARGURA_CANVAS, ALTURA_CANVAS);
    traco.current = null;
    setTemTraco(false);
  }

  function limpar() {
    if (enviando) return;
    limparTela();
    setAviso("");
  }

  async function assinar() {
    if (trava.current || !temTraco || desabilitado) return;
    setAviso("");
    if (!online) return setAviso(MSG_PROPOSTA.assinaturaSemConexao);
    const url = tela.current?.toDataURL("image/png") ?? "";
    const imagem = url.split(",")[1] ?? "";
    if (!imagem) return setAviso(MSG_PROPOSTA.assinaturaFalha);
    trava.current = true;
    setEnviando(true);
    const falha = await onAssinar(imagem);
    trava.current = false;
    setEnviando(false);
    if (falha) {
      if (falha.limpar) limparTela();
      setAviso(falha.mensagem);
    }
  }

  return (
    <section className="assinatura card" aria-label={titulo === "Assinatura" ? "Assinatura do cliente" : titulo}>
      <h3>{titulo}</h3>
      {aceite && <p className="assinatura-aceite">{aceite}</p>}
      {desabilitado && motivo && (
        <div className="aviso" role="status">
          {motivo}
        </div>
      )}
      <canvas
        ref={tela}
        className={`assinatura-area${desabilitado ? " desabilitada" : ""}`}
        width={LARGURA_CANVAS}
        height={ALTURA_CANVAS}
        role="img"
        aria-label="Área de assinatura"
        style={{ touchAction: "none" }}
        onPointerDown={iniciar}
        onPointerMove={mover}
        onPointerUp={encerrar}
        onPointerCancel={encerrar}
        onContextMenu={(e) => e.preventDefault()}
      />
      {aviso && (
        <div className="aviso" role="alert">
          {aviso}
        </div>
      )}
      <div className="assinatura-acoes">
        <button type="button" className="btn ghost" onClick={limpar} disabled={desabilitado || enviando || !temTraco}>
          Limpar
        </button>
        <button type="button" className="btn" onClick={assinar} disabled={desabilitado || enviando || !temTraco}>
          Assinar
        </button>
      </div>
    </section>
  );
}
