"use client";
import { useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import {
  inativarFornecedor,
  MSG_FORNECEDORES,
  removerFornecedor,
  type Fornecedor,
  type Resultado,
} from "@/lib/fornecedores/api";
import { textoDaFalha } from "@/lib/recurso";

/** Diálogo de remoção: sem uso confirma e remove; em uso (409) oferece Inativar ou Cancelar. */
export default function FornecedorRemocao({
  fornecedor,
  onCancelar,
  onInativado,
  onRemovido,
}: {
  fornecedor: Fornecedor;
  onCancelar: () => void;
  onInativado: (mensagem: string) => void;
  onRemovido: (mensagem: string) => void;
}) {
  const [aviso, setAviso] = useState("");
  const [emUso, setEmUso] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);

  async function agir<T>(pedido: () => Promise<Resultado<T>>, aoSucesso: (m: string) => void) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_FORNECEDORES.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await pedido();
    if (r.ok) {
      aoSucesso(r.mensagem);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
      const dados = r.dados as { podeInativar?: boolean } | undefined;
      setEmUso(r.tipo === "conflito" && dados?.podeInativar === true);
    }
    emAcao.current = false;
    setOcupado(false);
  }

  return (
    <div className="confirma" role="alertdialog" aria-label="Confirmar remoção">
      {aviso ? (
        <p role="alert">{aviso}</p>
      ) : (
        <p>Remover este fornecedor tira o cadastro da lista. Deseja remover?</p>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        {emUso ? (
          <button
            type="button"
            className="btn"
            disabled={ocupado}
            onClick={() =>
              void agir(
                () => inativarFornecedor(fornecedor.id),
                (m) => onInativado(m || "Fornecedor inativado."),
              )
            }
          >
            Inativar
          </button>
        ) : (
          <button
            type="button"
            className="btn perigo"
            disabled={ocupado}
            onClick={() =>
              void agir(
                () => removerFornecedor(fornecedor.id),
                (m) => onRemovido(m || "Fornecedor removido."),
              )
            }
          >
            Remover
          </button>
        )}
      </div>
    </div>
  );
}
