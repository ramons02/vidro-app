"use client";
import { MSG_TIPOLOGIAS } from "@/lib/tipologias/tipos";

/** Confirmação do botão Excluir de uma tipologia própria. */
export default function ConfirmarExclusao({
  nome,
  ocupado,
  onExcluir,
  onCancelar,
}: {
  nome: string;
  ocupado: boolean;
  onExcluir: () => void;
  onCancelar: () => void;
}) {
  return (
    <div className="confirma" role="alertdialog" aria-label={`Excluir ${nome}`}>
      <p>{MSG_TIPOLOGIAS.confirmarExclusao}</p>
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="button" className="btn perigo" disabled={ocupado} onClick={onExcluir}>
          Excluir
        </button>
      </div>
    </div>
  );
}
