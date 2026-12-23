"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { paraCampo } from "@/lib/decimal";
import { salvarItem } from "@/lib/projetoTempera/api";
import { validarItem, type EntradaItem, type ErrosItem } from "@/lib/projetoTempera/formulario";
import { MSG_TEMPERA, ROTULO_LAPIDACAO, type Lapidacao, type Peca } from "@/lib/projetoTempera/tipos";
import { textoDaFalha } from "@/lib/recurso";

/** Lapidação, furos e observação de uma peça (FR-006). Sem conexão, avisa e mantém o que foi digitado (FR-011). */
export default function LapidacaoForm({
  orcamentoId,
  peca,
  onSalvo,
  onCancelar,
}: {
  orcamentoId: number;
  peca: Peca;
  onSalvo: (p: Peca, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<EntradaItem>(() => ({
    lapidacao: peca.lapidacao,
    furos: String(peca.furosQuantidade),
    diametro: peca.furoDiametroMm ? paraCampo(peca.furoDiametroMm) : "",
    observacao: peca.observacao ?? "",
  }));
  const [erros, setErros] = useState<ErrosItem>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);
  const semFuros = !(parseInt(f.furos, 10) > 0);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setGeral("");
    const v = validarItem(f);
    setErros(v.erros);
    if (!v.dados) return;
    if (!navigator.onLine) return setGeral(MSG_TEMPERA.semConexaoSalvar);
    trava.current = true;
    setEnviando(true);
    const r = await salvarItem(orcamentoId, peca.itemId, v.dados);
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onSalvo(r.dados, r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: ErrosItem = {};
    for (const x of r.erros) {
      const c = x.campo === "furosQuantidade" ? "furos" : x.campo === "furoDiametroMm" ? "diametro" : x.campo;
      if ((c === "furos" || c === "diametro" || c === "observacao") && !porCampo[c]) porCampo[c] = x.mensagem;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const erro = (c: keyof ErrosItem) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: keyof ErrosItem) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });

  return (
    <form className="card tempera-form" onSubmit={salvar} noValidate aria-label="Lapidação e furos">
      <h3>{peca.peca}</h3>
      <div className="campo">
        <label htmlFor={`${id}-lap`}>Lapidação</label>
        <select
          id={`${id}-lap`}
          className="f"
          value={f.lapidacao}
          onChange={(e) => setF({ ...f, lapidacao: e.target.value as Lapidacao })}
        >
          {(Object.keys(ROTULO_LAPIDACAO) as Lapidacao[]).map((l) => (
            <option key={l} value={l}>
              {ROTULO_LAPIDACAO[l]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-furos`}>Furos</label>
          <input
            id={`${id}-furos`}
            className="f"
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={f.furos}
            onChange={(e) => setF({ ...f, furos: e.target.value.replace(/\D/g, ""), diametro: parseInt(e.target.value, 10) > 0 ? f.diametro : "" })}
            {...liga("furos")}
          />
          {erro("furos")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-diam`}>Diâmetro dos furos (mm)</label>
          <input
            id={`${id}-diam`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            disabled={semFuros}
            value={f.diametro}
            onChange={(e) => setF({ ...f, diametro: e.target.value.replace(/[^\d.,]/g, "").slice(0, 7) })}
            {...liga("diametro")}
          />
          {erro("diametro")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-obs`}>Observação</label>
        <input
          id={`${id}-obs`}
          className="f"
          autoComplete="off"
          maxLength={200}
          value={f.observacao}
          onChange={(e) => setF({ ...f, observacao: e.target.value })}
          {...liga("observacao")}
        />
        {erro("observacao")}
      </div>
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
