"use client";
import { useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { registrarNota } from "@/lib/orcamentos/api";
import { MSG_NF, solicitarEfetivo, type TipoDocumento } from "@/lib/orcamentos/notaFiscal";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import NotaFiscalCampo from "./NotaFiscalCampo";

/**
 * Pedido de nota em orçamento já enviado ou aprovado (HU-29, FR-004): vale em qualquer situação menos Recusado, não
 * altera valores e exige conexão, porque grava direto no servidor.
 */
export default function SolicitarNotaRemota({ idServidor, inicial, tipoDocumento }: { idServidor: number; inicial: boolean | undefined; tipoDocumento: TipoDocumento }) {
  const online = useOnline();
  const [valor, setValor] = useState(solicitarEfetivo(inicial, tipoDocumento));
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const emEnvio = useRef(false);

  async function alterar(novo: boolean) {
    if (emEnvio.current) return;
    setErro("");
    setAviso("");
    if (!navigator.onLine) return setErro(MSG_NF.semConexao);
    emEnvio.current = true;
    const anterior = valor;
    setValor(novo);
    const r = await registrarNota(idServidor, novo);
    emEnvio.current = false;
    if (r.ok) return setAviso(r.mensagem || MSG_NF.salva);
    setValor(anterior);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(r.tipo === "rede" ? MSG_NF.semConexao : textoDaFalha(r) || MSG_NF.erro);
  }

  return (
    <div className="card">
      <NotaFiscalCampo solicitar={valor} tipoDocumento={tipoDocumento} desabilitado={!online} onAlterar={(v) => void alterar(v)} />
      {!online && (
        <div className="aviso" role="status">
          {MSG_NF.semConexao}
        </div>
      )}
      {erro && (
        <div className="erro" role="alert">
          {erro}
        </div>
      )}
      {aviso && (
        <div className="aviso" role="status">
          {aviso}
        </div>
      )}
    </div>
  );
}
