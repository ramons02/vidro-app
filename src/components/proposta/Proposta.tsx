"use client";
import Link from "next/link";
import AgendamentosDoOrcamento from "@/components/agenda/AgendamentosDoOrcamento";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { lerCopia } from "@/lib/calculadora/vidros";
import { carregarParametros, type Parametros } from "@/lib/orcamentos/parametros";
import { gravarRascunho, lerRascunho } from "@/lib/orcamentos/local";
import type { OrcamentoLocal, StatusOrcamento } from "@/lib/orcamentos/tipos";
import { assinarProposta, buscarAssinatura } from "@/lib/propostas/assinaturaApi";
import { aprovarOrcamento, recusarOrcamento } from "@/lib/orcamentos/api";
import { guardarLista } from "@/lib/orcamentos/listaLocal";
import { baixarPdf, buscarProposta, enviarProposta } from "@/lib/propostas/api";
import { propostaDoRascunho } from "@/lib/propostas/local";
import { dataBr, deApi, MSG_PROPOSTA, type PropostaView } from "@/lib/propostas/tipos";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import ConfirmarDecisao, { type Decisao } from "@/components/orcamento/ConfirmarDecisao";
import AssinaturaProposta from "./AssinaturaProposta";
import type { FalhaAssinar } from "./AssinaturaCampo";
import PropostaFolha from "./PropostaFolha";
import Projeto3dProposta from "./Projeto3dProposta";

const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
};

const PAUSA_APOS_ENVIO_MS = 1500;

type Carga = { estado: "carregando" } | { estado: "naoEncontrado" } | { estado: "ok" };

/** Abre uma aba em branco no toque, antes da espera da rede, para o navegador não bloquear o pop-up. */
function abrirAba(): Window | null {
  const aba = window.open("about:blank", "_blank");
  if (aba) aba.opener = null;
  return aba;
}

/**
 * Proposta do orçamento (HU-13): folha, PDF e envio por WhatsApp. Ver a folha funciona sem conexão a partir do
 * aparelho; gerar o PDF e enviar exigem conexão e um orçamento já gravado no servidor.
 */
