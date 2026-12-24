"use client";
import { useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import type { ResultadoPdf } from "@/lib/documentos/api";
import { enviarPorWhatsapp, normalizarTelefone, podeCompartilharArquivo } from "@/lib/documentos/compartilhar";
import { MSG_DOC } from "@/lib/documentos/tipos";
import { entregarArquivo } from "@/lib/entregarArquivo";

/** Abre uma aba em branco no toque, antes da espera da rede, para o navegador não bloquear o pop-up. */
function abrirAba(): Window | null {
  const aba = window.open("about:blank", "_blank");
  if (aba) aba.opener = null;
  return aba;
}

/**
 * "Gerar PDF" e "Enviar por WhatsApp" de um documento (FR-008, FR-009). O PDF é pedido na hora, com o token no
 * cabeçalho, e não fica guardado em lugar nenhum. Telefone e arquivo só passam pela memória.
 */
export default function AcoesDocumento({
  buscarPdf,
  nomeArquivo,
  telefone,
  mensagem,
  online,
}: {
  buscarPdf: () => Promise<ResultadoPdf>;
  nomeArquivo: string;
  telefone: string | null;
  mensagem: string;
  online: boolean;
}) {
  const [ocupado, setOcupado] = useState<"" | "pdf" | "envio">("");
  const [aviso, setAviso] = useState("");
  const [link, setLink] = useState("");
  const trava = useRef(false);

  async function pdf() {
    if (trava.current) return;
    setAviso("");
    setLink("");
    if (!online || !navigator.onLine) return setAviso(MSG_DOC.semConexao);
    trava.current = true;
    setOcupado("pdf");
    const r = await buscarPdf();
    trava.current = false;
    setOcupado("");
    if (!r.ok) return r.tipo === "sessao" ? expirarSessao(MSG.sessao) : setAviso(r.mensagem);
    await entregarArquivo(r.blob, nomeArquivo, false);
  }

  async function enviar() {
    if (trava.current) return;
    setAviso("");
    setLink("");
    if (!online || !navigator.onLine) return setAviso(MSG_DOC.semConexao);
    trava.current = true;
    setOcupado("envio");
    const usaLink = normalizarTelefone(telefone) !== null && !podeCompartilharArquivo();
    const aba = usaLink ? abrirAba() : null;
    const r = await buscarPdf();
    if (!r.ok) {
      trava.current = false;
      setOcupado("");
      aba?.close();
      return r.tipo === "sessao" ? expirarSessao(MSG.sessao) : setAviso(r.mensagem);
    }
    const e = await enviarPorWhatsapp(r.blob, nomeArquivo, telefone, mensagem);
    trava.current = false;
    setOcupado("");
    if (e.tipo === "link") {
      if (aba) aba.location.href = e.url;
      else setLink(e.url);
      return;
    }
    aba?.close();
    if (e.tipo === "sem-telefone") setAviso(MSG_DOC.semTelefone);
  }

  return (
    <>
      {aviso && (
        <div className="aviso" role="alert">
          {aviso}
        </div>
      )}
      <div className="proposta-acoes">
        <button type="button" className="btn ghost" onClick={pdf} disabled={!online || ocupado !== ""}>
          Gerar PDF
        </button>
        <button type="button" className="btn wa" onClick={enviar} disabled={!online || ocupado !== ""}>
          Enviar por WhatsApp
        </button>
      </div>
      {link && (
        <a className="btn block" href={link} target="_blank" rel="noopener noreferrer">
          Abrir WhatsApp
        </a>
      )}
    </>
  );
}
