import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_PROPOSTA, type EnvioDTO, type PropostaDTO } from "./tipos";

export type { Resultado };

const textos = { semConexao: MSG_PROPOSTA.semConexaoRascunho, falhaGenerica: MSG_PROPOSTA.falha };

function base(id: number) {
  return `/api/orcamentos/${id}`;
}

/** Folha da proposta de um orçamento já gravado no servidor. */
export function buscarProposta(id: number): Promise<Resultado<PropostaDTO>> {
  return executarRecurso<PropostaDTO>(base(id), "/proposta", {}, textos);
}

/**
 * Gera o PDF, cria o link, congela o orçamento e o marca como Enviado; em Enviado ou Aprovado só reenvia.
 * Idempotente no servidor. A resposta traz o token do link: quem chama não deve registrá-la em log.
 */
export function enviarProposta(id: number): Promise<Resultado<EnvioDTO>> {
  return executarRecurso<EnvioDTO>(base(id), "/enviar", { method: "POST" }, textos);
}

export type ResultadoPdf = { ok: true; blob: Blob } | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Busca o PDF com o token de sessão no cabeçalho; o token nunca vai para o endereço. */
export async function baixarPdf(id: number): Promise<ResultadoPdf> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  try {
    const r = await fetch(`${base(id)}/proposta.pdf`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/pdf", Authorization: `Bearer ${token}` },
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) return { ok: false, tipo: "falha", mensagem: MSG_PROPOSTA.falha };
    return { ok: true, blob: await r.blob() };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_PROPOSTA.semConexaoPdf };
  }
}
