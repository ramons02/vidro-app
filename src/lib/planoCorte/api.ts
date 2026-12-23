import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_CORTE, type EnvioCorte, type ParametrosCorte, type PlanoCorte } from "./tipos";

export type { Resultado };

const textos = { semConexao: MSG_CORTE.semConexaoVer, falhaGenerica: MSG_CORTE.falha };
const base = (id: number) => `/api/plano-corte/${id}`;

/** Plano recalculado pela API a cada abertura (FR-011). */
export function buscarPlano(id: number): Promise<Resultado<PlanoCorte>> {
  return executarRecurso<PlanoCorte>(base(id), "", {}, { ...textos, falhaGenerica: MSG_CORTE.carregar });
}

export function registrarEnvio(id: number): Promise<Resultado<EnvioCorte>> {
  return executarRecurso<EnvioCorte>(base(id), "/envios", { method: "POST" }, { semConexao: MSG_CORTE.semConexaoEnvio, falhaGenerica: MSG_CORTE.falha });
}

export function buscarParametros(): Promise<Resultado<ParametrosCorte>> {
  return executarRecurso<ParametrosCorte>("/api/parametros-producao", "", {}, { semConexao: MSG_CORTE.semConexaoVer, falhaGenerica: MSG_CORTE.falha });
}

export function salvarParametros(d: ParametrosCorte): Promise<Resultado<ParametrosCorte>> {
  return executarRecurso<ParametrosCorte>(
    "/api/parametros-producao",
    "",
    { method: "PUT", body: JSON.stringify(d) },
    { semConexao: MSG_CORTE.semConexaoSalvar, falhaGenerica: MSG_CORTE.falha },
  );
}

export type ResultadoPdf =
  | { ok: true; blob: Blob; nome: string }
  | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Gera o PDF do plano. O token vai no cabeçalho, nunca no endereço. */
export async function baixarPdfPlano(id: number): Promise<ResultadoPdf> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  try {
    const r = await fetch(`${base(id)}/pdf`, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/pdf", Authorization: `Bearer ${token}` },
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) {
      let mensagem: string = MSG_CORTE.falha;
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
    const nome = /filename="?([^";]+)"?/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `plano-corte-${id}.pdf`;
    return { ok: true, blob: await r.blob(), nome };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_CORTE.semConexaoEnvio };
  }
}
