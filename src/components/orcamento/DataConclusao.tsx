"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarOrcamento, registrarConclusao } from "@/lib/orcamentos/api";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";

export const MSG_CONCLUSAO = {
  semConexao: "A data de conclusão exige conexão.",
  salva: "Data de conclusão salva.",
  futura: "Informe uma data entre a aprovação e hoje.",
  erro: "Não foi possível salvar a data de conclusão. Tente novamente.",
} as const;

/** Data de hoje no aparelho, "2026-12-23", para limitar o campo. */
function hoje(): string {
  const d = new Date();
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/**
 * Data de conclusão da obra (HU-30, FR-011): aparece só no orçamento Aprovado, não altera valores e pode ser
 * corrigida. Exige conexão; a API confere a faixa (entre a aprovação e hoje).
 */
export default function DataConclusao({ idServidor }: { idServidor: number | null }) {
  const id = useId();
  const online = useOnline();
  const [aprovado, setAprovado] = useState(false);
  const [data, setData] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  useEffect(() => {
    if (idServidor === null || !navigator.onLine) return;
    let vivo = true;
    void buscarOrcamento(idServidor).then((r) => {
      if (!vivo) return;
      if (r.ok && r.dados?.status === "APROVADO") {
        setAprovado(true);
        setData(r.dados.dataConclusao ?? "");
      } else if (!r.ok && r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      }
    });
    return () => {
      vivo = false;
    };
  }, [idServidor]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current || idServidor === null) return;
    setErro("");
    setAviso("");
    if (data !== "" && data > hoje()) return setErro(MSG_CONCLUSAO.futura);
    if (!navigator.onLine) return setErro(MSG_CONCLUSAO.semConexao);
    emEnvio.current = true;
    setEnviando(true);
    const r = await registrarConclusao(idServidor, data === "" ? null : data);
    emEnvio.current = false;
    setEnviando(false);
    if (r.ok) return setAviso(r.mensagem || MSG_CONCLUSAO.salva);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(r.tipo === "rede" ? MSG_CONCLUSAO.semConexao : textoDaFalha(r) || MSG_CONCLUSAO.erro);
  }

  if (!aprovado) return null;
  return (
    <form className="card" onSubmit={salvar} noValidate aria-label="Conclusão da obra">
      <div className="campo">
        <label htmlFor={`${id}-data`}>Data de conclusão da obra</label>
        <input
          id={`${id}-data`}
          className="f"
          type="date"
          max={hoje()}
          value={data}
          disabled={!online}
          onChange={(ev) => setData(ev.target.value)}
        />
      </div>
      {!online && (
        <div className="aviso" role="status">
          {MSG_CONCLUSAO.semConexao}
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
      <div className="form-acoes">
        <button type="submit" className="btn" disabled={enviando || !online}>
          {enviando ? "Salvando…" : "Salvar data"}
        </button>
      </div>
    </form>
  );
}
