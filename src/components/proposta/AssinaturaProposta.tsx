"use client";
import { useEffect, useState } from "react";
import { buscarAssinatura } from "@/lib/propostas/assinaturaApi";
import { MSG_PROPOSTA, type AssinaturaDTO, type ResumoAssinatura } from "@/lib/propostas/tipos";
import type { StatusOrcamento } from "@/lib/orcamentos/tipos";
import AssinaturaCampo, { type FalhaAssinar } from "./AssinaturaCampo";

type Props = {
  idServidor: number | null;
  status: StatusOrcamento;
  online: boolean;
  /** Assinatura já gravada (resumo da proposta ou o registro completo logo após assinar). */
  assinatura: ResumoAssinatura | AssinaturaDTO | null;
  onAssinar: (imagemPng: string) => Promise<FalhaAssinar | null>;
  onAprovar: () => Promise<void>;
  aprovando: boolean;
};

/**
 * Bloco de assinatura da proposta (HU-14): campo de desenho em Enviado e Aprovado, campo desabilitado em
 * Rascunho, nada em Recusado e, depois de assinar, a imagem com a frase de data e hora. A assinatura não muda
 * o status: o atalho "Marcar como Aprovado" aparece só em Enviado.
 */
export default function AssinaturaProposta({ idServidor, status, online, assinatura, onAssinar, onAprovar, aprovando }: Props) {
  const [buscada, setBuscada] = useState<{ codigo: string; imagem: string } | null>(null);
  const codigo = assinatura?.codigoVerificacao ?? null;
  const embutida = assinatura && "imagemPng" in assinatura ? assinatura.imagemPng : "";

  useEffect(() => {
    if (!codigo || embutida || idServidor === null || !online) return;
    let vivo = true;
    buscarAssinatura(idServidor).then((r) => {
      if (vivo && r.ok) setBuscada({ codigo: r.dados.codigoVerificacao, imagem: r.dados.imagemPng });
    });
    return () => {
      vivo = false;
    };
  }, [codigo, embutida, idServidor, online]);

  if (assinatura) {
    const imagem = embutida || (buscada && buscada.codigo === codigo ? buscada.imagem : "");
    return (
      <section className="assinatura card" aria-label="Assinatura do cliente">
        <h3>Assinatura</h3>
        <p className="assinatura-frase">Assinado eletronicamente em {assinatura.assinadoEmTexto}</p>
        {imagem && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="assinatura-imagem" src={`data:image/png;base64,${imagem}`} alt={`Assinatura de ${assinatura.assinadoPor}`} />
        )}
        <p className="assinatura-dados">
          {assinatura.assinadoPor}. Código de verificação: {assinatura.codigoVerificacao}
        </p>
        {status === "ENVIADO" && (
          <button type="button" className="btn block" onClick={onAprovar} disabled={aprovando}>
            Marcar como Aprovado
          </button>
        )}
      </section>
    );
  }

  if (status === "RECUSADO") return null;
  return (
    <AssinaturaCampo
      online={online}
      desabilitado={status === "RASCUNHO"}
      motivo={MSG_PROPOSTA.assinaturaRascunho}
      onAssinar={onAssinar}
    />
  );
}
