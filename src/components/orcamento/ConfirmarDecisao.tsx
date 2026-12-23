"use client";

export type Decisao = "aprovar" | "recusar";

/** Confirmação de Aprovar ou Recusar: a decisão é definitiva (FR-005). */
export default function ConfirmarDecisao({
  decisao,
  numero,
  ocupado,
  onConfirmar,
  onCancelar,
}: {
  decisao: Decisao;
  numero: string;
  ocupado: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const verbo = decisao === "aprovar" ? "Aprovar" : "Recusar";
  return (
    <div className="confirma card" role="alertdialog" aria-label={`${verbo} orçamento`}>
      <p>
        {verbo} o orçamento {numero}? A decisão é definitiva.
      </p>
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </button>
        <button type="button" className={`btn${decisao === "recusar" ? " perigo" : ""}`} onClick={onConfirmar} disabled={ocupado}>
          Confirmar
        </button>
      </div>
    </div>
  );
}
