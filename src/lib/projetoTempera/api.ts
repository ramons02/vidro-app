import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_TEMPERA, type CanalEnvio, type Envio, type ItemDados, type Peca, type ProjetoTempera } from "./tipos";

export type { Resultado };

const textos = { semConexao: MSG_TEMPERA.semConexaoVer, falhaGenerica: MSG_TEMPERA.falha };

const base = (id: number) => `/api/projeto-tempera/${id}`;

/** Lista de vidros temperados do orçamento Aprovado, montada pela API a cada abertura. */
export function buscarProjeto(id: number): Promise<Resultado<ProjetoTempera>> {
  return executarRecurso<ProjetoTempera>(base(id), "", {}, { ...textos, falhaGenerica: MSG_TEMPERA.carregar });
}

export function salvarItem(id: number, itemId: number, d: ItemDados): Promise<Resultado<Peca>> {
  return executarRecurso<Peca>(
    base(id),
    `/itens/${itemId}`,
    { method: "PUT", body: JSON.stringify(d) },
    { semConexao: MSG_TEMPERA.semConexaoSalvar, falhaGenerica: MSG_TEMPERA.falha },
  );
}

export function atualizarFolgas(id: number): Promise<Resultado<ProjetoTempera>> {
  return executarRecurso<ProjetoTempera>(
    base(id),
    "/atualizar-folgas",
    { method: "POST" },
    { semConexao: MSG_TEMPERA.semConexaoFolgas, falhaGenerica: MSG_TEMPERA.falha },
  );
}

export function registrarEnvio(id: number, fornecedorId: number | null, canal: CanalEnvio): Promise<Resultado<Envio>> {
  return executarRecurso<Envio>(
    base(id),
    "/envios",
    { method: "POST", body: JSON.stringify({ fornecedorId, canal }) },
    { semConexao: MSG_TEMPERA.semConexaoEnvio, falhaGenerica: MSG_TEMPERA.falha },
  );
}

export type ResultadoPdf =
  | { ok: true; blob: Blob; nome: string }
  | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Gera o PDF do grupo do fornecedor. O token vai no cabeçalho, nunca no endereço. */
export async function baixarPdfTempera(id: number, fornecedorId: number | null): Promise<ResultadoPdf> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  try {
    const r = await fetch(`${base(id)}/pdf`, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/pdf", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ fornecedorId }),
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) {
      let mensagem: string = MSG_TEMPERA.falha;
      if (r.status === 422) {
        try {
          const c = (await r.json()) as { mensagem?: string };
          if (c.mensagem) mensagem = c.mensagem;
        } catch {
          /* mantém a mensagem geral */
        }
      }
      return { ok: false, tipo: "falha", mensagem };
    }
    const nome = /filename="?([^";]+)"?/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `tempera-${id}.pdf`;
    return { ok: true, blob: await r.blob(), nome };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_TEMPERA.semConexaoEnvio };
  }
}
