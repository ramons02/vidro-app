"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import {
  adicionarItem,
  alterarMinimo,
  inativarItem,
  MSG_ESTOQUE,
  reativarItem,
  type ItemEstoque,
} from "@/lib/estoque/api";
import { lerQuantidade, quantidadeParaCampo } from "@/lib/estoque/quantidade";
import { listarMateriais, ROTULO_UNIDADE, type Material } from "@/lib/materiais/api";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";

/**
 * Item de estoque (HU-25, FR-008 e FR-009): sem `item`, adiciona um material ativo com o mínimo;
 * com `item`, altera o mínimo e inativa ou reativa.
 */
export default function ItemEstoqueForm({
  item,
  ocupados,
  onSalvo,
  onCancelar,
  onInativadoOuReativado,
}: {
  item?: ItemEstoque;
  /** Materiais que já têm item de estoque (ativo ou não). */
  ocupados: number[];
  onSalvo: (item: ItemEstoque, mensagem: string) => void;
  onCancelar: () => void;
  onInativadoOuReativado: (mensagem: string) => void;
}) {
  const id = useId();
  const online = useOnline();
  const [materiais, setMateriais] = useState<Material[] | null>(null);
  const [materialId, setMaterialId] = useState("");
  const [minimo, setMinimo] = useState(item ? quantidadeParaCampo(item.quantidadeMinima, item.unidade) : "");
  const [erroMaterial, setErroMaterial] = useState("");
  const [erroMinimo, setErroMinimo] = useState("");
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const emEnvio = useRef(false);

  useEffect(() => {
    if (item) return;
    let vivo = true;
    void listarMateriais().then((r) => {
      if (!vivo) return;
      if (r.ok) setMateriais(r.dados ?? []);
      else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
      else {
        setMateriais([]);
        setGeral(textoDaFalha(r));
      }
    });
    return () => {
      vivo = false;
    };
  }, [item]);

  const disponiveis = ordenarPorNome((materiais ?? []).filter((m) => m.ativo && !ocupados.includes(m.id)));
  const escolhido = disponiveis.find((m) => String(m.id) === materialId);
  const unidade = item ? item.unidade : escolhido ? ROTULO_UNIDADE[escolhido.unidade] : "un";

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    setErroMaterial("");
    setErroMinimo("");
    if (!item && !escolhido) return setErroMaterial(MSG_ESTOQUE.escolhaMaterial);
    const q = lerQuantidade(minimo, unidade, { minimo: true });
    if (!q.ok) return setErroMinimo(q.mensagem);
    if (!navigator.onLine) return setGeral(MSG_ESTOQUE.semConexao);
    emEnvio.current = true;
    setEnviando(true);
    const r = item ? await alterarMinimo(item.id, q.valor) : await adicionarItem(escolhido!.id, q.valor);
    if (r.ok) {
      onSalvo(r.dados, r.mensagem || (item ? "Item atualizado." : "Item adicionado ao estoque."));
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setGeral(textoDaFalha(r));
  }

  async function alternar(inativar: boolean) {
    if (!item || emEnvio.current) return;
    setGeral("");
    if (!navigator.onLine) return setGeral(MSG_ESTOQUE.semConexao);
    emEnvio.current = true;
    setEnviando(true);
    const r = inativar ? await inativarItem(item.id) : await reativarItem(item.id);
    if (r.ok) {
      onInativadoOuReativado(inativar ? "Item inativado." : "Item reativado.");
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    setConfirmando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setGeral(textoDaFalha(r));
  }

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label={item ? "Mínimo e situação" : "Adicionar item"}>
      <h3>{item ? "Mínimo e situação" : "Adicionar item ao estoque"}</h3>
      {item && <p className="sub">{item.nome}</p>}
      {!online && (
        <div className="aviso" role="status">
          {MSG_ESTOQUE.semConexao}
        </div>
      )}
      {!item && (
        <div className="campo">
          <label htmlFor={`${id}-material`}>Material</label>
          <select
            id={`${id}-material`}
            className="f"
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            aria-invalid={erroMaterial ? true : undefined}
          >
            <option value="">Escolha o material</option>
            {disponiveis.map((m) => (
              <option key={m.id} value={m.id}>{`${m.nome} (${ROTULO_UNIDADE[m.unidade]})`}</option>
            ))}
          </select>
          {erroMaterial && (
            <p className="campo-erro" role="alert">
              {erroMaterial}
            </p>
          )}
        </div>
      )}
      {(item?.ativo ?? true) && (
        <div className="campo">
          <label htmlFor={`${id}-minimo`}>Estoque mínimo</label>
          <input
            id={`${id}-minimo`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            value={minimo}
            onChange={(e) => setMinimo(e.target.value)}
            aria-invalid={erroMinimo ? true : undefined}
          />
          {erroMinimo && (
            <p className="campo-erro" role="alert">
              {erroMinimo}
            </p>
          )}
        </div>
      )}
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      {item && confirmando && (
        <div className="aviso" role="status">
          Inativar este item? Ele sai da lista e do aviso, e os movimentos continuam guardados.
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        {(item?.ativo ?? true) && (
          <button type="submit" className="btn" disabled={enviando || !online}>
            {item ? "Salvar" : "Adicionar"}
          </button>
        )}
      </div>
      {item && (
        <div className="form-acoes">
          {!item.ativo ? (
            <button type="button" className="btn" disabled={enviando || !online} onClick={() => void alternar(false)}>
              Reativar item
            </button>
          ) : confirmando ? (
            <>
              <button type="button" className="btn ghost" onClick={() => setConfirmando(false)}>
                Voltar
              </button>
              <button type="button" className="btn perigo" disabled={enviando || !online} onClick={() => void alternar(true)}>
                Confirmar
              </button>
            </>
          ) : (
            <button type="button" className="btn ghost perigo-borda" disabled={!online} onClick={() => setConfirmando(true)}>
              Inativar item
            </button>
          )}
        </div>
      )}
    </form>
  );
}
