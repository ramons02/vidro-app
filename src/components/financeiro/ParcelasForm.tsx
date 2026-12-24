"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { atualizarLancamento, gerarParcelas } from "@/lib/financeiro/api";
import { hojeSaoPaulo } from "@/lib/financeiro/formato";
import { MSG_FIN, type Lancamento } from "@/lib/financeiro/tipos";
import { textoDaFalha } from "@/lib/recurso";

/** "Gerar parcelas": entrada em percentual (padrão 50) e restante, ambos como receita prevista (FR-008). */
export function GerarParcelas({
  orcamentoId,
  onGeradas,
}: {
  orcamentoId: number;
  onGeradas: (mensagem: string) => void;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [percentual, setPercentual] = useState("50");
  const [entrada, setEntrada] = useState("");
  const [saldo, setSaldo] = useState("");
  const [erros, setErros] = useState<{ percentual?: string; entrada?: string; saldo?: string }>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  if (!aberto) {
    return (
      <button type="button" className="btn block" onClick={() => setAberto(true)}>
        Gerar parcelas
      </button>
    );
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setGeral("");
    const p = /^\d{1,2}$/.test(percentual.trim()) ? Number(percentual.trim()) : 0;
    const inv: typeof erros = {};
    if (p < 1 || p > 99) inv.percentual = MSG_FIN.percentual;
    if (entrada === "") inv.entrada = MSG_FIN.vencimentoEntrada;
    if (saldo === "") inv.saldo = MSG_FIN.vencimentoSaldo;
    setErros(inv);
    if (Object.keys(inv).length > 0) return;
    if (!navigator.onLine) return setGeral(MSG_FIN.semConexaoParcelas);
    trava.current = true;
    setEnviando(true);
    const r = await gerarParcelas({ orcamentoId, percentualEntrada: p, vencimentoEntrada: entrada, vencimentoSaldo: saldo });
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onGeradas(r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setGeral(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={enviar} noValidate aria-label="Gerar parcelas">
      <h3>Gerar parcelas</h3>
      <div className="campo">
        <label htmlFor={`${id}-pct`}>Entrada (%)</label>
        <input
          id={`${id}-pct`}
          className="f"
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          value={percentual}
          onChange={(e) => setPercentual(e.target.value.replace(/\D/g, ""))}
          aria-invalid={erros.percentual ? true : undefined}
        />
        {erros.percentual && <p className="campo-erro" role="alert">{erros.percentual}</p>}
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-ve`}>Vencimento da entrada</label>
          <input id={`${id}-ve`} className="f" type="date" value={entrada} onChange={(e) => setEntrada(e.target.value)} aria-invalid={erros.entrada ? true : undefined} />
          {erros.entrada && <p className="campo-erro" role="alert">{erros.entrada}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-vs`}>Vencimento do restante</label>
          <input id={`${id}-vs`} className="f" type="date" value={saldo} onChange={(e) => setSaldo(e.target.value)} aria-invalid={erros.saldo ? true : undefined} />
          {erros.saldo && <p className="campo-erro" role="alert">{erros.saldo}</p>}
        </div>
      </div>
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={() => setAberto(false)}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Gerando…" : "Gerar"}
        </button>
      </div>
    </form>
  );
}

/** "Receber": a parcela prevista vira receita realizada na data informada (FR-008). */
export function ReceberParcela({
  lancamento,
  onRecebida,
  onCancelar,
}: {
  lancamento: Lancamento;
  onRecebida: (mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [data, setData] = useState(hojeSaoPaulo());
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setErro("");
    if (data === "") return setErro(MSG_FIN.data);
    if (data > hojeSaoPaulo()) return setErro(MSG_FIN.dataFutura);
    if (!navigator.onLine) return setErro(MSG_FIN.semConexaoReceber);
    trava.current = true;
    setEnviando(true);
    const r = await atualizarLancamento(lancamento.id, {
      orcamentoId: lancamento.orcamentoId,
      tipo: lancamento.tipo,
      situacao: "REALIZADO",
      dataLancamento: data,
      vencimento: lancamento.vencimento,
      valor: lancamento.valor,
      descricao: lancamento.descricao,
    });
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onRecebida(r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={enviar} noValidate aria-label="Receber parcela">
      <h3>Receber parcela</h3>
      <div className="campo">
        <label htmlFor={`${id}-data`}>Data do recebimento</label>
        <input id={`${id}-data`} className="f" type="date" value={data} onChange={(e) => setData(e.target.value)} aria-invalid={erro ? true : undefined} />
      </div>
      {erro && (
        <div className="erro" role="alert">
          {erro}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Salvando…" : "Confirmar recebimento"}
        </button>
      </div>
    </form>
  );
}
