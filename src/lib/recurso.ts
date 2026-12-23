import { chamarApi, MSG, type ErroCampo } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";

export type Falha = {
  ok: false;
  tipo: "validacao" | "recusada" | "conflito" | "sessao" | "rede" | "erro";
  mensagem: string;
  erros: ErroCampo[];
  /** Corpo de resposta da recusa, por exemplo `{ podeDesativar: true }` no 409. */
  dados?: unknown;
};

export type Resultado<T> = { ok: true; dados: T; mensagem: string } | Falha;

/** Texto único com as mensagens de campo da API, ou a mensagem geral quando não há campos. */
export function textoDaFalha(f: Falha): string {
  return f.tipo === "validacao" && f.erros.length > 0
    ? f.erros.map((e) => e.mensagem).join(" ")
    : f.mensagem;
}

/**
 * Chamada autenticada a um recurso da API (`/api/<recurso>`), com tratamento comum dos códigos.
 * `semConexao` e `falhaGenerica` são os textos de cada tela; a API só traz mensagens de negócio.
 */
export async function executarRecurso<T>(
  base: string,
  caminho: string,
  init: RequestInit,
  textos: { semConexao: string; falhaGenerica: string },
): Promise<Resultado<T>> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
  try {
    const { status, corpo } = await chamarApi<T>(`${base}${caminho}`, { ...init, token });
    const mensagem = corpo.mensagem ?? "";
    const erros = corpo.erros ?? [];
    if (status === 200 || status === 201) {
      return { ok: true, dados: (corpo.dados ?? null) as T, mensagem };
    }
    if (status === 400) {
      return { ok: false, tipo: "validacao", mensagem: mensagem || textos.falhaGenerica, erros };
    }
    if (status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
    if (status === 409) {
      return {
        ok: false,
        tipo: "conflito",
        mensagem: mensagem || textos.falhaGenerica,
        erros,
        dados: corpo.dados ?? undefined,
      };
    }
    if (status === 403 || status === 404 || status === 422) {
      return { ok: false, tipo: "recusada", mensagem: mensagem || textos.falhaGenerica, erros };
    }
    return { ok: false, tipo: "erro", mensagem: textos.falhaGenerica, erros: [] };
  } catch {
    return { ok: false, tipo: "rede", mensagem: textos.semConexao, erros: [] };
  }
}
