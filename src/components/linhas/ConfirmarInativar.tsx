"use client";
import { MSG_LINHAS } from "@/lib/linhas/tipos";

/** Confirmação do botão Remover: a linha nunca é excluída, só inativada. */
export default function ConfirmarInativar({
  nome,
  ocupado,
  onInativar,
  onCancelar,
}: {
  nome: string;
  ocupado: boolean;
  onInativar: () => void;
  onCancelar: () => void;
}) {
  return (
    <div className="confirma" role="alertdialog" aria-label={`Inativar ${nome}`}>
      <p>{MSG_LINHAS.confirmarInativar}</p>
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="button" className="btn perigo" disabled={ocupado} onClick={onInativar}>
          Inativar
        </button>
      </div>
    </div>
  );
}
