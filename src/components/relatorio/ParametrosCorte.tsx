"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { paraCampo } from "@/lib/decimal";
import { salvarParametros } from "@/lib/planoCorte/api";
import { validarParametros, type ErrosParametros } from "@/lib/planoCorte/parametros";
import { MSG_CORTE } from "@/lib/planoCorte/tipos";
import { textoDaFalha } from "@/lib/recurso";

/** Cartão "Parâmetros de corte" (FR-007): comprimento da barra e perda de serra. Sem conexão, avisa e mantém o digitado (FR-012). */
export default function ParametrosCorte({
  comprimentoBarraCm,
  perdaSerraCm,
  onSalvo,
}: {
  comprimentoBarraCm: string;
  perdaSerraCm: string;
  onSalvo: () => void;
}) {
  const id = useId();
  const [barra, setBarra] = useState(() => paraCampo(comprimentoBarraCm));
  const [serra, setSerra] = useState(() => paraCampo(perdaSerraCm));
  const [erros, setErros] = useState<ErrosParametros>({});
  const [geral, setGeral] = useState("");
  const [info, setInfo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);
  const concluidoEm = useRef(0);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current || Date.now() - concluidoEm.current < 1500) return;
    setGeral("");
    setInfo("");
    const v = validarParametros(barra, serra);
    setErros(v.erros);
    if (!v.dados) return;
    if (!navigator.onLine) return setGeral(MSG_CORTE.semConexaoSalvar);
    trava.current = true;
    setEnviando(true);
    const r = await salvarParametros(v.dados);
    trava.current = false;
    setEnviando(false);
    if (r.ok) {
      concluidoEm.current = Date.now();
      setInfo(r.mensagem || "Parâmetros de corte salvos.");
      return onSalvo();
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setGeral(textoDaFalha(r));
  }

  const erro = (c: keyof ErrosParametros) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: keyof ErrosParametros) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label="Parâmetros de corte">
      <h3>Parâmetros de corte</h3>
      <div className="campo">
        <label htmlFor={`${id}-barra`}>Comprimento da barra (cm)</label>
        <input id={`${id}-barra`} className="f" inputMode="decimal" value={barra} onChange={(e) => setBarra(e.target.value)} {...liga("barra")} />
        {erro("barra")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-serra`}>Perda de serra (cm)</label>
        <input id={`${id}-serra`} className="f" inputMode="decimal" value={serra} onChange={(e) => setSerra(e.target.value)} {...liga("serra")} />
        {erro("serra")}
      </div>
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      {info && (
        <div className="aviso" role="status">
          {info}
        </div>
      )}
      <button type="submit" className="btn block" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar parâmetros"}
      </button>
    </form>
  );
}
