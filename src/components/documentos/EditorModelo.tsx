"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { salvarModelo } from "@/lib/documentos/api";
import { LIMITE_TEXTO, MSG_DOC, type Modelo } from "@/lib/documentos/tipos";
import { textoDaFalha } from "@/lib/recurso";

type Erros = { titulo?: string; texto?: string; entrada?: string; prazo?: string; garantia?: string };

function paraCampo(v: string): string {
  return v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "").replace(".", ",") : v;
}

/** Primeiro campo entre chaves duplas que a API não aceita, ou nulo (FR-011). */
export function campoDesconhecido(texto: string, permitidos: string[]): string | null {
  for (const m of texto.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)) {
    if (!permitidos.includes(m[1])) return m[0];
  }
  return null;
}

/** Edição do modelo de contrato (FR-010 a FR-012): título, cláusulas com campos, valores padrão. */
export default function EditorModelo({
  modelo,
  onSalvo,
  onCancelar,
}: {
  modelo: Modelo;
  onSalvo: (m: Modelo, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [titulo, setTitulo] = useState(modelo.titulo);
  const [texto, setTexto] = useState(modelo.texto);
  const [entrada, setEntrada] = useState(paraCampo(modelo.entradaPercentual));
  const [prazo, setPrazo] = useState(String(modelo.prazoDiasUteis));
  const [garantia, setGarantia] = useState(String(modelo.garantiaMeses));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    setGeral("");
    const inv: Erros = {};
    if (titulo.trim() === "" || titulo.length > 120) inv.titulo = MSG_DOC.titulo;
    if (texto.trim() === "" || texto.length > LIMITE_TEXTO) inv.texto = MSG_DOC.texto;
    else {
      const desconhecido = campoDesconhecido(texto, modelo.camposPermitidos);
      if (desconhecido) inv.texto = `Campo desconhecido: ${desconhecido}.`;
    }
    const pct = /^\d{1,3}(?:[.,]\d{1,2})?$/.test(entrada.trim()) ? Number(entrada.trim().replace(",", ".")) : NaN;
    if (!(pct >= 0 && pct <= 100)) inv.entrada = MSG_DOC.entrada;
    const dias = /^\d{1,3}$/.test(prazo.trim()) ? Number(prazo.trim()) : NaN;
    if (!(dias >= 1 && dias <= 365)) inv.prazo = MSG_DOC.prazo;
    const meses = /^\d{1,3}$/.test(garantia.trim()) ? Number(garantia.trim()) : NaN;
    if (!(meses >= 0 && meses <= 120)) inv.garantia = MSG_DOC.garantia;
    setErros(inv);
    if (Object.keys(inv).length > 0) return;
    if (!navigator.onLine) return setGeral(MSG_DOC.semConexao);
    trava.current = true;
    setEnviando(true);
    const r = await salvarModelo({ titulo: titulo.trim(), texto, entradaPercentual: pct, prazoDiasUteis: dias, garantiaMeses: meses });
    trava.current = false;
    setEnviando(false);
    if (r.ok) return onSalvo(r.dados, r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (r.tipo === "rede") return setGeral(MSG_DOC.semConexao);
    if (r.tipo === "validacao" && r.mensagem.startsWith("Campo desconhecido")) return setErros({ texto: r.mensagem });
    setGeral(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label="Editar modelo de contrato">
      <h3>Editar modelo</h3>
      {modelo.exemplo && (
        <div className="aviso" role="status">
          {MSG_DOC.exemplo}
        </div>
      )}
      <div className="campo">
        <label htmlFor={`${id}-t`}>Título</label>
        <input id={`${id}-t`} className="f" maxLength={120} autoComplete="off" value={titulo} onChange={(e) => setTitulo(e.target.value)} aria-invalid={erros.titulo ? true : undefined} />
        {erros.titulo && <p className="campo-erro" role="alert">{erros.titulo}</p>}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-x`}>Texto das cláusulas</label>
        <textarea id={`${id}-x`} className="f modelo-texto" rows={10} autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} aria-invalid={erros.texto ? true : undefined} />
        <p className="vazio">{`${texto.length} / ${LIMITE_TEXTO}`}</p>
        {erros.texto && <p className="campo-erro" role="alert">{erros.texto}</p>}
      </div>
      <div className="campo">
        <p className="vazio">Campos que podem ser usados no texto:</p>
        <ul className="modelo-campos">
          {modelo.camposPermitidos.map((c) => (
            <li key={c}>
              <code>{`{{${c}}}`}</code>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid3">
        <div className="campo">
          <label htmlFor={`${id}-e`}>Entrada padrão (%)</label>
          <input id={`${id}-e`} className="f" inputMode="decimal" autoComplete="off" value={entrada} onChange={(e) => setEntrada(e.target.value)} aria-invalid={erros.entrada ? true : undefined} />
          {erros.entrada && <p className="campo-erro" role="alert">{erros.entrada}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-p`}>Prazo padrão (dias úteis)</label>
          <input id={`${id}-p`} className="f" inputMode="numeric" autoComplete="off" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-invalid={erros.prazo ? true : undefined} />
          {erros.prazo && <p className="campo-erro" role="alert">{erros.prazo}</p>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-g`}>Garantia padrão (meses)</label>
          <input id={`${id}-g`} className="f" inputMode="numeric" autoComplete="off" value={garantia} onChange={(e) => setGarantia(e.target.value)} aria-invalid={erros.garantia ? true : undefined} />
          {erros.garantia && <p className="campo-erro" role="alert">{erros.garantia}</p>}
        </div>
      </div>
      {geral && <div className="aviso" role="alert">{geral}</div>}
      <div className="form-acoes">
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Salvando..." : "Salvar modelo"}
        </button>
        <button type="button" className="btn ghost" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
