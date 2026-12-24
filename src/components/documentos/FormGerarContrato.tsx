"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { gerarContrato } from "@/lib/documentos/api";
import { MSG_DOC, type Contrato, type Modelo } from "@/lib/documentos/tipos";
import { textoDaFalha } from "@/lib/recurso";

type Erros = { entrada?: string; prazo?: string; garantia?: string; complemento?: string };

/** "50.00" vira "50"; "33.50" vira "33,5". */
function paraCampo(v: string): string {
  return v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "").replace(".", ",") : v;
}

/** Formulário de geração do contrato (FR-003): entrada, prazo, garantia e complemento, com os padrões do modelo. */
export default function FormGerarContrato({
  orcamentoId,
  modelo,
  online,
  substitui,
  onGerado,
  onCancelar,
}: {
  orcamentoId: number;
  modelo: Modelo;
  online: boolean;
  substitui: boolean;
  onGerado: (c: Contrato, mensagem: string) => void;
  onCancelar?: () => void;
}) {
  const id = useId();
  const [entrada, setEntrada] = useState(paraCampo(modelo.entradaPercentual));
  const [prazo, setPrazo] = useState(String(modelo.prazoDiasUteis));
  const [garantia, setGarantia] = useState(String(modelo.garantiaMeses));
  const [complemento, setComplemento] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setGeral("");
    const inv: Erros = {};
    const pct = /^\d{1,3}(?:[.,]\d{1,2})?$/.test(entrada.trim()) ? Number(entrada.trim().replace(",", ".")) : NaN;
    if (!(pct >= 0 && pct <= 100)) inv.entrada = MSG_DOC.entrada;
    const dias = /^\d{1,3}$/.test(prazo.trim()) ? Number(prazo.trim()) : NaN;
    if (!(dias >= 1 && dias <= 365)) inv.prazo = MSG_DOC.prazo;
    const meses = /^\d{1,3}$/.test(garantia.trim()) ? Number(garantia.trim()) : NaN;
    if (!(meses >= 0 && meses <= 120)) inv.garantia = MSG_DOC.garantia;
    if (complemento.length > 300) inv.complemento = MSG_DOC.complemento;
    setErros(inv);
    if (Object.keys(inv).length > 0) return;
    if (!online || !navigator.onLine) return setGeral(MSG_DOC.semConexao);
    trava.current = true;
    setEnviando(true);
    const texto = complemento.trim();
    const r = await gerarContrato({
      orcamentoId,
      entradaPercentual: pct,
      prazoDiasUteis: dias,
      garantiaMeses: meses,
      ...(texto ? { contratanteComplemento: texto } : {}),
    });
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onGerado(r.dados, r.mensagem || "Contrato gerado.");
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (r.tipo === "rede") return setGeral(MSG_DOC.semConexao);
    setGeral(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={enviar} noValidate aria-label="Gerar contrato">
      <h3>Gerar contrato</h3>
      {substitui && <p className="vazio">Gerar de novo substitui o contrato anterior.</p>}
      <div className="grid3">
        <div className="campo">
          <label htmlFor={`${id}-e`}>Entrada (%)</label>
          <input id={`${id}-e`} className="f" inputMode="decimal" autoComplete="off" value={entrada} onChange={(e) => setEntrada(e.target.value)} aria-invalid={erros.entrada ? true : undefined} />
          {erros.entrada && <p className="campo-erro" role="alert">{erros.entrada}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-p`}>Prazo (dias úteis)</label>
          <input id={`${id}-p`} className="f" inputMode="numeric" autoComplete="off" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-invalid={erros.prazo ? true : undefined} />
          {erros.prazo && <p className="campo-erro" role="alert">{erros.prazo}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-g`}>Garantia (meses)</label>
          <input id={`${id}-g`} className="f" inputMode="numeric" autoComplete="off" value={garantia} onChange={(e) => setGarantia(e.target.value)} aria-invalid={erros.garantia ? true : undefined} />
          {erros.garantia && <p className="campo-erro" role="alert">{erros.garantia}</p>}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-c`}>Complemento da contratante (opcional)</label>
        <textarea id={`${id}-c`} className="f" rows={3} maxLength={300} autoComplete="off" value={complemento} onChange={(e) => setComplemento(e.target.value)} aria-invalid={erros.complemento ? true : undefined} />
        <p className="vazio">Documento e endereço, só para este contrato. {complemento.length} / 300</p>
        {erros.complemento && <p className="campo-erro" role="alert">{erros.complemento}</p>}
      </div>
      {geral && <div className="aviso" role="alert">{geral}</div>}
      <div className="form-acoes">
        <button type="submit" className="btn" disabled={enviando || !online}>
          {enviando ? "Gerando..." : "Gerar contrato"}
        </button>
        {onCancelar && (
          <button type="button" className="btn ghost" onClick={onCancelar} disabled={enviando}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
