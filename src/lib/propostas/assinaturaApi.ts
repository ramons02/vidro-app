import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_PROPOSTA, type AssinaturaDTO } from "./tipos";

const textos = { semConexao: MSG_PROPOSTA.assinaturaSemConexao, falhaGenerica: MSG_PROPOSTA.assinaturaFalha };

function base(id: number) {
  return `/api/orcamentos/${id}`;
}

/**
 * Registra a assinatura. `imagemPng` é o PNG em base64 puro, sem o prefixo `data:`. A imagem não vai para log
 * nem para armazenamento: só trafega neste pedido.
 */
export function assinarProposta(id: number, imagemPng: string): Promise<Resultado<AssinaturaDTO>> {
  return executarRecurso<AssinaturaDTO>(
    base(id),
    "/assinatura",
    { method: "POST", body: JSON.stringify({ imagemPng }) },
    textos,
  );
}

/** Assinatura gravada, com a imagem; 404 quando a proposta ainda não foi assinada. */
export function buscarAssinatura(id: number): Promise<Resultado<AssinaturaDTO>> {
  return executarRecurso<AssinaturaDTO>(base(id), "/assinatura", {}, textos);
}

/** Atalho da HU-15: marca o orçamento Enviado como Aprovado. */
export function aprovarOrcamento(id: number): Promise<Resultado<{ status: string }>> {
  return executarRecurso<{ status: string }>(base(id), "/aprovar", { method: "POST" }, textos);
}
