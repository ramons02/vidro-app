"use client";
import { useId } from "react";
import { avisoDaNota, MSG_NF, notaTravada, solicitarEfetivo, type TipoDocumento } from "@/lib/orcamentos/notaFiscal";

type Props = {
  solicitar: boolean | undefined;
  tipoDocumento: TipoDocumento;
  desabilitado?: boolean;
  onAlterar: (solicitar: boolean) => void;
};

/**
 * Campo "Solicitar nota fiscal" (HU-29): cliente com CNPJ fica marcado e travado, com o alerta de PJ; nos demais, o
 * aviso da contadora aparece ao desmarcar. O número do documento nunca chega aqui, só o tipo.
 */
export default function NotaFiscalCampo({ solicitar, tipoDocumento, desabilitado, onAlterar }: Props) {
  const id = useId();
  const marcado = solicitarEfetivo(solicitar, tipoDocumento);
  const aviso = avisoDaNota(marcado, tipoDocumento);
  return (
    <div className="campo">
      <label className="chk interruptor" htmlFor={`${id}-nf`}>
        <input
          id={`${id}-nf`}
          type="checkbox"
          checked={marcado}
          disabled={desabilitado || notaTravada(tipoDocumento)}
          aria-describedby={aviso ? `${id}-nf-aviso` : undefined}
          onChange={(e) => onAlterar(e.target.checked)}
        />
        {MSG_NF.rotulo}
      </label>
      {aviso && (
        <p className="campo-aviso" id={`${id}-nf-aviso`} role="status">
          <span className="pill p-warn">{aviso}</span>
        </p>
      )}
    </div>
  );
}
