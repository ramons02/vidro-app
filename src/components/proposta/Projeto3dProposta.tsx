"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { baixarQrCode, buscarEstado, criarLink, desativarLink, renovarLink } from "@/lib/projeto3d/adminApi";
import { MSG_3D, type EstadoLink } from "@/lib/projeto3d/tipos";
import "@/components/projeto3d/projeto3d.css";

type Fase = { fase: "carregando" } | { fase: "ok"; estado: EstadoLink; url: string | null } | { fase: "falha" };

/**
 * QR Code "Veja em 3D" na proposta (HU-28, FR-002) e os botões de desativar e gerar novo link (FR-012). O link é criado na
 * primeira vez em que a tela precisa dele e nunca recriado sozinho depois de desativado. Exige conexão.
 */
export default function Projeto3dProposta({ orcamentoId, online, referencia }: { orcamentoId: number | null; online: boolean; referencia: string }) {
  const [fase, setFase] = useState<Fase>({ fase: "carregando" });
  const [qr, setQr] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [avisoPdf, setAvisoPdf] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const urlQr = useRef("");

  const trocarQr = useCallback((blob: Blob | null) => {
    if (urlQr.current) URL.revokeObjectURL(urlQr.current);
    urlQr.current = blob ? URL.createObjectURL(blob) : "";
    setQr(urlQr.current);
  }, []);

  const carregarQr = useCallback(
    async (id: number) => {
      const r = await baixarQrCode(id);
      if (r.ok) return trocarQr(r.blob);
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      trocarQr(null);
      setFase({ fase: "falha" });
    },
    [trocarQr],
  );

  useEffect(() => {
    if (orcamentoId === null || !online) return;
    let vivo = true;
    (async () => {
      const e = await buscarEstado(orcamentoId);
      if (!vivo) return;
      if (!e.ok) {
        if (e.tipo === "sessao") return expirarSessao(MSG.sessao);
        return setFase({ fase: "falha" });
      }
      let { estado, url } = e.dados;
      if (estado === "NAO_CRIADO") {
        const c = await criarLink(orcamentoId);
        if (!vivo) return;
        if (!c.ok) {
          if (c.tipo === "sessao") return expirarSessao(MSG.sessao);
          return setFase({ fase: "falha" });
        }
        estado = "VIGENTE";
        url = c.dados?.url ?? null;
      }
      setFase({ fase: "ok", estado, url });
      if (estado === "VIGENTE") await carregarQr(orcamentoId);
    })();
    return () => {
      vivo = false;
    };
  }, [orcamentoId, online, carregarQr]);

  useEffect(
    () => () => {
      if (urlQr.current) URL.revokeObjectURL(urlQr.current);
    },
    [],
  );

  async function mudar(acao: "desativar" | "renovar") {
    if (orcamentoId === null || ocupado) return;
    setOcupado(true);
    setMensagem("");
    const r = await (acao === "desativar" ? desativarLink(orcamentoId) : renovarLink(orcamentoId));
    setOcupado(false);
    setConfirmando(false);
    if (!r.ok) {
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return setMensagem(r.mensagem);
    }
    setMensagem(r.mensagem || (acao === "desativar" ? "Link 3D desativado." : "Novo link 3D criado."));
    setAvisoPdf(true);
    if (acao === "desativar") {
      trocarQr(null);
      setFase({ fase: "ok", estado: "DESATIVADO", url: null });
    } else {
      const url = (r.dados as { url?: string } | null)?.url ?? null;
      setFase({ fase: "ok", estado: "VIGENTE", url });
      await carregarQr(orcamentoId);
    }
  }

  let corpo: React.ReactNode;
  if (!online) corpo = <p className="aviso" role="status">{MSG_3D.qrSemConexao}</p>;
  else if (orcamentoId === null) corpo = <p className="aviso" role="status">{MSG_3D.qrSincronizar}</p>;
  else if (fase.fase === "falha") corpo = <p className="aviso" role="status">{MSG_3D.qrFalha}</p>;
  else if (fase.fase === "carregando") corpo = <p role="status">Carregando...</p>;
  else if (fase.estado === "DESATIVADO") {
    corpo = (
      <>
        <p className="aviso" role="status">{MSG_3D.desativado}</p>
        <div className="p3d-acoes">
          <button type="button" className="btn" disabled={ocupado} onClick={() => void mudar("renovar")}>
            Gerar novo link
          </button>
        </div>
      </>
    );
  } else {
    corpo = (
      <>
        <div className="p3d-qr">
          {/* QR Code gerado pelo servidor; o endereço é um blob local. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} alt="QR Code: Veja em 3D" /> : <p role="status">Carregando...</p>}
          <div>
            {fase.url && (
              <p>
                <a href={fase.url} target="_blank" rel="noopener noreferrer">
                  Abrir a visualização 3D
                </a>
              </p>
            )}
          </div>
        </div>
        {confirmando ? (
          <div className="p3d-acoes">
            <button type="button" className="btn perigo" disabled={ocupado} onClick={() => void mudar("desativar")}>
              Confirmar desativação
            </button>
            <button type="button" className="btn ghost" disabled={ocupado} onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          <div className="p3d-acoes">
            <button type="button" className="btn ghost perigo-borda" onClick={() => setConfirmando(true)}>
              Desativar link 3D
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="p3d-bloco" aria-label="Veja em 3D">
      <h3>Veja em 3D</h3>
      {corpo}
      {mensagem && (
        <p className="aviso" role="status">
          {mensagem}
        </p>
      )}
      {avisoPdf && (
        <p className="aviso" role="status">
          {MSG_3D.pdfAntigo}
        </p>
      )}
      <Link href={`/sistema/orcamentos/${referencia}/projeto-3d`} className="btn ghost block">
        Foto do local e posição da peça
      </Link>
    </section>
  );
}
