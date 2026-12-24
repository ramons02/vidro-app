"use client";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { baixarResumoFiscal, buscarOrcamento, MSG_RESUMO_FISCAL } from "@/lib/orcamentos/api";
import { entregarArquivo } from "@/lib/entregarArquivo";
import { useOnline } from "@/lib/useOnline";

/**
 * Resumo de execução para emissão fiscal (HU-29): só no orçamento Aprovado, gerado pela API a cada toque, sem guardar
 * o arquivo no aparelho. Dado obrigatório ausente vira uma lista; o PDF pode ser compartilhado ou baixado (FR-014).
 */
export default function ResumoFiscal({ idServidor }: { idServidor: number | null }) {
  const online = useOnline();
  const [aprovado, setAprovado] = useState(false);
  const [pendencias, setPendencias] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    if (idServidor === null || !navigator.onLine) return;
    let vivo = true;
    void buscarOrcamento(idServidor).then((r) => {
      if (!vivo) return;
      if (r.ok && r.dados?.status === "APROVADO") setAprovado(true);
      else if (!r.ok && r.tipo === "sessao") expirarSessao(MSG.sessao);
    });
    return () => {
      vivo = false;
    };
  }, [idServidor]);

  async function gerar() {
    if (trava.current || idServidor === null) return;
    setErro("");
    setAviso("");
    setPendencias([]);
    if (!navigator.onLine) return setErro(MSG_RESUMO_FISCAL.semConexao);
    trava.current = true;
    setOcupado(true);
    const r = await baixarResumoFiscal(idServidor);
    if (r.ok) {
      const fim = await entregarArquivo(r.blob, r.nome, true);
      if (fim === "ok") setAviso(MSG_RESUMO_FISCAL.pronto);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else if (r.tipo === "pendencias") {
      setErro(r.mensagem);
      setPendencias(r.pendencias);
    } else {
      setErro(r.mensagem);
    }
    trava.current = false;
    setOcupado(false);
  }

  if (!aprovado) return null;
  return (
    <div className="card" role="group" aria-label="Resumo para emissão fiscal">
      <button type="button" className="btn block" disabled={!online || ocupado} onClick={() => void gerar()}>
        {ocupado ? "Gerando..." : MSG_RESUMO_FISCAL.botao}
      </button>
      {!online && (
        <div className="aviso" role="status">
          {MSG_RESUMO_FISCAL.semConexao}
        </div>
      )}
      {erro && (
        <div className="erro" role="alert">
          {erro}
          {pendencias.length > 0 && (
            <ul>
              {pendencias.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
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
