"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { escalar, formatarDecimal, lerDecimal } from "@/lib/decimal";
import { gerarRecibo } from "@/lib/documentos/api";
import { MSG_DOC, type Recibo, type ResumoRecibos } from "@/lib/documentos/tipos";
import { hojeSaoPaulo } from "@/lib/financeiro/formato";
import { textoDaFalha } from "@/lib/recurso";

type Erros = { valor?: string; referencia?: string; data?: string };

/** Formulário do recibo (FR-005, FR-006): valor sugerido pela API, referência e data. A soma é conferida pela API. */
export default function ReciboForm({
  orcamentoId,
  resumo,
  referenciaInicial,
  online,
  onGerado,
}: {
  orcamentoId: number;
  resumo: ResumoRecibos;
  referenciaInicial: string;
  online: boolean;
  onGerado: (r: Recibo, mensagem: string) => void;
}) {
  const id = useId();
  const [valor, setValor] = useState(formatarDecimal(resumo.valorSugerido, 2).replace(/\./g, ""));
  const [referencia, setReferencia] = useState(referenciaInicial);
  const [data, setData] = useState(hojeSaoPaulo());
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setGeral("");
    const inv: Erros = {};
    const lido = lerDecimal(valor, { casas: 2 });
    if (!lido.ok || escalar(lido.valor, 2) <= BigInt(0)) inv.valor = MSG_DOC.valor;
    const ref = referencia.trim();
    if (ref === "" || ref.length > 200) inv.referencia = MSG_DOC.referencia;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) inv.data = MSG_DOC.dataInvalida;
    else if (data > hojeSaoPaulo()) inv.data = MSG_DOC.dataFutura;
    setErros(inv);
    if (Object.keys(inv).length > 0 || !lido.ok) return;
    if (!online || !navigator.onLine) return setGeral(MSG_DOC.semConexao);
    trava.current = true;
    setEnviando(true);
    const r = await gerarRecibo({ orcamentoId, valor: lido.valor, referencia: ref, dataRecebimento: data });
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onGerado(r.dados, r.mensagem || "Recibo gerado.");
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (r.tipo === "rede") return setGeral(MSG_DOC.semConexao);
    setGeral(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={enviar} noValidate aria-label="Gerar recibo">
      <h3>Gerar recibo</h3>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-v`}>Valor (R$)</label>
          <input id={`${id}-v`} className="f" inputMode="decimal" autoComplete="off" value={valor} onChange={(e) => setValor(e.target.value)} aria-invalid={erros.valor ? true : undefined} />
          {erros.valor && <p className="campo-erro" role="alert">{erros.valor}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-d`}>Data do recebimento</label>
          <input id={`${id}-d`} className="f" type="date" value={data} max={hojeSaoPaulo()} onChange={(e) => setData(e.target.value)} aria-invalid={erros.data ? true : undefined} />
          {erros.data && <p className="campo-erro" role="alert">{erros.data}</p>}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-r`}>Referência</label>
        <input id={`${id}-r`} className="f" maxLength={200} autoComplete="off" value={referencia} onChange={(e) => setReferencia(e.target.value)} aria-invalid={erros.referencia ? true : undefined} />
        {erros.referencia && <p className="campo-erro" role="alert">{erros.referencia}</p>}
      </div>
      {geral && <div className="aviso" role="alert">{geral}</div>}
      <button type="submit" className="btn block" disabled={enviando || !online}>
        {enviando ? "Gerando..." : "Gerar recibo"}
      </button>
    </form>
  );
}
