"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { paraCampo } from "@/lib/decimal";
import { atualizarLancamento, criarLancamento } from "@/lib/financeiro/api";
import { hojeSaoPaulo, lerValor } from "@/lib/financeiro/formato";
import {
  MSG_FIN,
  type Lancamento,
  type Obra,
  type SituacaoLancamento,
  type TipoLancamento,
} from "@/lib/financeiro/tipos";
import { textoDaFalha } from "@/lib/recurso";

type Campo = "orcamentoId" | "tipo" | "situacao" | "dataLancamento" | "vencimento" | "valor" | "descricao";
type Erros = Partial<Record<Campo, string>>;
type Dados = {
  obra: string;
  tipo: TipoLancamento;
  situacao: SituacaoLancamento;
  data: string;
  vencimento: string;
  valor: string;
  descricao: string;
};

const CAMPOS: Campo[] = ["orcamentoId", "tipo", "situacao", "dataLancamento", "vencimento", "valor", "descricao"];

function iniciais(l: Lancamento | undefined, obraInicial: number | null): Dados {
  return {
    obra: String(l?.orcamentoId ?? obraInicial ?? ""),
    tipo: l?.tipo ?? "RECEITA",
    situacao: l?.situacao ?? "REALIZADO",
    data: l?.dataLancamento ?? hojeSaoPaulo(),
    vencimento: l?.vencimento ?? "",
    valor: l ? paraCampo(l.valor) : "",
    descricao: l?.descricao ?? "",
  };
}

/** Valida no aparelho com as mesmas mensagens da API (que valida de novo). */
export function validarLancamento(f: Dados, hoje: string = hojeSaoPaulo()): Erros {
  const e: Erros = {};
  if (f.obra === "") e.orcamentoId = MSG_FIN.obra;
  if (!lerValor(f.valor).ok) e.valor = MSG_FIN.valor;
  if (f.descricao.trim().length > 120) e.descricao = MSG_FIN.descricao;
  if (f.tipo === "DESPESA" || f.situacao === "REALIZADO") {
    if (f.data === "") e.dataLancamento = MSG_FIN.data;
    else if (f.data > hoje) e.dataLancamento = MSG_FIN.dataFutura;
  } else if (f.vencimento === "") {
    e.vencimento = MSG_FIN.previsto;
  }
  return e;
}

/** Formulário de receita e despesa de uma obra: lançamento novo (sem `lancamento`) ou edição. */
export default function LancamentoForm({
  obras,
  obraInicial = null,
  lancamento,
  onSalvo,
  onCancelar,
}: {
  obras: Obra[];
  obraInicial?: number | null;
  lancamento?: Lancamento;
  onSalvo: (l: Lancamento, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<Dados>(() => iniciais(lancamento, obraInicial));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  const previsto = f.tipo === "RECEITA" && f.situacao === "PREVISTO";

  function mudarTipo(tipo: TipoLancamento) {
    setF((a) => ({ ...a, tipo, situacao: tipo === "DESPESA" ? "REALIZADO" : a.situacao }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const invalidos = validarLancamento(f);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) {
      setGeral(MSG_FIN.semConexaoSalvar);
      return;
    }
    const v = lerValor(f.valor);
    if (!v.ok) return;
    const entrada = {
      orcamentoId: Number(f.obra),
      tipo: f.tipo,
      situacao: previsto ? ("PREVISTO" as const) : ("REALIZADO" as const),
      dataLancamento: previsto ? null : f.data,
      vencimento: previsto ? f.vencimento : null,
      valor: v.valor,
      descricao: f.descricao.trim() === "" ? null : f.descricao.trim(),
    };
    emEnvio.current = true;
    setEnviando(true);
    const r = lancamento ? await atualizarLancamento(lancamento.id, entrada) : await criarLancamento(entrada);
    emEnvio.current = false;
    setEnviando(false);
    if (r.ok) return onSalvo(r.dados, r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: Erros = {};
    for (const x of r.erros) {
      const c = x.campo as Campo;
      if (CAMPOS.includes(c) && !porCampo[c]) porCampo[c] = x.mensagem;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const erro = (c: Campo) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: Campo) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });
  const titulo = lancamento ? "Editar lançamento" : "Novo lançamento";

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label={titulo}>
      <h3>{titulo}</h3>
      <div className="campo">
        <label htmlFor={`${id}-obra`}>Obra</label>
        <select
          id={`${id}-obra`}
          className="f"
          value={f.obra}
          disabled={!!lancamento}
          onChange={(e) => setF({ ...f, obra: e.target.value })}
          {...liga("orcamentoId")}
        >
          <option value="">Escolha</option>
          {obras.map((o) => (
            <option key={o.orcamentoId} value={o.orcamentoId}>
              {o.numero} {o.cliente}: {o.descricao}
            </option>
          ))}
        </select>
        {erro("orcamentoId")}
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-tipo`}>Tipo</label>
          <select
            id={`${id}-tipo`}
            className="f"
            value={f.tipo}
            onChange={(e) => mudarTipo(e.target.value as TipoLancamento)}
            {...liga("tipo")}
          >
            <option value="RECEITA">Receita</option>
            <option value="DESPESA">Despesa</option>
          </select>
          {erro("tipo")}
        </div>
        {f.tipo === "RECEITA" && (
          <div className="campo">
            <label htmlFor={`${id}-situacao`}>Situação</label>
            <select
              id={`${id}-situacao`}
              className="f"
              value={f.situacao}
              onChange={(e) => setF({ ...f, situacao: e.target.value as SituacaoLancamento })}
              {...liga("situacao")}
            >
              <option value="REALIZADO">Realizada</option>
              <option value="PREVISTO">Prevista (parcela)</option>
            </select>
            {erro("situacao")}
          </div>
        )}
      </div>
      <div className="grid2">
        {previsto ? (
          <div className="campo">
            <label htmlFor={`${id}-vencimento`}>Vencimento</label>
            <input
              id={`${id}-vencimento`}
              className="f"
              type="date"
              value={f.vencimento}
              onChange={(e) => setF({ ...f, vencimento: e.target.value })}
              {...liga("vencimento")}
            />
            {erro("vencimento")}
          </div>
        ) : (
          <div className="campo">
            <label htmlFor={`${id}-data`}>Data</label>
            <input
              id={`${id}-data`}
              className="f"
              type="date"
              value={f.data}
              onChange={(e) => setF({ ...f, data: e.target.value })}
              {...liga("dataLancamento")}
            />
            {erro("dataLancamento")}
          </div>
        )}
        <div className="campo">
          <label htmlFor={`${id}-valor`}>Valor (R$)</label>
          <input
            id={`${id}-valor`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            maxLength={14}
            value={f.valor}
            onChange={(e) => setF({ ...f, valor: e.target.value })}
            {...liga("valor")}
          />
          {erro("valor")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-descricao`}>Descrição (opcional)</label>
        <input
          id={`${id}-descricao`}
          className="f"
          autoComplete="off"
          value={f.descricao}
          onChange={(e) => setF({ ...f, descricao: e.target.value })}
          {...liga("descricao")}
        />
        {erro("descricao")}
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