export default function Proposta({ referencia }: { referencia: string }) {
  const online = useOnline();
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [orc, setOrc] = useState<OrcamentoLocal | null>(null);
  const [idServidor, setIdServidor] = useState<number | null>(null);
  const [view, setView] = useState<PropostaView | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<"" | "pdf" | "envio">("");
  const [aprovando, setAprovando] = useState(false);
  const [confirmando, setConfirmando] = useState<Decisao | null>(null);
  const [resultado, setResultado] = useState("");
  const [linkWhatsapp, setLinkWhatsapp] = useState("");
  const [linkPdf, setLinkPdf] = useState("");
  const [local, setLocal] = useState(false);
  const trava = useRef(false);
  const urlPdf = useRef("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const rascunho = lerRascunho(referencia);
      let parametros: Parametros | null = null;
      if (rascunho) {
        const p = await carregarParametros();
        if (p.estado === "ok") parametros = p.parametros;
        if (!vivo) return;
        setOrc(rascunho);
        setIdServidor(rascunho.idServidor ?? null);
        setView(propostaDoRascunho(rascunho, lerCopia()?.materiais ?? [], parametros));
        setLocal(true);
        setCarga({ estado: "ok" });
      }
      const id = rascunho?.idServidor ?? (/^\d+$/.test(referencia) ? Number(referencia) : null);
      if (id === null || !navigator.onLine) {
        if (!rascunho && vivo) setCarga({ estado: "naoEncontrado" });
        return;
      }
      const r = await buscarProposta(id);
      if (!vivo) return;
      if (r.ok) {
        setIdServidor(id);
        setView(deApi(r.dados));
        setOrc((atual) => (atual ? { ...atual, status: r.dados.status } : atual));
        setLocal(false);
        setCarga({ estado: "ok" });
      } else if (r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      } else if (!rascunho) {
        setCarga({ estado: "naoEncontrado" });
      }
    })();
    return () => {
      vivo = false;
    };
  }, [referencia]);

  useEffect(() => {
    return () => {
      if (urlPdf.current) URL.revokeObjectURL(urlPdf.current);
    };
  }, []);

  if (carga.estado === "carregando") return <p className="splash">Carregando...</p>;
  if (carga.estado === "naoEncontrado" || !view) {
    return (
      <>
        <h2>Proposta</h2>
        <div className="aviso" role="status">
          {MSG_PROPOSTA.naoEncontrado}
        </div>
        <Link href="/sistema/orcamentos/novo" className="btn block">
          Novo orçamento
        </Link>
      </>
    );
  }

  const status = view.status;
  const gravado = idServidor !== null && (orc === null || orc.sincronizado || orc.status !== "RASCUNHO");

  async function gerarPdf() {
    if (trava.current) return;
    setAviso("");
    setLinkPdf("");
    if (!online) return setAviso(MSG_PROPOSTA.semConexaoPdf);
    if (!gravado || idServidor === null) return setAviso(MSG_PROPOSTA.sincronizarPdf);
    trava.current = true;
    setOcupado("pdf");
    const aba = abrirAba();
    const r = await baixarPdf(idServidor);
    trava.current = false;
    setOcupado("");
    if (!r.ok) {
      aba?.close();
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return setAviso(r.mensagem);
    }
    if (urlPdf.current) URL.revokeObjectURL(urlPdf.current);
    const url = URL.createObjectURL(r.blob);
    urlPdf.current = url;
    if (aba) aba.location.href = url;
    else setLinkPdf(url);
  }

  async function assinar(imagemPng: string): Promise<FalhaAssinar | null> {
    setAviso("");
    if (!gravado || idServidor === null) return { mensagem: MSG_PROPOSTA.assinaturaSincronizar };
    const r = await assinarProposta(idServidor, imagemPng);
    if (r.ok) {
      setView((v) => (v ? { ...v, assinatura: r.dados } : v));
      return null;
    }
    if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
      return { mensagem: r.mensagem };
    }
    if (r.tipo === "conflito" && r.mensagem === MSG_PROPOSTA.jaAssinada) {
      // Outro aparelho ou um duplo envio já assinou: mostra a assinatura gravada.
      const g = await buscarAssinatura(idServidor);
      if (g.ok) setView((v) => (v ? { ...v, assinatura: g.dados } : v));
      setAviso(r.mensagem);
      return null;
    }
    if (r.tipo === "validacao") return { mensagem: r.mensagem, limpar: true };
    return { mensagem: r.tipo === "erro" ? MSG_PROPOSTA.assinaturaFalha : r.mensagem };
  }

  /** Aprovar ou Recusar: exige conexão e, antes de gravar, a confirmação (FR-005, FR-008). */
  function pedirDecisao(d: Decisao) {
    if (aprovando) return;
    setAviso("");
    setResultado("");
    if (!online) return setAviso(MSG_PROPOSTA.decidirSemConexao);
    setConfirmando(d);
  }

  async function decidir() {
    if (idServidor === null || confirmando === null || trava.current) return;
    const decisao = confirmando;
    trava.current = true;
    setAviso("");
    setAprovando(true);
    const r = await (decisao === "aprovar" ? aprovarOrcamento(idServidor) : recusarOrcamento(idServidor));
    trava.current = false;
    setAprovando(false);
    if (!r.ok) {
      setConfirmando(null);
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return setAviso(r.tipo === "erro" ? MSG_PROPOSTA.falha : textoDaFalha(r));
    }
    const novo: StatusOrcamento = decisao === "aprovar" ? "APROVADO" : "RECUSADO";
    setConfirmando(null);
    setResultado(r.mensagem || (decisao === "aprovar" ? "Orçamento aprovado." : "Orçamento recusado."));
    setView((v) => (v ? { ...v, status: novo } : v));
    if (r.dados && typeof r.dados.id === "number") guardarLista([r.dados]);
    if (orc) {
      const atualizado: OrcamentoLocal = {
        ...orc,
        status: novo,
        servidor: orc.servidor ? { ...orc.servidor, status: novo } : orc.servidor,
      };
      gravarRascunho(atualizado);
      setOrc(atualizado);
    }
  }

  async function enviar() {
    if (trava.current) return;
    setAviso("");
    setLinkWhatsapp("");
    const reenvio = status !== "RASCUNHO";
    if (!online) return setAviso(reenvio ? MSG_PROPOSTA.semConexao : MSG_PROPOSTA.semConexaoRascunho);
    if (!gravado || idServidor === null) return setAviso(MSG_PROPOSTA.sincronizar);
    trava.current = true;
    setOcupado("envio");
    const aba = abrirAba();
    const r = await enviarProposta(idServidor);
    // Um segundo toque logo depois do primeiro não reenvia: o servidor devolveria o mesmo resultado (idempotente).
    setTimeout(() => {
      trava.current = false;
    }, r.ok ? PAUSA_APOS_ENVIO_MS : 0);
    setOcupado("");
    if (!r.ok) {
      aba?.close();
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return setAviso(r.tipo === "erro" ? MSG_PROPOSTA.falha : textoDaFalha(r));
    }
    const envio = r.dados;
    if (!reenvio) {
      setView((v) => (v ? { ...v, status: envio.status, validadeTexto: `válida até ${dataBr(envio.validoAte)}` } : v));
      if (orc) {
        const atualizado: OrcamentoLocal = {
          ...orc,
          status: envio.status,
          servidor: orc.servidor ? { ...orc.servidor, status: envio.status } : orc.servidor,
        };
        gravarRascunho(atualizado);
        setOrc(atualizado);
      }
    }
    if (aba) aba.location.href = envio.urlWhatsapp;
    else setLinkWhatsapp(envio.urlWhatsapp);
  }

  const podeEnviar = status !== "RECUSADO";

  return (
    <>
      <div className="orc-topo">
        <h2>
          Proposta <span className="orc-numero">{view.numeroFormatado ?? "Sem número"}</span>
        </h2>
        <div className="pills">
          <span className={`pill ${status === "RASCUNHO" ? "p-ok" : "p-blue"}`}>{ROTULO_STATUS[status]}</span>
        </div>
      </div>
      {(!online || local) && (
        <div className="aviso" role="status">
          {MSG_PROPOSTA.dadosLocais}
        </div>
      )}
      {status === "RECUSADO" && (
        <div className="aviso" role="status">
          {MSG_PROPOSTA.recusado}
        </div>
      )}
      <AgendamentosDoOrcamento orcamentoId={idServidor} />
      <PropostaFolha proposta={view} />
      <Projeto3dProposta orcamentoId={gravado ? idServidor : null} online={online} referencia={orc?.idLocal ?? referencia} />
      <AssinaturaProposta
        idServidor={idServidor}
        status={status}
        online={online}
        assinatura={view.assinatura ?? null}
        onAssinar={assinar}
        onAprovar={async () => pedirDecisao("aprovar")}
        aprovando={aprovando}
      />
      {status === "ENVIADO" && confirmando === null && (
        <div className="proposta-acoes">
          <button type="button" className="btn" onClick={() => pedirDecisao("aprovar")}>
            Aprovar
          </button>
          <button type="button" className="btn ghost perigo-borda" onClick={() => pedirDecisao("recusar")}>
            Recusar
          </button>
        </div>
      )}
      {confirmando !== null && (
        <ConfirmarDecisao
          decisao={confirmando}
          numero={view.numeroFormatado ?? "sem número"}
          ocupado={aprovando}
          onConfirmar={() => void decidir()}
          onCancelar={() => setConfirmando(null)}
        />
      )}
      {resultado && (
        <div className="aviso" role="status">
          {resultado}
        </div>
      )}
      {aviso && (
        <div className="aviso" role="alert">
          {aviso}
        </div>
      )}
      <div className="proposta-acoes">
        <button type="button" className="btn ghost" onClick={gerarPdf} disabled={ocupado !== ""}>
          Gerar PDF
        </button>
        {podeEnviar && (
          <button type="button" className="btn wa" onClick={enviar} disabled={ocupado !== ""}>
            {status === "RASCUNHO" ? "Enviar por WhatsApp" : "Reenviar por WhatsApp"}
          </button>
        )}
      </div>
      {linkWhatsapp && (
        <a className="btn block" href={linkWhatsapp} target="_blank" rel="noopener noreferrer">
          Abrir WhatsApp
        </a>
      )}
      {linkPdf && (
        <a className="btn ghost block" href={linkPdf} target="_blank" rel="noopener noreferrer">
          Abrir PDF
        </a>
      )}
      <Link href={`/sistema/orcamentos/${orc?.idLocal ?? referencia}`} className="btn ghost block proposta-volta">
        Voltar ao orçamento
      </Link>
    </>
  );
}
