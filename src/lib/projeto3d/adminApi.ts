import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_FOTO } from "./foto";
import { MSG_3D, numero, type EstadoProjeto3d, type FotoAmbiente, type Posicao } from "./tipos";

const textos = { semConexao: MSG_3D.ambienteSemConexao, falhaGenerica: MSG_3D.ambienteFalha };

function base(id: number) {
  return `/api/orcamentos/${id}/projeto-3d`;
}

type EstadoBruto = Omit<EstadoProjeto3d, "posicao"> & { posicao: (Record<string, unknown> & { itemId?: number }) | null };

/** Estado do link, da foto e da posição; não cria nada. */
export async function buscarEstado(id: number): Promise<Resultado<EstadoProjeto3d>> {
  const r = await executarRecurso<EstadoBruto>(base(id), "", {}, textos);
  if (!r.ok || !r.dados) return r as Resultado<EstadoProjeto3d>;
  const p = r.dados.posicao;
  return {
    ...r,
    dados: {
      ...r.dados,
      posicao: p
        ? { itemId: numero(p.itemId), x: numero(p.x), y: numero(p.y), largura: numero(p.largura), rotacao: numero(p.rotacao), giro: numero(p.giro) }
        : null,
    },
  };
}

export const criarLink = (id: number) => executarRecurso<{ url: string }>(base(id), "/link", { method: "POST" }, textos);
export const desativarLink = (id: number) => executarRecurso<null>(base(id), "/desativar", { method: "POST" }, textos);
export const renovarLink = (id: number) => executarRecurso<{ url: string }>(base(id), "/renovar", { method: "POST" }, textos);
export const excluirFoto = (id: number) => executarRecurso<null>(base(id), "/foto", { method: "DELETE" }, textos);

/**
 * Envia a foto em multipart. Chamada própria: o corpo não é JSON e o navegador define o tipo de conteúdo com o limite das
 * partes. O token de sessão vai no cabeçalho, nunca no endereço.
 */
export async function enviarFoto(id: number, foto: Blob, nome: string): Promise<Resultado<FotoAmbiente>> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
  const corpo = new FormData();
  corpo.append("arquivo", new File([foto], nome, { type: foto.type }));
  try {
    const r = await fetch(`${base(id)}/foto`, {
      method: "PUT",
      body: corpo,
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    let env: { mensagem?: string; dados?: FotoAmbiente | null } = {};
    try {
      env = await r.json();
    } catch {
      env = {};
    }
    const mensagem = env.mensagem ?? "";
    if (r.status === 200 || r.status === 201) return { ok: true, dados: env.dados as FotoAmbiente, mensagem };
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
    if (r.status === 400) return { ok: false, tipo: "validacao", mensagem: mensagem || MSG_FOTO, erros: [] };
    if (r.status === 409 || r.status === 403 || r.status === 404 || r.status === 422) {
      return { ok: false, tipo: r.status === 409 ? "conflito" : "recusada", mensagem: mensagem || textos.falhaGenerica, erros: [] };
    }
    return { ok: false, tipo: "erro", mensagem: textos.falhaGenerica, erros: [] };
  } catch {
    return { ok: false, tipo: "rede", mensagem: textos.semConexao, erros: [] };
  }
}

export function salvarPosicao(id: number, itemId: number, p: Posicao): Promise<Resultado<null>> {
  return executarRecurso<null>(base(id), "/posicao", { method: "PUT", body: JSON.stringify({ itemId, ...p }) }, textos);
}

export type ResultadoImagem = { ok: true; blob: Blob } | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Busca uma imagem (QR Code ou foto) com o token de sessão no cabeçalho; o token nunca vai para o endereço. */
async function baixarImagem(url: string): Promise<ResultadoImagem> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  try {
    const r = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) return { ok: false, tipo: "falha", mensagem: MSG_3D.ambienteFalha };
    return { ok: true, blob: await r.blob() };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_3D.ambienteSemConexao };
  }
}

export const baixarQrCode = (id: number) => baixarImagem(`${base(id)}/qrcode`);
export const baixarFoto = (id: number) => baixarImagem(`${base(id)}/foto`);
