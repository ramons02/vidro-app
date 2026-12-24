"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { MSG_ESTOQUE, registrarMovimento, type ItemEstoque, type TipoMovimento } from "@/lib/estoque/api";
import { dataIsoValida, hojeIso } from "@/lib/estoque/datas";
import { formatarQuantidade, lerQuantidade } from "@/lib/estoque/quantidade";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";

type Campo = "quantidade" | "data" | "observacao";

/** Registro de entrada ou saída de um item (HU-25, FR-003 a FR-006). */
export default function MovimentoForm({
  item,
  onRegistrado,
  onCancelar,
}: {
  item: ItemEstoque;
  onRegistrado: (item: ItemEstoque, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const online = useOnline();
  const [tipo, setTipo] = useState<TipoMovimento>("ENTRADA");
  const [quantidade, setQuantidade] = useState("");
  const [data, setData] = useState(() => hojeIso());
  const [observacao, setObservacao] = useState("");
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const novos: Partial<Record<Campo, string>> = {};
    const q = lerQuantidade(quantidade, item.unidade);
    if (!q.ok) novos.quantidade = q.mensagem;
    if (!dataIsoValida(data)) novos.data = "Informe a data do movimento.";
    else if (data > hojeIso()) novos.data = MSG_ESTOQUE.dataFutura;
    if (observacao.trim().length > 200) novos.observacao = MSG_ESTOQUE.observacaoLonga;
    setErros(novos);
    if (!q.ok || Object.keys(novos).length > 0) return;
    if (!navigator.onLine) {
      setGeral(MSG_ESTOQUE.semConexao);
      return;
    }
    emEnvio.current = true;
    setEnviando(true);
    const r = await registrarMovimento(item.id, { tipo, quantidade: q.valor, dataMovimento: data, observacao });
    if (r.ok) {
      onRegistrado(r.dados, r.mensagem || "Movimento registrado.");
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setGeral(textoDaFalha(r));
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

  return (
    <form className="card" onSubmit={enviar} noValidate aria-label="Registrar movimento">
      <h3>Registrar movimento</h3>
      <p className="sub">{`${item.nome}. Em estoque: ${formatarQuantidade(item.quantidade, item.unidade)}`}</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_ESTOQUE.semConexao}
        </div>
      )}
      <fieldset className="campo grupo-check">
        <legend>Tipo</legend>
        <label className="campo-check">
          <input type="radio" name={`${id}-tipo`} checked={tipo === "ENTRADA"} onChange={() => setTipo("ENTRADA")} />
          Entrada
        </label>
        <label className="campo-check">
          <input type="radio" name={`${id}-tipo`} checked={tipo === "SAIDA"} onChange={() => setTipo("SAIDA")} />
          Saída
        </label>
      </fieldset>
      <div className="campo">
        <label htmlFor={`${id}-quantidade`}>Quantidade</label>
        <input
          id={`${id}-quantidade`}
          className="f"
          inputMode="decimal"
          autoComplete="off"
          value={quantidade}
          onChange={(e) => setQuantidade(e.target.value)}
          {...liga("quantidade")}
        />
        {erro("quantidade")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-data`}>Data</label>
        <input
          id={`${id}-data`}
          className="f"
          type="date"
          max={hojeIso()}
          value={data}
          onChange={(e) => setData(e.target.value)}
          {...liga("data")}
        />
        {erro("data")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-observacao`}>Observação (opcional)</label>
        <input
          id={`${id}-observacao`}
          className="f"
          maxLength={200}
          autoComplete="off"
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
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
        <button type="submit" className="btn" disabled={enviando || !online}>
          {enviando ? "Registrando…" : "Registrar"}
        </button>
      </div>
    </form>
  );
}
